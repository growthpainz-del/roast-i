import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export default function ComparisonView({ original, remix }) {
  const getChange = (origVal, remixVal) => {
    const diff = remixVal - origVal;
    if (Math.abs(diff) < 0.05) return { icon: Minus, color: 'text-gray-500', text: 'No change' };
    if (diff > 0) return { icon: TrendingUp, color: 'text-green-500', text: `+${(diff * 100).toFixed(0)}%` };
    return { icon: TrendingDown, color: 'text-red-500', text: `${(diff * 100).toFixed(0)}%` };
  };

  const metrics = ['tempo', 'energy', 'danceability', 'valence', 'loudness'];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black/60 border border-[#00ff00]/30 rounded-lg p-4"
    >
      <h3 className="text-[#00ff00] font-mono text-sm mb-4 flex items-center gap-2">
        <span className="animate-pulse">●</span> ORIGINAL VS REMIX
      </h3>

      <div className="space-y-3">
        {metrics.map(metric => {
          const origVal = original.metrics?.[metric] || 0;
          const remixVal = remix.metrics?.[metric] || 0;
          const change = getChange(origVal, remixVal);
          const Icon = change.icon;

          return (
            <div key={metric} className="space-y-1">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[#00ff00]/70 uppercase">{metric}</span>
                <div className={`flex items-center gap-1 ${change.color}`}>
                  <Icon className="w-3 h-3" />
                  <span>{change.text}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-[#00ff00]/5 rounded p-2">
                  <span className="text-[#00ff00]/50 text-xs">Original</span>
                  <p className="text-[#00ff00] font-mono text-sm">{origVal.toFixed(2)}</p>
                </div>
                <div className="bg-purple-500/10 rounded p-2">
                  <span className="text-purple-400/70 text-xs">Remix</span>
                  <p className="text-purple-400 font-mono text-sm">{remixVal.toFixed(2)}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}