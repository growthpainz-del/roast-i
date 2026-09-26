// Part 5 — Spectrogram-Measured Collision Verification
// Part 6 — Evidence-Based Corrective Prompt Generation
//
// Works on spectral_analysis.elements[] already ingested by the DAWgI path.
// Each element: { element, declared_range, measured_peak_hz, measured_energy, time_series? }
// No new capture required — pure analysis logic on existing spectral ingest data.

import { FREQ_ZONES, ELEMENT_BEHAVIOR_RULES } from '@/components/freq/freqData';
import { isInseparable, distinctGroupCount } from '@/lib/spectralSeparability';

const WINDOW_SECONDS = 0.25;
const ENERGY_THRESHOLD = 0.70; // fraction of element's peak to count as "active"
const VOCAL_ACTIVE_THRESHOLD = 0.30; // vocals use a lower gate — quiet-verse burial is the worst case
const FLOOR_FRACTION = 0.25; // absolute floor = 25% of track-wide median element peak
const CROWD_COUNT_MUD = 5;
const CROWD_COUNT_WARN = 4;
// Sustain floor: a crowd window only counts if 5+ elements are simultaneously
// active for at least this many consecutive windows (1.5s at 0.25s granularity).
// Transient co-peaks on downbeats are groove, not mud — sustained co-occupancy is.
const MIN_SUSTAIN_WINDOWS = 6;
// Redundant-directive guard: if temporal crowding's first window starts after
// this many seconds of low activity, the track already has a sparse intro.
// Prescribing "sparse intro" to a track that already has one is noise.
const SPARSE_INTRO_THRESHOLD_SEC = 10;

// ─── helpers ──────────────────────────────────────────────────────────────────

function parseZoneRange(zone) {
  const s = zone.range.replace(/[–—]/g, '-');
  const m = s.match(/(\d+)\s*(k?hz)?\s*-\s*(\d+)\s*(k?hz)/i);
  if (!m) return null;
  const lo = parseInt(m[1]) * (/(khz)/i.test(m[2]) ? 1000 : 1);
  const hi = parseInt(m[3]) * (/(khz)/i.test(m[4]) ? 1000 : 1);
  return [lo, hi];
}

function overlaps([aLo, aHi], [bLo, bHi]) {
  return aLo < bHi && aHi > bLo;
}

// Normalizes declared_range / hz_range to a numeric [lo, hi] array.
// Spectral ingest stores ranges as formatted strings ("80–500Hz"), but
// the lock_map stores arrays ([80, 500]). This handles both.
// Normalizes declared_range / hz_range to a numeric [lo, hi] array.
// Handles strings ("80–500Hz", "2.5k-5kHz") and arrays ([80, 500]).
// Logs on failure — silent nulls are how the string-range bug lived undetected.
function normalizeRange(val) {
  if (Array.isArray(val)) {
    if (val.length === 2 && typeof val[0] === 'number' && typeof val[1] === 'number') return val;
    return null;
  }
  if (typeof val !== 'string') return null;
  const s = val.replace(/[–—]/g, '-');
  // Both unit groups optional, decimals supported: "80-500", "80Hz-500Hz", "2.5k-5kHz"
  const m = s.match(/([\d.]+)\s*(k?hz)?\s*-\s*([\d.]+)\s*(k?hz)?/i);
  if (!m) {
    console.warn('[spectralCollisionAnalysis] normalizeRange: failed to parse range string:', val);
    return null;
  }
  const lo = parseFloat(m[1]) * (/(khz)/i.test(m[2] || '') ? 1000 : 1);
  const hi = parseFloat(m[3]) * (/(khz)/i.test(m[4] || '') ? 1000 : 1);
  if (isNaN(lo) || isNaN(hi)) {
    console.warn('[spectralCollisionAnalysis] normalizeRange: parsed NaN from:', val);
    return null;
  }
  return [lo, hi];
}

// Tokenizes a name by underscores/spaces/hyphens for word-boundary matching.
// Prevents substring false-matches: "bass" does NOT match "embassy".
export function elementTokens(name) {
  return (name || '').toLowerCase().split(/[_\s-]+/).filter(Boolean);
}

// Word-boundary element matching: all tokens of the shorter name must appear in
// the longer. "pad" matches "warm_pad" (pad is a token), "808" matches "808_bass".
// Exported so all phrase sources (ETP, roastComments filter, dedup) use the
// same identity comparison — one sanction gate, not three different matchers.
export function elementMatches(sanctionedName, detectedName) {
  if (!sanctionedName || !detectedName) return false;
  const sTokens = elementTokens(sanctionedName);
  const dTokens = elementTokens(detectedName);
  if (sTokens.length === 0 || dTokens.length === 0) return false;
  const [shorter, longer] = sTokens.length <= dTokens.length ? [sTokens, dTokens] : [dTokens, sTokens];
  return shorter.every(t => longer.includes(t));
}

// Zone matching uses the same word-boundary token logic as elements.
function zoneMatches(sanctionedZone, detectedZone) {
  return elementMatches(sanctionedZone, detectedZone);
}

// Intersects a declared frequency range with a peak-centered window (peak/2 to
// peak*2). Wide-range elements (e.g. snare 150–3000Hz) only meaningfully occupy
// zones near their measured peak. Prevents false positives where a snare peaking
// at 1570Hz counts as occupying the Bass zone (60–250Hz) just because its
// declared range technically overlaps. The vocal (180–5000Hz) still legitimately
// occupies Mid and High-Mid — we don't collapse to peak-zone only.
function computeEffectiveRange(declared, peakHz) {
  if (!Array.isArray(declared)) return null;
  if (typeof peakHz !== 'number' || peakHz <= 0) return declared;
  const [lo, hi] = declared;
  return [Math.max(lo, peakHz / 2), Math.min(hi, peakHz * 2)];
}

// Word-boundary match: "rap" must NOT match "trap" or "drape". Without \b,
// "808_trap_low_end" passes isVocalElement (trap→rap) and the burial detector
// anoints an 808 as the vocal victim — bass masking bass, not vocal burial.
function isVocalElement(name) {
  const n = (name || '').toLowerCase();
  return /\bvocal\b|\bvoice\b|\bsinger\b|\bwhisper\b|\brap\b|\bchant\b/.test(n);
}

function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = (t % 60).toFixed(0).padStart(2, '0');
  return `${m}:${s}`;
}

// Data-derived absolute floor: 25% of the track-wide median element peak.
// Catches quiet-constant elements that never reach 70% of their own peak
// but are still audibly occupying a zone (e.g. constant pad at 0.30 RMS).
function computeEnergyFloor(elements) {
  const peaks = (elements || [])
    .map(e => Array.isArray(e.time_series) && e.time_series.length > 0 ? Math.max(...e.time_series, 0) : null)
    .filter(p => p !== null && p > 0);
  if (peaks.length === 0) return 0;
  peaks.sort((a, b) => a - b);
  const mid = Math.floor(peaks.length / 2);
  const medianPeak = peaks.length % 2 === 0 ? (peaks[mid - 1] + peaks[mid]) / 2 : peaks[mid];
  return medianPeak * FLOOR_FRACTION;
}

// Per-entry sanction match — extracted so the checker can track which entries
// fired across a full verification run (to surface dead sanctions).
// Transition window: vocal_burial and buried_element are distinct types, but
// legacy sanctions may carry either. A vocal_burial sanction must still gate a
// buried_element detection (and vice versa) until all records are re-ruled.
const BURIAL_TYPES = new Set(['vocal_burial', 'buried_element']);

function sanctionEntryMatches(s, detected) {
  // Reject bare type-only entries: {collision_type:'vocal_burial'} with no
  // element or zone would silently exempt ALL burials of that type.
  if (s.collision_type && !s.element && !s.zone) return false;
  if (s.collision_type) {
    const sameType = s.collision_type === detected.collision_type;
    const bothBurial = BURIAL_TYPES.has(s.collision_type) && BURIAL_TYPES.has(detected.collision_type);
    if (!sameType && !bothBurial) return false;
  }
  if (s.element && detected.element) {
    if (!elementMatches(s.element, detected.element)) return false;
  }
  if (s.zone && detected.zone) {
    if (!zoneMatches(s.zone, detected.zone)) return false;
  }
  return true;
}

// Per-collision sanction check: returns true only if the collision was
// explicitly ruled intentional via declared_intent.sanctioned_collisions.
//
// NOTE: frequency_lock_map.overlap_intentional is a GEOMETRIC auto-computation
// (true whenever declared ranges overlap), NOT an artist ruling. It must NOT be
// treated as a sanction source — doing so auto-exempts most collisions on most
// tracks, making the corrective layer a no-op. Only sanctioned_collisions
// entries (explicit per-collision artist rulings) are legitimate exemptions.
export function isSanctionedCollision(sanctionedList, detected) {
  if (!Array.isArray(sanctionedList) || sanctionedList.length === 0) return false;
  return sanctionedList.some(s => sanctionEntryMatches(s, detected));
}

// Stateful checker that tracks which sanctioned entries matched at least one
// collision across a full run. Used to surface "dead" sanctions that never
// fired — strict matching is only safe when mismatches are visible.
function createSanctionChecker(sanctionedList) {
  const matched = new Set();
  return {
    check(detected) {
      for (let i = 0; i < (sanctionedList || []).length; i++) {
        if (sanctionEntryMatches(sanctionedList[i], detected)) { matched.add(i); return true; }
      }
      return false;
    },
    getUnmatched() {
      return (sanctionedList || []).filter((_, i) => !matched.has(i));
    }
  };
}

// ─── Part 5a — Measured crowd-count per zone per time window ─────────────────

// Elements need a time_series array for per-window analysis. If absent, falls
// back to declared-range static analysis (which Part 4 already does). This
// function only fires when at least one element has a time_series.
export function measuredCrowdCount(spectralElements, lockMap, source = 'local_dsp', inseparablePairs = []) {
  if (!Array.isArray(spectralElements) || spectralElements.length === 0) return [];
  const hasTimeSeries = spectralElements.some(e => Array.isArray(e.time_series) && e.time_series.length > 0);
  if (!hasTimeSeries) return [];

  const reports = [];
  const energyFloor = computeEnergyFloor(spectralElements);

  for (const zone of FREQ_ZONES) {
    const zoneRange = parseZoneRange(zone);
    if (!zoneRange) continue;

    // Which elements' declared range overlaps this zone?
    const zoneElements = spectralElements.filter(e => {
      const r = normalizeRange(e.declared_range || e.hz_range);
      if (!r) return false;
      // Peak-dependent zone attribution: use peak-narrowed range only when
      // SpecNo-verified. Without trusted peaks, fall back to declared range
      // (rough but honest — timing still comes from time_series below).
      const effective = source === 'specno' ? computeEffectiveRange(r, e.measured_peak_hz) : r;
      return overlaps(effective, zoneRange);
    });
    if (zoneElements.length < CROWD_COUNT_WARN) continue;

    // Find peaks for each element to normalise active threshold
    const peaks = zoneElements.map(e => Math.max(...(e.time_series || [0]), 0));
    const numWindows = Math.min(...zoneElements.map(e => (e.time_series || []).length).filter(n => n > 0));
    if (!isFinite(numWindows) || numWindows === 0) continue;

    // Per-window: count elements with significant energy
    let crowdStart = null;
    let crowdElements = [];
    const timestampedCrowds = [];

    // Measure intro density: average active element count during the first
    // SPARSE_INTRO_THRESHOLD_SEC of the track. Determines whether "sparse intro"
    // is a valid prescription or redundant noise — measured from energy data,
    // not inferred from when the first crowd window happens to start.
    const introWindowLimit = Math.floor(SPARSE_INTRO_THRESHOLD_SEC / WINDOW_SECONDS);
    let introActiveSum = 0;
    let introWindowCount = 0;

    for (let t = 0; t < numWindows; t++) {
      const active = zoneElements.filter((e, i) => {
        const ts = e.time_series || [];
        // Dual gate: peak-relative OR data-derived absolute floor.
        // Relative catches dynamic elements at loud moments; floor catches
        // quiet-constant maskers that never reach 70% of their own peak.
        return (peaks[i] > 0 && ts[t] >= peaks[i] * ENERGY_THRESHOLD) || ts[t] >= energyFloor;
      });
      if (t < introWindowLimit) {
        introActiveSum += active.length;
        introWindowCount++;
      }
      // SEPARABILITY: correlated elements (r >= 0.9) are one blob measured
      // through overlapping filters — five "elements" that are really two
      // sources count as TWO, not five. Mud requires 5 distinct groups.
      const distinctCount = distinctGroupCount(active.map(e => e.element), inseparablePairs);
      if (distinctCount >= CROWD_COUNT_MUD) {
        if (crowdStart === null) { crowdStart = t; crowdElements = active.map(e => e.element); }
      } else {
        if (crowdStart !== null) {
          // Sustain floor: only count sustained co-occupancy, not transient
          // downbeat co-peaks. A band playing together in time produces
          // scattered single-window hits — that's groove, not mud.
          const sustainedWindows = t - crowdStart;
          if (sustainedWindows >= MIN_SUSTAIN_WINDOWS) {
            timestampedCrowds.push({
              start: formatTime(crowdStart * WINDOW_SECONDS),
              end: formatTime(t * WINDOW_SECONDS),
              count: crowdElements.length,
              elements: crowdElements,
              sustained_windows: sustainedWindows,
            });
          }
          crowdStart = null; crowdElements = [];
        }
      }
    }
    if (crowdStart !== null) {
      const sustainedWindows = numWindows - crowdStart;
      if (sustainedWindows >= MIN_SUSTAIN_WINDOWS) {
        timestampedCrowds.push({
          start: formatTime(crowdStart * WINDOW_SECONDS),
          end: formatTime(numWindows * WINDOW_SECONDS),
          count: crowdElements.length,
          elements: crowdElements,
          sustained_windows: sustainedWindows,
        });
      }
    }

    const introAvgActive = introWindowCount > 0 ? introActiveSum / introWindowCount : 0;
    const introMeasuredSparse = introAvgActive < CROWD_COUNT_WARN;

    if (timestampedCrowds.length > 0) {
      reports.push({ zone: zone.name, range: zone.range, crowdWindows: timestampedCrowds, trackDuration: numWindows * WINDOW_SECONDS, introMeasuredSparse });
    }
  }

  return reports;
}

// ─── Part 5b — Chair-escape detection (declared-vs-measured drift) ────────────

// Flag when an element's measured_peak_hz falls OUTSIDE its declared_range —
// meaning it escaped into a neighbour's zone.
//
// KNOWN LIMITATION: This only catches peak RELOCATION, not energy SPILLOVER.
// A guitar chug with peak at 400Hz (within its 200-800Hz declared range) but
// significant energy bleeding down to 80Hz (808 territory) passes clean.
// Fixing this requires the DSP ingest layer to capture per-band energy profiles
// per element, not just a single measured_peak_hz scalar. See HISTORY_2026-07-12.md.
export function detectChairEscapes(spectralElements, lockMap, source = 'local_dsp', inseparablePairs = []) {
  if (!Array.isArray(spectralElements) || spectralElements.length === 0) return [];
  // Peak-dependent: chair escape detection requires trusted per-element peaks.
  // DSP peaks collapse across shared-band elements, producing false escapes.
  if (source !== 'specno') return [];
  const escapes = [];

  // MARGINAL-PEAK TOLERANCE: measured peaks that fall just outside the declared
  // range boundary by a small margin are likely measurement precision artifacts,
  // not real zone escapes. Tolerance = 5% of the declared range width (min 5Hz),
  // symmetric on both bounds. A real escape (e.g. bass peaking at 2000Hz against
  // a [60, 250] declared range) is still caught; a 2Hz boundary marginal is not.
  // NOTE: This was added based on a diagnosis that turned out to be wrong — the
  // test record had no chair escapes at all. The tolerance is retained as a
  // sensible guard rail but is NOT the cause of any known P6 regression.
  const CHAIR_ESCAPE_TOLERANCE_FRAC = 0.05;

  for (const el of spectralElements) {
    const declared = normalizeRange(el.declared_range || el.hz_range);
    const measured = el.measured_peak_hz;
    if (!declared || typeof measured !== 'number') continue;
    const [lo, hi] = declared;
    if (measured >= lo && measured <= hi) continue; // within lock ✓

    // Marginal peak: within tolerance of the boundary → not a real escape
    const rangeWidth = hi - lo;
    const tolerance = Math.max(rangeWidth * CHAIR_ESCAPE_TOLERANCE_FRAC, 5); // min 5Hz
    if (measured >= lo - tolerance && measured <= hi + tolerance) continue;

    // Find which zone the element escaped into
    const escapedInto = FREQ_ZONES.find(z => {
      const zr = parseZoneRange(z);
      return zr && measured >= zr[0] && measured < zr[1];
    });

    // Find which declared element "owns" that zone (the victim)
    const victimZoneRange = escapedInto ? parseZoneRange(escapedInto) : null;
    const victim = lockMap?.find(m => {
      if (m.element === el.element) return false;
      const r = m.hz_range;
      return Array.isArray(r) && victimZoneRange && overlaps(r, victimZoneRange);
    });

    // SEPARABILITY: when the escapee is inseparable (r >= 0.9) from the
    // element that owns the escaped-into zone, the "escape" is the same
    // energy blob measured through an overlapping filter — not a real
    // chair escape. Suppressed between inseparable pairs.
    if (victim && isInseparable(inseparablePairs, el.element, victim.element)) continue;

    // Check if a behaviour rule applies (e.g. "808 owns its low-end range alone")
    const ruleHit = ELEMENT_BEHAVIOR_RULES.find(r =>
      r.match.some(kw => (el.element || '').toLowerCase().includes(kw))
    );

    escapes.push({
      element: el.element,
      declared_range: declared,
      measured_peak_hz: measured,
      escaped_into_zone: escapedInto?.name || 'unknown',
      victim_element: victim?.element || null,
      behavior_rule: ruleHit?.rule || null,
    });
  }

  return escapes;
}

// ─── Part 5c — Vocal-burial confirmation ─────────────────────────────────────

// During vocal-active windows, sum non-vocal energy inside the vocal's declared core
// zone. Returns { confirmed, dominant_masker, timestamps, ratio } or null.
export function detectVocalBurial(spectralElements, source = 'local_dsp', inseparablePairs = []) {
  if (!Array.isArray(spectralElements) || spectralElements.length === 0) return null;
  const vocalEl = spectralElements.find(e => isVocalElement(e.element));
  if (!vocalEl || !Array.isArray(vocalEl.time_series)) return null;

  const vocalRange = normalizeRange(vocalEl.declared_range || vocalEl.hz_range);
  if (!vocalRange) return null;
  const vocalPeak = Math.max(...vocalEl.time_series, 0);
  if (vocalPeak === 0) return null;

  // Masker filter: narrow MASKER ranges to their peak-centered window (prevents
  // a snare peaking at 1570Hz from counting as a masker in the Bass zone just
  // because its declared range 150–3000Hz technically overlaps the vocal range).
  // The VOCAL's full declared range is used as-is — narrowing it to [peak/2,
  // peak*2] would exclude 2–5kHz maskers, which is the consonant-clarity zone
  // where perceived burial often actually lives.
  const maskers = spectralElements.filter(e => {
    if (isVocalElement(e.element)) return false;
    // SEPARABILITY: a masker whose series correlates with the vocal at
    // r >= 0.9 is the vocal's own energy measured through an overlapping
    // filter — it cannot bury the vocal. Suppressed between inseparable pairs.
    if (isInseparable(inseparablePairs, e.element, vocalEl.element)) return false;
    const r = normalizeRange(e.declared_range || e.hz_range);
    if (!r) return false;
    // Peak-dependent masker filtering: use peak-narrowed range only when
    // SpecNo-verified. Without trusted peaks, use declared range (rough but
    // honest — burial timing still comes from time_series below).
    const maskerEffective = source === 'specno' ? computeEffectiveRange(r, e.measured_peak_hz) : r;
    return overlaps(maskerEffective, vocalRange) && Array.isArray(e.time_series);
  });
  if (maskers.length === 0) return null;

  const numWindows = Math.min(vocalEl.time_series.length, ...maskers.map(m => m.time_series.length));
  let burialWindows = [];
  let maskerEnergyTotals = maskers.map(() => 0);
  let totalMaskerRatio = 0;

  // Sustain floor — same lesson as the crowd counter: transient downbeat
  // co-peaks (2 windows = 0.5s) are groove, not burial. Only sustained
  // masker dominance counts. Mirrors MIN_SUSTAIN_WINDOWS so both detectors
  // share the same transient-vs-sustained discipline.
  let runStart = null;
  let runMaskerTotals = maskers.map(() => 0);
  let runRatioSum = 0;

  for (let t = 0; t < numWindows; t++) {
    // Vocal gate: relative threshold only (30% of vocal peak). No data-derived
    // floor — a floor from [vocal, ...maskers] can sit above a quiet vocal's
    // entire range, making burial undetectable on exactly the quiet-vocal
    // tracks this check exists for. The floor stays only in measuredCrowdCount
    // where the quiet-constant-masker problem actually lives.
    const vocalActive = vocalEl.time_series[t] >= vocalPeak * VOCAL_ACTIVE_THRESHOLD;
    const maskerSum = maskers.reduce((sum, m, i) => sum + (m.time_series[t] || 0), 0);
    const vocalEnergy = vocalEl.time_series[t];
    const buried = vocalActive && maskerSum > vocalEnergy * 1.5;

    if (buried) {
      if (runStart === null) { runStart = t; runRatioSum = 0; runMaskerTotals = maskers.map(() => 0); }
      runRatioSum += maskerSum / vocalEnergy;
      maskers.forEach((_, i) => { runMaskerTotals[i] += maskers[i].time_series[t] || 0; });
    } else {
      if (runStart !== null) {
        const sustained = t - runStart;
        if (sustained >= MIN_SUSTAIN_WINDOWS) {
          for (let w = runStart; w < t; w++) burialWindows.push(formatTime(w * WINDOW_SECONDS));
          totalMaskerRatio += runRatioSum;
          maskers.forEach((_, i) => { maskerEnergyTotals[i] += runMaskerTotals[i]; });
        }
        runStart = null;
      }
    }
  }
  // Flush trailing run
  if (runStart !== null) {
    const sustained = numWindows - runStart;
    if (sustained >= MIN_SUSTAIN_WINDOWS) {
      for (let w = runStart; w < numWindows; w++) burialWindows.push(formatTime(w * WINDOW_SECONDS));
      totalMaskerRatio += runRatioSum;
      maskers.forEach((_, i) => { maskerEnergyTotals[i] += runMaskerTotals[i]; });
    }
  }

  if (burialWindows.length === 0) return null;

  const maxIdx = maskerEnergyTotals.indexOf(Math.max(...maskerEnergyTotals));
  const dominantMasker = maskers[maxIdx]?.element || null;

  return {
    confirmed: true,
    vocal_element: vocalEl.element,
    dominant_masker: dominantMasker,
    masker_family: maskers[maxIdx] ? classifyMaskerFamily(maskers[maxIdx].element) : null,
    burial_window_count: burialWindows.length,
    avg_masker_ratio: totalMaskerRatio / burialWindows.length,
    sample_timestamps: burialWindows.slice(0, 3),
  };
}

function classifyMaskerFamily(name) {
  const n = (name || '').toLowerCase();
  if (/pad|synth_pad|warm_pad/.test(n)) return 'pad';
  if (/synth|mid.synth|lead/.test(n)) return 'mid_synth';
  if (/chug|guitar/.test(n)) return 'guitar_chug';
  if (/808|sub_bass|bass/.test(n)) return 'bass';
  if (/hat|cymbal|hi.hat/.test(n)) return 'hi_hat';
  return 'unknown';
}

// ─── Part 5 — Combined runner ─────────────────────────────────────────────────

export function runSpectralCollisionVerification(analysisData) {
  const elements = analysisData?.spectral_analysis?.elements || [];
  const lockMap = analysisData?.declared_intent?.lock_map || analysisData?.lock_map || [];
  const isIntentional = !!(analysisData?.declared_intent?.deviation_is_intentional);
  const source = analysisData?.spectral_analysis?.source || 'local_dsp';
  // SEPARABILITY: the stored pairs from the producer's measurement (Spec-Sight
  // Lab export, native scan, or DSP ingest) — used verbatim, never recomputed.
  const inseparablePairs = Array.isArray(analysisData?.spectral_analysis?.inseparable_pairs)
    ? analysisData.spectral_analysis.inseparable_pairs
    : [];

  const crowdReports = measuredCrowdCount(elements, lockMap, source, inseparablePairs);
  const chairEscapes = detectChairEscapes(elements, lockMap, source, inseparablePairs);
  const vocalBurial = detectVocalBurial(elements, source, inseparablePairs);

  return { crowdReports, chairEscapes, vocalBurial, isIntentional, hasSpectralData: elements.length > 0 };
}

// Flattens the verification result into a uniform list of detected collisions
// for UI display and sanctioning. Each item carries a sanctionEntry that can be
// written directly to declared_intent.sanctioned_collisions when the artist
// rules it intentional.
export function getDetectedCollisions(verificationResult) {
  if (!verificationResult) return [];
  const { crowdReports, chairEscapes, vocalBurial } = verificationResult;
  const collisions = [];

  if (vocalBurial?.confirmed) {
    collisions.push({
      id: `vocal_burial:${vocalBurial.dominant_masker || ''}`,
      collision_type: 'vocal_burial',
      element: vocalBurial.dominant_masker || null,
      zone: null,
      label: 'Vocal Burial',
      detail: `${vocalBurial.dominant_masker || 'competing elements'} exceeded ${vocalBurial.vocal_element} by ${(vocalBurial.avg_masker_ratio || 0).toFixed(1)}× across ${vocalBurial.burial_window_count} windows`,
      sanctionEntry: { collision_type: 'vocal_burial', element: vocalBurial.dominant_masker || undefined },
    });
  }

  for (const escape of chairEscapes) {
    collisions.push({
      id: `chair_escape:${escape.element}:${escape.escaped_into_zone}`,
      collision_type: 'chair_escape',
      element: escape.element,
      zone: escape.escaped_into_zone,
      label: 'Chair Escape',
      detail: `${escape.element} peaked at ${escape.measured_peak_hz}Hz — escaped into ${escape.escaped_into_zone} (declared ${escape.declared_range[0]}–${escape.declared_range[1]}Hz)`,
      sanctionEntry: { collision_type: 'chair_escape', element: escape.element, zone: escape.escaped_into_zone },
    });
  }

  for (const report of crowdReports) {
    const elements = report.crowdWindows[0]?.elements || [];
    collisions.push({
      id: `zone_crowding:${report.zone}`,
      collision_type: 'zone_crowding',
      element: null,
      zone: report.zone,
      label: 'Zone Crowding',
      detail: `${report.zone} (${report.range}) — ${report.crowdWindows.length} crowded windows: ${elements.join(', ')}`,
      sanctionEntry: { collision_type: 'zone_crowding', zone: report.zone },
    });
  }

  return collisions;
}

// ─── Part 6 — Evidence-Based Corrective Prompt Generation ───────────────────

// Collision-type → corrective phrase mapping (6a).
// Returns phrases sorted by priority: vocal burial > chair escape > crowding (6b).
export function buildCorrectivePhrasesFromCollisions(verificationResult, declaredIntent) {
  if (!verificationResult) return { phrases: [], excludeTerms: [], unmatchedSanctions: [] };

  const { crowdReports, chairEscapes, vocalBurial } = verificationResult;
  const phrases = [];
  const excludeTerms = [];
  const seen = new Set();

  const hasMudPreserve = (declaredIntent?.texture_tags || []).some(t =>
    t.toLowerCase().includes('mud') || t.toLowerCase().includes('preserve')
  ) || (declaredIntent?.style_spec || '').toLowerCase().includes('mud_zone_preserve');

  const sanctioned = declaredIntent?.sanctioned_collisions || [];
  const sanctionChecker = createSanctionChecker(sanctioned);

  const addPhrase = (p) => { if (p && !seen.has(p)) { seen.add(p); phrases.push(p); } };

  // Priority 1 — vocal burial (6b: worst measured problem goes first)
  if (vocalBurial?.confirmed && !sanctionChecker.check({
    collision_type: 'vocal_burial',
    element: vocalBurial.dominant_masker,
    involved_elements: [vocalBurial.vocal_element, vocalBurial.dominant_masker].filter(Boolean)
  })) {
    const family = vocalBurial.masker_family;
    if (family === 'pad') addPhrase('pads kept clear of the vocal range');
    else if (family === 'mid_synth') addPhrase('mid-synth stabs kept out of the vocal core zone');
    else if (family === 'guitar_chug') addPhrase('guitar chugs high-passed and tucked clear of the vocal range');
    else if (family === 'bass') addPhrase('bass given room in low-end, pulled back from vocal mid-range');
    else addPhrase(`${vocalBurial.dominant_masker || 'competing elements'} kept clear of the vocal presence zone`);
    // 6d — evidence-based excludes: only when measured
    excludeTerms.push('muddy', 'cluttered', 'washed-out');
  }

  // Priority 2 — chair escapes (6a: offender named specifically)
  for (const escape of chairEscapes) {
    if (sanctionChecker.check({
      collision_type: 'chair_escape',
      element: escape.element,
      zone: escape.escaped_into_zone,
      involved_elements: [escape.element, escape.victim_element].filter(Boolean)
    })) continue;
    const n = (escape.element || '').toLowerCase();
    if (/chug|guitar/.test(n)) addPhrase('guitar chugs high-passed and tucked clear of the bass pocket');
    else if (/pad|synth_pad/.test(n)) addPhrase('pads kept clear of the lead vocal core range');
    else if (/808|sub_bass/.test(n)) addPhrase('808 given room to breathe, nothing bleeding into the bass pocket');
    else addPhrase(`${escape.element} contained within its declared frequency range`);
  }

  // Priority 3 — zone crowding (6a: constant vs timestamped → carving vs temporal)
  for (const report of crowdReports) {
    const crowdElements = report.crowdWindows[0]?.elements || [];
    if (sanctionChecker.check({
      collision_type: 'zone_crowding',
      zone: report.zone,
      involved_elements: crowdElements
    })) continue;
    if (hasMudPreserve && /low.mid|mud/i.test(report.zone)) continue;

    const totalCrowdSec = report.crowdWindows.reduce((sum, w) => {
      const [sm, ss] = w.start.split(':').map(Number);
      const [em, es] = w.end.split(':').map(Number);
      return sum + ((em * 60 + es) - (sm * 60 + ss));
    }, 0);
    const trackDurSec = report.trackDuration || 0;
    const coverageRatio = trackDurSec > 0 ? totalCrowdSec / trackDurSec : 1;
    const isConstant = coverageRatio >= 0.4;

    if (!isConstant) {
      // Measured intro check: if the intro is genuinely sparse (average active
      // elements below CROWD_COUNT_WARN during the first SPARSE_INTRO_THRESHOLD_SEC),
      // the "sparse intro" prescription is redundant — the track already has one.
      // Instead, prescribe thinning at the specific flagged passages (mid-track
      // temporal crowding needs its own directive, not an intro prescription).
      if (report.introMeasuredSparse) {
        const timestamps = report.crowdWindows.slice(0, 4).map(w => w.start).join(', ');
        addPhrase(`thin the ${report.zone} during passages at ${timestamps} — reduce concurrent elements in those moments`);
      } else {
        addPhrase(`sparse intro arrangement — elements enter progressively after first vocal phrase`);
      }
    } else {
      addPhrase(`${report.zone} carved to separate simultaneous elements — no more than ${CROWD_COUNT_WARN - 1} sources sharing the zone`);
      if (!excludeTerms.includes('cluttered')) excludeTerms.push('cluttered', 'washed-out');
    }
  }

  // Surface sanctioned entries that matched no collision across the whole run.
  // Returned in the result so the enforcement log panel can display them —
  // console.warn is invisible on mobile.
  const unmatchedSanctions = sanctionChecker.getUnmatched();

  return { phrases, excludeTerms, unmatchedSanctions };
}

// 6c — Preserve-first discipline: corrective phrases address failures only.
// Returns a formatted addendum string to inject after the main preserve-first block.
export function buildCorrectivePromptAddendum(verificationResult, declaredIntent) {
  const { phrases, excludeTerms } = buildCorrectivePhrasesFromCollisions(verificationResult, declaredIntent);
  if (phrases.length === 0) return { addendum: '', excludeTerms: [] };

  const addendum = `EVIDENCE-BASED CORRECTIVE DIRECTIVES (Part 6 — measured collisions only):
${phrases.map((p, i) => `${i + 1}. ${p}`).join('\n')}
These address MEASURED failures. Everything that measured clean is protected by the Preserve-First protocol above. Do NOT re-specify clean elements.`;

  return { addendum, excludeTerms };
}