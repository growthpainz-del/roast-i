import React from 'react';
import { AlertTriangle } from 'lucide-react';

// Confidence legend + divergence summary strip. Pure presentational block
// extracted from VocalDawgiGraph.
export default function DawgiLegend({ divergences = [], divergenceThresholdSec = 1 }) {
  return (
    <div className="flex items-center gap-3 px-3 py-1.5 border-t border-white/5 text-[9px] font-mono flex-wrap">
      <span className="text-cyan-400">━ anchored</span>
      <span className="text-blue-400">┄ interpolated</span>
      <span className="text-white/40">┄ estimated (bar-math)</span>
      <span className="text-emerald-400">▮ measured phrase</span>
      <span className="text-cyan-300">▤ pinned section</span>
      <span className="text-red-400 flex items-center gap-0.5">
        <AlertTriangle className="w-2.5 h-2.5" /> divergent (&gt;{divergenceThresholdSec}s)
      </span>
      {divergences.length > 0 && (
        <span className="ml-auto text-white/50">
          {divergences.filter(d => d.status === 'aligned').length} aligned · {divergences.filter(d => d.status === 'near').length} near · {divergences.filter(d => d.status === 'divergent').length} divergent
        </span>
      )}
    </div>
  );
}