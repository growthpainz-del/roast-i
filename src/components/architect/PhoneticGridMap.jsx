import React, { useState, useMemo, useEffect } from 'react';
import { Grid, ChevronDown, ChevronUp, Zap } from 'lucide-react';

const BASE_BPM = 142;
const SLOTS = 32; // 32 sixteenth notes = 2 bars

const GRIP_COLORS = {
  'Snappy/Island':      { text: 'text-cyan-300',    bar: '#22d3ee' },
  'Technical/Rigid':    { text: 'text-yellow-300',  bar: '#facc15' },
  'Sarcastic/Lagging':  { text: 'text-orange-300',  bar: '#f97316' },
  'Cruising/Fluid':     { text: 'text-green-300',   bar: '#4ade80' },
  'Surgical/Aggressive':{ text: 'text-red-300',     bar: '#ef4444' },
  'default':            { text: 'text-purple-300',  bar: '#a78bfa' },
};

// tempo_elasticity modes: how the grid_slot shifts with BPM delta
const ELASTICITY_FN = {
  Linear_Compression: (slot, bpmRatio) => Math.round(slot * bpmRatio),
  Rigid_Lock:         (slot) => slot,
  Lag_Expand:         (slot, bpmRatio) => Math.round(slot / bpmRatio),
};

const PHONETIC_ENTRIES = [
  {
    phonetic_id: 'LIH-TEL-01',
    input_word: 'little',
    phonetic_override: 'lih-tel',
    grip: 'Snappy/Island',
    pocket_effect: 'Glottal Stop Micro-Silence — snare pops through on the 2',
    grid_slot: 2,
    intensity: 0.85,
    attack_ms: 12,
    decay_ms: 45,
    pocket_bias: 'On-Beat (0.0)',
    tempo_elasticity: 'Linear_Compression',
    waveform_shape: 'Square_Pulse',
    bpm_notes: {
      slow: 'Extended Gap — creates a "stumble" in the groove',
      base: 'Clean Pop — perfectly aligned for Sassy Island backbeat',
      fast: 'Micro-Clip — becomes a percussive click to keep up with snare',
    },
  },
  {
    phonetic_id: 'EIGHTY-01',
    input_word: 'ADHD',
    phonetic_override: 'Eighty H Deeee',
    grip: 'Technical/Rigid',
    pocket_effect: 'Staccato Anchor — 4 eighth-notes lock to 142 BPM grid',
    grid_slot: 8,
    intensity: 1.0,
    attack_ms: 8,
    decay_ms: 30,
    pocket_bias: 'On-Beat (0.0)',
    tempo_elasticity: 'Rigid_Lock',
    waveform_shape: 'Square_Pulse',
    bpm_notes: {
      slow: 'Languid Articulation — each syllable drawn out for sarcastic weight',
      base: 'Grid Lock — solid 8th-note anchors for the Technical Commander',
      fast: 'Machine Gun — syllables blur into single high-frequency burst',
    },
  },
  {
    phonetic_id: 'LAY-BULL-01',
    input_word: 'label',
    phonetic_override: 'lay-bull',
    grip: 'Sarcastic/Lagging',
    pocket_effect: 'Sibilant Drag — sits slightly behind the pocket',
    grid_slot: 13,
    intensity: 0.7,
    attack_ms: 20,
    decay_ms: 80,
    pocket_bias: 'Behind-Beat (+0.5)',
    tempo_elasticity: 'Lag_Expand',
    waveform_shape: 'Sawtooth_Decay',
    bpm_notes: {
      slow: 'Deep Sibilant Wash — the "l" creates a massive atmosphere tail',
      base: 'Controlled Decay — standard sarcastic elongation',
      fast: 'Sharp Friction — decay cut short to avoid bleeding into next kick',
    },
  },
  {
    phonetic_id: 'THAH-01',
    input_word: 'the',
    phonetic_override: 'thah',
    grip: 'Cruising/Fluid',
    pocket_effect: 'Vowel Softening — floats over sub-bass pump without clash',
    grid_slot: 4,
    intensity: 0.55,
    attack_ms: 6,
    decay_ms: 25,
    pocket_bias: 'On-Beat (0.0)',
    tempo_elasticity: 'Linear_Compression',
    waveform_shape: 'Sine_Fade',
    bpm_notes: {
      slow: 'Deep Float — vowel hangs in the low end with room to breathe',
      base: 'Smooth Float — no clash with sub-bass pump at 142 BPM',
      fast: 'Tight Pass — quick vowel window keeps frequency clean',
    },
  },
  {
    phonetic_id: 'RIH-TAH-01',
    input_word: 'Ritalin',
    phonetic_override: 'rih-tah-lynne',
    grip: 'Surgical/Aggressive',
    pocket_effect: 'Guillotine Reset — hard t/n stops clear the air for next bar',
    grid_slot: 28,
    intensity: 0.95,
    attack_ms: 5,
    decay_ms: 20,
    pocket_bias: 'On-Beat (0.0)',
    tempo_elasticity: 'Linear_Compression',
    waveform_shape: 'Square_Pulse',
    bpm_notes: {
      slow: 'Surgical Pause — hard stops create dramatic silence before next bar',
      base: 'Guillotine Reset — t/n stops clear air at 142 BPM standard',
      fast: 'Rapid Fire — stops compress into rapid rhythmic stabs',
    },
  },
  {
    phonetic_id: 'SEN-MEE-01',
    input_word: 'send me to',
    phonetic_override: 'sen-mee-too',
    grip: 'Cruising/Fluid',
    pocket_effect: 'Syllabic Connection — raggamuffin melodic pocket',
    grid_slot: 18,
    intensity: 0.65,
    attack_ms: 10,
    decay_ms: 35,
    pocket_bias: 'On-Beat (0.0)',
    tempo_elasticity: 'Linear_Compression',
    waveform_shape: 'Sine_Fade',
    bpm_notes: {
      slow: 'Stretched Link — syllables connect loosely with melodic space',
      base: 'Melodic Pocket — raggamuffin connection at standard tempo',
      fast: 'Clipped Bridge — syllables snap together tightly at high velocity',
    },
  },
];

function getColor(grip) {
  return GRIP_COLORS[grip] || GRIP_COLORS['default'];
}

// 16th-note duration in ms at given BPM
function sixteenthMs(bpm) {
  return Math.round(60000 / (bpm * 4));
}

// Scale slot position based on BPM and elasticity
function scaledSlot(entry, bpm) {
  const ratio = BASE_BPM / bpm;
  const fn = ELASTICITY_FN[entry.tempo_elasticity] || ELASTICITY_FN.Linear_Compression;
  return Math.min(SLOTS - 1, Math.max(0, fn(entry.grid_slot, ratio)));
}

function buildWave(entries, bpm) {
  const wave = Array.from({ length: SLOTS }, () => ({ height: 0.12, entry: null, color: '#ffffff15' }));
  entries.forEach(e => {
    const slot = scaledSlot(e, bpm);
    const c = getColor(e.grip);
    wave[slot] = { height: e.intensity, entry: e, color: c.bar };
    if (slot > 0)       wave[slot - 1] = { height: e.intensity * 0.45, entry: null, color: c.bar + '70' };
    if (slot < SLOTS-1) wave[slot + 1] = { height: e.intensity * 0.35, entry: null, color: c.bar + '55' };
  });
  return wave;
}

const BPM_PRESETS = [90, 110, 142, 160, 180];

function WaveformSVG({ wave, onHover }) {
  return (
    <svg width="100%" viewBox={`0 0 ${SLOTS * 14} 72`} preserveAspectRatio="none" className="rounded">
      {/* Beat grid lines */}
      {Array.from({ length: 9 }).map((_, b) => (
        <line key={b}
          x1={b * (SLOTS / 8) * 14} y1={0}
          x2={b * (SLOTS / 8) * 14} y2={72}
          stroke={b % 4 === 0 ? '#00ff0035' : '#ffffff0a'}
          strokeWidth={b % 4 === 0 ? 1.5 : 0.5}
        />
      ))}
      {/* Bars */}
      {wave.map((bar, i) => {
        const x = i * 14 + 1;
        const barH = Math.max(2, bar.height * 64);
        const y = 72 - barH;
        return (
          <rect key={i} x={x} y={y} width={11} height={barH} fill={bar.color} rx={2}
            style={{ cursor: bar.entry ? 'pointer' : 'default', filter: bar.entry ? `drop-shadow(0 0 3px ${bar.color})` : 'none' }}
            onMouseEnter={() => bar.entry && onHover(bar.entry)}
            onMouseLeave={() => onHover(null)}
          />
        );
      })}
    </svg>
  );
}

export default function PhoneticGridMap({ phonetic, bpm: propBpm }) {
  const [open, setOpen] = useState(false);
  const [bpm, setBpm] = useState(propBpm || BASE_BPM);

  useEffect(() => {
    if (propBpm) setBpm(propBpm);
  }, [propBpm]);
  const [hovered, setHovered] = useState(null);
  const [stressMode, setStressMode] = useState(false);

  const entries = useMemo(() => {
    const base = [...PHONETIC_ENTRIES];
    if (phonetic?.vowel_spells) {
      Object.entries(phonetic.vowel_spells).forEach(([word, override]) => {
        if (!base.find(e => e.input_word.toLowerCase() === word.toLowerCase())) {
          base.push({
            phonetic_id: `CUSTOM-${word.slice(0,4).toUpperCase()}`,
            input_word: word, phonetic_override: override,
            grip: 'default', pocket_effect: 'Custom vowel spell from active Phonetic DNA',
            grid_slot: (base.length * 3) % SLOTS, intensity: 0.6,
            attack_ms: 15, decay_ms: 40,
            pocket_bias: 'On-Beat (0.0)', tempo_elasticity: 'Linear_Compression',
            waveform_shape: 'Sine_Fade',
            bpm_notes: { slow: 'Custom entry', base: 'Custom entry', fast: 'Custom entry' },
          });
        }
      });
    }
    // Hand-crafted custom phonetics from CustomPhoneticInput
    if (phonetic?.custom_phonetics?.length) {
      phonetic.custom_phonetics.forEach((entry, i) => {
        const id = `HAND-${i}-${entry.slice(0,4).toUpperCase()}`;
        if (!base.find(e => e.phonetic_id === id)) {
          base.push({
            phonetic_id: id,
            input_word: '(custom)',
            phonetic_override: entry,
            grip: 'Surgical/Aggressive',
            pocket_effect: 'Hand-crafted stretch — Machete override active',
            grid_slot: (7 + i * 5) % SLOTS,
            intensity: 0.8,
            attack_ms: 10,
            decay_ms: 50,
            pocket_bias: 'On-Beat (0.0)',
            tempo_elasticity: 'Linear_Compression',
            waveform_shape: 'Square_Pulse',
            bpm_notes: { slow: 'Custom stretch', base: 'Custom stretch', fast: 'Custom stretch' },
            isCustom: true,
          });
        }
      });
    }
    return base;
  }, [phonetic]);

  const wave = useMemo(() => buildWave(entries, bpm), [entries, bpm]);
  const sixteenth = sixteenthMs(bpm);

  const bpmZone = bpm <= 100 ? 'slow' : bpm <= 150 ? 'base' : 'fast';
  const zoneLabel = bpm <= 100 ? '🐌 SLOUCH / DRAG' : bpm <= 150 ? '⚡ SCBT STANDARD' : '🔥 HIGH-VELOCITY';
  const zoneBorder = bpm <= 100 ? 'border-orange-500/40' : bpm <= 150 ? 'border-[#00ff00]/40' : 'border-red-500/40';
  const zoneText = bpm <= 100 ? 'text-orange-400' : bpm <= 150 ? 'text-[#00ff00]' : 'text-red-400';

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 border-b border-[#00ff00]/10"
      >
        <div className="flex items-center gap-2">
          <Grid className="w-4 h-4 text-[#00ff00]/60" />
          <span className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">PHONETIC GRID MAP</span>
          <span className="font-mono text-[9px] text-[#00ff00]/30">— Dynamic Temporal Map · Somatic Scaling</span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-[#00ff00]/40" /> : <ChevronDown className="w-4 h-4 text-[#00ff00]/40" />}
      </button>

      {open && (
        <div className="px-4 py-4 space-y-4">

          {/* BPM Control */}
          <div className={`flex items-center gap-3 px-3 py-2 rounded border ${zoneBorder} bg-black/40`}>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className={`font-mono text-xs font-bold ${zoneText}`}>{bpm} BPM — {zoneLabel}</span>
                <span className="font-mono text-[9px] text-white/30">1/16th = {sixteenth}ms</span>
              </div>
              <input
                type="range" min={60} max={200} step={1}
                value={bpm}
                onChange={e => setBpm(Number(e.target.value))}
                className="w-full accent-green-400 h-1.5"
              />
              <div className="flex justify-between mt-1">
                {BPM_PRESETS.map(p => (
                  <button key={p} onClick={() => setBpm(p)}
                    className={`font-mono text-[9px] px-2 py-0.5 rounded border transition-all ${bpm === p ? 'border-[#00ff00]/60 text-[#00ff00] bg-[#00ff00]/10' : 'border-white/10 text-white/30 hover:border-white/30'}`}
                  >{p}</button>
                ))}
              </div>
            </div>
          </div>

          {/* Waveform */}
          <div>
            <WaveformSVG wave={wave} onHover={setHovered} />
            <div className="flex justify-between mt-1 px-0.5">
              {['B1','·','·','·','B2','·','·','·','B3','·','·','·','B4','·','·','·','B5','·','·','·','B6','·','·','·','B7','·','·','·','B8','·','·','·'].map((l, i) => (
                <span key={i} className="font-mono text-[7px] text-white/15">{l}</span>
              ))}
            </div>
          </div>

          {/* Hover info */}
          {hovered && (
            <div className="rounded border border-white/20 bg-black/80 px-3 py-2 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-[9px] text-white/30 bg-white/5 px-1.5 py-0.5 rounded">{hovered.phonetic_id}</span>
                <span className="font-mono text-xs text-red-400">{hovered.input_word}</span>
                <span className="text-white/20">→</span>
                <span className={`font-mono text-xs font-bold ${getColor(hovered.grip).text}`}>{hovered.phonetic_override}</span>
              </div>
              <p className="font-mono text-[9px] text-white/50">{hovered.pocket_effect}</p>
              <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/5">
                <div className="text-center">
                  <p className="font-mono text-[8px] text-white/20 uppercase">Attack</p>
                  <p className="font-mono text-[10px] text-cyan-300">{hovered.attack_ms}ms</p>
                </div>
                <div className="text-center">
                  <p className="font-mono text-[8px] text-white/20 uppercase">Decay</p>
                  <p className="font-mono text-[10px] text-purple-300">{hovered.decay_ms}ms</p>
                </div>
                <div className="text-center">
                  <p className="font-mono text-[8px] text-white/20 uppercase">Elasticity</p>
                  <p className="font-mono text-[10px] text-yellow-300">{hovered.tempo_elasticity.replace('_',' ')}</p>
                </div>
              </div>
              <p className={`font-mono text-[9px] italic ${getColor(hovered.grip).text}`}>
                @ {bpm} BPM: {hovered.bpm_notes[bpmZone]}
              </p>
            </div>
          )}

          {/* Stress Test toggle */}
          <button
            onClick={() => setStressMode(v => !v)}
            className={`w-full flex items-center justify-center gap-2 py-2 border font-mono text-xs rounded transition-all ${stressMode ? 'border-red-500/60 bg-red-900/20 text-red-400' : 'border-[#00ff00]/20 text-[#00ff00]/50 hover:border-[#00ff00]/40'}`}
          >
            <Zap className="w-3.5 h-3.5" />
            {stressMode ? 'CLOSE STRESS TEST' : 'BPM STRESS TEST — 90 vs 142 vs 160'}
          </button>

          {stressMode && (
            <div className="space-y-3">
              {[90, 142, 160].map(testBpm => {
                const testWave = buildWave(entries, testBpm);
                const zone = testBpm <= 100 ? 'slow' : testBpm <= 150 ? 'base' : 'fast';
                const label = testBpm <= 100 ? 'SLOUCH/DRAG' : testBpm <= 150 ? 'SCBT STANDARD' : 'HIGH-VELOCITY';
                const col = testBpm <= 100 ? 'text-orange-400 border-orange-500/30' : testBpm <= 150 ? 'text-[#00ff00] border-[#00ff00]/30' : 'text-red-400 border-red-500/30';
                return (
                  <div key={testBpm} className={`rounded border px-3 py-3 bg-black/40 ${col.split(' ')[1]}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`font-mono text-xs font-bold ${col.split(' ')[0]}`}>{testBpm} BPM — {label}</span>
                      <span className="font-mono text-[9px] text-white/30">1/16th = {sixteenthMs(testBpm)}ms</span>
                    </div>
                    <WaveformSVG wave={testWave} onHover={() => {}} />
                    <div className="mt-2 space-y-1">
                      {entries.slice(0,5).map(e => (
                        <div key={e.phonetic_id} className="flex items-start gap-2">
                          <span className={`font-mono text-[9px] font-bold w-28 shrink-0 ${getColor(e.grip).text}`}>{e.phonetic_override}</span>
                          <span className="font-mono text-[9px] text-white/40 leading-relaxed">{e.bpm_notes[zone]}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Legend */}
          <div className="flex flex-wrap gap-2 pt-1 border-t border-white/5">
            {Object.entries(GRIP_COLORS).filter(([k]) => k !== 'default').map(([grip, c]) => (
              <div key={grip} className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-sm" style={{ background: c.bar }} />
                <span className="font-mono text-[9px] text-white/40">{grip}</span>
              </div>
            ))}
          </div>

          {/* Entry table */}
          <div className="rounded border border-white/10 overflow-hidden">
            <div className="grid grid-cols-[60px_80px_100px_40px_1fr] gap-2 px-3 py-1.5 bg-black/60 border-b border-white/5">
              {['ID', 'INPUT', 'OVERRIDE', 'SLOT', 'POCKET NOTE @ BPM'].map(h => (
                <span key={h} className="font-mono text-[8px] text-white/20 tracking-widest uppercase">{h}</span>
              ))}
            </div>
            <div className="divide-y divide-white/5">
              {entries.map((e) => {
                const c = getColor(e.grip);
                const slot = scaledSlot(e, bpm);
                return (
                  <div key={e.phonetic_id}
                    className="grid grid-cols-[60px_80px_100px_40px_1fr] gap-2 px-3 py-2 items-start hover:bg-white/5 transition-all cursor-default"
                    onMouseEnter={() => setHovered(e)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    <span className={`font-mono text-[8px] truncate ${e.isCustom ? 'text-yellow-400/60' : 'text-white/20'}`}>{e.isCustom ? '✦ HAND' : e.phonetic_id}</span>
                    <span className="font-mono text-[10px] text-red-400/80 truncate">{e.input_word}</span>
                    <span className={`font-mono text-[10px] font-bold truncate ${c.text}`}>{e.phonetic_override}</span>
                    <span className="font-mono text-[10px] text-white/30 text-center">{slot}</span>
                    <span className="font-mono text-[9px] text-white/40 leading-relaxed">{e.bpm_notes[bpmZone]}</span>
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