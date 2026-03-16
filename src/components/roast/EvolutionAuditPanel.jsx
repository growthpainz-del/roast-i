import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronUp } from 'lucide-react';

const AUDIT_ROWS = [
  {
    feature: 'Logic',
    old: 'Passive Description: Hoping the AI understands "gritty" and "energy."',
    master: 'Active Somatics: Forcing specific physical reactions (stutters, slides).',
  },
  {
    feature: 'Bass Logic',
    old: '"Heavy bass, industrial grit." → Frequency Mud',
    master: '"Deep resonant melodic log drum slides." → Surgical Weight',
  },
  {
    feature: 'Vocal Logic',
    old: '"Aggressive rap." → Constant shouting, no dynamics',
    master: '"Intimate bone-dry whisper" vs. "Heavy Vocal Stacks." → The Slingshot Effect',
  },
  {
    feature: 'Rhythmic Hook',
    old: '"No reverse, no breaks." → Slurred, soft delivery',
    master: '"No Ree Verse,, no breaks." → Percussive Stutter-Step',
  },
  {
    feature: 'The "Matter"',
    old: 'Background distortion / white noise.',
    master: 'Negative space (silence) + 60Hz Log Drum satisfaction.',
  },
];

const SCIENCE = [
  {
    title: 'The Frequency Vacuum',
    color: '#00ccff',
    body: '350Hz High-Pass on melodies clears a "hole" in the center of the frequency range. When the Log Drum hits that hole, it feels massive — zero competition.',
  },
  {
    title: 'The "Ree Verse" Stumble',
    color: '#ff44aa',
    body: 'Breaking the word forces the AI\'s token delivery to pause. In music theory: Syncopation. It creates "the itch" only scratched by the beat landing on the one.',
  },
  {
    title: 'Dynamic Range',
    color: '#ccff00',
    body: 'Old version = Flatline of loud. Master version = Mountain Range. Deep valleys (whispers) + high peaks (stadium choruses). Humans perceive energy through change, not volume.',
  },
];

const DELTA = {
  evolution_delta: 'Underwhelming → Kinetic Master',
  major_technical_win: "Phonetic Stutter-Step ('Ree Verse')",
  major_sonic_win: 'Log Drum replacing Industrial Noise',
  psychological_win: "Transition from 'Struggle' to 'Dominance'",
  song_status: 'DNA_LOCKED_100%',
};

export default function EvolutionAuditPanel() {
  const [open, setOpen] = useState(false);
  const [scienceOpen, setScienceOpen] = useState(null);

  return (
    <div className="border border-[#ccff00]/30 rounded-lg overflow-hidden bg-black">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-[#ccff00] animate-pulse" />
          <div className="text-left">
            <div className="font-mono text-xs text-[#ccff00] font-black tracking-widest">EVOLUTION AUDIT — SMOKING GUN</div>
            <div className="font-mono text-[9px] text-white/30 tracking-wide">Underwhelming v1 → Kinetic Master v12.0</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[9px] px-2 py-0.5 rounded border border-[#ccff00]/30 text-[#ccff00]/70">DNA_LOCKED ✓</span>
          {open
            ? <ChevronUp className="w-3.5 h-3.5 text-[#ccff00]/50" />
            : <ChevronDown className="w-3.5 h-3.5 text-[#ccff00]/50" />}
        </div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden border-t border-[#ccff00]/10"
          >
            <div className="px-4 py-4 space-y-5">

              {/* Comparison Table */}
              <div className="rounded-lg overflow-hidden border border-white/10">
                <div className="grid grid-cols-3 bg-white/5 px-3 py-2">
                  <span className="font-mono text-[9px] text-white/30 uppercase tracking-widest">FEATURE</span>
                  <span className="font-mono text-[9px] text-red-400/60 uppercase tracking-widest">UNDERWHELMING v1</span>
                  <span className="font-mono text-[9px] text-[#ccff00]/60 uppercase tracking-widest">MASTER v12.0</span>
                </div>
                {AUDIT_ROWS.map((row, i) => (
                  <div key={i} className="grid grid-cols-3 px-3 py-2.5 border-t border-white/5 gap-2">
                    <span className="font-mono text-[10px] text-white/60 font-bold leading-snug">{row.feature}</span>
                    <span className="font-mono text-[9px] text-red-400/60 leading-snug">{row.old}</span>
                    <span className="font-mono text-[9px] text-[#ccff00]/80 leading-snug">{row.master}</span>
                  </div>
                ))}
              </div>

              {/* The Science */}
              <div className="space-y-2">
                <div className="font-mono text-[9px] text-white/20 tracking-widest uppercase border-b border-white/5 pb-1">
                  WHY IT WORKS — THE SCIENCE
                </div>
                {SCIENCE.map((s, i) => (
                  <div
                    key={i}
                    className="rounded overflow-hidden border"
                    style={{ borderColor: s.color + '30', background: s.color + '08' }}
                  >
                    <button
                      onClick={() => setScienceOpen(p => p === i ? null : i)}
                      className="w-full flex items-center justify-between px-3 py-2 hover:opacity-80 transition-opacity"
                    >
                      <span className="font-mono text-[10px] font-black tracking-wide" style={{ color: s.color }}>{s.title}</span>
                      {scienceOpen === i
                        ? <ChevronUp className="w-3 h-3" style={{ color: s.color }} />
                        : <ChevronDown className="w-3 h-3" style={{ color: s.color }} />}
                    </button>
                    <AnimatePresence initial={false}>
                      {scienceOpen === i && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden"
                        >
                          <p className="px-3 pb-3 font-mono text-[9px] text-white/50 leading-relaxed border-t" style={{ borderColor: s.color + '15' }}>
                            {s.body}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
              </div>

              {/* Delta JSON */}
              <div className="rounded px-3 py-3 bg-[#ccff00]/5 border border-[#ccff00]/20 space-y-1.5">
                <div className="font-mono text-[9px] text-[#ccff00]/50 tracking-widest uppercase mb-2">CREATIVE BIBLE — EVOLUTION DELTA</div>
                {Object.entries(DELTA).map(([k, v]) => (
                  <div key={k} className="flex gap-2 font-mono text-[9px] leading-relaxed">
                    <span className="text-white/30 shrink-0">"{k}":</span>
                    <span className={k === 'song_status' ? 'text-[#ccff00] font-black' : 'text-white/60'}>"{v}"</span>
                  </div>
                ))}
              </div>

              {/* Final verdict */}
              <div className="rounded px-3 py-2 bg-white/3 border border-white/10">
                <p className="font-mono text-[9px] text-white/40 leading-relaxed">
                  You took a song trying to be too many things at once and refined it into a{' '}
                  <span className="text-white/80 font-black">Somatic Weapon</span>.
                  Clean. Arrogant. It has <span className="text-[#ccff00]">"the matter."</span>
                </p>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}