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

// ── PHONETIC PROTECT (live-room twin of the studio roast's protect rule) ──────
// detectPhoneticRespelling is ported from src/utils/analysisEngine.js so the
// room doesn't drag the whole analysis engine into its bundle for three
// regexes. When the declared intent flags phonetic_system/phonetic_protect OR
// the lyrics show respelling markers, intentional respellings are never
// criticized as spelling, grammar, typos or "errors".
function detectRespellingMarkers(lyrics) {
 if (!lyrics || typeof lyrics !== 'string') return false;
 const multiApos = (lyrics.match(/\w+'\w+'\w+/g) || []).length;
 const aposCapJoin = (lyrics.match(/[a-zA-Z]'[A-Z]/g) || []).length;
 const syllableChains = (lyrics.match(/\w+(?:-\w+){2,}/g) || []).length;
 return (multiApos + aposCapJoin + syllableChains) >= 1;
}

export function buildPhoneticProtectBlock({ phonetic_protect, phonetic_system, lyrics }) {
 const declared = !!(phonetic_protect || phonetic_system);
 const detected = detectRespellingMarkers(lyrics);
 if (!declared && !detected) return '';
 const why = declared && detected
   ? 'declared by the artist AND detected in the lyrics'
   : declared ? 'declared by the artist' : 'detected in the lyrics';
 return `

PHONETIC PROTECT [ACTIVE — ${why}]:
These lyrics use an intentional phonetic respelling system (stretched vowels, apostrophe splits, hyphenated syllable chains, respelled words). These spellings are ARTISTIC CHOICES — NEVER criticize them as spelling mistakes, grammar, typos or "errors", and never suggest correcting them. Judge the writing, never the orthography. Registered pairs (if listed above) are locked spellings — recognize them, don't roast them.`;
}