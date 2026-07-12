import React from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';

// Displays LLM-generated collision cluster verdicts from the roasterAnalysis backend.
// Each cluster is classified as intended_climax, unplanned_crowding, or ambiguous.
export default function CollisionVerdicts({ commentary }) {
  if (!commentary?.cluster_verdicts?.length) return null;

  const iconFor = (verdict) => {
    if (verdict === 'intended_climax') return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />;
    if (verdict === 'unplanned_crowding') return <AlertTriangle className="w-3.5 h-3.5 text-red-400" />;
    return <HelpCircle className="w-3.5 h-3.5 text-amber-400" />;
  };

  const colorFor = (verdict) =>
    verdict === 'intended_climax' ? 'text-emerald-400'
    : verdict === 'unplanned_crowding' ? 'text-red-400'
    : 'text-amber-400';

  return (
    <div className="bg-[#0b0e14] border border-[#00ff00]/15 rounded-lg p-3 space-y-2">
      <div className="flex items-center gap-2 mb-1">
        <AlertTriangle className="w-4 h-4 text-[#00ff00]/60" />
        <span className="text-[#00ff00]/60 font-mono text-[10px] font-bold tracking-wider">COLLISION ANALYSIS</span>
      </div>
      {commentary.cluster_verdicts.map((cv, i) => (
        <div key={i} className="bg-[#151921] rounded-lg px-3 py-2 flex items-start gap-2">
          {iconFor(cv.verdict)}
          <div className="flex-1 min-w-0">
            <span className={`text-xs font-mono font-bold ${colorFor(cv.verdict)}`}>
              {cv.verdict.replace(/_/g, ' ').toUpperCase()}
            </span>
            <p className="text-white/60 text-xs mt-0.5 leading-relaxed">{cv.commentary}</p>
          </div>
        </div>
      ))}
      {commentary.overall_assessment && (
        <div className="bg-[#151921] rounded-lg px-3 py-2">
          <span className="text-indigo-400 text-xs font-mono font-bold">ASSESSMENT</span>
          <p className="text-white/60 text-xs mt-0.5 leading-relaxed">{commentary.overall_assessment}</p>
        </div>
      )}
    </div>
  );
}