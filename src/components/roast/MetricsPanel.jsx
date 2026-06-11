import React from 'react';
import { motion } from 'framer-motion';
import { Activity, Zap, Music2, Gauge, Volume2, Timer } from 'lucide-react';

const metricIcons = {
  tempo: Gauge,
  energy: Zap,
  danceability: Activity,
  valence: Music2,
  loudness: Volume2,
  duration: Timer,
};

export default function MetricsPanel({ metrics }) {
  if (!metrics) return null;

  const formatValue = (key, value) => {
    if (value === null || value === undefined) return '—';
    if (key === 'tempo') return `${Math.round(value)} BPM`;
    if (key === 'loudness') return `${Number(value).toFixed(1)} dB`;
    if (key === 'duration') return `${Math.round(value)}s`;
    if (key === 'cringe_level') return `${Math.round(value)}%`;
    if (typeof value === 'number' && value <= 1) return `${Math.round(value * 100)}%`;
    return String(value);
  };

  const getBarWidth = (key, value) => {
    if (value === null || value === undefined) return 0;
    if (key === 'tempo') return Math.min((value / 200) * 100, 100);
    if (key === 'loudness') return Math.min(((value + 60) / 60) * 100, 100);
    if (key === 'duration') return Math.min((value / 300) * 100, 100);
    if (key === 'cringe_level') return Math.min(value, 100);
    if (typeof value === 'number' && value <= 1) return value * 100;
    return 50;
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
      className="bg-black/60 border border-[#00ff00]/30 rounded-lg p-4 md:p-6"
    >
      <h3 className="text-[#00ff00] font-mono text-sm mb-4 flex items-center gap-2">
        <span className="animate-pulse">●</span> AUDIO METRICS
      </h3>
      
      <div className="space-y-3">
        {Object.entries(metrics).filter(([, value]) => value !== null && value !== undefined).map(([key, value], index) => {
          const Icon = metricIcons[key] || Activity;
          const barWidth = getBarWidth(key, value);
          
          return (
            <motion.div
              key={key}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 * index }}
              className="space-y-1"
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[#00ff00]/70 flex items-center gap-2 uppercase">
                  <Icon className="w-3 h-3" />
                  {key.replace(/_/g, ' ')}
                </span>
                <span className="text-[#00ff00]">{formatValue(key, value)}</span>
              </div>
              
              <div className="h-2 bg-[#00ff00]/10 rounded overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${barWidth}%` }}
                  transition={{ duration: 0.8, delay: 0.1 * index }}
                  className="h-full bg-gradient-to-r from-[#00ff00]/50 to-[#00ff00] rounded"
                  style={{
                    boxShadow: '0 0 10px rgba(0, 255, 0, 0.5)',
                  }}
                />
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}