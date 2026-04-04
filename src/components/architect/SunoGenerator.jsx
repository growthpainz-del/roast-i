import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Music, Copy, Check, Zap, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// ─── Section type → Suno style tags ──────────────────────────────────────────
const SECTION_STYLE_MAP = {
  intro:      ['[Intro]', 'sparse instrumentation', 'build tension'],
  verse:      ['[Verse]', 'melodic flow', 'conversational delivery'],
  chorus:     ['[Chorus]', 'anthemic hook', 'full arrangement'],
  bridge:     ['[Bridge]', 'tension break', 'harmonic shift'],
  outro:      ['[Outro]', 'fade resolution', 'driving groove'],
  pre_chorus: ['[Pre-Chorus]', 'rising energy', 'build to drop'],
  hook:       ['[Hook]', 'sticky phrase', 'repeat anchor'],
  breakdown:  ['[Breakdown]', 'stripped back', 'silence tension'],
  drop:       ['[Drop]', 'peak energy', 'full bass hit'],
  refrain:    ['[Refrain]', 'melodic repeat', 'chant lock'],
};

function getSectionTags(section) {
  const key = (section.type || section.label || '').toLowerCase().replace(/\s+/g, '_');
  return SECTION_STYLE_MAP[key] || [`[${section.label}]`, section.energy || 'mid energy'];
}

// ─── Build the master prompt string ─────────────────────────────────────────
function buildSunoPrompt(state, libraryEntries) {
  const { phonetic = {}, sections = [], bpm, sub_genre, vocal_persona, mood, lyrics, project_name } = state;

  // Merge project phonetics + master library
  const projectOverrides = phonetic.vowel_spells || {};
  const libOverrides = {};
  libraryEntries.forEach(e => {
    if (e.input_word && e.phonetic_override) {
      libOverrides[e.input_word] = {
        override: e.phonetic_override,
        effect: e.sonic_effect || '',
        score: e.score || 5,
      };
    }
  });

  // All overrides merged — project takes precedence
  const allOverrides = { ...libOverrides };
  Object.entries(projectOverrides).forEach(([k, v]) => {
    allOverrides[k] = { override: v, effect: '', score: 10 };
  });

  // Sort by score desc for top phonetics
  const topOverrides = Object.entries(allOverrides)
    .sort((a, b) => (b[1].score || 0) - (a[1].score || 0))
    .slice(0, 12);

  // Section architecture block
  const sectionBlock = sections.map(s => {
    const tags = getSectionTags(s);
    const prod = (s.production || []).join(', ');
    return `${tags[0]} — ${s.energy || 'mid'} energy | vocal: ${s.vocal_style || 'default'} | prod: ${prod || 'organic'} | style: ${tags.slice(1).join(', ')}`;
  }).join('\n');

  // Phonetic lock block
  const phoneticBlock = topOverrides
    .map(([word, data]) => `  ${word} → "${data.override}"${data.effect ? ` [${data.effect}]` : ''}`)
    .join('\n');

  // Staccato locks
  const staccatoLine = (phonetic.staccato_locks || []).length
    ? `Staccato locks: ${phonetic.staccato_locks.join(' · ')}`
    : '';

  const lyricsBlock = lyrics?.trim()
    ? `\n── LYRICS (APPLY PHONETIC OVERRIDES INLINE) ──\n${lyrics.trim()}\n`
    : '';

  return `══ SUNO GENERATOR — ${(project_name || 'Untitled').toUpperCase()} ══
Style: ${sub_genre || 'Deep House'}
BPM: ${bpm || 120} | Mood: ${mood || 'Organic'}
Vocal Persona: ${vocal_persona || 'Default'}
Brand Tag: "${phonetic.brand_tag || ''}" | Hook: "${phonetic.hook_extension || ''}"

── SECTION ARCHITECTURE ──
${sectionBlock || '(no sections defined)'}

── MASTER PHONETIC OVERRIDES (${topOverrides.length} active) ──
${phoneticBlock || '(none)'}
${staccatoLine}
${lyricsBlock}
── SUNO RULES ──
[STRICT_PHONETIC_ADHERENCE] All phonetic spellings above are mandatory — no reversions to standard spelling.
[MACHETE_RULE] No syllable overload. Max 3.2 syllables/beat.
[GRID_LOCK] Delivery locked to ${bpm || 120} BPM 16th-note grid.
[BONE_DRY] Raw performance mode — minimal reverb tail, staccato pocket.
[APPLY_ACTIVE_LYRICS] Phonetic overrides injected inline into lyric delivery.`.trim();
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function SunoGenerator({ state }) {
  const [open, setOpen] = useState(false);
  const [generated, setGenerated] = useState(null);
  const [rawPrompt, setRawPrompt] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(null);
  const [showRaw, setShowRaw] = useState(false);

  const { data: library = [] } = useQuery({
    queryKey: ['master-phonetic-library'],
    queryFn: () => base44.entities.MasterPhoneticLibrary.list(),
  });

  const structuredPrompt = buildSunoPrompt(state, library);

  const handleGenerate = async () => {
    setLoading(true);
    setGenerated(null);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are an expert Suno AI prompt engineer specializing in Deep House, organic minimalist production, and phonetic vocal engineering.

Given the following structured architecture for the track "${state.project_name || 'Untitled'}", generate a single, high-optimized Suno prompt string under 400 words.

Requirements:
- Open with the exact style genre tag for Suno (e.g. "deep house, organic, minimalist")
- Include BPM and key production elements inline
- Reference the phonetic overrides as delivery instructions embedded in the prompt
- Map each section tag exactly as given ([Intro], [Verse], etc.)
- Use the lyrics verbatim but annotate them with the phonetic spellings inline e.g. "Heartz-bee-ting" not "hearts beating"
- End with a Suno-style performance directive line using the rules provided
- Output ONLY the prompt text, no commentary, no markdown

ARCHITECTURE:
${structuredPrompt}`,
      });
      const text = typeof result === 'string' ? result : (result?.output || result?.text || result?.content || JSON.stringify(result));
      setGenerated(text);
      setRawPrompt(structuredPrompt);
      sessionStorage.setItem('architectPrompt', text);
    } catch (e) {
      setGenerated(structuredPrompt);
      setRawPrompt(structuredPrompt);
    } finally {
      setLoading(false);
    }
  };

  const copy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1500);
  };

  const libHits = library.filter(e =>
    e.input_word && (state.lyrics || '').toLowerCase().includes((e.input_word || '').toLowerCase())
  ).length;

  return (
    <div className="bg-black/60 border border-[#00ff00]/30 rounded-lg overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 border-b border-[#00ff00]/20"
      >
        <div className="flex items-center gap-2">
          <Music className="w-4 h-4 text-[#00ff00]/70" />
          <span className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">SUNO GENERATOR</span>
          <span className="font-mono text-[9px] text-[#00ff00]/30">— Optimized prompt builder</span>
        </div>
        <div className="flex items-center gap-3">
          {library.length > 0 && (
            <span className="font-mono text-[9px] text-cyan-400/60 border border-cyan-500/20 px-1.5 py-0.5 rounded">
              {library.length} lib entries
            </span>
          )}
          {libHits > 0 && (
            <span className="font-mono text-[9px] text-[#00ff00]/60 border border-[#00ff00]/20 px-1.5 py-0.5 rounded">
              {libHits} lyric hits
            </span>
          )}
          <span className="font-mono text-[9px] text-[#00ff00]/40">{open ? '▲' : '▼'}</span>
        </div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 py-4 space-y-4">

              {/* Status bar */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Sections', value: (state.sections || []).length },
                  { label: 'Phonetic Overrides', value: Object.keys(state.phonetic?.vowel_spells || {}).length + library.length },
                  { label: 'Lyric Lines', value: (state.lyrics || '').split('\n').filter(l => l.trim()).length },
                ].map(s => (
                  <div key={s.label} className="bg-black/40 border border-white/5 rounded px-2 py-2 text-center">
                    <p className="font-mono text-sm font-bold text-[#00ff00]/80">{s.value}</p>
                    <p className="font-mono text-[8px] text-white/25 tracking-widest uppercase mt-0.5">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Section tag preview */}
              {(state.sections || []).length > 0 && (
                <div className="space-y-1">
                  <p className="font-mono text-[8px] text-white/25 tracking-widest uppercase">Section → Style Tag Mapping</p>
                  <div className="flex flex-wrap gap-1.5">
                    {state.sections.map((s, i) => {
                      const tags = getSectionTags(s);
                      return (
                        <div key={i} className="flex items-center gap-1 px-2 py-1 rounded border border-[#00ff00]/15 bg-[#00ff00]/5">
                          <span className="font-mono text-[9px] text-[#00ff00]/70 font-bold">{tags[0]}</span>
                          <span className="font-mono text-[8px] text-white/25">→ {tags.slice(1, 2).join(', ')}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Generate button */}
              <button
                onClick={handleGenerate}
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3 border border-[#00ff00]/50 bg-[#00ff00]/15 text-[#00ff00] font-mono text-sm font-bold rounded hover:bg-[#00ff00]/25 transition-all disabled:opacity-50"
              >
                {loading
                  ? <><RefreshCw className="w-4 h-4 animate-spin" /> BUILDING PROMPT…</>
                  : <><Zap className="w-4 h-4" /> GENERATE SUNO PROMPT</>
                }
              </button>

              {/* AI Output */}
              {generated && (
                <div className="rounded border border-[#00ff00]/30 bg-black/80">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-[#00ff00]/15">
                    <span className="font-mono text-[9px] text-[#00ff00] font-bold tracking-widest uppercase">AI-Optimized Suno Prompt</span>
                    <button
                      onClick={() => copy(generated, 'ai')}
                      className="flex items-center gap-1 font-mono text-[9px] text-[#00ff00]/50 hover:text-[#00ff00] transition-all"
                    >
                      {copied === 'ai' ? <Check className="w-3 h-3 text-[#00ff00]" /> : <Copy className="w-3 h-3" />}
                      {copied === 'ai' ? 'COPIED' : 'COPY'}
                    </button>
                  </div>
                  <pre className="px-3 py-3 font-mono text-[11px] text-white/80 whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto">{generated}</pre>
                </div>
              )}

              {/* Raw structured prompt toggle */}
              <div className="rounded border border-white/5 bg-black/40 overflow-hidden">
                <button
                  onClick={() => setShowRaw(v => !v)}
                  className="w-full flex items-center justify-between px-3 py-2"
                >
                  <span className="font-mono text-[9px] text-white/30 tracking-widest uppercase">Raw Structured Prompt</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => { e.stopPropagation(); copy(structuredPrompt, 'raw'); }}
                      className="font-mono text-[9px] text-white/20 hover:text-white/50 flex items-center gap-1"
                    >
                      {copied === 'raw' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    </button>
                    {showRaw ? <ChevronUp className="w-3 h-3 text-white/20" /> : <ChevronDown className="w-3 h-3 text-white/20" />}
                  </div>
                </button>
                {showRaw && (
                  <pre className="px-3 pb-3 font-mono text-[10px] text-white/30 whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto border-t border-white/5">{structuredPrompt}</pre>
                )}
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}