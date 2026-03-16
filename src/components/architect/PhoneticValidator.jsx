import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * Builds a lookup: lowercase standard word → phonetic spelling
 * from vowel_spells map.
 */
function buildLookup(phonetic) {
  const map = {}; // lowercase word → { standard, phonetic }
  Object.entries(phonetic?.vowel_spells || {}).forEach(([standard, spell]) => {
    // key on every word in the standard phrase
    standard.toLowerCase().split(/\s+/).forEach(w => {
      const clean = w.replace(/[^a-z']/gi, '').toLowerCase();
      if (clean) map[clean] = { standard, phonetic: spell };
    });
  });
  return map;
}

/**
 * Tokenize lyrics into words, preserving positions.
 * Returns array of { word, clean, start, end }
 */
function tokenize(text) {
  const tokens = [];
  const regex = /\S+/g;
  let m;
  while ((m = regex.exec(text)) !== null) {
    const word = m[0];
    const clean = word.replace(/[^a-z']/gi, '').toLowerCase();
    tokens.push({ word, clean, start: m.index, end: m.index + word.length });
  }
  return tokens;
}

export default function PhoneticValidator({ lyrics, phonetic }) {
  const lookup = useMemo(() => buildLookup(phonetic), [phonetic]);
  const tokens = useMemo(() => tokenize(lyrics || ''), [lyrics]);

  // Find flagged tokens — words that match a standard spelling that has a phonetic override
  const flagged = useMemo(() => {
    return tokens.filter(t => lookup[t.clean]);
  }, [tokens, lookup]);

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