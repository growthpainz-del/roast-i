// Engine energy scale — Spec-Sight Lab SERVER scans (engine_version starting
// 'specno-2026-09-26') report element/zone energies on a hotter scale than
// the browser engines: measured values run +0.11 to +0.33 above what the
// in-browser Spec-Sight engine reads on the same audio. Absolute energy
// thresholds in this app were calibrated against the browser scale, so a
// raw server value compared against them drifts the verdict.
//
// Policy (2026-09-26):
//  - RELATIVE gates (share-of-mix, % of own peak, ratios) use raw values —
//    both sides of the comparison share the scale.
//  - ABSOLUTE gates normalize the server energy to approximate browser
//    scale first (subtract the band midpoint, clamped at 0), keeping the
//    worst-case residual error at ±0.11 instead of the full band.
//  - RANGE CALIBRATION (proposed_range / calibrated / pocket ratification)
//    never uses server-scan measured peaks at all — the Spec-Sight Lab app
//    has no clean-window peak pass yet, so server scans feed energies and
//    inseparable pairs ONLY.

export const HOT_SERVER_ENGINE_PREFIX = 'specno-2026-09-26';
export const HOT_SERVER_OFFSET = { min: 0.11, max: 0.33, mid: 0.22 };

export function isHotServerEngine(engineVersion) {
  return typeof engineVersion === 'string' && engineVersion.startsWith(HOT_SERVER_ENGINE_PREFIX);
}

// Approximate browser-scale value for a server-scan energy. Raw pass-through
// for browser engines (in-browser Spec-Sight scans, local DSP).
export function normalizeEnergy(energy, engineVersion) {
  const e = Number(energy);
  if (!Number.isFinite(e)) return e;
  if (!isHotServerEngine(engineVersion)) return e;
  return Math.max(0, e - HOT_SERVER_OFFSET.mid);
}

// Engine-aware absolute threshold — the adjusted bar itself (for display /
// threshold messages). Raw pass-through for browser engines.
export function engineAwareThreshold(threshold, engineVersion) {
  const t = Number(threshold);
  if (!Number.isFinite(t)) return t;
  if (!isHotServerEngine(engineVersion)) return t;
  return t + HOT_SERVER_OFFSET.mid;
}