import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, ChevronDown, ChevronRight, Zap, Music, Radio, Library, Swords, Layers, Database, Upload, Mic, Hash, GitBranch, FileText, Shield, Cpu, BarChart2, Flame, Grid, Search, Send, Download, Copy, Check } from 'lucide-react';

function getSectionText(section) {
  const lines = [`=== ${section.title.toUpperCase()} ===\n`];
  if (section.content) lines.push(section.content.replace(/\*\*(.*?)\*\*/g, '$1'));
  if (section.steps) section.steps.forEach(s => lines.push(`${s.num}. ${s.label}\n${s.desc}`));
  if (section.items) section.items.forEach(i => lines.push(`${i.name}\n${i.desc}`));
  if (section.tools) section.tools.forEach(t => lines.push(`[ ${t.name} — ${t.tag} ]\n${t.desc}\nTIP: ${t.tip}`));
  if (section.entries) section.entries.forEach(e => lines.push(`${e.bpm} BPM — ${e.id} — ${e.style}`));
  if (section.tips) section.tips.forEach(t => lines.push(`${t.type}: ${t.text}`));
  return lines.join('\n\n');
}

const SECTIONS = [
  {
    id: 'overview',
    icon: BookOpen,
    title: 'What Is AI Roaster?',
    color: '#00ff00',
    content: `AI Roaster is a psychoacoustic music production engineering suite built for Growth pAInz. It bridges human creative intent and AI music generation (Suno AI) through a systematic phonetic engineering pipeline.

The core idea: AI music generators like Suno do NOT interpret standard spelling the way a human performer would. They hallucinate delivery, collapse rhythms, and ignore emotional intent. AI Roaster gives you the tools to override that — syllable by syllable.

Think of it as a translation layer between your brain and the machine.`
  },
  {
    id: 'workflow',
    icon: GitBranch,
    title: 'The Core Workflow',
    color: '#00ffcc',
    steps: [
      { num: '01', label: 'UPLOAD OR LINK', desc: 'Drop a track on the Home page or paste a Suno URL. The AI analyzes BPM, genre, mood, and vocal persona automatically.' },
      { num: '02', label: 'ROAST', desc: 'Read the AI verdict — timestamped commentary, metrics panel, mastery breakdown. This is your diagnostic report.' },
      { num: '03', label: 'ARCHITECT', desc: 'Go to the Forge. Load a DNA from the registry or build from scratch. Set your phonetic locks, sections, and lyrics.' },
      { num: '04', label: 'AUDIT', desc: 'Run the Phonetic Heat Map, Syllabic Ease Engine, and BPM Grid Visualizer to catch rhythm clashes before they hit Suno.' },
      { num: '05', label: 'EXPORT', desc: 'Hit Legit File Export or Creative Bible to get a clean Suno-ready copy-paste block with full audit trail.' },
      { num: '06', label: 'VAULT', desc: 'Save your project. It lives in the DNA Registry and Master Phonetic Library forever — reusable across all future tracks.' },
    ]
  },
  {
    id: 'pages',
    icon: Layers,
    title: 'Every Page Explained',
    color: '#ccff00',
    items: [
      {
        icon: Music,
        name: 'HOME — The Roaster',
        desc: 'Your main analysis terminal. Upload an audio file or paste a Suno link. The AI generates a full production report: BPM, energy curve, vocal critique, remix suggestions, and mastery score. Also shows the Remix Prompt panel where you can copy an optimized re-generation prompt directly into Suno.'
      },
      {
        icon: Layers,
        name: 'FORGE — The Architect',
        desc: 'Your production engineering workspace. Everything from phonetic DNA to section architecture to lyric vaulting happens here. The most powerful page in the app — see the Forge Tools section below for a full breakdown.'
      },
      {
        icon: Database,
        name: 'VAULT — The Vault Viewer',
        desc: 'Displays your Master Phonetic Library — every phonetic override ever created across all projects. Searchable, filterable, exportable. Cross-project intelligence lives here.'
      },
      {
        icon: Swords,
        name: 'BATTLE',
        desc: 'Head-to-head AI roast mode. Two tracks enter, the AI judges both on multiple dimensions. Use it to compare versions of the same track or pit two styles against each other.'
      },
      {
        icon: Radio,
        name: 'LISTEN — CoListen',
        desc: 'Synchronized group listening sessions. Host a room, invite listeners, get real-time AI commentary and emoji reactions as the track plays. All tied to a timestamp grid.'
      },
      {
        icon: Library,
        name: 'LIBRARY — Session Library',
        desc: 'Your history log. Every analysis session, co-listen room, and exported report is stored here with timestamps and quick-access links to the full data.'
      },
    ]
  },
  {
    id: 'forge',
    icon: Cpu,
    title: 'Forge Tools — Deep Dive',
    color: '#ff9900',
    tools: [
      {
        name: 'DNA Registry',
        tag: 'LOAD',
        desc: 'A library of 25+ pre-built production architectures (Sticky Love, Night Hound Hustle, RaTher\'Bee-FerGaught, etc.). Click LOAD on any entry to instantly populate the entire Forge with that project\'s BPM, phonetic locks, sections, lyrics, and banned word list. Your fastest starting point.',
        tip: 'Always load a DNA first before building from scratch — it pre-fills 80% of the work.'
      },
      {
        name: 'Track Upload Panel',
        tag: 'ANALYZE',
        desc: 'Upload an audio file directly into the Forge. The AI extracts BPM, sub-genre, mood, vocal persona, and lyric transcription and auto-fills the Global Settings fields. Phonetic DNA must still be set manually.',
        tip: 'Use this when you have a finished track you want to reverse-engineer into an architecture.'
      },
      {
        name: 'Global Settings',
        tag: 'CONFIG',
        desc: 'The core metadata for your project: Project Name, BPM, Sub-Genre, Vocal Persona, and Mood. Every other tool reads from these values. Get these right first.',
        tip: 'BPM is critical — the BPM Grid Visualizer and Phonetic Heat Map both use it for density calculations.'
      },
      {
        name: 'Phonetic DNA',
        tag: 'LOCKS',
        desc: 'Where you define your phonetic override system. Three parts: (1) Brand Tag — your 3-syllable signature phrase. (2) Staccato Locks — words that must be delivered with a hard stop. (3) Vowel Spells — a dictionary mapping standard words to phonetic spellings (e.g. "little" → "lih-tel"). (4) Hook Extension — the closing payoff line.',
        tip: 'Staccato Locks are the most powerful — they force the AI to cut air on specific syllables, creating pocket and rhythm.'
      },
      {
        name: 'Arrangement Builder',
        tag: 'STRUCTURE',
        desc: 'Build your song section by section. Each section has a Type (verse, chorus, bridge, etc.), Label, Energy description, Vocal Style note, and Production tags. Drag to reorder. These sections map directly to Suno\'s [Verse], [Chorus] tags in the generated prompt.',
        tip: 'Be specific in the Production tags — "wooden snare crack 2&4" is better than "drums".'
      },
      {
        name: 'Lyrics Vault',
        tag: 'LYRICS',
        desc: 'Paste your full lyrics here including section headers like [Verse 1], [Chorus]. The lyrics feed into every analysis tool and are embedded directly in the Suno prompt output. Phonetic spellings should already be applied in the text here.',
        tip: 'Use the Phonetic Mutator (below) to auto-apply your phonetic locks to the raw lyrics before vaulting.'
      },
      {
        name: 'BPM Grid Visualizer',
        tag: 'RHYTHM',
        desc: 'A real-time 16th-note grid that shows where your lyric words land relative to the BPM. Hit PLAY GRID to hear the pulse. Words highlighted in yellow = staccato locks. Purple = vowel spells. Green = regular words. Empty slots = rest/breath pockets.',
        tip: 'If too many consecutive slots are filled, you\'re at risk of syllabic overload — apply the Machete Rule.'
      },
      {
        name: 'Phonetic Heat Map',
        tag: 'DENSITY',
        desc: 'Scans every lyric line for rhythmic density clashes against your mood profile. Red = Machete overload (>3.2 syllables/beat). Orange = too dense for the mood. Blue = too sparse. Each flagged line gets a specific fix directive: GLOTTAL_STOP_INSERT, VOWEL_FILL_EXTEND, MACHETE_CUT, etc.',
        tip: 'Always run this after finalizing lyrics. One red line can collapse the AI\'s entire delivery.'
      },
      {
        name: 'Syllabic Ease Engine',
        tag: 'FRICTION',
        desc: 'A deeper friction scan that checks for consonant clusters, sibilant overload, vowel pileups, and complex word patterns. Scores each line 0–100. Also cross-references the Master Phonetic Library to show available overrides for flagged words.',
        tip: 'Anything below 45 is critical. Fix those lines before exporting.'
      },
      {
        name: 'Catalyst Interceptor',
        tag: 'FILTER',
        desc: 'A banned word enforcement system. Upload or build a list of words that should never appear in the final output. If any banned words are detected in your lyrics, the GENERATE PROMPT button locks until you fix them. Each banned word has a Socratic reason explaining why it breaks the architecture.',
        tip: 'The lock is intentional — it prevents you from accidentally submitting an unclean prompt to Suno.'
      },
      {
        name: 'Phonetic Mutator',
        tag: 'REWRITE',
        desc: 'Select any lyric line and the AI suggests phonetic mutations based on your Phonetic DNA profile. Shows attitude score (Sour Cherry scale), machete rule alerts, and bone-dry delivery suggestions. Hit APPLY ALL to push all mutations into the lyrics at once.',
        tip: 'Use Cipher Mode to bypass AI interpretation and enter raw phonetic notation directly.'
      },
      {
        name: 'Soul Harvester',
        tag: 'HARVEST',
        desc: 'A dedicated tab for psychoacoustic scoring of individual phonetic entries. Each override gets a score (1–10), use-case tag (CHOP / FLOW / PUNCH / MELODIC), and sonic effect description. Harvested entries sync to the Master Phonetic Library and become available across all future projects.',
        tip: 'This is where you build your cross-project intelligence. Harvest after every session.'
      },
      {
        name: 'Suno Generator',
        tag: 'PROMPT',
        desc: 'Builds a fully optimized Suno AI prompt from your entire architecture — sections, phonetic locks, lyrics, BPM, and Master Library entries combined. Hit GENERATE to get the AI-polished version. The raw structured prompt is also available to copy.',
        tip: 'The AI-polished version injects phonetic spellings inline into the lyrics so Suno renders them correctly.'
      },
      {
        name: 'Legit File Export',
        tag: 'CLEAN',
        desc: 'The final export pipeline. Strips all metadata noise, enforces the phonetic whitelist, and outputs two clean blocks: (1) JSON pseudo-prompt and (2) Pure Suno-ready lyrics. Generates a full Technical Audit Log (PHONO-SCBT-187) with replacement counts, case integrity checks, and rev history.',
        tip: 'Always export via Legit File — never copy raw from the Lyrics Vault. The cleanse pass matters.'
      },
      {
        name: 'Creative Bible Export',
        tag: 'PDF',
        desc: 'Generates a full PDF document of your project: global settings, phonetic analysis, section architecture, and complete lyrics. Your permanent production record for the track.',
        tip: 'Save one after every finalized project for your archives.'
      },
      {
        name: 'ARCHI Console',
        tag: 'AI AGENT',
        desc: 'The floating chat bubble (bottom-right of the Forge). Type any command in plain language — "inject Dark Appalachian DNA", "fix the BPM", "build 4 sections for a trap track" — and ARCHI patches the project state directly. Also has AUTO REPAIR mode which scans and fixes the entire state automatically.',
        tip: 'AUTO REPAIR is your first move when a loaded DNA feels incomplete or sparse.'
      },
    ]
  },
  {
    id: 'phonetics',
    icon: Mic,
    title: 'Understanding Phonetic Engineering',
    color: '#ff00cc',
    content: `Phonetic engineering is the core skill this app is built around. Here's what you need to know:

**Why standard spelling fails in Suno:**
When you write "little" Suno renders it with a clean pop delivery. When you write "lih-tel" it creates a glottal stop — a hard cut of air between syllables — that locks the word into the rhythmic pocket. That difference is the entire point.

**The three phonetic tools:**
- **Vowel Spells** — phonetic dictionary. Maps "forever" → "for'ver". These are reference anchors.
- **Staccato Locks** — rhythm anchors. Words that must be clipped, percussive, no sustained vowel.
- **Brand Tag** — your 3-syllable identity signature. Appears in every prompt. Creates a psychoacoustic fingerprint.

**The Machete Rule:**
Never exceed 3.2 syllables per beat. Beyond that, the AI starts rushing and the delivery collapses. When a line is too dense, cut filler words aggressively — that's the Machete.

**Cold Stops:**
Every outro ends in a sudden hard cut — no fade, no reverb tail. This prevents the AI from hallucinating an extended ending. String-slap, tape-stop, cardiac flatline — same function, different aesthetic.

**The 💩 Anchor:**
The muddy shimmer emoji in production tags is a metadata signal. It tells Suno to maintain analog grit and resist polishing the mix. It sounds absurd. It works.`
  },
  {
    id: 'library',
    icon: Database,
    title: 'The Master Phonetic Library',
    color: '#00ccff',
    content: `The Master Phonetic Library is your cross-project intelligence database. Every phonetic override you create gets scored and stored here, then made available to every future project.

**What each entry stores:**
- Input Word — the standard spelling
- Phonetic Override — the engineered spelling
- Source Type — vowel_spell / staccato_lock / custom / soul_harvest
- Use Case — CHOP / FLOW / PUNCH / MELODIC / BREATH / TEXTURE
- Sonic Effect — engineering note (e.g. "glottal stop creates snare-lock")
- Score — psychoacoustic quality rating 1–10
- BPM Context — what tempo this was engineered at
- Project Name — where it came from

**How it feeds other tools:**
The Syllabic Ease Engine pulls from it to show available overrides on flagged lines.
The Suno Generator merges it with project phonetics for a combined master prompt.
The Vault Viewer lets you search and export the entire library.

**Best practice:**
After every session, run the Soul Harvester on your best phonetic finds and sync them. Over time this library becomes your most valuable creative asset.`
  },
  {
    id: 'dna',
    icon: Hash,
    title: 'The DNA Registry — All Projects',
    color: '#ffcc00',
    entries: [
      { id: 'Boots', style: 'Sassy Island Femaleragamuffin / Cruising Night Folk', bpm: 78 },
      { id: 'Sticky Love [GOLD]', style: 'Roughneck Sheeran-Hybrid / Minimalist Folk-EDM', bpm: 105 },
      { id: 'ESA LABIA SUCIA', style: 'Latin Club / Syncopated Vowel Flow', bpm: 128 },
      { id: 'Innuend-OHS', style: 'Tribal Rave-MC / Hypnotic Chant Stack', bpm: 150 },
      { id: 'Night Hound Hustle (Final Master)', style: 'Minimalist Folktronica-House / Sassy Island Ragamuffin', bpm: 120 },
      { id: "A L'ittle ADHD — Sour Cherry (v3)", style: 'Sour Cherry Boom Trap / Industrial Trap', bpm: 142 },
      { id: "A L'ittle ADHD — Island Folk Final", style: 'Sassy Island Femaleragamuffin / Cruising Night Trap', bpm: 102 },
      { id: "A L'ittle ADHD — Soulful Roots Folk", style: 'Soulful Roots Folk / Earthy Grit', bpm: 85 },
      { id: "RaTher'Bee-FerGaught v2.1", style: 'Dark Appalachian Folk-Noir — Muddy Shimmer #200 — SPECTRAL_ANCHOR 💩', bpm: 90 },
      { id: '16-BLITZ', style: 'High-Tension Industrial Trap / Sidechained Sub Groove', bpm: 143 },
      { id: 'In Thah Blitz — Skin on Skin', style: 'Sour Cherry Sensual Trap / Syncopated Night Groove', bpm: 143 },
      { id: 'Back Up', style: 'Melodic High-tension Pole Dance Trap', bpm: 140 },
      { id: 'Feed Em to the Sharks', style: 'Industrial Dark Trap / Dark Folk', bpm: 95 },
      { id: 'Steel Wings V45', style: 'Industrial Folktronica [GOLD-LOCK]', bpm: 140 },
      { id: 'Tribal-Chrome', style: 'Syncopated Rave MC / 808 Sub-Bass', bpm: 143 },
      { id: 'Lady Night', style: 'Deep House / Rhythmic Didgeridoo Drone', bpm: 120 },
      { id: 'Sticky Rust v9.5', style: 'Dark Americana / Gothic Folk', bpm: 95 },
      { id: 'Blue Dance Shackles', style: 'Blues-Alternative / House Hybrid', bpm: 90 },
      { id: 'Salty Acid Stomp', style: 'Maritime Chaos / Steel Kazoo Acid', bpm: 155 },
      { id: '2 G00D', style: 'Delta Kick-Scratch / Boom Bap Island-MC', bpm: 110 },
      { id: 'Glitch-Stomp Rebellion', style: 'Kinetic-Folktronica V37 / EDM New Wave', bpm: 140 },
    ]
  },
  {
    id: 'tips',
    icon: Zap,
    title: 'Pro Tips & Common Mistakes',
    color: '#ff4444',
    tips: [
      { type: 'DO', text: 'Always load a DNA first — it saves 80% of setup time.' },
      { type: 'DO', text: 'Run Phonetic Heat Map before every export. One overloaded line kills the whole delivery.' },
      { type: 'DO', text: 'Use ARCHI AUTO REPAIR when a project feels incomplete. It audits and patches everything at once.' },
      { type: 'DO', text: 'Harvest your best phonetic finds after every session. The Library compounds over time.' },
      { type: 'DO', text: 'Use cold stops on every outro. String-slap, tape-stop, or cardiac flatline — pick one, use it always.' },
      { type: 'DO', text: 'Export via Legit File, not copy-paste from the Lyrics Vault. The cleanse pass strips hidden characters.' },
      { type: 'DON\'T', text: 'Don\'t leave the Catalyst Interceptor in bypass mode. It exists to protect your output quality.' },
      { type: 'DON\'T', text: 'Don\'t use standard spelling for hook words. "Love" → "Luv" at minimum. Phonetic spelling is not optional.' },
      { type: 'DON\'T', text: 'Don\'t overcrowd sections. Max 3.2 syllables/beat. The Machete Rule is non-negotiable.' },
      { type: 'DON\'T', text: 'Don\'t skip the Brand Tag. It\'s the psychoacoustic fingerprint — every prompt needs it.' },
      { type: 'DON\'T', text: 'Don\'t ignore ARCHI\'s patch suggestions. If it flags a section as sparse, it\'s right.' },
    ]
  }
];

function SectionBlock({ section, isOpen, onToggle }) {
  const Icon = section.icon;
  const [copied, setCopied] = useState(false);

  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(getSectionText(section));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="border border-[#00ff00]/20 rounded-lg overflow-hidden bg-black/40">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-white/5 transition-all"
      >
        <div className="flex items-center gap-3">
          <Icon className="w-5 h-5 shrink-0" style={{ color: section.color }} />
          <span className="font-mono font-bold text-white text-sm tracking-wider">{section.title}</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 font-mono text-[9px] text-white/30 hover:text-white/60 transition-all px-2 py-1 rounded border border-white/10 hover:border-white/20"
          >
            {copied ? <Check className="w-3 h-3 text-[#00ff00]" /> : <Copy className="w-3 h-3" />}
            {copied ? 'COPIED' : 'COPY'}
          </button>
          {isOpen
            ? <ChevronDown className="w-4 h-4 text-white/30" />
            : <ChevronRight className="w-4 h-4 text-white/30" />
          }
        </div>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-[#00ff00]/10"
          >
            <div className="px-5 py-5 space-y-5">

              {/* Plain content */}
              {section.content && (
                <div className="font-mono text-[11px] text-white/60 leading-relaxed whitespace-pre-line space-y-2">
                  {section.content.split('\n\n').map((para, i) => (
                    <p key={i}>{para.replace(/\*\*(.*?)\*\*/g, '$1')}</p>
                  ))}
                </div>
              )}

              {/* Workflow steps */}
              {section.steps && (
                <div className="space-y-3">
                  {section.steps.map(step => (
                    <div key={step.num} className="flex gap-4 items-start">
                      <span className="font-mono text-[10px] font-bold shrink-0 mt-0.5" style={{ color: section.color }}>{step.num}</span>
                      <div>
                        <p className="font-mono text-xs font-bold text-white/80 tracking-widest">{step.label}</p>
                        <p className="font-mono text-[11px] text-white/50 mt-0.5">{step.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Page items */}
              {section.items && (
                <div className="space-y-4">
                  {section.items.map(item => {
                    const ItemIcon = item.icon;
                    return (
                      <div key={item.name} className="flex gap-3 items-start">
                        <ItemIcon className="w-4 h-4 shrink-0 mt-0.5 text-white/30" />
                        <div>
                          <p className="font-mono text-xs font-bold text-white/80 tracking-wider">{item.name}</p>
                          <p className="font-mono text-[11px] text-white/50 mt-1 leading-relaxed">{item.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Forge tools */}
              {section.tools && (
                <div className="space-y-4">
                  {section.tools.map(tool => (
                    <div key={tool.name} className="rounded border border-white/5 bg-black/60 p-4 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-white/90">{tool.name}</span>
                        <span className="font-mono text-[8px] px-1.5 py-0.5 rounded border tracking-widest" style={{ color: section.color, borderColor: `${section.color}40`, background: `${section.color}10` }}>{tool.tag}</span>
                      </div>
                      <p className="font-mono text-[11px] text-white/55 leading-relaxed">{tool.desc}</p>
                      <div className="flex items-start gap-1.5 pt-1">
                        <span className="font-mono text-[9px] text-yellow-400/60 shrink-0 font-bold mt-0.5">TIP</span>
                        <p className="font-mono text-[10px] text-yellow-300/50 leading-relaxed">{tool.tip}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* DNA entries */}
              {section.entries && (
                <div className="space-y-1.5">
                  {section.entries.map(entry => (
                    <div key={entry.id} className="flex items-center gap-3 px-3 py-2 rounded border border-white/5 bg-black/40">
                      <span className="font-mono text-[10px] text-[#00ff00]/60 w-8 shrink-0">{entry.bpm}</span>
                      <span className="font-mono text-[10px] text-white/80 font-bold shrink-0">{entry.id}</span>
                      <span className="font-mono text-[9px] text-white/30 truncate">{entry.style}</span>
                    </div>
                  ))}
                  <p className="font-mono text-[9px] text-white/20 pt-1">All entries available in the Forge → DNA Registry panel. Click LOAD to activate.</p>
                </div>
              )}

              {/* Tips */}
              {section.tips && (
                <div className="space-y-2">
                  {section.tips.map((tip, i) => (
                    <div key={i} className={`flex items-start gap-2.5 px-3 py-2 rounded border ${tip.type === 'DO' ? 'border-[#00ff00]/20 bg-[#00ff00]/5' : 'border-red-500/20 bg-red-900/10'}`}>
                      <span className={`font-mono text-[9px] font-black tracking-widest shrink-0 mt-0.5 ${tip.type === 'DO' ? 'text-[#00ff00]/70' : 'text-red-400/70'}`}>{tip.type}</span>
                      <p className="font-mono text-[11px] text-white/60 leading-relaxed">{tip.text}</p>
                    </div>
                  ))}
                </div>
              )}

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Manual() {
  const [openSections, setOpenSections] = useState({ overview: true, workflow: true });

  const toggle = (id) => setOpenSections(prev => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="relative z-10 container mx-auto px-4 py-8 max-w-3xl">

        {/* Header */}
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#00ff00]/30 bg-[#00ff00]/5 mb-4">
            <BookOpen className="w-3.5 h-3.5 text-[#00ff00]/70" />
            <span className="font-mono text-[10px] text-[#00ff00]/70 tracking-widest uppercase">Growth pAInz · AI Roaster</span>
          </div>
          <h1 className="font-mono font-black text-3xl text-[#00ff00] mb-2 tracking-wide">[ OPERATOR MANUAL ]</h1>
          <p className="font-mono text-[11px] text-white/30">v1.0 — Complete guide to every tool, workflow, and system in the platform</p>
        </div>

        {/* Quick nav */}
        <div className="flex flex-wrap gap-2 mb-6 justify-center">
          {SECTIONS.map(s => (
            <button
              key={s.id}
              onClick={() => {
                setOpenSections(prev => ({ ...prev, [s.id]: true }));
                setTimeout(() => document.getElementById(`section-${s.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
              }}
              className="font-mono text-[9px] px-2.5 py-1 rounded border border-white/10 text-white/40 hover:text-white/70 hover:border-white/20 transition-all tracking-widest uppercase"
            >
              {s.title.split('—')[0].trim()}
            </button>
          ))}
        </div>

        {/* Sections */}
        <div className="space-y-3">
          {SECTIONS.map(section => (
            <div key={section.id} id={`section-${section.id}`}>
              <SectionBlock
                section={section}
                isOpen={!!openSections[section.id]}
                onToggle={() => toggle(section.id)}
              />
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="mt-10 text-center border-t border-[#00ff00]/10 pt-6">
          <p className="font-mono text-[9px] text-white/20 tracking-widest">GROWTH pAInz · PROPRIETARY ASSET · PHONO-SCBT-187 · AI ROASTER OPERATOR MANUAL v1.0</p>
        </div>
      </div>
    </div>
  );
}