import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';

export default function CringeWaveform({ cringeTimeline, trackName }) {
  if (!cringeTimeline || cringeTimeline.length === 0) return null;

  // Find max timestamp to scale the visualization
  const maxTimestamp = Math.max(...cringeTimeline.map(c => c.timestamp));
  const duration = Math.max(maxTimestamp, 120); // At least 2 minutes

  return (
    <div className="bg-black/60 border-2 border-orange-500/50 rounded-lg overflow-hidden">
      <div className="p-4 border-b border-orange-500/20 bg-black/40">
        <h3 className="text-orange-500 font-mono text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          CRINGE TIMELINE — {trackName}
        </h3>
        <p className="text-[#00ff00]/50 font-mono text-xs mt-1">
          Red zones = maximum cringe detected
        </p>
      </div>

      <div className="p-6">
        {/* Timeline visualization */}
        <div className="relative h-32 bg-black/40 rounded border border-[#00ff00]/20 overflow-hidden">
          {/* Background gradient */}
          <div className="absolute inset-0 bg-gradient-to-r from-green-500/5 via-yellow-500/5 to-red-500/5" />

          {/* Cringe markers */}
          {cringeTimeline.map((cringe, index) => {
            const position = (cringe.timestamp / duration) * 100;
            const intensity = cringe.intensity;
            const height = (intensity / 100) * 100;
            
            // Color based on intensity
            const color = 
              intensity >= 80 ? 'bg-red-500' :
              intensity >= 60 ? 'bg-orange-500' :
              intensity >= 40 ? 'bg-yellow-500' :
              'bg-green-500';

            return (
              <motion.div
                key={index}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: index * 0.1, duration: 0.5 }}
                className="absolute bottom-0 group"
                style={{ 
                  left: `${position}%`,
                  width: '3%',
                  maxWidth: '20px',
                  minWidth: '8px'
                }}
              >
                <div 
                  className={`${color} opacity-70 hover:opacity-100 transition-opacity cursor-pointer relative`}
                  style={{ height: `${height}%` }}
                >
                  {/* Tooltip on hover */}
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 
                                transition-opacity pointer-events-none z-10 w-48">
                    <div className="bg-black border border-orange-500/50 rounded p-2 text-xs font-mono">
                      <p className="text-orange-500 font-bold mb-1">
                        {Math.floor(cringe.timestamp / 60)}:{(cringe.timestamp % 60).toString().padStart(2, '0')} 
                        - CRINGE: {intensity}%
                      </p>
                      <p className="text-[#00ff00]/70 text-xs">
                        {cringe.reason}
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}

          {/* Time markers */}
          <div className="absolute bottom-0 left-0 right-0 flex justify-between px-2 py-1 text-[#00ff00]/30 font-mono text-xs">
            <span>0:00</span>
            <span>{Math.floor(duration / 60)}:{(duration % 60).toString().padStart(2, '0')}</span>
          </div>
        </div>

        {/* Cringe details list */}
        <div className="mt-6 space-y-2">
          {cringeTimeline
            .sort((a, b) => b.intensity - a.intensity)
            .map((cringe, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="bg-black/40 border-l-4 border-red-500/50 rounded-r p-3"
              >
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0">
                    <span className="text-red-500 font-mono text-lg font-bold">
                      {cringe.intensity}%
                    </span>
                  </div>
                  <div className="flex-1">
                    <span className="text-[#00ff00]/50 font-mono text-xs block mb-1">
                      {Math.floor(cringe.timestamp / 60)}:{(cringe.timestamp % 60).toString().padStart(2, '0')}
                    </span>
                    <p className="text-[#00ff00]/80 font-mono text-sm">
                      {cringe.reason}
                    </p>
                  </div>
                </div>
              </motion.div>
            ))}
        </div>
      </div>
    </div>
  );
}