import React, { useState } from 'react';
import { Music, Zap, ChevronDown, ChevronUp } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';

const KEY_COLORS = {
  'I':   'text-[#00ff00]',
  'II':  'text-cyan-400',
  'III': 'text-blue-400',
  'IV':  'text-yellow-400',
  'V':   'text-orange-400',
  'VI':  'text-red-400',
  'VII': 'text-purple-400',
};

function ChordPill({ chord, roman, quality }) {
  const color = KEY_COLORS[roman] || 'text-white';
  return (
    <div className="flex flex-col items-center gap-0.5 px-3 py-2 bg-black border border-white/10 rounded-lg min-w-[52px]">
      <span className={`font-mono text-xs font-bold ${color}`}>{chord}</span>
      <span className="font-mono text-[9px] text-white/30">{roman}</span>
      {quality && <span className="font-mono text-[8px] text-white/20 italic">{quality}</span>}
    </div>
  );
}

export default function HarmonicMapPanel({ state }) {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const analyze = async () => {
    setLoading(true);
    setResult(null);
    try {
      const lyricsSnippet = (state.lyrics || '').split('\n').slice(0, 8).join('\n');
      const res = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a harmonic mapping engine for the R'kZ Collective music architecture system.

Project context:
- Sub-genre: ${state.sub_genre}
- BPM: ${state.bpm}
- Mood/Vibe: ${state.mood}
- Vocal Persona: ${state.vocal_persona}
- Brand Tag: ${state.phonetic?.brand_tag || 'N/A'}

Lyrics sample:
${lyricsSnippet || '(no lyrics yet)'}

Generate a harmonic map for this track. Return ONLY valid JSON:
{
  "key": "e.g. G Minor",
  "scale": "e.g. Natural Minor",
  "bpm_feel": "e.g. Half-time pocket",
  "progression_name": "e.g. i–VI–III–VII",
  "chords": [
    { "chord": "Gm", "roman": "I", "quality": "tonic", "lyric_anchor": "short lyric phrase or null", "vibe": "dark / grounded" }
  ],
  "frequency_note": "brief note on the fundamental frequency / tone center",
  "production_tip": "one specific production suggestion tied to this harmonic profile"
}

Rules:
- Return 4–6 chords in the progression (loop-able)
- Align lyric_anchor to specific lines from the sample if possible
- Keep it stylistically consistent with ${state.sub_genre} and ${state.bpm} BPM
- quality values: tonic | subdominant | dominant | relative | borrowed`,
        response_json_schema: {
          type: 'object',
          properties: {
            key: { type: 'string' },
            scale: { type: 'string' },
            bpm_feel: { type: 'string' },
            progression_name: { type: 'string' },
            chords: { type: 'array', items: { type: 'object' } },
            frequency_note: { type: 'string' },
            production_tip: { type: 'string' },
          }
        }
      });
      setResult(res);
    } catch (e) {
      setResult({ error: e.message });
    }
    setLoading(false);
  };

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg overflow-hidden">
      {/* Header */}
      <button
        onClick={() => { setExpanded(v => !v); if (!expanded && !result) analyze(); }}
        className="w-full flex items-center justify-between px-5 py-3 hover:bg-[#00ff00]/5 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Music className="w-4 h-4 text-[#00ff00]" />
          <span className="font-mono text-sm text-[#00ff00] font-bold">HARMONIC MAP</span>
          <span className="font-mono text-xs text-[#00ff00]/40">— chord DNA for this architecture</span>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-[#00ff00]/40" /> : <ChevronDown className="w-4 h-4 text-[#00ff00]/40" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-[#00ff00]/10"
          >
            <div className="px-5 py-4 space-y-4">
              {loading && (
                <div className="flex items-center gap-2 py-4">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                    className="w-3 h-3 border border-[#00ff00]/40 border-t-[#00ff00] rounded-full"
                  />
                  <span className="font-mono text-[#00ff00]/50 text-xs">EXTRACTING HARMONIC FINGERPRINT…</span>
                </div>
              )}

              {result?.error && (
                <p className="font-mono text-red-400 text-xs">{result.error}</p>
              )}

              {result && !result.error && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">

                  {/* Key / Scale row */}
                  <div className="flex flex-wrap gap-3">
                    {[
                      ['KEY', result.key],
                      ['SCALE', result.scale],
                      ['FEEL', result.bpm_feel],
                      ['PROGRESSION', result.progression_name],
                    ].map(([label, val]) => val && (
                      <div key={label} className="flex flex-col gap-0.5">
                        <span className="font-mono text-[8px] text-[#00ff00]/40 tracking-widest">{label}</span>
                        <span className="font-mono text-xs text-white font-bold">{val}</span>
                      </div>
                    ))}
                  </div>

                  {/* Chord pills */}
                  <div>
                    <p className="font-mono text-[8px] text-[#00ff00]/40 tracking-widest mb-2">CHORD PROGRESSION</p>
                    <div className="flex flex-wrap gap-2">
                      {(result.chords || []).map((c, i) => (
                        <ChordPill key={i} chord={c.chord} roman={c.roman} quality={c.quality} />
                      ))}
                    </div>
                  </div>

                  {/* Lyric alignment */}
                  {result.chords?.some(c => c.lyric_anchor) && (
                    <div>
                      <p className="font-mono text-[8px] text-[#00ff00]/40 tracking-widest mb-2">LYRIC ALIGNMENT</p>
                      <div className="space-y-1.5">
                        {result.chords.filter(c => c.lyric_anchor).map((c, i) => (
                          <div key={i} className="flex items-start gap-3">
                            <span className={`font-mono text-xs font-bold shrink-0 w-10 ${KEY_COLORS[c.roman] || 'text-white'}`}>{c.chord}</span>
                            <span className="font-mono text-xs text-white/50 italic">"{c.lyric_anchor}"</span>
                            {c.vibe && <span className="font-mono text-[9px] text-white/25 ml-auto shrink-0">{c.vibe}</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Frequency note */}
                  {result.frequency_note && (
                    <div className="px-3 py-2 bg-black/40 border border-cyan-500/20 rounded">
                      <p className="font-mono text-[8px] text-cyan-400/50 tracking-widest mb-1">FREQUENCY NOTE</p>
                      <p className="font-mono text-xs text-cyan-300/70">{result.frequency_note}</p>
                    </div>
                  )}

                  {/* Production tip */}
                  {result.production_tip && (
                    <div className="px-3 py-2 bg-black/40 border border-yellow-500/20 rounded">
                      <p className="font-mono text-[8px] text-yellow-400/50 tracking-widest mb-1">PRODUCTION TIP</p>
                      <p className="font-mono text-xs text-yellow-300/70">{result.production_tip}</p>
                    </div>
                  )}

                  {/* Re-analyze */}
                  <button
                    onClick={analyze}
                    className="flex items-center gap-1.5 px-3 py-1.5 border border-[#00ff00]/20 text-[#00ff00]/50 font-mono text-xs rounded hover:border-[#00ff00]/50 hover:text-[#00ff00] transition-all"
                  >
                    <Zap className="w-3 h-3" /> RE-ANALYZE
                  </button>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}