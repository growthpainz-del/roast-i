// Kick-periodicity BPM cross-check against Essentia's whole-mix tempo.
//
// The kick (or sub_bass / 808) element's time_series is a bandpass-isolated
// transient train — the interval between its peaks IS the beat period, a far
// cleaner tempo signal than whole-mix onset detection (which has to untangle
// kick + snare + hats + vocal all firing at once). We measure kick-to-kick
// intervals, derive a BPM candidate, and cross-check it against Essentia's
// RhythmExtractor2013 output:
//   - match (within ~3%)              → high confidence, auto-fill detected_bpm
//   - Essentia = 2× or ½ the kick figure → classic half/double octave error;
//                                        the isolated kick train is more likely
//                                        right → propose the kick-derived value
//   - neither                          → surface both, artist picks (BpmConfirmBar)
//
// HARD DEPENDENCY: needs a kick / sub_bass / 808 element in the declared lock
// map. If absent (e.g. a track scanned with only trumpet + lead_vocal), the
// cross-check resolves to 'essentia_only' with a visible note — it FAILS
// CLEARLY (the note surfaces in BpmConfirmBar) rather than silently falling
// back. Same dependency shape as the vocal graph needing lead_vocal.
//
// RESOLUTION: 250ms-windowed energy is coarse for BPM, so peaks are located
// with parabolic interpolation (sub-window precision) before interval math.

const WINDOW_SEC = 0.25;
const MATCH_PCT = 0.03; // relative agreement window — Essentia/kick match within ~3%

// Relative agreement: |a-b| within MATCH_PCT of the larger value. 3% of 120 BPM
// is ~3.6 BPM — loose enough to confirm a real match, tight enough that a 2×/½
// octave split still reads as half_double, not match.
function withinPct(a, b, pct = MATCH_PCT) {
  return Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * pct;
}

// Is this lock-map element a kick-class transient source?
// Matches declared element names like 'kick', 'kick_drum', 'sub_bass',
// '808', 'bd', 'bass_drum'. Does NOT match a plain 'bass' element (sustained
// bass band, not a transient train) — the user scoped this to kick/sub_bass.
export function isKickElement(elementName) {
  const n = String(elementName || '').toLowerCase().replace(/[\s-]+/g, '_');
  if (!n) return false;
  if (n === 'kick' || n === 'kick_drum' || n === 'sub_bass' || n === 'subbass' ||
      n === '808' || n === 'bd' || n === 'kik' || n === 'bass_drum' || n === 'sub') return true;
  return n.includes('kick') || n.includes('808') || n.includes('sub_bass') || n.includes('subbass');
}

// Sub-window peak position via parabolic interpolation of the energy curve.
// Given the peak window and its neighbors, returns the fractional offset of
// the true peak (|offset| < 0.5) so interval math isn't quantized to 250ms.
function parabolicOffset(yPrev, yPeak, yNext) {
  const denom = yPrev - 2 * yPeak + yNext;
  if (denom === 0) return 0;
  return 0.5 * (yPrev - yNext) / denom;
}

// Detect kick periodicity from a windowed RMS energy time series.
// Returns { bpm, peakCount, medianInterval } or null when there are too few
// transients to estimate a period. Never throws.
export function detectKickBpm(timeSeries, windowSec = WINDOW_SEC) {
  if (!Array.isArray(timeSeries) || timeSeries.length < 8) return null;
  const max = Math.max(...timeSeries);
  if (max <= 0) return null;

  const mean = timeSeries.reduce((a, b) => a + b, 0) / timeSeries.length;
  const variance = timeSeries.reduce((a, b) => a + (b - mean) ** 2, 0) / timeSeries.length;
  const std = Math.sqrt(variance);
  // Dynamic threshold: above mean+0.5σ AND at least 18% of the band's peak
  // energy — filters out residual bleed below real transients.
  const threshold = Math.max(mean + 0.5 * std, max * 0.18);
  // Refractory period: 180ms. A single kick transient's decay spans 2-3 windows;
  // without this the same hit counts twice and halves the measured interval.
  const refractory = Math.max(1, Math.round(0.18 / windowSec));

  const peaks = []; // { index, offset }
  for (let i = 1; i < timeSeries.length - 1; i++) {
    const y = timeSeries[i];
    if (y < threshold) continue;
    if (y < timeSeries[i - 1] || y < timeSeries[i + 1]) continue; // local maximum
    const last = peaks[peaks.length - 1];
    if (last && i - last.index < refractory) {
      // Within refractory — keep the bigger of the two (resolves a decay bump).
      if (y > timeSeries[last.index]) {
        peaks[peaks.length - 1] = { index: i, offset: parabolicOffset(timeSeries[i - 1], y, timeSeries[i + 1]) };
      }
    } else {
      peaks.push({ index: i, offset: parabolicOffset(timeSeries[i - 1], y, timeSeries[i + 1]) });
    }
  }
  if (peaks.length < 3) return null; // need ≥3 hits to estimate periodicity

  // Inter-peak intervals in seconds (sub-window via parabolic offset).
  const intervals = [];
  for (let i = 1; i < peaks.length; i++) {
    const t0 = (peaks[i - 1].index + peaks[i - 1].offset) * windowSec;
    const t1 = (peaks[i].index + peaks[i].offset) * windowSec;
    intervals.push(t1 - t0);
  }
  // Median interval — robust to a single dropped/extra beat (a missed kick
  // doubles one interval; an extra hit halves one; the median ignores both).
  const sorted = [...intervals].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  if (!isFinite(median) || median <= 0.05) return null;
  const bpm = Math.round(60 / median);
  if (bpm < 40 || bpm > 300) return null; // sane tempo band
  return { bpm, peakCount: peaks.length, medianInterval: parseFloat(median.toFixed(3)) };
}

// Cross-check Essentia's whole-mix BPM against the kick-derived candidate.
// Returns { status, primaryBpm, essentiaBpm, kickBpm, kickPeakCount, note, source }.
//   status: 'match' | 'half_double' | 'disagree' | 'essentia_only' | 'kick_only' | 'none'
//   primaryBpm: the value to auto-fill into detected_bpm (null = no auto-fill;
//               for 'disagree' the artist must pick via BpmConfirmBar)
export function crossCheckBpm(essentiaBpm, kickResult) {
  const e = essentiaBpm != null ? Math.round(essentiaBpm) : null;
  const k = kickResult?.bpm != null ? Math.round(kickResult.bpm) : null;
  const kickPeakCount = kickResult?.peakCount ?? 0;

  if (e == null && k == null) {
    return { status: 'none', primaryBpm: null, essentiaBpm: null, kickBpm: null, kickPeakCount,
      note: 'No tempo measured.', source: 'none' };
  }
  if (k == null) {
    return { status: 'essentia_only', primaryBpm: e, essentiaBpm: e, kickBpm: null, kickPeakCount: 0,
      note: 'No kick/sub_bass/808 element in the lock map — kick cross-check unavailable, Essentia whole-mix only.',
      source: 'essentia' };
  }
  if (e == null) {
    return { status: 'kick_only', primaryBpm: k, essentiaBpm: null, kickBpm: k, kickPeakCount,
      note: 'Essentia unavailable — kick periodicity only.', source: 'kick_periodicity' };
  }
  // Both present — compare (relative ~3% tolerance).
  if (withinPct(e, k)) {
    return { status: 'match', primaryBpm: Math.round((e + k) / 2), essentiaBpm: e, kickBpm: k, kickPeakCount,
      note: `Essentia ${e} and kick ${k} agree (within 3%) — high confidence.`,
      source: 'essentia_confirmed_by_kick' };
  }
  if (withinPct(e, k * 2) || withinPct(e, k / 2)) {
    return { status: 'half_double', primaryBpm: k, essentiaBpm: e, kickBpm: k, kickPeakCount,
      note: `Essentia ${e} is 2×/½ the kick ${k} — classic half/double octave error. Proposing the kick-derived value (isolated transients are more reliable).`,
      source: 'kick_periodicity' };
  }
  return { status: 'disagree', primaryBpm: null, essentiaBpm: e, kickBpm: k, kickPeakCount,
    note: `Essentia ${e} and kick ${k} disagree — artist picks.`,
    source: 'disputed' };
}