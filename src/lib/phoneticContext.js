import { base44 } from '@/api/base44Client';

// Phonetic context for the roast LLM — Option 1 (context only).
// Pulls this track's registered input_word → phonetic_override pairs from
// MasterPhoneticLibrary so the roaster RECOGNIZES locked respellings instead of
// treating them as noise. The lyric string is never touched — this is a
// read-only context feed, matching the standing rule that phonetic spellings
// are never normalized, corrected, or reprocessed once locked.
//
// Scope: project_name / source_name / persona_alignment matching the track, so
// song-specific + persona-aligned entries load. Capped to keep the prompt
// bounded. Returns [] on no match (graceful no-op — same as pre-feature state).
const PAIR_CAP = 60;

export async function fetchPhoneticContextPairs(trackName) {
  if (!trackName) return [];
  try {
    const entries = await base44.entities.MasterPhoneticLibrary.filter({
      $or: [
        { project_name: trackName },
        { source_name: trackName },
        { persona_alignment: trackName },
      ],
    }, '-created_date', PAIR_CAP);
    // De-dupe by phonetic_override (some tracks re-harvest the same phrase) and
    // keep only entries with both a source word and an override.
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
    console.warn('[phoneticContext] fetch failed:', err.message);
    return [];
  }
}

// Build the compact context block injected into the roast prompt. '' when no
// pairs so nothing is added.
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