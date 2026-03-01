import React from 'react';
import { motion } from 'framer-motion';

const METRICS = [
  { key: 'vocal', label: 'VOCAL PRESENCE', weight: '40%', color: '#00ffff' },
  { key: 'pocket', label: 'RHYTHMIC POCKET', weight: '30%', color: '#00ff00' },
  { key: 'health', label: 'FREQ HEALTH', weight: '20%', color: '#a855f7' },
  { key: 'grit', label: 'COMMERCIAL GRIT', weight: '10%', color: '#f97316' },
];

function MeterBar({ value, color, isFail, delay = 0 }) {
  const isLow = value < 50;
  return (
    <div className="relative h-full w-6 bg-white/5 rounded overflow-hidden flex flex-col-reverse">
      <motion.div
        initial={{ height: 0 }}
        animate={{ height: `${value}%` }}
        transition={{ duration: 1, delay, ease: 'easeOut' }}
        className={`w-full rounded ${isFail && isLow ? 'animate-pulse' : ''}`}
        style={{
          background: isFail && isLow
            ? 'linear-gradient(to top, #ef4444, #f97316)'
            : `linear-gradient(to top, ${color}88, ${color})`,
          boxShadow: isFail && isLow ? '0 0 12px rgba(239,68,68,0.6)' : `0 0 12px ${color}88`,
        }}
      />
    </div>
  );
}

export default function MasteryBreakdown({ scores, compareScores = null, label = null, compareLabel = null }) {
  const isFail = scores && Object.values(scores).some(v => v < 50);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-4"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-[#00ff00] font-mono text-xs tracking-widest">MASTERY BREAKDOWN</h3>
        {isFail && (
          <span className="text-red-500 font-mono text-xs animate-pulse">● FAIL STATE</span>
        )}
      </div>

      {compareScores && (
        <div className="flex gap-3 mb-3 font-mono text-[10px]">
          <span className="text-white/40">{label || 'BASE'}</span>
          <span className="text-[#00ffff]">{compareLabel || 'TARGET'} ▲</span>
        </div>
      )}

      <div className="flex gap-4 justify-around h-40">
        {METRICS.map((m, i) => {
          const baseVal = scores?.[m.key] ?? 0;
          const targetVal = compareScores?.[m.key] ?? null;
          const delta = targetVal !== null ? targetVal - baseVal : null;

          return (
            <div key={m.key} className="flex flex-col items-center gap-2">
              <div className="flex gap-1 h-full items-end">
                {/* Base (ghost) bar */}
                <MeterBar value={baseVal} color={m.color} isFail={!compareScores && isFail} delay={i * 0.1} />
                {/* Comparison bar */}
                {targetVal !== null && (
                  <MeterBar value={targetVal} color={m.color} isFail={false} delay={i * 0.1 + 0.3} />
                )}
              </div>
              <div className="text-center">
                <div className="font-mono text-[9px] text-white/50 leading-tight">{m.label.split(' ').map((w, i) => <div key={i}>{w}</div>)}</div>
                <div className={`font-mono text-xs font-bold mt-1 ${!compareScores && isFail && baseVal < 50 ? 'text-red-500 animate-pulse' : ''}`}
                  style={{ color: !compareScores && isFail && baseVal < 50 ? undefined : m.color }}>
                  {baseVal}%
                </div>
                {delta !== null && (
                  <div className="font-mono text-[9px] text-cyan-400 font-bold">+{delta}%</div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {compareScores && (
        <div className="mt-4 grid grid-cols-4 gap-1">
          {METRICS.map((m) => {
            const delta = (compareScores[m.key] ?? 0) - (scores[m.key] ?? 0);
            return (
              <div key={m.key} className="bg-cyan-500/10 border border-cyan-500/20 rounded p-1 text-center">
                <div className="font-mono text-[8px] text-cyan-400/60">{m.key.toUpperCase()}</div>
                <div className="font-mono text-xs text-cyan-400 font-bold">▲{delta}%</div>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}