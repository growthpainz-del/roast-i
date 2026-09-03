import React from 'react';
import { deriveSectionWindow } from '@/lib/arrangementVerifier';

// Section zoom buttons — one per declared arrangement section. Clicking zooms
// the graph window to that section's derived bounds (ordinal-proportional
// when no start/end hints are declared). Pure presentational block extracted
// from VocalDawgiGraph.
export default function DawgiSectionZoom({ sections, zoom, timelineDuration, onZoom }) {
  if (!Array.isArray(sections) || sections.length === 0) return null;
  return (
    <div className="flex gap-1 px-3 py-1.5 border-b border-white/5 overflow-x-auto">
      {sections.map(s => {
        const w = deriveSectionWindow(s, sections, timelineDuration);
        const active = zoom && zoom.start === w.startSec && zoom.end === w.endSec;
        return (
          <button
            key={s.ordinal}
            onClick={() => onZoom({ start: w.startSec, end: w.endSec })}
            className={`font-mono text-[9px] px-2 py-1 rounded border whitespace-nowrap ${active ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-300' : 'border-white/10 text-white/50 hover:bg-white/5'}`}
          >
            {s.name || `§${s.ordinal}`} · {s.energy || '?'}
          </button>
        );
      })}
    </div>
  );
}