import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import CRTEffect from '../crt/CRTEffect';
import MetricsPanel from './MetricsPanel';

export default function RoastDisplay({ data, currentTime }) {
  const [displayedText, setDisplayedText] = useState('');
  const [isTyping, setIsTyping] = useState(true);

  useEffect(() => {
    if (!data?.verdict) return;
    
    setDisplayedText('');
    setIsTyping(true);
    
    let index = 0;
    const text = data.verdict;
    
    const typeInterval = setInterval(() => {
      if (index < text.length) {
        setDisplayedText(text.slice(0, index + 1));
        index++;
      } else {
        clearInterval(typeInterval);
        setIsTyping(false);
      }
    }, 20);

    return () => clearInterval(typeInterval);
  }, [data?.verdict]);

  if (!data) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="w-full"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main roast display */}
        <div className="lg:col-span-2">
          <CRTEffect className="rounded-lg overflow-hidden">
            <div className="bg-black border-4 border-[#00ff00]/40 rounded-lg p-6 md:p-8 min-h-[300px]">
              {/* Terminal header */}
              <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[#00ff00]/20">
                <div className="w-3 h-3 rounded-full bg-red-500/80" />
                <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
                <div className="w-3 h-3 rounded-full bg-green-500/80" />
                <span className="ml-2 text-[#00ff00]/50 text-xs font-mono">
                  ROAST_TERMINAL v2.0 — DELTA-AWARE ANALYSIS
                </span>
              </div>

              {/* Source URL — the roast carries the render it scored */}
              {data.track_url && (
                <div className="mb-4 -mt-1 text-xs font-mono text-[#00ff00]/40 break-all">
                  <span className="text-[#00ff00]/30">SRC &gt; </span>
                  <a href={data.track_url} target="_blank" rel="noreferrer" className="hover:text-[#00ff00] underline decoration-dotted">
                    {data.track_url}
                  </a>
                </div>
              )}

              {/* Verdict content */}
              <div className="font-mono text-[#00ff00] leading-relaxed">
                <span className="text-[#00ff00]/50">$ ./analysis --final-verdict</span>
                <br /><br />
                <pre className="whitespace-pre-wrap text-sm md:text-base">
                  {displayedText}
                  {isTyping && (
                    <motion.span
                      animate={{ opacity: [1, 0] }}
                      transition={{ duration: 0.5, repeat: Infinity }}
                      className="inline-block w-2 h-4 bg-[#00ff00] ml-1"
                    />
                  )}
                </pre>
              </div>

              {/* Status bar */}
              <div className="mt-6 pt-3 border-t border-[#00ff00]/20 flex items-center justify-between text-xs font-mono text-[#00ff00]/50">
                <span>STATUS: {isTyping ? 'ROASTING...' : 'COMPLETE'}</span>
                <span className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${isTyping ? 'bg-yellow-500 animate-pulse' : 'bg-[#00ff00]'}`} />
                  {isTyping ? 'PROCESSING' : 'READY'}
                </span>
              </div>
            </div>
          </CRTEffect>
        </div>

        {/* Metrics sidebar */}
        <div className="lg:col-span-1">
          <MetricsPanel metrics={data.metrics} />
        </div>
      </div>
    </motion.div>
  );
}