import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, ChevronDown, ChevronUp, CheckCircle2 } from 'lucide-react';

export default function AGTLProtocolLog() {
  const [versions, setVersions] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    loadVersions();
  }, []);

  const loadVersions = async () => {
    const v = await base44.entities.AGTLProtocolVersion.list('-version_number', 20);
    setVersions(v || []);
  };

  const currentVersion = versions.find(v => v.is_current);

  return (
    <div className="border border-[#00ff00]/20 rounded bg-black/60 font-mono">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-3 text-[#00ff00]/70 hover:text-[#00ff00] transition-colors"
      >
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4" />
          <span className="text-xs font-bold">PROTOCOL VERSION CONTROL</span>
          {currentVersion && (
            <span className="text-xs border border-[#00ff00]/30 px-2 py-0.5 rounded text-[#00ff00]">
              {currentVersion.version}
            </span>
          )}
        </div>
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 border-t border-[#00ff00]/10 pt-3 space-y-2">
              {versions.length === 0 && (
                <div className="text-xs text-[#00ff00]/30 text-center py-3">
                  R'kZ v1.0.0 — Awaiting first ratified amendment.
                </div>
              )}
              {versions.map((v, i) => (
                <div
                  key={v.id}
                  className={`text-xs p-2 rounded border ${v.is_current ? 'border-[#00ff00]/40 bg-[#00ff00]/5' : 'border-[#00ff00]/10'}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      {v.is_current && <CheckCircle2 className="w-3 h-3 text-[#00ff00]" />}
                      <span className={`font-bold ${v.is_current ? 'text-[#00ff00]' : 'text-[#00ff00]/50'}`}>
                        {v.version}
                      </span>
                    </div>
                    <span className="text-[#00ff00]/30 text-[10px]">
                      {v.ratified_at ? new Date(v.ratified_at).toLocaleDateString() : ''}
                    </span>
                  </div>
                  <div className="text-[#00ff00]/60">{v.amendment_description}</div>
                  {v.fix_tag_added && (
                    <div className="text-green-400/50 text-[10px] mt-1">+ {v.fix_tag_added}</div>
                  )}
                  {v.evidence && (
                    <div className="text-[#00ff00]/30 text-[10px] mt-1">{v.evidence}</div>
                  )}
                  {v.ratified_by && (
                    <div className="text-[#00ff00]/20 text-[10px] mt-1">Ratified by: {v.ratified_by}</div>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}