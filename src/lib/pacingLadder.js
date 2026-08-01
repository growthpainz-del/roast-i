// Canonical 4-rung pacing ladder — fastest to slowest. SINGLE SOURCE OF TRUTH.
//
// Shared by:
//   - phoneticRoasterData.js → the standalone dial (user-selected separator)
//   - phoneticsEngine.js     → detectPacing (parsed from lyric text)
//
// severityBand in syllableMath.js is a DIFFERENT axis (severity, not pacing) and
// intentionally does NOT use this ladder — merging them would conflate two concepts.
//
// Keys are canonical lowercase so they line up with phoneticsEngine.detectPacing
// output. .label / .sep / .desc are preserved for the DialTab UI (which keys off
// label + sep, not key casing).

export const PACING_RUNGS = [
  { key: 'normal',    label: 'NORMAL',    rank: 0, sep: '·', desc: 'standard syllable dot' },
  { key: 'tight',     label: 'TIGHT',     rank: 1, sep: '',  desc: 'squeezed, no separator' },
  { key: 'hyphen',    label: 'HYPHEN',    rank: 2, sep: '-', desc: 'explicit hyphen' },
  { key: 'drawn_out', label: 'DRAWN OUT', rank: 3, sep: '—', desc: 'stretched em-dash' },
];

export const PACING_BY_KEY = Object.fromEntries(PACING_RUNGS.map(r => [r.key, r]));

export function pacingRank(key) {
  return PACING_BY_KEY[key]?.rank ?? 0;
}

// Most restrictive (slowest) rung wins — used by analyzeLinePhonetics for the
// per-line dominant rung. Per-word pacing is still surfaced separately by the
// Delivery Prediction layer; this only computes the line-level summary rung.
export function dominantPacingRung(rungs) {
  return (rungs || []).reduce((best, r) =>
    pacingRank(r.rung) > pacingRank(best.rung) ? r : best,
    { rung: 'normal', flag: null }
  );
}

// ─── Vowel / consonant stretch marker ─────────────────────────────────────────
// The seven documented delivery markers (apostrophe_slur, hyphen, capitalization,
// spaced_ellipsis, trailing_consonant, lowercase_override, homophone_intent) did NOT
// include repeated-letter stretching — yet it's clearly in use: drummm, Linnnnger,
// crrreek, goh-ohstLee. Formalized here as a marker (NOT a 5th pacing rung): a
// sustained plateau, the most distinctive shape in an energy curve. Feeds the
// 'sustained' predicted_signature in the Delivery Prediction layer.
//
// Test mirrors syllableMath.elongationWeight's (.)\1{2,} so the two stay aligned.
export function hasVowelStretch(word) {
  if (!word) return false;
  const stripped = String(word).replace(/[-!.,;:?]+$/, '');
  return /(.)\1{2,}/.test(stripped);
}