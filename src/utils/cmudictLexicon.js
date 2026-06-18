/**
 * CMUdict-derived syllable lexicon (shared with the Phonetic Dial).
 * Maps lowercased word → real syllable count.
 *
 * Source: cmudict_lexicon.json (each entry's `syllables` array length).
 * Used by countBaseSyllables() as a first-pass lookup; coined/phonetic words
 * (Tayst, ClawZitt, Sunz, etc.) are intentionally absent and fall back to the
 * spelling-based vowel-group estimate so they stay un-normalized.
 */
import RAW from './cmudict_lexicon.json';

const SYLLABLE_COUNTS = {};
for (const word in RAW) {
  const entry = RAW[word];
  if (entry && Array.isArray(entry.syllables)) {
    SYLLABLE_COUNTS[word] = entry.syllables.length;
  }
}

export default SYLLABLE_COUNTS;