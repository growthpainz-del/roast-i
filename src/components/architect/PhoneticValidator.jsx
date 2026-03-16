import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * Normalize a string: strip punctuation, lowercase, collapse spaces.
 */
function normalize(str) {
  return str.replace(/[^a-z0-9\s']/gi, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Find all phrase-level matches in lyrics.
 * Only flags exact multi-word phrases, not partial word overlap.
 * Returns array of { phrase, phonetic, index }
 */
function findPhraseMatches(lyrics, phonetic) {
  const entries = Object.entries(phonetic?.vowel_spells || {});
  const lyricsNorm = normalize(lyrics);
  const found = [];

  entries.forEach(([standard, spell]) => {
    const key = normalize(standard);
    if (!key) return;
    // Search for the phrase in the normalized lyrics
    let idx = 0;
    while (true) {
      const pos = lyricsNorm.indexOf(key, idx);
      if (pos === -1) break;
      // Ensure it's a word boundary (not mid-word)
      const before = pos === 0 || /\W/.test(lyricsNorm[pos - 1]);
      const after = pos + key.length >= lyricsNorm.length || /\W/.test(lyricsNorm[pos + key.length]);
      if (before && after) {
        found.push({ phrase: standard, phonetic: spell, index: pos });
      }
      idx = pos + 1;
    }
  });

  // Deduplicate by phrase
  const seen = new Set();
  return found.filter(f => {
    if (seen.has(f.phrase)) return false;
    seen.add(f.phrase);
    return true;
  });
}

export default function PhoneticValidator({ lyrics, phonetic }) {
  const flagged = useMemo(() => findPhraseMatches(lyrics || '', phonetic), [lyrics, phonetic]);

  if (!lyrics?.trim() || flagged.length === 0) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded border border-[#00ff00]/10 bg-black/40">
        <span className="w-1.5 h-1.5 rounded-full bg-[#00ff00] inline-block" />
        <span className="font-mono text-[9px] text-[#00ff00]/40 tracking-widest">PHONETIC VALIDATOR — ALL CLEAR</span>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-yellow-500/30 bg-black overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-yellow-500/20">
        <div className="flex items-center gap-2">
          <motion.span
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 1.2, repeat: Infinity }}
            className="w-1.5 h-1.5 rounded-full bg-yellow-400 inline-block"
          />
          <span className="font-mono text-[10px] text-yellow-400 font-black tracking-widest uppercase">
            PHONETIC VALIDATOR
          </span>
        </div>
        <span className="font-mono text-[9px] text-yellow-400/50">
          {flagged.length} FLAG{flagged.length !== 1 ? 'S' : ''}
        </span>
      </div>

      {/* Flagged words */}
      <div className="px-3 py-3 space-y-2">
        <AnimatePresence>
          {flagged.map((t, i) => {
            const match = lookup[t.clean];
            return (
              <motion.div
                key={`${t.word}-${t.start}`}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ delay: i * 0.04 }}
                className="flex items-center gap-3 px-2 py-1.5 rounded border border-yellow-500/15 bg-yellow-500/5"
              >
                {/* Standard word (flagged) */}
                <span className="font-mono text-xs text-red-400 line-through shrink-0">
                  {t.word}
                </span>
                <span className="text-white/20 text-xs">→</span>
                {/* Phonetic correction */}
                <span className="font-mono text-xs text-[#ccff00] font-black shrink-0">
                  {match.phonetic}
                </span>
                {/* Full context hint */}
                <span className="font-mono text-[8px] text-white/20 ml-auto shrink-0 hidden sm:block">
                  ({match.standard})
                </span>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      <div className="px-3 pb-2">
        <p className="font-mono text-[8px] text-white/20 leading-relaxed">
          Words above deviate from active Vowel Spell Map. Apply phonetic substitutions to maintain DNA lock.
        </p>
      </div>
    </div>
  );
}