import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronUp, AlertTriangle, Minus } from 'lucide-react';

const FLAG_STYLES = {
  rush: { color: 'text-red-400', border: 'border-red-400/30', bg: 'bg-red-400/5', icon: AlertTriangle, label: 'RUSH' },
  drag: { color: 'text-yellow-400', border: 'border-yellow-400/30', bg: 'bg-yellow-400/5', icon: AlertTriangle, label: 'DRAG' },
  inconsistent: { color: 'text-orange-400', border: 'border-orange-400/30', bg: 'bg-orange-400/5', icon: AlertTriangle, label: '≠ SECTION AVG' },
};

export default function SyllableAnnotationView({ annotations, bpm, feel }) {
  const [expanded, setExpanded] = useState(false);

  const flagged = annotations.filter(a => a.flag && !a.isHeader && !a.isEmpty);
  const total = annotations.filter(a => !a.isHeader && !a.isEmpty).length;

  if (!annotations || annotations.length === 0) return null;

  return (
    <div className="border border-[#00ff00]/20 rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(p => !p)}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-[#00ff00]/5 hover:bg-[#00ff00]/10 transition-colors"
      >
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] text-[#00ff00] tracking-widest font-bold">▸ SYLLABLE MATH</span>
          {bpm && (
            <span className="font-mono text-[9px] text-[#00ff00]/40">
              {bpm} BPM · {feel || 'straight'} feel
            </span>
          )}
          <span className={`font-mono text-[9px] px-2 py-0.5 rounded border ${
            flagged.length > 0 ? 'text-red-400 border-red-400/30 bg-red-400/5' : 'text-[#00ff00]/50 border-[#00ff00]/20'
          }`}>
            {flagged.length} flag{flagged.length !== 1 ? 's' : ''} / {total} lines
          </span>
        </div>
        {expanded ? <ChevronUp className="w-3 h-3 text-[#00ff00]/40" /> : <ChevronDown className="w-3 h-3 text-[#00ff00]/40" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-3 py-3 space-y-1 max-h-72 overflow-y-auto">
              {annotations.map((a, i) => {
                if (a.isHeader) {
                  return (
                    <div key={i} className="font-mono text-[9px] text-[#00ff00]/30 uppercase tracking-widest pt-2 pb-0.5">
                      [{a.raw.replace(/[\[\]]/g, '')}]
                    </div>
                  );
                }
                if (a.isEmpty) return <div key={i} className="h-1" />;

                const flagStyle = a.flag ? FLAG_STYLES[a.flag] : null;
                const Icon = flagStyle?.icon || AlertTriangle;

                return (
                  <div
                    key={i}
                    className={`flex items-start gap-2 px-2 py-1.5 rounded border ${
                      flagStyle
                        ? `${flagStyle.border} ${flagStyle.bg}`
                        : 'border-transparent'
                    }`}
                  >
                    {/* Flag icon */}
                    <div className="mt-0.5 shrink-0">
                      {flagStyle ? (
                        <Icon className={`w-3 h-3 ${flagStyle.color}`} />
                      ) : (
                        <Minus className="w-3 h-3 text-[#00ff00]/20" />
                      )}
                    </div>

                    {/* Lyric line */}
                    <div className="flex-1 min-w-0">
                      <span className={`font-mono text-[11px] leading-relaxed break-words ${
                        flagStyle ? flagStyle.color : 'text-[#00ff00]/60'
                      }`}>
                        {a.raw}
                      </span>
                      {a.flagDetail && (
                        <div className={`font-mono text-[9px] mt-0.5 ${flagStyle?.color || ''} opacity-70`}>
                          {flagStyle?.label} — {a.flagDetail}
                          {a.hasPhoneticMarkers && <span className="ml-1 text-cyan-400">[PHONETIC]</span>}
                        </div>
                      )}
                    </div>

                    {/* Weight badge */}
                    <div className={`shrink-0 font-mono text-[9px] px-1.5 py-0.5 rounded border ${
                      flagStyle
                        ? `${flagStyle.color} ${flagStyle.border}`
                        : 'text-[#00ff00]/30 border-[#00ff00]/10'
                    }`}>
                      {a.weight}b
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}