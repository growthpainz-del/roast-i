// MasterPhoneticLibrary context for BACKEND roast engines — the Deno twin of
// src/lib/phoneticContext.js. Pulls this track's registered input_word →
// phonetic_override pairs so the live roaster RECOGNIZES locked respellings
// instead of roasting them as misspellings. Read-only context feed — the lyric
// string is never touched, matching the standing rule that locked phonetic
// spellings are never normalized or corrected.
//
// Scope mirrors the studio path: project_name / source_name / persona_alignment
// matching the track. Returns [] on no match (graceful no-op).
const PAIR_CAP = 60;

export async function fetchPhoneticPairs(db, trackName) {
  if (!trackName) return [];
  try {
    const entries = await db.entities.MasterPhoneticLibrary.filter({
      $or: [
        { project_name: trackName },
        { source_name: trackName },
        { persona_alignment: trackName },
      ],
    }, '-created_date', PAIR_CAP);
    // De-dupe by phonetic_override (some tracks re-harvest the same phrase)
    // and keep only entries with both a source word and an override.
    const seen = new Set();
    const pairs = [];
    for (const e of (entries || [])) {
      if (!e.input_word || !e.phonetic_override) continue;
      if (seen.has(e.phonetic_override)) continue;
      seen.add(e.phonetic_override);
      pairs.push({ input_word: e.input_word, phonetic_override: e.phonetic_override });
    }
    return pairs;
  } catch (err) {
    console.warn('[mplPhoneticContext] fetch failed:', err?.message || err);
    return [];
  }
}

// Same wording as the studio block so every roast surface speaks one doctrine.
// '' when no pairs so nothing is added to the prompt.
export function buildPhoneticContextBlock(pairs) {
  if (!pairs || pairs.length === 0) return '';
  const lines = pairs
    .map(p => `  "${p.input_word}" → "${p.phonetic_override}"`)
    .join('\n');
  return `
PHONETIC LIBRARY (registered respellings — RECOGNIZE, do NOT correct):
The input_word → phonetic_override pairs below are registered for this track.
When you encounter these spellings in the lyrics, treat them as INTENTIONAL
registered respellings — never normalize, correct, or flag them as
misspellings or noise. [PHONETIC_PROTECT] applies to every pair listed.
${lines}
`;
}