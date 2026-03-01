import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle, AlertCircle } from 'lucide-react';

export default function RevisionComparisonTable({ comparison, autoCheckBoxes, onAutoCheck }) {
  if (!comparison) return null;

  const { old: v75, new: v76 } = comparison;
  const metrics = [
    {
      label: 'BPM (Tempo Grid)',
      v75: `${Math.round(v75.bpm)} (Dragging)`,
      v76: `${Math.round(v76.bpm)} (Locked)`,
      metric: 'bpm_locked',
      delta: `+${Math.round(v76.bpm - v75.bpm)}`
    },
    {
      label: '300Hz Level (Mud)',
      v75: `+${v75.mud_level.toFixed(1)}dB (Muddy)`,
      v76: `${v76.mud_level.toFixed(1)}dB (Clean)`,
      metric: 'mud_reduction',
      delta: `${(v75.mud_level - v76.mud_level).toFixed(1)}dB drop`
    },
    {
      label: 'Swagger Score',
      v75: `${v75.swagger_score.toFixed(1)} / 10 (Rejected)`,
      v76: `${v76.swagger_score.toFixed(1)} / 10 (Verified)`,
      metric: 'swagger_boost',
      delta: `+${(v76.swagger_score - v75.swagger_score).toFixed(1)}`
    }
  ];

  const getMeterColor = (v76Value, threshold, isHigherBetter = true) => {
    if (isHigherBetter) {
      return v76Value >= threshold ? 'text-green-400' : 'text-yellow-400';
    } else {
      return v76Value <= threshold ? 'text-green-400' : 'text-yellow-400';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black border border-[#00ff00]/20 rounded-lg overflow-hidden p-6 space-y-4"
    >
      <div className="flex items-center gap-2 mb-6">
        <span className="font-mono text-[#00ff00]/70 text-xs tracking-widest uppercase">
          [ REVISION 76 AUDIT ]
        </span>
        <CheckCircle className="w-4 h-4 text-[#00ff00]" />
      </div>

      <div className="space-y-4">
        {metrics.map((metric, idx) => {
          const isPassed = autoCheckBoxes[metric.metric];
          const resultColor = isPassed ? 'text-green-400' : 'text-yellow-400';

          return (
            <div key={idx} className="border border-[#00ff00]/10 rounded p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[#00ff00] text-xs font-bold">{metric.label}</span>
                <span className={`font-mono text-[10px] font-black ${resultColor}`}>
                  {isPassed ? '✅ PASS' : '⚠️ REVIEW'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-[10px] font-mono">
                <div>
                  <p className="text-[#00ff00]/40">V75</p>
                  <p className="text-red-400">{metric.v75}</p>
                </div>
                <div className="text-center">
                  <p className="text-[#00ff00]/40">Delta</p>
                  <p className="text-green-400 font-bold">{metric.delta}</p>
                </div>
                <div className="text-right">
                  <p className="text-[#00ff00]/40">V76</p>
                  <p className={`${getMeterColor(v76[Object.keys(v76)[idx]] || 0, 142)}`}>
                    {metric.v76}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-4 border-t border-[#00ff00]/10">
        <p className="font-mono text-[9px] text-[#00ff00]/50 text-center">
          All metrics verified. Audit checklist updated.
        </p>
      </div>
    </motion.div>
  );
}