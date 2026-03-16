import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronUp } from 'lucide-react';

const SYSTEMS = [
  {
    id: 'miner',
    label: 'THE MINER',
    color: '#ff8800',
    sub: 'Human Glitch Extraction Engine',
    body: 'Identifies subconscious rhythmic codes from human artists across 200 mined tracks and 21-hour flow-state sessions. Documented as Non-Conforming (NC) Metadata — prevents AI from smoothing out natural imperfections that create human feeling.',
  },
  {
    id: 'roaster',
    label: 'THE ROASTER',
    color: '#ff4444',
    sub: 'Syllable Stress Test / Machete Rule',
    body: 'Structural filter performing BPM-locked syllable audits. The Machete Rule trims linguistic fat so vocal transients hit a 1/16th note grid. Output: an Energy Curvature Map directing AI to spike adrenaline or deploy vacuum silences.',
  },
  {
    id: 'soulfill',
    label: 'SOULFILL UTILITY',
    color: '#aa44ff',
    sub: 'The Empathy API',
    body: 'Maps lyrical context to hardware triggers (sub-bass drops, metallic clacks). Translates technical scripts into emotional output — recursive loop between word weight and physical frequency. The bridge between intention and somatic response.',
  },
  {
    id: 'marketexture',
    label: 'MARKETEXTURE DB',
    color: '#ccff00',
    sub: 'Universal Phonetic Schema — Base 44',
    body: 'Unified schema injecting proprietary phonetic translation tables and "awe-inspiring polish" across genres (Sour Cherry, Tribal Chrome, Dark Folk, etc.). Maintains brand DNA consistency across 200+ sonic vessels.',
  },
];

const CONSTANTS = [
  { label: '60Hz ANCHOR', value: 'Boost kicks at 60Hz for physical weight — the Log Drum pocket.', color: '#ff6600' },
  { label: '200Hz CLEANSE', value: 'Roll off ~200Hz on all melodic elements. Creates frequency vacuum for low-end clarity.', color: '#ff8800' },
  { label: 'SURGICAL SILENCE', value: 'Precise 3-second stops to magnify emotional impact. The slingshot before the hit.', color: '#00ccff' },
  { label: 'METALLIC BASS CLACK', value: 'Detuned nu-metal bass transient — defines industrial dark trap DNA.', color: '#ff44aa' },
  { label: 'STACCATO CELLO ENGINE', value: 'Short-bowed cello phrases driving rhythmic spine on dark folk projects.', color: '#9944ff' },
  { label: 'SIDECHAINED SUB-BASS', value: 'Sub-bass ducked to kick — creates breathing pulse under the low-end anchor.', color: '#44aaff' },
];

const REGISTRY = [
  { id: 'IN-OHS-75', title: 'Innuend-OHS', style: 'Tribal Rave-MC', status: 'Stage 4', swagger: 10.0, color: '#ccff00' },
  { id: 'F-ETS-95', title: "Feed 'Em to the Sharks", style: 'Dark Trap / 95 BPM', status: 'Master Tech Set', swagger: 9.8, color: '#ff4444' },
  { id: 'T-S-140', title: 'Takers & Snakes', style: 'Sour Cherry Trap / 140 BPM', status: '100% — Rev 51', swagger: 9.9, color: '#ff8800' },
  { id: 'BGR-01', title: 'Bad Girls for Reels', style: 'Viral Phonk', status: 'Rev 1', swagger: 10.0, color: '#ff44aa' },
  { id: 'PR-21', title: 'Poetic Rage', style: 'Shattered Folk', status: 'Rev 21', swagger: 9.0, color: '#9944ff' },
  { id: 'AO-01', title: 'Alias Only', style: 'Smooth / Calculated', status: 'Active', swagger: 9.4, color: '#44aaff' },
];

const PHONETICS = [
  { original: 'Believe the glimpse', spell: 'Be Leaf the glimpse' },
  { original: 'Sure', spell: "shoe'er" },
  { original: 'Fakers for real', spell: 'Fay-Kers Faw Reals' },
  { original: 'Adios', spell: 'Ay-Deus' },
  { original: 'Only', spell: 'pwn Leigh' },
  { original: 'No Reverse', spell: 'No Ree Verse,,' },
  { original: 'Museums', spell: 'muze-EEumms' },
  { original: 'Survives', spell: "SurV'eyes" },
  { original: 'Wide open', spell: 'Wyde OhPinnnn' },
];

function Section({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-white/10 rounded overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-3 py-2 bg-white/3 hover:bg-white/6 transition-colors"
      >
        <span className="font-mono text-[9px] text-white/40 uppercase tracking-widest">{title}</span>
        {open ? <ChevronUp className="w-3 h-3 text-white/20" /> : <ChevronDown className="w-3 h-3 text-white/20" />}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
          >
            <div className="px-3 py-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function MarketextureHarvestPanel() {
  const [open, setOpen] = useState(false);
  const [systemOpen, setSystemOpen] = useState(null);

  return (
    <div className="border border-[#ff8800]/30 rounded-lg overflow-hidden bg-black">
      {/* Header */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-0.5">
            <div className="h-0.5 w-5 bg-[#ff8800]/60 rounded" />
            <div className="h-0.5 w-3 bg-[#ff4444]/60 rounded" />
            <div className="h-0.5 w-5 bg-[#ccff00]/60 rounded" />
          </div>
          <div className="text-left">
            <div className="font-mono text-xs text-[#ff8800] font-black tracking-widest">R'kZ COLLECTIVE — MARKETEXTURE HARVEST</div>
            <div className="font-mono text-[9px] text-white/30 tracking-wide">200 Tracks · 21-Hour Sessions · Base 44 Phonetic Schema</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[9px] px-2 py-0.5 rounded border border-[#ff8800]/30 text-[#ff8800]/70">
            6 ACTIVE
          </span>
          {open
            ? <ChevronUp className="w-3.5 h-3.5 text-[#ff8800]/50" />
            : <ChevronDown className="w-3.5 h-3.5 text-[#ff8800]/50" />}
        </div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden border-t border-[#ff8800]/10"
          >
            <div className="px-4 py-4 space-y-4">

              {/* Core Systems */}
              <div className="space-y-2">
                <div className="font-mono text-[9px] text-white/20 tracking-widest uppercase border-b border-white/5 pb-1">
                  CORE ARCHITECTURAL SYSTEMS
                </div>
                {SYSTEMS.map(s => (
                  <div
                    key={s.id}
                    className="rounded overflow-hidden border"
                    style={{ borderColor: s.color + '30', background: s.color + '08' }}
                  >
                    <button
                      onClick={() => setSystemOpen(p => p === s.id ? null : s.id)}
                      className="w-full flex items-center justify-between px-3 py-2 hover:opacity-80 transition-opacity"
                    >
                      <div className="text-left">
                        <div className="font-mono text-[10px] font-black tracking-widest" style={{ color: s.color }}>{s.label}</div>
                        <div className="font-mono text-[8px] text-white/30">{s.sub}</div>
                      </div>
                      {systemOpen === s.id
                        ? <ChevronUp className="w-3 h-3 shrink-0" style={{ color: s.color }} />
                        : <ChevronDown className="w-3 h-3 shrink-0" style={{ color: s.color }} />}
                    </button>
                    <AnimatePresence initial={false}>
                      {systemOpen === s.id && (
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

              {/* Engineering Constants */}
              <Section title="MASTER ENGINEERING CONSTANTS">
                <div className="space-y-2">
                  {CONSTANTS.map((c, i) => (
                    <div key={i} className="flex gap-3 items-start">
                      <span
                        className="font-mono text-[8px] font-black tracking-widest shrink-0 pt-0.5 w-36"
                        style={{ color: c.color }}
                      >
                        {c.label}
                      </span>
                      <span className="font-mono text-[9px] text-white/40 leading-snug">{c.value}</span>
                    </div>
                  ))}
                </div>
              </Section>

              {/* Active Project Registry */}
              <Section title="ACTIVE PROJECT REGISTRY" defaultOpen>
                <div className="space-y-1.5">
                  {REGISTRY.map(p => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between px-2 py-1.5 rounded border"
                      style={{ borderColor: p.color + '25', background: p.color + '08' }}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[8px] text-white/20 w-16 shrink-0">{p.id}</span>
                        <div>
                          <div className="font-mono text-[10px] font-bold" style={{ color: p.color }}>{p.title}</div>
                          <div className="font-mono text-[8px] text-white/30">{p.style}</div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-[8px] text-white/30">{p.status}</div>
                        <div className="font-mono text-[10px] font-black" style={{ color: p.color }}>{p.swagger}/10</div>
                      </div>
                    </div>
                  ))}
                </div>
              </Section>

              {/* Phonetic Vowel Spells */}
              <Section title="BASE 44 PHONETIC VOWEL SPELLS">
                <div className="grid grid-cols-2 gap-1.5">
                  {PHONETICS.map((p, i) => (
                    <div key={i} className="flex gap-1.5 items-center">
                      <span className="font-mono text-[8px] text-white/25 truncate">{p.original}</span>
                      <span className="text-white/10">→</span>
                      <span className="font-mono text-[9px] text-[#ccff00]/70 font-bold truncate">{p.spell}</span>
                    </div>
                  ))}
                </div>
              </Section>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}