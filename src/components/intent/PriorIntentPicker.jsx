import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { base44 } from '@/api/base44Client';

/** Normalise a track name for fuzzy matching: lowercase, strip version/remix suffixes */
function normaliseTitle(title = '') {
  return title
    .toLowerCase()
    .replace(/\s*[\(\[].+[\)\]]/g, '')   // strip (Remastered), [v3], etc.
    .replace(/\s+v\d[\d.]*$/i, '')        // strip trailing v765, v2.3
    .replace(/\s+remix$/i, '')
    .replace(/\s+remaster(ed)?$/i, '')
    .trim();
}

function titlesMatch(a, b) {
  const na = normaliseTitle(a);
  const nb = normaliseTitle(b);
  if (!na || !nb) return false;
  // exact normalised match, or one contains the other
  return na === nb || na.includes(nb) || nb.includes(na);
}

function formatDate(isoString) {
  if (!isoString) return '—';
  try {
    return new Date(isoString).toLocaleString('en-CA', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export default function PriorIntentPicker({ trackName, onSelect, onFresh }) {
  const [records, setRecords] = useState(null); // null = loading
  const [selected, setSelected] = useState(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        // Fetch recent analyses that have a declared_intent field
        const all = await base44.entities.Analysis.list('-created_date', 50);
        if (cancelled) return;
        const matches = all.filter(a =>
          a.declared_intent &&
          typeof a.declared_intent === 'object' &&
          Object.keys(a.declared_intent).length > 0 &&
          titlesMatch(a.track_name, trackName)
        );
        setRecords(matches);
      } catch {
        setRecords([]);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [trackName]);

  const handleConfirm = () => {
    if (!selected) return;
    onSelect(selected.declared_intent);
  };

  if (records === null) {
    return (
      <div className="flex items-center gap-2 py-6 justify-center">
        <RefreshCw className="w-4 h-4 text-[#00ff00]/40 animate-spin" />
        <span className="font-mono text-[10px] text-[#00ff00]/40">Scanning prior sessions…</span>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      {/* Header */}
      <div className="space-y-1">
        <p className="font-mono text-xs text-[#00ff00]/80 tracking-widest">
          ▸ PRIOR INTENT RECORDS — {normaliseTitle(trackName).toUpperCase()}
        </p>
        <p className="font-mono text-[10px] text-[#00ff00]/40">
          {records.length === 0
            ? 'No prior intent found for this title.'
            : `${records.length} record${records.length !== 1 ? 's' : ''} found. Pick one to confirm, or start fresh.`}
        </p>
      </div>

      {/* List */}
      {records.length > 0 && (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {records.map((rec) => {
            const intent = rec.declared_intent;
            const isSelected = selected?.id === rec.id;
            return (
              <button
                key={rec.id}
                onClick={() => { setSelected(rec); setConfirming(false); }}
                className={`w-full text-left px-4 py-3 rounded border transition-all font-mono ${
                  isSelected
                    ? 'bg-[#00ff00]/15 border-[#00ff00]/70'
                    : 'bg-black/60 border-[#00ff00]/20 hover:border-[#00ff00]/50 hover:bg-[#00ff00]/5'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    {/* Track name as stored */}
                    <div className="text-[#00ff00] text-xs font-bold truncate">{rec.track_name}</div>
                    {/* Key intent summary */}
                    <div className="text-[#00ff00]/60 text-[10px] leading-relaxed">
                      {[intent.genre, intent.subgenre].filter(Boolean).join(' / ')}
                      {intent.bpm ? ` · ${intent.bpm} BPM` : ''}
                      {intent.feel ? ` · ${intent.feel}` : ''}
                    </div>
                    {intent.vocal_style && (
                      <div className="text-[#00ff00]/40 text-[10px]">vocal: {intent.vocal_style}</div>
                    )}
                    {intent.emotional_target && (
                      <div className="text-[#00ff00]/40 text-[10px]">target: {intent.emotional_target}</div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <div className="flex items-center gap-1 text-[#00ff00]/40 text-[10px]">
                      <Clock className="w-3 h-3" />
                      {formatDate(rec.created_date)}
                    </div>
                    {isSelected && (
                      <span className="px-2 py-0.5 bg-[#00ff00]/20 border border-[#00ff00]/50 rounded text-[#00ff00] text-[9px] font-bold tracking-widest">
                        SELECTED
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Confirm panel — only appears after a selection */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="border border-[#00ff00]/40 rounded bg-[#00ff00]/5 px-4 py-3 space-y-2"
          >
            <p className="font-mono text-[10px] text-[#00ff00]/70">
              ⚠ Confirm this is the correct intent for <span className="text-[#00ff00]">{selected.track_name}</span> — not an earlier version with different vocals/style.
            </p>
            <div className="flex gap-2">
              <button
                onClick={handleConfirm}
                className="flex-1 flex items-center justify-center gap-1 py-2 bg-[#00ff00]/20 border border-[#00ff00]/60 text-[#00ff00] font-mono text-xs font-bold rounded hover:bg-[#00ff00]/30 transition-all"
              >
                <ChevronRight className="w-3 h-3" />
                LOAD THIS INTENT + PROCEED
              </button>
              <button
                onClick={() => setSelected(null)}
                className="px-4 py-2 bg-transparent border border-[#00ff00]/20 text-[#00ff00]/40 font-mono text-xs rounded hover:border-[#00ff00]/40 hover:text-[#00ff00]/60 transition-all"
              >
                CANCEL
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Divider */}
      <div className="relative flex items-center gap-3">
        <div className="flex-1 h-px bg-[#00ff00]/15" />
        <span className="font-mono text-[10px] text-[#00ff00]/30">OR</span>
        <div className="flex-1 h-px bg-[#00ff00]/15" />
      </div>

      {/* Fresh entry escape */}
      <button
        onClick={onFresh}
        className="w-full flex items-center justify-center gap-2 py-2.5 border border-[#00ff00]/30 rounded text-[#00ff00]/60 font-mono text-xs hover:border-[#00ff00]/60 hover:text-[#00ff00] hover:bg-[#00ff00]/5 transition-all"
      >
        <Plus className="w-3 h-3" />
        NONE OF THESE — DECLARE FRESH INTENT
      </button>
    </motion.div>
  );
}