import React, { useState } from 'react';
import { Database, ChevronRight } from 'lucide-react';
import { DNA_REGISTRY } from './dnaRegistryData';

export default function DNARegistry({ onApplyPatch, onLoadBannedPatch }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-4">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between font-mono text-[#00ff00] text-sm font-bold tracking-wider"
      >
        <span className="flex items-center gap-2">
          <Database className="w-4 h-4" /> ACTIVE SONG DNA REGISTRY
          <span className="font-mono text-[9px] text-[#00ff00]/40 font-normal">— {DNA_REGISTRY.length} architectures</span>
        </span>
        <ChevronRight className={`w-4 h-4 transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>

      {open && (
        <div className="mt-4 space-y-3">
          <p className="font-mono text-[9px] text-[#00ff00]/40 tracking-widest uppercase">
            Load a registered DNA to populate your architect settings
          </p>
          {DNA_REGISTRY.map(dna => (
            <div key={dna.id} className="border border-[#00ff00]/20 rounded p-3 hover:border-[#00ff00]/40 hover:bg-[#00ff00]/5 transition-all">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-[9px] text-[#00ff00]/40 tracking-widest">{dna.id}</span>
                    <span className="font-mono text-xs text-white font-bold">{dna.name}</span>
                  </div>
                  <p className="font-mono text-[10px] text-[#00ff00]/60">{dna.style}</p>
                  <p className="font-mono text-[9px] text-white/30 mt-1 leading-relaxed">{dna.key_tech}</p>
                </div>
                <button
                  onClick={() => {
                    onApplyPatch(dna.patch);
                    if (dna.banned_words_patch && onLoadBannedPatch) onLoadBannedPatch(dna.banned_words_patch);
                    setOpen(false);
                  }}
                  className="shrink-0 font-mono text-xs px-3 py-1.5 bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] rounded hover:bg-[#00ff00]/20 transition-all"
                >
                  LOAD
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}