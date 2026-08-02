import React from 'react';
import { motion } from 'framer-motion';
import CRTEffect from '../crt/CRTEffect';

export default function LoadingState() {
  const loadingMessages = [
    'ANALYZING AUDIO FREQUENCIES...',
    'DETECTING CRINGE LEVELS...',
    'CALCULATING ROAST INTENSITY...',
    'LOADING SAVAGE MODE...',
    'PREPARING BRUTAL HONESTY...',
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="w-full"
    >
      <CRTEffect className="rounded-lg overflow-hidden">
        <div className="bg-black border-4 border-[#00ff00]/40 rounded-lg p-8 md:p-12">
          <div className="flex flex-col items-center gap-6">
            {/* Robot animation */}
            <motion.div
              animate={{ 
                y: [0, -10, 0],
                rotate: [0, -3, 3, 0]
              }}
              transition={{ 
                duration: 2, 
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className="text-6xl md:text-8xl"
            >
              🤖
            </motion.div>

            {/* Indeterminate progress bar — a glowing pulse travels across
                continuously so the screen never looks frozen on long files.
                (A determinate 0→100% fill would hit 100% and sit, which reads
                as "stuck" while the engine is still working.) */}
            <div className="w-full max-w-md">
              <div className="h-2 bg-[#00ff00]/15 rounded-full overflow-hidden relative">
                <motion.div
                  className="absolute top-0 bottom-0 rounded-full"
                  style={{
                    width: '40%',
                    background: 'linear-gradient(90deg, rgba(0,255,0,0) 0%, #00ff00 50%, rgba(0,255,0,0) 100%)',
                    boxShadow: '0 0 16px rgba(0, 255, 0, 0.9)',
                  }}
                  initial={{ left: '-40%' }}
                  animate={{ left: '100%' }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                />
              </div>
            </div>

            {/* Cycling messages */}
            <div className="h-6 overflow-hidden">
              {loadingMessages.map((msg, i) => (
                <motion.p
                  key={i}
                  className="text-[#00ff00] font-mono text-sm text-center"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ 
                    opacity: [0, 1, 1, 0],
                    y: [20, 0, 0, -20]
                  }}
                  transition={{
                    duration: 2,
                    delay: i * 1.5,
                    repeat: Infinity,
                    repeatDelay: loadingMessages.length * 1.5 - 2,
                  }}
                  style={{ position: i === 0 ? 'relative' : 'absolute' }}
                >
                  {msg}
                </motion.p>
              ))}
            </div>

            {/* Sound wave */}
            <div className="flex items-end gap-1 h-12">
              {[...Array(20)].map((_, i) => (
                <motion.div
                  key={i}
                  className="w-1.5 bg-[#00ff00] rounded-full"
                  animate={{
                    height: [8, 40, 16, 48, 8],
                  }}
                  transition={{
                    duration: 0.8,
                    repeat: Infinity,
                    delay: i * 0.05,
                    ease: "easeInOut",
                  }}
                  style={{
                    boxShadow: '0 0 8px rgba(0, 255, 0, 0.6)',
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </CRTEffect>
    </motion.div>
  );
}