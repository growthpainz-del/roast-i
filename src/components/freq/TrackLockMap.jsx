import React from 'react';
import { ANCHOR_STYLES } from './freqData';

export default function TrackLockMap({ track }) {
  const anchor = ANCHOR_STYLES[track.anchor] || ANCHOR_STYLES.inactive;
  return (
    <div className="bg-black/40 border border-white/10 rounded p-4 mb-3">
      <div className="flex items-center gap-2 mb-1">
        <h3 className="font-mono text-lg font-bold text-white">{track.title}</h3>
        <span
          className="font-mono text-[9px] tracking-wider px-1.5 py-0.5 rounded uppercase"
          style={{ background: anchor.bg, color: anchor.color }}
        >
          {track.anchorLabel}
        </span>
      </div>
      <div className="font-mono text-[9px] text-white/30 tracking-wider mb-3">{track.genre}</div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: '130px 1fr 1fr' }}>
        <span className="font-mono text-[9px] text-white/30 pb-1">Element</span>
        <span className="font-mono text-[9px] text-white/30 pb-1">Target Hz</span>
        <span className="font-mono text-[9px] text-white/30 pb-1">Listen for</span>
        {track.rows.map((row, i) => (
          <React.Fragment key={i}>
            <div className="font-semibold text-sm text-white/80 border-t border-white/5 pt-2">{row.element}</div>
            <div className="font-mono text-xs border-t border-white/5 pt-2" style={{ color: row.color }}>{row.hz}</div>
            <div className="text-xs text-white/40 italic border-t border-white/5 pt-2 leading-relaxed">{row.listen}</div>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}