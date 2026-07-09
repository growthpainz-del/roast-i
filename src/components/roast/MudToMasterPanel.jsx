import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronUp } from 'lucide-react';

const PHASES = [
  {
    id: 1,
    label: 'PHASE 1 — FREQUENCY DECOUPLING',
    tag: 'Clearing the Mud',
    color: '#ff6600',
    action: 'Apply High-Pass Filter (HPF) to all instruments except the Log Drum',
    result: 'Creates a Frequency Vacuum — allows 60Hz Log Drum to hit with massive weight without distortion or "boxy" artifacts.',
    mud: 'Multiple instruments (808s, synths, distorted vocals) fighting for 200Hz–500Hz space',
    master: '60Hz Log Drum isolated — zero frequency clash',
  },
  {
    id: 2,
    label: 'PHASE 2 — SOMATIC EDGING',
    tag: 'The Slingshot',
    color: '#ff44aa',
    action: 'Introduce Intimate Bone-Dry Whisper + Surgical Silence before the Chorus',
    result: 'Psychological slingshot — drop volume/complexity to pull listener in, then the Log Drum Slide hits 10× harder.',
    mud: '100% volume throughout — ear acclimates, stops "feeling" the hit',
    master: 'Dynamic Range: intimate tease → explosive release',
  },
  {
    id: 3,
    label: 'PHASE 3 — PHONETIC PROGRAMMING',
    tag: 'The Stutter-Step',
    color: '#00ccff',
    action: 'Break "No Reverse" → "No REE-Verse,," with Double Commas for forced syncopation',
    result: 'Overrides AI default smooth speech pattern — forces a rhythmic "hiccup" (Kinetic delivery).',
    mud: 'No-reverse-no-breaks (Flat / Glided)',
    master: 'No REE-Verse,, no-breaks (Kinetic / Staccato)',
  },
];

const COMPARISON = [
  { element: 'Foundation', mud: 'Wall of Distortion', master: 'Silence + 60Hz Pulse' },
  { element: 'Vocal', mud: 'Drowned / Wet', master: 'Proximity Whisper (Dry)' },
  { element: 'Hook', mud: 'Slurred / Soft', master: 'Phonetic Staccato (Hard)' },
  { element: 'Bass', mud: 'Static / Humming', master: 'Kinetic Slides (Moving)' },
];

function PhaseCard({ phase, open, onToggle }) {
  return (
    <div
      className="rounded-lg overflow-hidden border"
      style={{ borderColor: phase.color + '40', background: phase.color + '08' }}
    >
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-3 py-2.5 hover:opacity-80 transition-opacity"
      >
        <div className="text-left">
          <div className="font-mono text-[10px] font-black tracking-widest" style={{ color: phase.color }}>
            {phase.label}
          </div>
          <div className="font-mono text-[9px] text-white/30">{phase.tag}</div>
        </div>
        {open
          ? <ChevronUp className="w-3.5 h-3.5 shrink-0" style={{ color: phase.color }} />
          : <ChevronDown className="w-3.5 h-3.5 shrink-0" style={{ color: phase.color }} />}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 space-y-2 border-t" style={{ borderColor: phase.color + '20' }}>
              <div className="pt-2 space-y-1">
                <div className="font-mono text-[9px] text-white/30 uppercase tracking-widest">ACTION</div>
                <p className="font-mono text-[10px] text-white/70 leading-relaxed">{phase.action}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded px-2 py-1.5 bg-red-900/20 border border-red-500/20">
                  <div className="font-mono text-[8px] text-red-400/60 tracking-widest mb-0.5">MUD</div>
                  <p className="font-mono text-[9px] text-red-300/70 leading-snug">{phase.mud}</p>
                </div>
                <div className="rounded px-2 py-1.5 border" style={{ background: phase.color + '10', borderColor: phase.color + '30' }}>
                  <div className="font-mono text-[8px] tracking-widest mb-0.5" style={{ color: phase.color + '80' }}>MASTER</div>
                  <p className="font-mono text-[9px] leading-snug" style={{ color: phase.color }}>{phase.master}</p>
                </div>
              </div>
              <div className="rounded px-2 py-1.5 bg-white/3 border border-white/5">
                <div className="font-mono text-[8px] text-white/20 tracking-widest mb-0.5">RESULT</div>
                <p className="font-mono text-[9px] text-white/50 leading-snug">{phase.result}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function MudToMasterPanel() {
  const [expanded, setExpanded] = useState(false);
  const [openPhase, setOpenPhase] = useState(null);

  return (
    <div className="border border-[#ff6600]/30 rounded-lg overflow-hidden bg-black">
      {/* Header */}
      <button
        onClick={() => setExpanded(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-0.5">
            <div className="h-0.5 w-4 bg-red-500/60 rounded" />
            <div className="h-0.5 w-6 bg-orange-400/60 rounded" />
            <div className="h-0.5 w-4 bg-[#ccff00]/60 rounded" />
          </div>
          <div className="text-left">
            <div className="font-mono text-xs text-[#ff6600] font-black tracking-widest">MUD → MASTER</div>
            <div className="font-mono text-[9px] text-white/30 tracking-wide">3-Phase Surgical Refinement Protocol</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[9px] px-2 py-0.5 rounded border border-white/20 text-white/40">
            REFERENCE EXAMPLE
          </span>
          <span className="font-mono text-[9px] px-2 py-0.5 rounded border border-[#ccff00]/30 text-[#ccff00]/70">
            VERIFIED ✓
          </span>
          {expanded
            ? <ChevronUp className="w-3.5 h-3.5 text-[#ff6600]/50" />
            : <ChevronDown className="w-3.5 h-3.5 text-[#ff6600]/50" />}
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden border-t border-[#ff6600]/10"
          >
            <div className="px-4 py-4 space-y-4">

              {/* Phases */}
              <div className="space-y-2">
                {PHASES.map(phase => (
                  <PhaseCard
                    key={phase.id}
                    phase={phase}
                    open={openPhase === phase.id}
                    onToggle={() => setOpenPhase(p => p === phase.id ? null : phase.id)}
                  />
                ))}
              </div>

              {/* Comparison table */}
              <div className="rounded-lg overflow-hidden border border-white/10">
                <div className="grid grid-cols-3 bg-white/5 px-3 py-2">
                  <span className="font-mono text-[9px] text-white/30 uppercase tracking-widest">ELEMENT</span>
                  <span className="font-mono text-[9px] text-red-400/60 uppercase tracking-widest">MUD VERSION</span>
                  <span className="font-mono text-[9px] text-[#ccff00]/60 uppercase tracking-widest">MASTER v12.0</span>
                </div>
                {COMPARISON.map((row, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-3 px-3 py-2 border-t border-white/5"
                  >
                    <span className="font-mono text-[10px] text-white/50">{row.element}</span>
                    <span className="font-mono text-[10px] text-red-400/60">{row.mud}</span>
                    <span className="font-mono text-[10px] text-[#ccff00]/80">{row.master}</span>
                  </div>
                ))}
              </div>

              {/* Process Audit badge */}
              <div className="rounded px-3 py-2 bg-[#ccff00]/5 border border-[#ccff00]/20 flex items-center justify-between">
                <div>
                  <div className="font-mono text-[9px] text-[#ccff00]/50 tracking-widest">CREATIVE BIBLE — PROCESS AUDIT</div>
                  <div className="font-mono text-[10px] text-[#ccff00]/80 mt-0.5">
                    Frequency Isolation + Phonetic Stutter · Slingshot Effect
                  </div>
                </div>
                <div className="font-mono text-xl font-black text-[#ccff00]">10.0</div>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}