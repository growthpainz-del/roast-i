import React from 'react';
import { motion } from 'framer-motion';
import { Waves, AlertTriangle } from 'lucide-react';
import { FREQ_ZONES } from '@/components/freq/freqData';

export default function LiveSpectralOverlay({ zones, spectralActive, corsBlocked }) {
  return (
    <div className="mb-6 h-32 bg-black/60 rounded-lg overflow-hidden relative border border-[#00ff00]/20">
      {corsBlocked ? (
        <div className="h-full flex flex-col items-center justify-center text-center px-4">
          <AlertTriangle className="w-5 h-5 text-yellow-500/60 mb-1" />
          <p className="text-yellow-500/50 font-mono text-xs">
            Spectral analysis unavailable (CORS)
          </p>
          <p className="text-yellow-500/30 font-mono text-[10px] mt-1">
            Audio source doesn't permit cross-origin FFT
          </p>
        </div>
      ) : !spectralActive ? (
        <div className="h-full flex items-center justify-center">
          <p className="text-[#00ff00]/30 font-mono text-xs animate-pulse">
            SPECTRAL ANALYSIS STANDBY — PRESS PLAY
          </p>
        </div>
      ) : (
        <div className="h-full flex items-end gap-0.5 px-2 py-2">
          {FREQ_ZONES.map((zone, i) => {
            const energy = zones[i]?.energy || 0;
            const heightPercent = Math.max(3, energy * 100);
            return (
              <div
                key={i}
                className="flex-1 flex flex-col items-center justify-end h-full"
                title={`${zone.name}: ${zone.range} — ${(energy * 100).toFixed(0)}%`}
              >
                <motion.div
                  className="w-full rounded-t-sm"
                  style={{
                    backgroundColor: zone.color,
                    height: `${heightPercent}%`,
                    boxShadow: energy > 0.3 ? `0 0 8px ${zone.color}80` : 'none',
                    opacity: 0.5 + energy * 0.5,
                  }}
                  animate={{ height: `${heightPercent}%`, opacity: 0.5 + energy * 0.5 }}
                  transition={{ duration: 0.12, ease: 'easeOut' }}
                />
              </div>
            );
          })}
        </div>
      )}

      {spectralActive && !corsBlocked && (
        <div className="absolute top-1 right-2 flex items-center gap-1 text-[#00ff00]/50 font-mono text-[9px]">
          <Waves className="w-3 h-3" />
          LIVE FFT · 250ms
        </div>
      )}
    </div>
  );
}