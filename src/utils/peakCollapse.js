// ─── PEAK COLLAPSE DETECTOR ──────────────────────────────────────────────────
//
// Detects the "identical-peak-across-unrelated-elements" collapse signature:
// a single peak (and often identical energy) copied onto multiple elements
// whose declared ranges don't all contain that peak. This is a measurement
// artifact (a shared / global peak read instead of a band-isolated one) —
// NOT a real frequency clash.
//
// Tell-tale signature: a band element reports a peak OUTSIDE its own declared
// range (e.g. `bass` [60–250Hz] reporting 46Hz, `mid` [800–2000Hz] reporting
// 519Hz, `hi_mid` [2000–5000Hz] reporting 985Hz). If a peak lands outside the
// band it was supposed to be measured within, the band isolation failed and
// the peak was assigned globally — so every element sharing that peak is
// collapse-suspect.
//
// Consumers (SuggestionEngine's DUPLICATE_PEAK_GUARD) exclude collapse-suspect
// elements: a fix suggested for a collapsed peak is a fix for an artifact,
// not a real frequency fight. This OVERRIDES specno's canary-mode trust — the
// collapse bug defeats it (a specno-tagged file can still carry a shared peak
// read).

// Tag every element with a computed `shared_peak_warning`. Preserves an
// already-set flag; sets it true for collapse-suspect elements; leaves it
// false for genuinely independent measurements.
export function tagPeakCollapse(elements) {
  if (!Array.isArray(elements)) return [];
  const withMeta = elements.map(el => {
    const range = Array.isArray(el.declared_range) ? el.declared_range : null;
    const peak = typeof el.measured_peak_hz === 'number' ? el.measured_peak_hz : null;
    const outside = range && peak !== null
      ? (peak < range[0] || peak > range[1])
      : false;
    return { el, peak, outside };
  });

  // Group elements by shared peak value.
  const groups = {};
  for (const x of withMeta) {
    if (x.peak === null) continue;
    (groups[x.peak] = groups[x.peak] || []).push(x);
  }

  const suspect = new Set();
  for (const peak of Object.keys(groups)) {
    const grp = groups[peak];
    if (grp.length < 2) continue;

    // Any element whose peak falls outside its own declared range = the peak
    // was read globally. Flag the entire shared-peak group.
    if (grp.some(x => x.outside)) {
      for (const x of grp) suspect.add(x.el.element);
      continue;
    }

    // No outside-range peak, but 3+ elements sharing identical energy too =
    // a copied measurement (no real band-isolated read would match energy
    // across 3+ unrelated elements).
    if (grp.length >= 3) {
      const energies = grp.map(x => x.el.measured_energy).filter(e => typeof e === 'number');
      if (energies.length >= 2 && new Set(energies).size === 1) {
        for (const x of grp) suspect.add(x.el.element);
      }
    }
  }

  return elements.map(el => ({
    ...el,
    shared_peak_warning: suspect.has(el.element) ? true : (el.shared_peak_warning || false),
  }));
}