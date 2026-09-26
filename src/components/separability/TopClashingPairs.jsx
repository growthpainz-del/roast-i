import React from 'react';

const fmtHz = (v) => (v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : `${Math.round(v)}`);

// Ranked list of element pairs that keep landing as inseparable across roasts,
// with each pair's average correlation and the declared band its members share.
export default function TopClashingPairs({ pairStats }) {
  const max = Math.max(1, ...pairStats.map((p) => p.occurrences));

  return (
    <div className="space-y-3">
      {pairStats.slice(0, 12).map((p) => (
        <div key={p.key} className="border border-[#00ff00]/15 rounded p-3 bg-black/40">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-sm text-white truncate">{p.elements.join(' × ')}</span>
            <span className="font-mono text-sm text-[#00ff00] shrink-0">{p.occurrences}×</span>
          </div>
          <div className="mt-1.5 h-1.5 bg-[#00ff00]/10 rounded overflow-hidden">
            <div
              className="h-full bg-[#00ff00]/70 rounded"
              style={{ width: `${(p.occurrences / max) * 100}%` }}
            />
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 font-mono text-[10px] text-[#00ff00]/50">
            {p.avgCorrelation != null && <span>avg r {p.avgCorrelation.toFixed(2)}</span>}
            <span>
              {p.band
                ? `shared ${fmtHz(p.band[0])}–${fmtHz(p.band[1])} Hz`
                : 'declared bands disjoint'}
            </span>
            <span className="truncate">
              {p.tracks.slice(0, 3).join(', ')}
              {p.tracks.length > 3 ? ` +${p.tracks.length - 3}` : ''}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}