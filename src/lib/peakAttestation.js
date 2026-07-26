// Peak Attestation — promotion eligibility from PROVISIONAL → CONFIRMED.
//
// Design principle: variance is the real gate, sample count is just the floor.
// A peak is only promoted to CONFIRMED when it has shown a STABLE measurement
// across multiple independent tracks — not just "we looked N times."
//
// Rules:
//   - Minimum 5 samples before variance is even checked (coincidence floor).
//     Two tracks agreeing could be coincidence, especially across wildly
//     different genres/personas (Tom's mumble-rap kalimba vs ABIDAP's kalimba
//     have no reason to share a peak). 5 is the floor before variance matters.
//
//   - Peak stddev must be < 15% of the band width (stability gate).
//     If 5+ samples but noisy/spread out → stays PROVISIONAL indefinitely,
//     never promotes, because that instrument's real peak apparently moves
//     between tracks (a kalimba part written differently in each song could
//     legitimately peak differently). That's honest — band-level is labeled
//     imprecise, so you know to double-check it.
//
//   - A wrongly-promoted element-level range looks authoritative and would
//     silently override real SpecNo data with a bad guess — the same failure
//     mode as the local_dsp collapse bug. Confident-sounding data that isn't
//     earned is worse than honestly-labeled imprecise data.
//
// This mirrors the per-track attestation log's own logic (freqData.jsx):
// CONFIRMED there requires a genuine steady emergence slope (deltaDb, pattern:
// 'emerges', windowCount), not just "we measured it." A cross-track profile
// needs the same kind of real signal, not just a sample count.

const MIN_SAMPLES = 5;
const MAX_STDDEV_RATIO = 0.15; // stddev / bandWidth

/**
 * Check whether a set of cross-track peak measurements qualifies for
 * promotion from PROVISIONAL (band-level) to CONFIRMED (element-level).
 *
 * @param {Array<{ track_id: string, measured_peak_hz: number, hz_range?: number[] }>} measurements
 *   Peak measurements for a single element across multiple tracks.
 * @returns {{
 *   status: 'CONFIRMED' | 'PROVISIONAL',
 *   eligible: boolean,
 *   reason: string,
 *   stats: { count: number, minSamples: number, mean?: number, stddev?: number, bandWidth?: number, stddevRatio?: number, maxStddevRatio: number }
 * }}
 */
export function checkPromotionEligibility(measurements) {
  const peaks = (measurements || [])
    .filter(m => typeof m?.measured_peak_hz === 'number' && m.measured_peak_hz > 0)
    .map(m => m.measured_peak_hz);
  const count = peaks.length;

  // Use the first measurement with a valid hz_range as the band reference.
  const bandRef = (measurements || []).find(
    m => Array.isArray(m?.hz_range) && m.hz_range.length >= 2
  );
  const band = bandRef?.hz_range;
  const bandWidth = band ? Math.abs(band[1] - band[0]) : 0;

  // Gate 1: coincidence floor — don't even check variance until 5+ samples.
  if (count < MIN_SAMPLES) {
    return {
      status: 'PROVISIONAL',
      eligible: false,
      reason: `insufficient_samples (${count}/${MIN_SAMPLES})`,
      stats: { count, minSamples: MIN_SAMPLES, maxStddevRatio: MAX_STDDEV_RATIO },
    };
  }

  // Gate 2: stability — stddev must be < 15% of the band width.
  const mean = peaks.reduce((a, b) => a + b, 0) / count;
  const variance = peaks.reduce((a, b) => a + (b - mean) ** 2, 0) / count;
  const stddev = Math.sqrt(variance);
  const stddevRatio = bandWidth > 0 ? stddev / bandWidth : Infinity;

  if (stddevRatio >= MAX_STDDEV_RATIO) {
    return {
      status: 'PROVISIONAL',
      eligible: false,
      reason: `variance_too_high (stddev ${stddev.toFixed(1)}Hz = ${(stddevRatio * 100).toFixed(1)}% of ${bandWidth.toFixed(0)}Hz band)`,
      stats: {
        count, mean, stddev, bandWidth, stddevRatio,
        minSamples: MIN_SAMPLES, maxStddevRatio: MAX_STDDEV_RATIO,
      },
    };
  }

  // Promoted: stable peak across 5+ independent tracks.
  return {
    status: 'CONFIRMED',
    eligible: true,
    reason: `stable_peak (stddev ${stddev.toFixed(1)}Hz = ${(stddevRatio * 100).toFixed(1)}% of ${bandWidth.toFixed(0)}Hz band across ${count} tracks)`,
    stats: {
      count, mean, stddev, bandWidth, stddevRatio,
      minSamples: MIN_SAMPLES, maxStddevRatio: MAX_STDDEV_RATIO,
    },
  };
}

/**
 * Collect per-element peak measurements from a set of Analysis records
 * that carry SpecNo-verified spectral data, then check promotion eligibility
 * for each element.
 *
 * CRITICAL FILTER: only element-level (token-matched) observations count toward
 * an element's own promotion history. Band-level borrows (peak_precision ===
 * 'band-level') are excluded — a kalimba that borrowed the "mid" band's peak
 * is NOT a kalimba observation, and logging it would let band-level guesses
 * eventually promote themselves to false confidence, the exact trap the
 * variance gate was built to prevent.
 *
 * @param {Array<object>} specnoAnalyses — Analysis records with spectral_analysis.source === 'specno'
 * @returns {Record<string, { status, eligible, reason, stats }>} per-element eligibility
 */
// Canonicalize element names before grouping so "Kalimba", "kalimba_pulse",
// "KALIMBA" don't get split into separate profiles. Lowercase + trim keeps
// the name structure intact while normalizing case.
function canonicalize(name) {
  return (name || '').toLowerCase().trim();
}

export function evaluateElementPromotions(specnoAnalyses) {
  const byElement = {};
  for (const analysis of specnoAnalyses || []) {
    const elements = analysis?.spectral_analysis?.elements;
    if (!Array.isArray(elements)) continue;
    for (const el of elements) {
      if (!el?.element || typeof el.measured_peak_hz !== 'number') continue;
      // Only element-level observations count — band-level borrows are excluded.
      if (el.peak_precision !== 'element-level') continue;
      const key = canonicalize(el.element);
      if (!byElement[key]) byElement[key] = [];
      byElement[key].push({
        track_id: analysis.track_name || analysis.id,
        measured_peak_hz: el.measured_peak_hz,
        hz_range: el.declared_range || el.hz_range,
      });
    }
  }
  const result = {};
  for (const [element, measurements] of Object.entries(byElement)) {
    result[element] = checkPromotionEligibility(measurements);
  }
  return result;
}