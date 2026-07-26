// Merge SpecNo measured peaks/energies into local DSP autoSample results.
// SpecNo provides real measured_peak_hz / measured_energy / within_lock;
// local DSP time_series is preserved for collision windowing (hybrid mode).
//
// Matching strategy (two tiers):
// 1. Token-based name match (element-level precision) — exact/similar names
// 2. Range-overlap fallback (band-level precision) — bridges the gap between
//    SpecNo's generic band taxonomy (sub_bass/bass/mid/…) and the lock_map's
//    instrument-named elements (kick_808/kalimba/…). Multiple instruments
//    spanning the same band get the same peak — a real ceiling on precision,
//    but it stops the identical-peak-across-four-elements collapse bug.
export function mergeSpecnoPeaks(autoSampleResults, specnoElements) {
  if (!Array.isArray(specnoElements) || specnoElements.length === 0) return autoSampleResults;
  const toks = (name) => (name || '').toLowerCase().split(/[_\s-]+/).filter(Boolean);
  const nameMatch = (a, b) => {
    const at = toks(a), bt = toks(b);
    if (at.length === 0 || bt.length === 0) return false;
    const [shorter, longer] = at.length <= bt.length ? [at, bt] : [bt, at];
    return shorter.every(t => longer.includes(t));
  };
  const range = (r) => {
    if (Array.isArray(r) && r.length >= 2) return [r[0], r[1]];
    if (typeof r === 'string') {
      const nums = r.match(/\d+(?:\.\d+)?/g);
      if (nums && nums.length >= 2) return [parseFloat(nums[0]), parseFloat(nums[1])];
    }
    return null;
  };
  const overlapWidth = (a, b) => {
    const ra = range(a), rb = range(b);
    if (!ra || !rb) return 0;
    return Math.max(0, Math.min(ra[1], rb[1]) - Math.max(ra[0], rb[0]));
  };
  return autoSampleResults.map(r => {
    // 1. Token-based name match (element-level precision)
    const byName = specnoElements.find(s => nameMatch(s.element, r.element));
    if (byName) {
      return {
        ...r,
        measured_peak_hz: byName.measured_peak_hz,
        measured_energy: byName.measured_energy,
        within_lock: byName.within_lock,
        specno_override: true,
        peak_precision: 'element-level',
      };
    }
    // 2. Range-overlap fallback (band-level precision)
    let bestBand = null;
    let bestOverlap = 0;
    for (const s of specnoElements) {
      const ow = overlapWidth(r.hz_range || r.declared_range, s.declared_range);
      if (ow > bestOverlap) { bestOverlap = ow; bestBand = s; }
    }
    if (bestBand && bestOverlap > 0) {
      return {
        ...r,
        measured_peak_hz: bestBand.measured_peak_hz,
        measured_energy: bestBand.measured_energy,
        within_lock: bestBand.within_lock,
        specno_override: true,
        peak_precision: 'band-level',
        specno_band: bestBand.element,
      };
    }
    return r;
  });
}