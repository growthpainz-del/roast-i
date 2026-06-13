import React from 'react';
import { motion } from 'framer-motion';
import { Activity, Zap, Music2, Gauge, Volume2, Timer, GitCompare, Target } from 'lucide-react';

const metricIcons = {
  tempo: Gauge,
  declared_bpm: Gauge,
  detected_bpm: Gauge,
  energy: Zap,
  energy_level: Zap,
  danceability: Activity,
  valence: Music2,
  loudness: Volume2,
  duration: Timer,
  delta_score: GitCompare,
  cringe_level: GitCompare,
  intentional_deviation_score: Target,
};

// Human-readable label overrides
const metricLabels = {
  cringe_level: 'DEVIATION INDEX',
  delta_score: 'DEVIATION INDEX',
  declared_bpm: 'DECLARED BPM',
  detected_bpm: 'DETECTED BPM',
  energy_level: 'ENERGY LEVEL',
  intentional_deviation_score: 'INTENT SCORE',
  phonetic_integrity: 'PHONETIC',
  energy_type: 'ENERGY TYPE',
};

// Fields to skip (shown in DeltaScorePanel instead, or non-numeric display fields)
const SKIP_FIELDS = new Set(['energy_type', 'phonetic_integrity']);

export default function MetricsPanel({ metrics }) {
  if (!metrics) return null;

  const formatValue = (key, value) => {
    if (value === null || value === undefined) return '—';
    if (key === 'declared_bpm' || key === 'detected_bpm' || key === 'tempo') return `${Math.round(value)} BPM`;
    if (key === 'loudness') return `${Number(value).toFixed(1)} dB`;
    if (key === 'duration') return `${Math.round(value)}s`;
    if (key === 'cringe_level' || key === 'delta_score') return `${Math.round(value)}`;
    if (typeof value === 'number' && value <= 1) return `${Math.round(value * 100)}%`;
    if (typeof value === 'number') return `${Math.round(value)}`;
    return String(value);
  };

  const getBarWidth = (key, value) => {
    if (value === null || value === undefined) return 0;
    if (key === 'declared_bpm' || key === 'detected_bpm' || key === 'tempo') return Math.min((value / 200) * 100, 100);
    if (key === 'loudness') return Math.min(((value + 60) / 60) * 100, 100);
    if (key === 'duration') return Math.min((value / 300) * 100, 100);
    if (key === 'cringe_level' || key === 'delta_score' || key === 'intentional_deviation_score') return Math.min(value, 100);
    if (typeof value === 'number' && value <= 1) return value * 100;
    if (typeof value === 'number') return Math.min(value, 100);
    return 0;
  };

  const getBarColor = (key) => {
    if (key === 'delta_score' || key === 'cringe_level') return 'linear-gradient(to right, #22c55e, #f59e0b, #a855f7)';
    if (key === 'intentional_deviation_score') return 'linear-gradient(to right, #6366f1, #a855f7)';
    return null;
  };

  const entries = Object.entries(metrics).filter(([key, value]) =>
    value !== null && value !== undefined && !SKIP_FIELDS.has(key) && typeof value === 'number'
  );

  // Show BPM comparison if both present
  const hasBothBPM = metrics.declared_bpm && metrics.detected_bpm;

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="bg-black/60 border border-[#00ff00]/30 rounded-lg p-4 md:p-6"
    >
      <h3 className="text-[#00ff00] font-mono text-sm mb-4 flex items-center gap-2">
        <span className="animate-pulse">●</span> AUDIO METRICS v2
      </h3>

      {/* BPM comparison callout */}
      {hasBothBPM && (
        <div className="mb-3 p-2 bg-purple-500/10 border border-purple-500/30 rounded text-[10px] font-mono">
          <div className="flex justify-between text-purple-300">
            <span>DECLARED: {Math.round(metrics.declared_bpm)} BPM</span>
            <span>DETECTED: {Math.round(metrics.detected_bpm)} BPM</span>
            <span className={Math.abs(metrics.declared_bpm - metrics.detected_bpm) > 10 ? 'text-orange-400' : 'text-green-400'}>
              Δ {Math.abs(Math.round(metrics.declared_bpm) - Math.round(metrics.detected_bpm))}
            </span>
          </div>
        </div>
      )}

      {/* Phonetic + energy type badges */}
      {(metrics.phonetic_integrity || metrics.energy_type) && (
        <div className="flex flex-wrap gap-2 mb-3">
          {metrics.phonetic_integrity && (
            <span className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
              metrics.phonetic_integrity === 'PROTECTED'
                ? 'text-cyan-400 border-cyan-400/30 bg-cyan-400/5'
                : 'text-[#00ff00]/40 border-[#00ff00]/20'
            }`}>
              {metrics.phonetic_integrity === 'PROTECTED' ? '🛡 PHONETIC_PROTECT' : 'PHONETIC: STANDARD'}
            </span>
          )}
          {metrics.energy_type && (
            <span className="font-mono text-[10px] px-2 py-0.5 rounded border text-yellow-400 border-yellow-400/30 bg-yellow-400/5">
              ⚡ {metrics.energy_type.toUpperCase()}
            </span>
          )}
        </div>
      )}
      
      <div className="space-y-3">
        {entries.filter(([key]) => !hasBothBPM || (key !== 'declared_bpm' && key !== 'detected_bpm')).map(([key, value], index) => {
          const Icon = metricIcons[key] || Activity;
          const barWidth = getBarWidth(key, value);
          const barColor = getBarColor(key);
          const label = metricLabels[key] || key.replace(/_/g, ' ').toUpperCase();
          
          return (
            <motion.div
              key={key}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 * index }}
              className="space-y-1"
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[#00ff00]/70 flex items-center gap-2">
                  <Icon className="w-3 h-3" />
                  {label}
                </span>
                <span className={key === 'delta_score' || key === 'cringe_level' ? 'text-purple-400 font-bold' : 'text-[#00ff00]'}>
                  {formatValue(key, value)}
                </span>
              </div>
              
              {barWidth > 0 && (
                <div className="h-2 bg-[#00ff00]/10 rounded overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${barWidth}%` }}
                    transition={{ duration: 0.8, delay: 0.1 * index }}
                    className="h-full rounded"
                    style={{
                      background: barColor || 'linear-gradient(to right, rgba(0,255,0,0.5), #00ff00)',
                      boxShadow: '0 0 10px rgba(0, 255, 0, 0.5)',
                    }}
                  />
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}