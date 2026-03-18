import React, { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';

const BANNED_WORDS = [
  'shimmering', 'shimmer', 'tapestry', 'delve', 'resonance', 'resonate',
  'ethereal', 'haunting', 'captivating', 'mesmerizing', 'journey', 'sonic landscape',
  'lush', 'vibrant', 'intricate', 'weave', 'woven', 'nuanced', 'profound',
  'emotive', 'evocative', 'stirring', 'anthemic', 'pulsating', 'cascading',
];

const REPLACEMENTS = {
  shimmering: 'cracked glass static',
  shimmer: 'spark-cut',
  tapestry: 'grid-locked stack',
  delve: 'cut through',
  resonance: 'bone-thump',
  resonate: 'land in the chest',
  ethereal: 'smoke-cut',
  haunting: 'scar-deep',
  lush: 'bone-dry',
  vibrant: 'hard-lit',
  journey: 'grind path',
  anthemic: 'grid-locked',
};

export default function CatalystInterceptor({ text }) {
  const flagged = useMemo(() => {
    if (!text) return [];
    const lower = text.toLowerCase();
    return BANNED_WORDS.filter(w => lower.includes(w));
  }, [text]);

  if (flagged.length === 0) return null;

  return (
    <div className="rounded-lg border border-red-500/40 bg-red-900/10 p-3 space-y-2">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 animate-pulse" />
        <span className="font-mono text-xs text-red-400 font-bold tracking-widest uppercase">
          CATALYST ALERT — Banned AI Vocabulary Detected
        </span>
      </div>
      <p className="font-mono text-[9px] text-red-300/60 leading-relaxed">
        Replace these words with concrete somatic nouns (bone, crack, thump, scar, grid). AI clichés kill the Somatic Surge.
      </p>
      <div className="space-y-1">
        {flagged.map(word => (
          <div key={word} className="flex items-center gap-2 px-2 py-1 rounded bg-red-900/20 border border-red-500/20">
            <span className="font-mono text-xs text-red-400 line-through">{word}</span>
            {REPLACEMENTS[word] && (
              <>
                <span className="text-red-500/40 text-xs">→</span>
                <span className="font-mono text-xs text-yellow-300/80 font-bold">{REPLACEMENTS[word]}</span>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}