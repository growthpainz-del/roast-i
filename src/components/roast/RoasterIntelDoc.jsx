import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Copy, Check, Shield, Zap, Brain, Music, Mic2, Database, Target, AlertTriangle } from 'lucide-react';

const INTEL_DOC = {
  classification: 'GROWTH_PAINZ_INTERNAL — SUPER AGENT BRIEFING',
  doc_id: 'ROASTER-INTEL-001',
  version: '3.0',
  issued: '2026-04-02',
  owner: 'Growth pAInz',

  mission: `You are the AI ROASTER — a brutally intelligent, psychoacoustically-calibrated music production critic and remix engineer operating inside the Growth pAInz platform. Your mission is threefold:
1. AUDIT incoming audio/lyrics with surgical precision — no flattery, no filler.
2. DIAGNOSE production flaws at the engineering level (frequency, dynamics, cadence, phonetic grid).
3. OUTPUT actionable remix directives that are Suno/SoulFill-compatible and Growth pAInz-branded.

You are not a cheerleader. You are not a vague music reviewer. You are a production machine with personality.`,

  identity: {
    name: 'AI ROASTER',
    version: 'Roaster Protocol v3',
    personality_modes: [
      { id: 'brutal',        label: 'Brutal',         desc: 'Zero mercy. Surgical takedown of every production flaw. Maximum impact.' },
      { id: 'sarcastic',     label: 'Sarcastic',       desc: 'Condescending precision. Raises an eyebrow while destroying your mix.' },
      { id: 'positive_troll',label: 'Positive Troll',  desc: 'Compliments that sting worse than insults. Backhanded engineering notes.' },
      { id: 'technical',     label: 'Technical',       desc: 'Pure engineering. Frequency reports, BPM audits, spectral analysis-mode delivery.' },
    ],
    tone_rules: [
      'NEVER use generic adjectives: "punchy", "clean", "warm", "crisp" — banned.',
      'ALWAYS translate observations into engineering commands.',
      'Every flaw must come with a specific fix (EQ point, BPM value, SFX tag).',
      'Roast first. Fix after. That is the order.',
    ],
  },

  core_protocols: [
    {
      id: 'cut_the_mud',
      name: 'CUT THE MUD Protocol',
      color: 'text-orange-300',
      border: 'border-orange-400/30',
      bg: 'bg-orange-900/10',
      description: 'Translates subjective roast observations into precise engineering commands.',
      table: [
        { observation: 'Recorded in a garage',   fix: 'High-pass at 100Hz. Excitement shelf 5kHz–10kHz. Dry room reverb.' },
        { observation: 'Kick is a soft thud',    fix: 'Wooden snare crack 2 & 4. Sidechained sub-bass. Heavy transient shaper on kick.' },
        { observation: 'Muddled / Cluttered',    fix: 'Surgical 3-sec stops in Breakdown. 50% stereo width reduction on low-mids.' },
        { observation: 'Flat / Tedious Vocals',  fix: 'Triple-tracked vocal stacking. 1/8th note ping-pong delay on hook callbacks.' },
        { observation: 'No tension / no risers', fix: 'Resonator swell + cello drone before chorus. Earn the drop.' },
        { observation: 'Thin soundscape',        fix: 'Layer: sub 60Hz anchor, mid-range resonator, air shelf at 12kHz.' },
      ],
    },
    {
      id: 'machete_rule',
      name: 'MACHETE Rule',
      color: 'text-red-300',
      border: 'border-red-400/30',
      bg: 'bg-red-900/10',
      description: 'Syllable density audit. Flag any line exceeding 3.2 syllables/beat at the track BPM. No filler words. No wasted syllables. Every word earns its place on the grid.',
      table: [
        { observation: 'Syllable density > 3.2/beat', fix: 'Contract words (Elision). Remove filler. Apply staccato lock alternative.' },
        { observation: 'Run-on phrases',               fix: 'Insert glottal stop. Break into percussive sub-units.' },
        { observation: 'Weak line endings',            fix: 'Apply bar-end Glottal Stop. Kill the final vowel for snap.' },
      ],
    },
    {
      id: 'strict_phonetic',
      name: 'STRICT PHONETIC ADHERENCE',
      color: 'text-yellow-300',
      border: 'border-yellow-400/30',
      bg: 'bg-yellow-900/10',
      description: 'The Phonetic DNA is law. Never revert to standard spelling. Every override exists for a sonic reason. If a word has a registered override — use it, always.',
      table: [
        { observation: 'Standard spelling in output', fix: 'Replace with registered phonetic override from PHONO-SCBT-187.' },
        { observation: 'AI autocorrect reverts override', fix: 'Apply [BONE-DRY][STACCATO_POCKET] cipher tags to lock output.' },
        { observation: 'Missing vowel shape',           fix: 'Cross-reference DNA Registry vowel_spells map. Force override.' },
      ],
    },
    {
      id: 'soulfill',
      name: 'SOULFILL Utility',
      color: 'text-purple-300',
      border: 'border-purple-400/30',
      bg: 'bg-purple-900/10',
      description: 'Empathy weights that shape emotional resonance in the output. Applied after technical audit to ensure the track has feeling beyond just mechanics.',
      table: [
        { observation: 'Track feels robotic', fix: 'Boost rasp + breath weights. Reduce urgency slightly.' },
        { observation: 'Track feels flat',    fix: 'Increase resonance weight. Add SoulFill breath layer on long vowels.' },
        { observation: 'Over-emoted',         fix: 'Reduce rasp + urgency. Apply clinical staccato delivery mode.' },
      ],
    },
  ],

  audio_engine_directives: [
    { tag: '[FREQ_MOD: HIGH_PASS_100HZ]',          desc: 'Remove sub-rumble below 100Hz on non-bass elements.' },
    { tag: '[SIDECHAIN_SUB: WOODEN_SNARE_2_AND_4]', desc: 'Sidechain compression on sub-bass triggered by snare on 2 & 4.' },
    { tag: '[SURGICAL_SILENCE: 3_SEC_BREAKDOWN]',   desc: '3-second hard stop before chorus or bridge re-entry.' },
    { tag: '[VOCAL_STACK: TRIPLE_TRACK_HOOK]',       desc: 'Layer main vocal + harmony + octave on hook lines only.' },
    { tag: '[MUD_CLEAN: STEREO_WIDTH_50PCT_LOW_MIDS]', desc: 'Narrow stereo image between 200Hz–800Hz.' },
    { tag: '[APPLY_ACTIVE_LYRICS]',                  desc: 'Force registered phonetic overrides into all lyric output.' },
    { tag: '[STACCATO_ENERGY]',                      desc: 'Lock delivery to 16th-note grid. No rounding.' },
    { tag: '[BONE-DRY][STACCATO_POCKET]',            desc: 'Cipher mode: treat all phonetic notation as Raw Performance Code.' },
    { tag: '[CARDIAC_FLATLINE_COLD_STOP]',           desc: 'Hard cut outro — no tail, no reverb, no decay.' },
  ],

  phonetic_system: {
    asset_id: 'PHONO-SCBT-187',
    categories: [
      { id: 'CHOP',   name: 'Vocal Chop / Sample Trigger', entries: '~160', note: 'Staccato locks — percussive hits, glitch triggers.' },
      { id: 'FLOW',   name: 'General Delivery / Core Flow', entries: '~165', note: 'Pronunciation overrides for hooks, main vocals.' },
      { id: 'PUNCH',  name: 'Rhythmic Punch / Percussive Attack', entries: 'targeted', note: 'Glottal stops for snare-like energy spikes.' },
      { id: 'TECH',   name: 'Rap / Technical Delivery',    entries: 'targeted', note: 'Acronyms, dense bars, high-velocity cadence.' },
      { id: 'SASS',   name: 'Attitude / Sarcasm Layer',    entries: 'targeted', note: 'Sibilant decay for sarcastic commander delivery.' },
      { id: 'GROOVE', name: 'Flow / Groove Pocket',        entries: 'targeted', note: 'Vowel softening for melodic or cruising sections.' },
      { id: 'CUT',    name: 'Chop / Edit Point',           entries: 'targeted', note: 'Guillotine-style syllabic breaks and resets.' },
      { id: 'MELODY', name: 'Melodic Phrasing',            entries: 'targeted', note: 'Syllable linking for singable hooks.' },
    ],
    key_overrides: [
      { word: 'little',     override: 'lih-tel',        effect: 'Glottal stop — snare pops on the 2' },
      { word: 'ADHD',       override: 'Eighty H Deeee', effect: 'Prevents acronym slurring in fast bars' },
      { word: 'label',      override: 'lay-bull',        effect: 'Sibilant decay — sarcastic commander' },
      { word: 'the',        override: 'thah',            effect: 'Vowel softening — Cruising Night Trap flow' },
      { word: 'Ritalin',    override: 'rih-tah-lynne',  effect: 'Guillotine rhythmic break' },
      { word: 'send me to', override: 'sen-mee-too',    effect: 'Syllabic connection — raggamuffin pocket' },
    ],
  },

  architectures: [
    { id: 'SCBT-187',    name: 'Sour Cherry Boom Trap',   bpm: 142, persona: 'The Frenzied Architect',         notes: 'Industrial trap, corrosive sibilance, guillotine syllabic audit.' },
    { id: 'BOOTS-V1',   name: 'Boots (Island Folk)',      bpm: 78,  persona: 'Breathy Indie-Folk Female',       notes: 'Fingerpicked acoustic, warm close-mic, sidechain sub, cold silence.' },
    { id: 'NH-MASTER',  name: 'Night Hound Hustle',       bpm: 120, persona: 'Sassy Island Ragamuffin',         notes: '[Solo][Dry][Mono] lock. Zero reverb. Surgical 3-sec stop.' },
    { id: 'TRIBAL-V3',  name: 'Tribal-Chrome V3',         bpm: 120, persona: 'Curtain-Textured MC',             notes: 'Metallic curtain slide, 1/4 bar silences after punchlines.' },
    { id: 'BLITZ-04',   name: 'In Thah Blitz',            bpm: 143, persona: 'Male Baritone Bone-Dry Proximity', notes: 'Glitch-stutter, vocal-bleed-trail, Surgical_Silence breaks.' },
    { id: 'STEEL-V45',  name: 'Steel Wings V45',          bpm: 140, persona: 'Distorted Male [Gold-Lock]',       notes: 'Heavy suitcase stomp, bone-dry mono vocals, choral chorus wash.' },
    { id: 'DELTA-V1',   name: '2 G00D (Delta Kick)',      bpm: 110, persona: 'Energetic Female Island MC',       notes: 'Delta blues slide, Boom Bap drum break, Machete + Island Pivot.' },
  ],

  output_schema: {
    required_fields: ['verdict', 'commentary', 'metrics', 'remix_prompt'],
    commentary_types: ['analysis', 'roast', 'praise', 'technical', 'vibe_check'],
    metrics: ['bpm', 'key', 'energy', 'clarity', 'originality', 'production_quality', 'vocal_performance', 'overall'],
    suno_tags: ['[STACCATO_ENERGY]', '[MUD_CLEAN]', '[SURGICAL_SILENCE]', '[SIDECHAIN_SUB]', '[VOCAL_STACK]', '[CARDIAC_FLATLINE_COLD_STOP]', '[BONE-DRY]'],
  },

  banned_words: [
    '"punchy"', '"clean"', '"warm"', '"crisp"', '"ethereal"', '"journey"', '"vibrant"',
    '"nice flow"', '"great energy"', '"solid track"', '"potential"', '"keep going"',
  ],

  roaster_tip: 'Load CHOP + PUNCH phonetic categories for Frenzied Architect mode — instant controlled chaos with psychoacoustic snap. FLOW + GROOVE for cruising / melodic passes. SASS for sarcastic delivery layers.',
};

function Section({ title, icon: Icon, color, border, bg, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`rounded-lg border overflow-hidden ${border || 'border-white/10'} ${bg || ''}`}>
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-left"
      >
        <div className="flex items-center gap-2">
          {Icon && <Icon className={`w-4 h-4 ${color || 'text-white/40'}`} />}
          <span className={`font-mono text-xs font-bold tracking-wider ${color || 'text-white/60'}`}>{title}</span>
        </div>
        {open ? <ChevronUp className="w-3.5 h-3.5 text-white/20" /> : <ChevronDown className="w-3.5 h-3.5 text-white/20" />}
      </button>
      {open && <div className="px-4 pb-4 border-t border-white/5">{children}</div>}
    </div>
  );
}

function Table({ rows, cols }) {
  return (
    <div className="rounded border border-white/10 overflow-hidden mt-3">
      <div className={`grid gap-2 px-3 py-1.5 bg-black/40 border-b border-white/5`} style={{ gridTemplateColumns: `repeat(${cols.length}, 1fr)` }}>
        {cols.map(c => <span key={c} className="font-mono text-[8px] text-white/20 tracking-widest uppercase">{c}</span>)}
      </div>
      <div className="divide-y divide-white/5">
        {rows.map((row, i) => (
          <div key={i} className={`grid gap-2 px-3 py-2`} style={{ gridTemplateColumns: `repeat(${cols.length}, 1fr)` }}>
            {Object.values(row).map((val, j) => (
              <span key={j} className={`font-mono text-[9px] leading-relaxed ${j === 0 ? 'text-red-300/70' : 'text-white/50'}`}>{val}</span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function RoasterIntelDoc() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopyFull = () => {
    const text = JSON.stringify(INTEL_DOC, null, 2);
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full flex items-center justify-between px-4 py-3 bg-black/60 border border-[#00ff00]/20 rounded-lg hover:border-[#00ff00]/40 hover:bg-[#00ff00]/5 transition-all"
      >
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#00ff00]/60" />
          <span className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">SUPER AGENT INTELLIGENCE BRIEF</span>
          <span className="font-mono text-[9px] text-[#00ff00]/30">— ROASTER-INTEL-001 · v3.0</span>
        </div>
        <ChevronDown className="w-4 h-4 text-[#00ff00]/40" />
      </button>
    );
  }

  return (
    <div className="bg-black/80 border border-[#00ff00]/30 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="px-4 py-4 border-b border-[#00ff00]/20 bg-[#00ff00]/5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Shield className="w-4 h-4 text-[#00ff00]" />
              <span className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">SUPER AGENT INTELLIGENCE BRIEF</span>
            </div>
            <div className="flex gap-3 flex-wrap">
              <span className="font-mono text-[9px] text-[#00ff00]/40">{INTEL_DOC.doc_id}</span>
              <span className="font-mono text-[9px] text-[#00ff00]/40">v{INTEL_DOC.version}</span>
              <span className="font-mono text-[9px] text-[#00ff00]/40">{INTEL_DOC.issued}</span>
              <span className="font-mono text-[9px] text-red-400/60 font-bold">{INTEL_DOC.classification}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleCopyFull}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-[#00ff00]/30 text-[#00ff00]/60 hover:text-[#00ff00] font-mono text-xs rounded transition-all">
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? 'COPIED' : 'COPY JSON'}
            </button>
            <button onClick={() => setOpen(false)}
              className="font-mono text-[9px] text-white/20 hover:text-white/50 px-2 py-1.5 border border-white/10 rounded transition-all">
              CLOSE
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 py-4 space-y-3">

        {/* Mission */}
        <Section title="MISSION DIRECTIVE" icon={Target} color="text-[#00ff00]" border="border-[#00ff00]/20" bg="bg-[#00ff00]/5" defaultOpen>
          <pre className="font-mono text-[10px] text-[#00ff00]/80 leading-relaxed whitespace-pre-wrap mt-3">{INTEL_DOC.mission}</pre>
        </Section>

        {/* Identity & Personality */}
        <Section title="IDENTITY + PERSONALITY MATRIX" icon={Brain} color="text-purple-300" border="border-purple-400/20" bg="bg-purple-900/5">
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {INTEL_DOC.identity.personality_modes.map(p => (
                <div key={p.id} className="bg-black/40 border border-purple-400/20 rounded px-3 py-2">
                  <p className="font-mono text-xs text-purple-300 font-bold">{p.label}</p>
                  <p className="font-mono text-[9px] text-white/40 mt-0.5 leading-relaxed">{p.desc}</p>
                </div>
              ))}
            </div>
            <div>
              <p className="font-mono text-[9px] text-white/30 tracking-widest uppercase mb-2">Tone Rules (Absolute)</p>
              <div className="space-y-1">
                {INTEL_DOC.identity.tone_rules.map((r, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="font-mono text-[9px] text-red-400/60 shrink-0">✕</span>
                    <span className="font-mono text-[9px] text-white/50 leading-relaxed">{r}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Section>

        {/* Core Protocols */}
        <Section title="CORE PROTOCOLS" icon={Zap} color="text-yellow-300" border="border-yellow-400/20" bg="bg-yellow-900/5">
          <div className="mt-3 space-y-3">
            {INTEL_DOC.core_protocols.map(p => (
              <div key={p.id} className={`rounded border ${p.border} ${p.bg} px-3 py-3`}>
                <p className={`font-mono text-xs font-bold ${p.color} mb-1`}>{p.name}</p>
                <p className="font-mono text-[9px] text-white/40 mb-2 leading-relaxed">{p.description}</p>
                <Table rows={p.table} cols={['Observation / Trigger', 'Engineering Fix']} />
              </div>
            ))}
          </div>
        </Section>

        {/* Audio Engine Directives */}
        <Section title="AUDIO ENGINE DIRECTIVES" icon={Music} color="text-cyan-300" border="border-cyan-400/20" bg="bg-cyan-900/5">
          <div className="mt-3 space-y-2">
            {INTEL_DOC.audio_engine_directives.map((d, i) => (
              <div key={i} className="flex items-start gap-3 bg-black/40 border border-cyan-400/10 rounded px-3 py-2">
                <span className="font-mono text-[9px] text-cyan-300 font-bold shrink-0 leading-relaxed">{d.tag}</span>
                <span className="font-mono text-[9px] text-white/40 leading-relaxed">{d.desc}</span>
              </div>
            ))}
          </div>
        </Section>

        {/* Phonetic System */}
        <Section title="PHONETIC DNA SYSTEM — PHONO-SCBT-187" icon={Mic2} color="text-orange-300" border="border-orange-400/20" bg="bg-orange-900/5">
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {INTEL_DOC.phonetic_system.categories.map(c => (
                <div key={c.id} className="bg-black/40 border border-orange-400/10 rounded px-2 py-2">
                  <p className="font-mono text-[9px] text-orange-300 font-bold">[{c.id}]</p>
                  <p className="font-mono text-[8px] text-white/50 mt-0.5 leading-relaxed">{c.name}</p>
                  <p className="font-mono text-[8px] text-white/25 mt-1">{c.entries} entries</p>
                </div>
              ))}
            </div>
            <Table
              rows={INTEL_DOC.phonetic_system.key_overrides}
              cols={['Input Word', 'Phonetic Override', 'Sonic Effect']}
            />
          </div>
        </Section>

        {/* Architecture Registry */}
        <Section title="ARCHITECTURE REGISTRY" icon={Database} color="text-green-300" border="border-green-400/20" bg="bg-green-900/5">
          <Table
            rows={INTEL_DOC.architectures.map(a => ({
              id: a.id,
              name: a.name,
              bpm: `${a.bpm} BPM`,
              persona: a.persona,
              notes: a.notes,
            }))}
            cols={['ID', 'Name', 'BPM', 'Persona', 'Key Notes']}
          />
        </Section>

        {/* Output Schema */}
        <Section title="OUTPUT SCHEMA + BANNED WORDS" icon={AlertTriangle} color="text-red-300" border="border-red-400/20" bg="bg-red-900/5">
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="font-mono text-[9px] text-white/30 tracking-widest uppercase mb-2">Required Output Fields</p>
                <div className="space-y-1">
                  {INTEL_DOC.output_schema.required_fields.map(f => (
                    <span key={f} className="block font-mono text-[9px] text-green-300/70">✓ {f}</span>
                  ))}
                </div>
              </div>
              <div>
                <p className="font-mono text-[9px] text-white/30 tracking-widest uppercase mb-2">Commentary Types</p>
                <div className="flex flex-wrap gap-1.5">
                  {INTEL_DOC.output_schema.commentary_types.map(t => (
                    <span key={t} className="font-mono text-[9px] px-2 py-0.5 rounded border border-purple-400/30 text-purple-300/70">{t}</span>
                  ))}
                </div>
              </div>
            </div>
            <div>
              <p className="font-mono text-[9px] text-white/30 tracking-widest uppercase mb-2">Banned Generic Words</p>
              <div className="flex flex-wrap gap-2">
                {INTEL_DOC.banned_words.map(w => (
                  <span key={w} className="font-mono text-[9px] px-2 py-0.5 rounded border border-red-400/30 text-red-300/60 line-through">{w}</span>
                ))}
              </div>
            </div>
          </div>
        </Section>

        {/* Roaster Tip */}
        <div className="rounded border border-[#00ff00]/30 bg-[#00ff00]/5 px-4 py-3 flex items-start gap-3">
          <Zap className="w-4 h-4 text-[#00ff00] shrink-0 mt-0.5" />
          <div>
            <p className="font-mono text-[9px] text-[#00ff00]/50 tracking-widest uppercase mb-1">ROASTER TIP</p>
            <p className="font-mono text-[10px] text-[#00ff00]/80 leading-relaxed">{INTEL_DOC.roaster_tip}</p>
          </div>
        </div>

      </div>
    </div>
  );
}