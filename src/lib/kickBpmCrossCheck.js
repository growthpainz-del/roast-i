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

// Strict kick-class transient sources — elements that fire a discrete transient
// ON the beat (kick, 808, bass_drum). These are reliable beat-period proxies.
export function isStrictKickElement(elementName) {
  const n = String(elementName || '').toLowerCase().replace(/[\s-]+/g, '_');
  if (!n) return false;
  if (n === 'kick' || n === 'kick_drum' || n === 'kickdrum' || n === 'kicks' ||
      n === '808' || n === 'bd' || n === 'kik' || n === 'bass_drum') return true;
  return n.includes('kick') || n.includes('808');
}

// sub_bass is a NON-TRANSIENT proxy — it holds sustained notes and moves at the
// harmonic rhythm (how fast the bassline changes notes), NOT the beat rate. Its
// periodicity is a musically real number but is NOT the tempo. Only used as a
// last resort, explicitly flagged low-confidence.
export function isSubBassProxy(elementName) {
  const n = String(elementName || '').toLowerCase().replace(/[\s-]+/g, '_');
  if (!n) return false;
  if (n === 'sub_bass' || n === 'subbass' || n === 'sub') return true;
  return n.includes('sub_bass') || n.includes('subbass');
}

// Back-compat: strict kick OR sub_bass proxy. Does NOT match a plain 'bass'
// element (sustained bass band, not a transient train).
export function isKickElement(elementName) {
  return isStrictKickElement(elementName) || isSubBassProxy(elementName);
}

// Select the best kick-class element from a sampled list. Prefers strict kick
// transients; falls back to sub_bass as a NAMED low-confidence proxy. Returns
// { element, isProxy, ref } or null when no kick-class element exists at all.
export function findKickElement(elements) {
  if (!Array.isArray(elements)) return null;
  const strict = elements.find(e => isStrictKickElement(e.element));
  if (strict) return { element: strict.element, isProxy: false, ref: strict };
  const proxy = elements.find(e => isSubBassProxy(e.element));
  if (proxy) return { element: proxy.element, isProxy: true, ref: proxy };
  return null;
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
//   opts.lowConfidenceProxy — the kick element is a non-transient proxy (sub_bass).
//     A proxy measures harmonic-rhythm periodicity, NOT the beat rate, so its
//     2×/½ reads are likely half-time/double-time misreads. When true:
//       - half_double: keep Essentia as primary (do NOT propose the proxy value)
//       - kick_only:   primaryBpm null — do NOT auto-fill (artist must confirm)
//   opts.kickElement — element name, surfaced on the result for the UI.
//   opts.declaredBpm — the artist's declared BPM. When a LOW-CONFIDENCE detected
//     primary drifts >10 BPM from it, sanity_flag flips to 'declared_deviation' so
//     the Essentia-failed fallback (kick-only) can't silently auto-fill a drifted
//     tempo with no flag — the gap that left bpm_cross_check meaning nothing
//     whenever Essentia's WASM failed to load.
// Returns { status, primaryBpm, essentiaBpm, kickBpm, kickPeakCount, kickElement,
//           low_confidence_proxy, sanity_flag, declared_deviation_bpm, note, source }.
//   status: 'match' | 'half_double' | 'disagree' | 'essentia_only' | 'kick_only' | 'none'
//   primaryBpm: the value to auto-fill into detected_bpm (null = no auto-fill;
//               for 'disagree' / low-confidence-proxy-only the artist must pick)
//   sanity_flag: 'out_of_range' (kick tempo outside 50-200) | 'declared_deviation'
//                (low-confidence primary >10 BPM off declared) | null

// Absolute BPM, not a percentage — matches the existing "BPM diverges >10"
// convention used elsewhere (unconventional_architecture trigger). A detector-
// trust signal is better served by an absolute band: kick-periodicity noise is
// roughly constant in BPM regardless of tempo, so a fixed 10-BPM gate is a
// tighter fair test at 180 and a looser one at 60 than 10% would be.
const BPM_DEV_BPM = 10;

// Post-process a cross-check result: stamp sanity_flag + declared_deviation_bpm.
// out_of_range is the more severe signal (wins over declared_deviation); declared
// deviation is what catches the Essentia-failed kick-only fallback drifting from
// the declared tempo — previously sanity_flag stayed null because only the kick
// value's absolute range was checked, never the declared delta.
//
// DOCTRINE GATE: BPM is a STRUCTURAL ANCHOR, not a roast reference. A high-
// confidence measurement (status 'match' — Essentia AND kick-derived agree)
// disagreeing with declared is the artist's anchor holding against a good read,
// NOT a fallback failure, so declared_deviation is suppressed for 'match'. It
// only fires on low-confidence paths (kick_only / essentia_only / half_double)
// where a silent auto-fill of a drifted number is the actual risk. 'disagree'
// and 'none' carry primaryBpm null, so the gate is moot for them.
function finalizeSanity(res, declaredBpm) {
  const k = res.kickBpm;
  const outOfRange = k != null && (k < 50 || k > 200);
  const primary = res.primaryBpm;
  const devBpm = (declaredBpm && primary != null) ? Math.abs(primary - declaredBpm) : null;
  const devFlag = devBpm != null && devBpm > BPM_DEV_BPM && res.status !== 'match';
  let sanity_flag = null;
  if (outOfRange) sanity_flag = 'out_of_range';
  else if (devFlag) sanity_flag = 'declared_deviation';
  const noteSuffix = devFlag && !outOfRange
    ? ` Detected ${Math.round(devBpm)} BPM off declared ${Math.round(declaredBpm)} — low-confidence read; confirm before trusting.`
    : '';
  return {
    ...res,
    sanity_flag,
    declared_deviation_bpm: devBpm != null ? Math.round(devBpm) : null,
    note: res.note + noteSuffix,
  };
}

export function crossCheckBpm(essentiaBpm, kickResult, opts = {}) {
  const { lowConfidenceProxy = false, kickElement = null, declaredBpm = null } = opts;
  const e = essentiaBpm != null ? Math.round(essentiaBpm) : null;
  const k = kickResult?.bpm != null ? Math.round(kickResult.bpm) : null;
  const kickPeakCount = kickResult?.peakCount ?? 0;
  const proxyTag = lowConfidenceProxy ? `[${kickElement || 'sub_bass'} — non-transient proxy, low confidence]` : '';

  if (e == null && k == null) {
    return finalizeSanity({
      status: 'none', primaryBpm: null, essentiaBpm: null, kickBpm: null, kickPeakCount,
      kickElement, low_confidence_proxy: lowConfidenceProxy,
      note: 'No tempo measured.', source: 'none',
    }, declaredBpm);
  }
  if (k == null) {
    return finalizeSanity({
      status: 'essentia_only', primaryBpm: e, essentiaBpm: e, kickBpm: null, kickPeakCount: 0,
      kickElement, low_confidence_proxy: false,
      note: 'No kick/808/sub_bass element in the lock map — kick cross-check unavailable, Essentia whole-mix only.',
      source: 'essentia',
    }, declaredBpm);
  }
  if (e == null) {
    if (lowConfidenceProxy) {
      return finalizeSanity({
        status: 'kick_only', primaryBpm: null, essentiaBpm: null, kickBpm: k, kickPeakCount,
        kickElement, low_confidence_proxy: true,
        note: `${proxyTag} Essentia unavailable; ${kickElement} reads ${k} BPM but is a non-transient proxy (harmonic rhythm, not beat rate) — NOT auto-filled; artist confirms.`,
        source: 'kick_periodicity_proxy',
      }, declaredBpm);
    }
    return finalizeSanity({
      status: 'kick_only', primaryBpm: k, essentiaBpm: null, kickBpm: k, kickPeakCount,
      kickElement, low_confidence_proxy: false,
      note: 'Essentia unavailable — kick periodicity only.', source: 'kick_periodicity',
    }, declaredBpm);
  }
  // Both present — compare (relative ~3% tolerance).
  if (withinPct(e, k)) {
    return finalizeSanity({
      status: 'match', primaryBpm: Math.round((e + k) / 2), essentiaBpm: e, kickBpm: k, kickPeakCount,
      kickElement, low_confidence_proxy: lowConfidenceProxy,
      note: `${proxyTag ? proxyTag + ' ' : ''}Essentia ${e} and ${kickElement || 'kick'} ${k} agree (within 3%) — high confidence.`,
      source: 'essentia_confirmed_by_kick',
    }, declaredBpm);
  }
  if (withinPct(e, k * 2) || withinPct(e, k / 2)) {
    if (lowConfidenceProxy) {
      // The proxy is half/double of Essentia — the proxy almost certainly
      // half-timed (it measures note changes, not beats). Trust Essentia.
      return finalizeSanity({
        status: 'half_double', primaryBpm: e, essentiaBpm: e, kickBpm: k, kickPeakCount,
        kickElement, low_confidence_proxy: true,
        note: `${proxyTag} ${kickElement} reads ${k}, ~2×/½ Essentia ${e} — proxy likely half-time; keeping Essentia ${e} as primary.`,
        source: 'essentia',
      }, declaredBpm);
    }
    return finalizeSanity({
      status: 'half_double', primaryBpm: k, essentiaBpm: e, kickBpm: k, kickPeakCount,
      kickElement, low_confidence_proxy: false,
      note: `Essentia ${e} is 2×/½ the kick ${k} — classic half/double octave error. Proposing the kick-derived value (isolated transients are more reliable).`,
      source: 'kick_periodicity',
    }, declaredBpm);
  }
  return finalizeSanity({
    status: 'disagree', primaryBpm: null, essentiaBpm: e, kickBpm: k, kickPeakCount,
    kickElement, low_confidence_proxy: lowConfidenceProxy,
    note: `${proxyTag ? proxyTag + ' ' : ''}Essentia ${e} and ${kickElement || 'kick'} ${k} disagree — artist picks.`,
    source: 'disputed',
  }, declaredBpm);
}