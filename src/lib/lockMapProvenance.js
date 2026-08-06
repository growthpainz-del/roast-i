// Lock-map provenance + shift-delta computed views.
//
// Two problems this module solves (from the 2026-08-05 corpus audit):
//  1. lock_map bleed — a new track's intent inherits the PREVIOUS track's
//     derived element set because the wizard never clears lock_map on track
//     switch. A spec_fingerprint hash catches this at roast time: the map was
//     derived from style_spec A, but the intent being scored has style_spec B.
//  2. shift-delta learnability — the audit found "no controlled pairs" only
//     because it looked for remix chains. Consecutive renders inside a session
//     ARE the pairs. shift-delta (render N vs render N-1, per element) is a
//     COMPUTED view over stored snapshots — never persisted, so diff-logic
//     improvements apply retroactively to history.

// --- spec fingerprint ---------------------------------------------------------

// djb2 string hash — fast, deterministic, no crypto needed. Returns a hex-ish
// string so it survives JSON serialization without float-precision drift.
function djb2(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) + str.charCodeAt(i);
    h = h & 0xffffffff;
  }
  return (h >>> 0).toString(16);
}

// Normalize a style_spec string into a stable token sequence for hashing.
// Lowercases, strips bracket tags, collapses whitespace, splits on commas.
// Bracket tags ([end], [Verse]) are Suno control tokens, not spectral content —
// including them would change the fingerprint without changing the element set.
function normalizeSpecTokens(styleSpec) {
  if (!styleSpec || typeof styleSpec !== 'string') return '';
  return styleSpec
    .replace(/\[[^\]]*\]/g, ' ')   // strip Suno control tags
    .toLowerCase()
    .split(/[,\n]/)
    .map(t => t.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .join('|');
}

// Hash a style_spec. Two intents with the same normalized token set share a
// fingerprint — their lock_maps are comparable (family renders). A changed
// fingerprint means the map is stale and must be re-derived or flagged.
export function computeSpecFingerprint(styleSpec) {
  const tokens = normalizeSpecTokens(styleSpec);
  if (!tokens) return '';
  return djb2(tokens);
}

// Build a provenance stamp for a freshly-locked intent. source:
//   'derived'  — the lock_map was built from THIS intent's style_spec (wizard
//                lock, canonical lock).
//   'inherited'— the map was carried over from a prior intent (version bump that
//                didn't re-derive). The fingerprint still reflects the source
//                intent's style_spec so a later mismatch is detectable.
//   'none'     — legacy record, no provenance stamped.
export function buildLockMapProvenance(intent, sourceIntentId, source = 'derived') {
  const styleSpec = intent?.style_spec || '';
  return {
    source_intent_id: sourceIntentId || null,
    spec_fingerprint: computeSpecFingerprint(styleSpec),
    derived_at: new Date().toISOString(),
    source,
  };
}

// Verify a lock_map against the intent being scored. Returns:
//   { match, expected_fingerprint, actual_fingerprint, stale, reason }
// match=true  → reuse the map (family renders stay comparable).
// match=false → the map was derived from a different style_spec. Flag the
//               record; do NOT silently substitute a map (the audit's rule).
export function verifyLockMapProvenance(intent) {
  const provenance = intent?.lock_map_provenance;
  const actualFingerprint = computeSpecFingerprint(intent?.style_spec);
  // Legacy record with no provenance stamp — can't verify, treat as unverified
  // (NOT a match). The corpus audit excludes unverified records from learning.
  if (!provenance || !provenance.spec_fingerprint) {
    return {
      match: false,
      unverified: true,
      expected_fingerprint: null,
      actual_fingerprint: actualFingerprint,
      stale: false,
      reason: 'no_provenance_stamp',
    };
  }
  const expectedFingerprint = provenance.spec_fingerprint;
  const match = expectedFingerprint === actualFingerprint;
  return {
    match,
    unverified: false,
    expected_fingerprint: expectedFingerprint,
    actual_fingerprint: actualFingerprint,
    stale: !match,
    reason: match ? 'fingerprint_match' : 'fingerprint_mismatch_stale_lock_map',
  };
}

// --- shift-delta computed view ----------------------------------------------

// Diff two Analysis records (render N-1 → render N) to surface the per-element
// motion between consecutive renders. This is the learning pair the audit
// reframed: within a session, consecutive renders ARE the controlled pairs.
// Pure function over stored snapshots — never persisted, so diff-logic
// improvements apply retroactively.
//
// Returns:
//   { spec_diff: { added, removed, stable },
//     element_shifts: [{ element, prev_peak_hz, curr_peak_hz, peak_delta_hz,
//                        prev_energy, curr_energy, energy_delta,
//                        prev_within_lock, curr_within_lock, lock_changed }],
//     net_motion, render_gap_sec }
export function computeShiftDelta(prevAnalysis, currAnalysis) {
  if (!prevAnalysis || !currAnalysis) return null;

  // --- spec diff (token-level) ---
  const prevTokens = new Set(normalizeSpecTokens(prevAnalysis?.declared_intent?.style_spec).split('|').filter(Boolean));
  const currTokens = new Set(normalizeSpecTokens(currAnalysis?.declared_intent?.style_spec).split('|').filter(Boolean));
  const added = [...currTokens].filter(t => !prevTokens.has(t));
  const removed = [...prevTokens].filter(t => !currTokens.has(t));
  const stable = [...currTokens].filter(t => prevTokens.has(t));

  // --- per-element shifts ---
  const prevEls = indexElementsByKey(prevAnalysis?.spectral_analysis?.elements, 'element');
  const currEls = indexElementsByKey(currAnalysis?.spectral_analysis?.elements, 'element');
  const allElements = new Set([...prevEls.keys(), ...currEls.keys()]);
  const elementShifts = [];
  for (const el of allElements) {
    const p = prevEls.get(el);
    const c = currEls.get(el);
    const prevPeak = p?.measured_peak_hz ?? null;
    const currPeak = c?.measured_peak_hz ?? null;
    const prevEnergy = typeof p?.measured_energy === 'number' ? p.measured_energy : null;
    const currEnergy = typeof c?.measured_energy === 'number' ? c.measured_energy : null;
    elementShifts.push({
      element: el,
      prev_peak_hz: prevPeak,
      curr_peak_hz: currPeak,
      peak_delta_hz: (prevPeak != null && currPeak != null) ? currPeak - prevPeak : null,
      prev_energy: prevEnergy,
      curr_energy: currEnergy,
      energy_delta: (prevEnergy != null && currEnergy != null) ? currEnergy - prevEnergy : null,
      prev_within_lock: p?.within_lock ?? null,
      curr_within_lock: c?.within_lock ?? null,
      lock_changed: (p?.within_lock != null && c?.within_lock != null && p.within_lock !== c.within_lock),
      appeared: !p && !!c,
      disappeared: !!p && !c,
    });
  }

  // net_motion = sum of absolute peak deltas + absolute energy deltas across
  // shared elements. A scalar "did the last move help" signal.
  let netMotion = 0;
  for (const s of elementShifts) {
    if (s.peak_delta_hz != null) netMotion += Math.abs(s.peak_delta_hz);
    if (s.energy_delta != null) netMotion += Math.abs(s.energy_delta);
  }

  // render gap (seconds between the two analyses)
  let renderGapSec = null;
  try {
    const pDate = prevAnalysis?.created_date ? new Date(prevAnalysis.created_date).getTime() : null;
    const cDate = currAnalysis?.created_date ? new Date(currAnalysis.created_date).getTime() : null;
    if (pDate != null && cDate != null) renderGapSec = (cDate - pDate) / 1000;
  } catch (_) {}

  return {
    spec_diff: { added, removed, stable },
    element_shifts: elementShifts,
    net_motion: netMotion,
    render_gap_sec: renderGapSec,
    prev_track_url: prevAnalysis?.track_url || null,
    curr_track_url: currAnalysis?.track_url || null,
  };
}

function indexElementsByKey(elements, key) {
  const map = new Map();
  if (!Array.isArray(elements)) return map;
  for (const e of elements) {
    const k = e?.[key];
    if (k != null && !map.has(k)) map.set(k, e);
  }
  return map;
}

// Count renders since the last keeper for a track family. A "keeper" is a
// render the artist actually kept (is_keeper: true). Distance from the last
// keeper is the useful number under the shift model; distance from the chain
// root was the old target-assumption metric.
//
// analyses: array of Analysis records for a track, newest-first (as returned
// by base44.entities.Analysis.filter(..., '-created_date', N)).
export function rendersSinceLastKeeper(analyses) {
  if (!Array.isArray(analyses) || analyses.length === 0) return 0;
  const keeperIdx = analyses.findIndex(a => a?.is_keeper === true);
  // No keeper found → every render is unkept; count = total.
  if (keeperIdx === -1) return analyses.length;
  // keeperIdx is the position of the most recent keeper (newest-first). Renders
  // since that keeper = keeperIdx (the renders above it in the newest-first list).
  return keeperIdx;
}