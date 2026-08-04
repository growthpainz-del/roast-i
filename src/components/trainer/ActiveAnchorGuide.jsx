import React, { useMemo } from 'react';
import { MapPin, Clock } from 'lucide-react';

// Small visual guide showing the ACTIVE delivery anchors — the exact set that
// will feed the roast's delivery_prediction when the user commits. Rendered in
// the Vocal DAWgI settings (below the CandidateAnchorPicker) so the artist can
// confirm what's locked before committing to the roast. Read-only: this is a
// preview, not an editor (the graph is where anchors are pinned/removed).
function fmt(sec) {
  if (sec == null || Number.isNaN(sec)) return '--:--';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

export default function ActiveAnchorGuide({ anchors, prediction }) {
  const rows = useMemo(() => {
    const list = Array.isArray(anchors) ? anchors : [];
    const lines = prediction?.lines || [];
    return list
      .map(a => {
        const idx = Number(a.line_index);
        const line = lines[idx];
        return {
          idx,
          time: a.anchored_start_sec,
          text: line?.text || '',
        };
      })
      .sort((a, b) => a.idx - b.idx);
  }, [anchors, prediction]);

  const hasAnchors = rows.length > 0;

  return (
    <div className="mx-4 mt-2 px-3 py-2.5 bg-[#0b0e14] border border-[#d4ff00]/20 rounded">
      <div className="flex items-center gap-1.5 mb-2">
        <MapPin className="w-3.5 h-3.5 text-[#d4ff00]" />
        <span className="text-[#d4ff00] font-mono font-bold text-[10px] tracking-wider">ACTIVE ANCHORS · WHAT FEEDS THE ROAST</span>
        <span className="ml-auto text-white/40 font-mono text-[10px]">{rows.length} pinned</span>
      </div>

      {!hasAnchors ? (
        <p className="font-mono text-[11px] text-white/45 leading-relaxed">
          No anchors pinned — bar-math estimates will feed the roast. Pin lines in the graph below to upgrade them to artist-anchored timing.
        </p>
      ) : (
        <ul className="space-y-1 max-h-44 overflow-y-auto pr-1">
          {rows.map(r => (
            <li key={r.idx} className="flex items-center gap-2 font-mono text-[11px]">
              <span className="text-[#d4ff00]/70 w-10 shrink-0">L{r.idx}</span>
              <Clock className="w-3 h-3 text-white/30 shrink-0" />
              <span className="text-white/80 w-14 shrink-0">{fmt(r.time)}</span>
              <span className="text-white/45 truncate">{r.text || '(no lyric text yet)'}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}