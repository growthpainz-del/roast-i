import React from 'react';
import { motion } from 'framer-motion';
import { BookOpen } from 'lucide-react';

export default function SyllableTrimsPanel({ trims = [] }) {
  const [expanded, setExpanded] = React.useState(false);

  if (!trims || trims.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      className="space-y-2 px-3 py-2 rounded"
      style={{ background: 'rgba(0,255,0,0.04)', border: '1px solid rgba(0,255,0,0.2)' }}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 text-left"
      >
        <BookOpen className="w-4 h-4" style={{ color: '#CCFF00' }} />
        <span className="font-mono text-xs tracking-widest uppercase" style={{ color: '#CCFF00' }}>
          SYLLABLE_TRIMS ({trims.length})
        </span>
      </button>

      {expanded && (
        <div className="mt-2 space-y-2">
          {trims.map((trim, idx) => (
            <div key={idx} className="px-2 py-1 rounded" style={{ background: 'rgba(0,255,0,0.05)', border: '1px solid rgba(0,255,0,0.1)' }}>
              <p className="font-mono text-[10px] text-red-400/70 line-through">{trim.original}</p>
              <p className="font-mono text-[10px] text-[#00ff00] font-bold">{trim.trimmed}</p>
              <p className="font-mono text-[9px] text-[#00ff00]/50 italic mt-1">→ {trim.emphasis}</p>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}