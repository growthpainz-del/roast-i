import React from 'react';

// Per-word pacing ticks — only rendered when the zoom window is narrow enough
// to give each word room. Color = the word's predicted delivery signature
// (PSDS vocabulary). Pure presentational block extracted from VocalDawgiGraph.
const SIG_COLOR = {
  sustained: '#f59e0b',
  drawn_out: '#a78bfa',
  broken: '#60a5fa',
  compressed_elided: '#22d3ee',
  stressed_peak: '#ef4444',
  terminal_landed: '#34d399',
  normal: 'rgba(255,255,255,0.5)',
};

export default function DawgiWordTicks({ lines, secToPct, zStart, zEnd, rowHeight }) {
  if (!Array.isArray(lines)) return null;
  return (
    <div className="relative border-t border-white/5 bg-black/30" style={{ height: rowHeight }}>
      {lines.map(l => {
        const visibleWords = (l.words || []).filter(w => w.predicted_onset_sec >= zStart && w.predicted_onset_sec <= zEnd);
        return visibleWords.map((w, wi) => {
          const pct = secToPct(w.predicted_onset_sec);
          const sigColor = SIG_COLOR[w.predicted_signature] || SIG_COLOR.normal;
          return (
            <div key={`${l.line_index}-${wi}`} className="absolute top-1" style={{ left: `${pct}%`, transform: 'translateX(-50%)' }}>
              <div style={{ width: 0, height: 6, borderLeft: `1px solid ${sigColor}` }} />
              <span className="font-mono text-[8px] whitespace-nowrap" style={{ color: sigColor }}>{w.word.slice(0, 8)}</span>
            </div>
          );
        });
      })}
    </div>
  );
}