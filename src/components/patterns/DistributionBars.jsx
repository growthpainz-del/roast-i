import React from 'react';

// Horizontal bar distribution — one row per label with a proportional bar and count.
export default function DistributionBars({ title, subtitle, rows, maxRows = 12 }) {
  const shown = (rows || []).slice(0, maxRows);
  const max = shown.length ? shown[0][1] : 1;

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-4">
      <h3 className="font-mono text-[11px] text-[#00ff00] font-bold tracking-wider">{title}</h3>
      {subtitle && <p className="font-mono text-[9px] text-white/40 mt-0.5 mb-3">{subtitle}</p>}
      <div className="space-y-1.5 mt-2">
        {shown.length === 0 && (
          <p className="font-mono text-[10px] text-white/30">Nothing declared yet.</p>
        )}
        {shown.map(([label, count]) => (
          <div key={label} className="flex items-center gap-2">
            <span className="font-mono text-[10px] text-white/70 truncate w-40 sm:w-48 shrink-0" title={label}>
              {label}
            </span>
            <div className="flex-1 h-3 bg-white/5 rounded-sm overflow-hidden">
              <div
                className="h-full bg-[#00ff00]/60 rounded-sm"
                style={{ width: `${Math.max((count / max) * 100, 2)}%` }}
              />
            </div>
            <span className="font-mono text-[10px] text-[#00ff00] w-8 text-right shrink-0">{count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}