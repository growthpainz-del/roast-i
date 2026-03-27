import React, { useState, useMemo } from 'react';
import { Grid, ChevronDown, ChevronUp } from 'lucide-react';

// At 142 BPM, one beat = 60/142 = 0.422s. We show 2 bars = 8 beats = 32 16th-note slots.
const SLOTS = 32; // 32 sixteenth notes = 2 bars
const BPM = 142;

// Grip type → color palette
const GRIP_COLORS = {
  'Snappy/Island':     { bg: 'bg-cyan-500',    glow: 'shadow-cyan-500/60',   text: 'text-cyan-300',   bar: '#22d3ee' },
  'Technical/Rigid':   { bg: 'bg-yellow-400',  glow: 'shadow-yellow-400/60', text: 'text-yellow-300', bar: '#facc15' },
  'Sarcastic/Lagging': { bg: 'bg-orange-500',  glow: 'shadow-orange-500/60', text: 'text-orange-300', bar: '#f97316' },
  'Cruising/Fluid':    { bg: 'bg-green-400',   glow: 'shadow-green-400/60',  text: 'text-green-300',  bar: '#4ade80' },
  'Surgical/Aggressive':{ bg: 'bg-red-500',    glow: 'shadow-red-500/60',    text: 'text-red-300',    bar: '#ef4444' },
  'default':           { bg: 'bg-purple-400',  glow: 'shadow-purple-400/60', text: 'text-purple-300', bar: '#a78bfa' },
};

// Master phonetic entries with grid position (0-31 = 16th note slot in 2-bar grid)
const PHONETIC_ENTRIES = [
  {
    input_word: 'little',
    phonetic_override: 'lih-tel',
    grip: 'Snappy/Island',
    pocket_effect: 'Glottal Stop Micro-Silence — snare pops through on the 2',
    grid_slot: 2,   // sits just before beat 1.5
    intensity: 0.85,
  },
  {
    input_word: 'ADHD',
    phonetic_override: 'Eighty H Deeee',
    grip: 'Technical/Rigid',
    pocket_effect: 'Staccato Anchor — 4 eighth-notes lock to 142 BPM grid',
    grid_slot: 8,   // beat 3
    intensity: 1.0,
  },
  {
    input_word: 'label',
    phonetic_override: 'lay-bull',
    grip: 'Sarcastic/Lagging',
    pocket_effect: 'Sibilant Drag — sits slightly behind the pocket',
    grid_slot: 13,  // beat 4.25 (pocket lag)
    intensity: 0.7,
  },
  {
    input_word: 'the',
    phonetic_override: 'thah',
    grip: 'Cruising/Fluid',
    pocket_effect: 'Vowel Softening — floats over sub-bass pump without clash',
    grid_slot: 4,   // beat 2
    intensity: 0.55,
  },
  {
    input_word: 'Ritalin',
    phonetic_override: 'rih-tah-lynne',
    grip: 'Surgical/Aggressive',
    pocket_effect: 'Guillotine Reset — hard t/n stops clear the air for next bar',
    grid_slot: 28,  // near bar 2 end
    intensity: 0.95,
  },
  {
    input_word: 'send me to',
    phonetic_override: 'sen-mee-too',
    grip: 'Cruising/Fluid',
    pocket_effect: 'Syllabic Connection — raggamuffin melodic pocket, avoids hard ee',
    grid_slot: 18,
    intensity: 0.65,
  },
];

function getColor(grip) {
  return GRIP_COLORS[grip] || GRIP_COLORS['default'];
}

// SVG waveform bar heights per slot (0-1), spikes at phonetic positions
function buildWaveform(entries) {
  const wave = Array.from({ length: SLOTS }, (_, i) => {
    // base noise floor
    const base = 0.15 + Math.sin(i * 0.8) * 0.08 + Math.random() * 0.05;
    return { height: base, entry: null, color: '#ffffff20' };
  });

  entries.forEach(e => {
    const slot = Math.min(e.grid_slot, SLOTS - 1);
    const c = getColor(e.grip);
    wave[slot] = { height: e.intensity, entry: e, color: c.bar };
    // shoulder bars
    if (slot > 0)  wave[slot - 1] = { height: e.intensity * 0.5, entry: null, color: c.bar + '80' };
    if (slot < SLOTS - 1) wave[slot + 1] = { height: e.intensity * 0.4, entry: null, color: c.bar + '60' };
  });

  return wave;
}

export default function PhoneticGridMap({ phonetic }) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(null);

  // Merge caller-supplied vowel spells as extra entries (display only)
  const entries = useMemo(() => {
    const base = [...PHONETIC_ENTRIES];
    if (phonetic?.vowel_spells) {
      Object.entries(phonetic.vowel_spells).forEach(([word, override]) => {
        if (!base.find(e => e.input_word.toLowerCase() === word.toLowerCase())) {
          base.push({
            input_word: word,
            phonetic_override: override,
            grip: 'default',
            pocket_effect: 'Custom vowel spell from active Phonetic DNA',
            grid_slot: (base.length * 3) % SLOTS,
            intensity: 0.6,
          });
        }
      });
    }
    return base;
  }, [phonetic]);

  const wave = useMemo(() => buildWaveform(entries), [entries]);

  const beatsPerBar = 4;
  const sixteenthsPerBeat = 4;

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 border-b border-[#00ff00]/10"
      >
        <div className="flex items-center gap-2">
          <Grid className="w-4 h-4 text-[#00ff00]/60" />
          <span className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">PHONETIC GRID MAP</span>
          <span className="font-mono text-[9px] text-[#00ff00]/30">— {BPM} BPM · 2-Bar Pocket View</span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-[#00ff00]/40" /> : <ChevronDown className="w-4 h-4 text-[#00ff00]/40" />}
      </button>

      {open && (
        <div className="px-4 py-4 space-y-4">
          <p className="font-mono text-[9px] text-white/30 leading-relaxed">
            Each spike = a phonetic glitch positioned on the 16th-note grid. Height = rhythmic intensity. Color = vocal grip type.
          </p>

          {/* Waveform SVG */}
          <div className="relative">
            <svg width="100%" viewBox={`0 0 ${SLOTS * 14} 80`} preserveAspectRatio="none" className="rounded">
              {/* Beat grid lines */}
              {Array.from({ length: 9 }).map((_, b) => (
                <line
                  key={b}
                  x1={b * (SLOTS / 2) * 14} y1={0}
                  x2={b * (SLOTS / 2) * 14} y2={80}
                  stroke={b % 4 === 0 ? '#00ff0040' : '#ffffff10'}
                  strokeWidth={b % 4 === 0 ? 1.5 : 0.5}
                />
              ))}
              {/* Bars */}
              {wave.map((bar, i) => {
                const x = i * 14 + 1;
                const barH = Math.max(3, bar.height * 72);
                const y = 80 - barH;
                return (
                  <rect
                    key={i}
                    x={x} y={y}
                    width={11} height={barH}
                    fill={bar.color}
                    rx={2}
                    style={{ cursor: bar.entry ? 'pointer' : 'default', filter: bar.entry ? `drop-shadow(0 0 4px ${bar.color})` : 'none' }}
                    onMouseEnter={() => bar.entry && setHovered(bar.entry)}
                    onMouseLeave={() => setHovered(null)}
                  />
                );
              })}
              {/* Phonetic labels below grid */}
              {entries.map((e, i) => {
                const slot = Math.min(e.grid_slot, SLOTS - 1);
                const x = slot * 14 + 6;
                const c = getColor(e.grip);
                return (
                  <text
                    key={i}
                    x={x} y={78}
                    textAnchor="middle"
                    fontSize={5}
                    fill={c.bar}
                    fontFamily="monospace"
                    style={{ pointerEvents: 'none' }}
                  >
                    {e.phonetic_override.split(' ')[0]}
                  </text>
                );
              })}
            </svg>

            {/* Beat markers */}
            <div className="flex justify-between mt-1 px-0.5">
              {Array.from({ length: 9 }).map((_, b) => (
                <span key={b} className="font-mono text-[8px] text-white/20">
                  {b % 4 === 0 ? `B${b / 4 + 1}` : '·'}
                </span>
              ))}
            </div>
          </div>

          {/* Hover tooltip */}
          {hovered && (
            <div className="rounded border border-white/20 bg-black/80 px-3 py-2 space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[9px] text-white/30">INPUT</span>
                <span className="font-mono text-xs text-red-400">{hovered.input_word}</span>
                <span className="text-white/20">→</span>
                <span className={`font-mono text-xs font-bold ${getColor(hovered.grip).text}`}>{hovered.phonetic_override}</span>
              </div>
              <p className="font-mono text-[9px] text-white/60 leading-relaxed">{hovered.pocket_effect}</p>
              <span className={`font-mono text-[9px] font-bold ${getColor(hovered.grip).text}`}>{hovered.grip} Grip · Slot {hovered.grid_slot}/32</span>
            </div>
          )}

          {/* Legend */}
          <div className="flex flex-wrap gap-2">
            {Object.entries(GRIP_COLORS).filter(([k]) => k !== 'default').map(([grip, c]) => (
              <div key={grip} className="flex items-center gap-1.5">
                <div className={`w-2.5 h-2.5 rounded-sm`} style={{ background: c.bar }} />
                <span className="font-mono text-[9px] text-white/40">{grip}</span>
              </div>
            ))}
          </div>

          {/* Entry table */}
          <div className="rounded border border-white/10 overflow-hidden">
            <div className="grid grid-cols-[28px_80px_100px_1fr_60px] gap-2 px-3 py-1.5 bg-black/60 border-b border-white/5">
              {['SLOT', 'INPUT', 'OVERRIDE', 'POCKET EFFECT', 'GRIP'].map(h => (
                <span key={h} className="font-mono text-[8px] text-white/20 tracking-widest uppercase">{h}</span>
              ))}
            </div>
            <div className="divide-y divide-white/5">
              {entries.map((e, i) => {
                const c = getColor(e.grip);
                return (
                  <div
                    key={i}
                    className="grid grid-cols-[28px_80px_100px_1fr_60px] gap-2 px-3 py-2 items-start hover:bg-white/5 cursor-default transition-all"
                    onMouseEnter={() => setHovered(e)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    <span className="font-mono text-[10px] text-white/30 text-center">{e.grid_slot}</span>
                    <span className="font-mono text-[10px] text-red-400/80 truncate">{e.input_word}</span>
                    <span className={`font-mono text-[10px] font-bold truncate ${c.text}`}>{e.phonetic_override}</span>
                    <span className="font-mono text-[9px] text-white/40 leading-relaxed">{e.pocket_effect}</span>
                    <span className={`font-mono text-[9px] font-bold ${c.text}`}>{e.grip.split('/')[0]}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}