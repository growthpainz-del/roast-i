import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Check, Sparkles, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';

/**
 * Generates a copy-ready Suno style prompt from a locked declared intent.
 * Follows the same genre-leads / negatives-separate rules as the roast engine.
 */
export default function SunoPromptGenerator({ declaredIntent }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [exclude, setExclude] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const canGenerate = !!declaredIntent && !!declaredIntent.genre;

  const handleGenerate = async () => {
    if (!canGenerate) return;
    setLoading(true);
    setError('');
    setPrompt('');
    setExclude('');
    try {
      const intent = declaredIntent;
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a Suno prompt architect. Build a Suno style prompt from the declared intent below. Output JSON only.

DECLARED INTENT:
- Track: ${intent.track_name || 'Untitled'}
- Genre: ${intent.genre}
- Subgenre: ${intent.subgenre || ''}
- BPM: ${intent.bpm || 'not declared'}
- Feel: ${intent.feel || ''}
- Emotional Target: ${intent.emotional_target || ''}
- Vocal Style: ${intent.vocal_style || ''}
- Flavor Tags: ${(intent.flavor_tags || []).join(', ')}
- Arrangement Intent: ${intent.arrangement_intent || ''}
- Ending Type: ${intent.ending_type || ''}
- Style Spec: ${intent.style_spec || ''}
- Phonetic System: ${intent.phonetic_system ? 'YES' : 'NO'}

SUNO PROMPT RULES (MANDATORY):
1. GENRE LEADS. The prompt MUST start with genre/subgenre tags. Suno weights the front of the style field most heavily. NEVER lead with mood or atmosphere.
2. POSITIVE ONLY in the prompt. Negative terms go in the exclude field as a comma-separated list. NEVER write "avoid X" inside the prompt.
3. After the genre anchor include ONLY: groove/rhythm character, kick/bass character, vocal character (matching declared vocal_style), and at most ONE atmosphere cue. 5-9 tags total — not a long prose sentence.
4. NO no-op mix descriptors ("sleek modern mix", "professional master", "polished production").
5. HONOR declared vocal intent — if vocal_style says "dry" or "forward", do NOT add "airy", "ethereal", "lush reverb".
6. MUD-RISK TERMS ("granular", "muddy", "washed-out", "lo-fi") go in exclude, never in the prompt.
7. If phonetic_system is YES, append [PHONETIC_PROTECT] to the prompt.
8. If ending_type is cold_stop, append [end] to the prompt.

PROMPT SHAPE: "<genre>, <subgenre>, <groove/rhythm>, <kick/bass>, <vocal matching intent>, <one atmosphere cue>, [tags]"
EXCLUDE SHAPE: "<negative term 1>, <negative term 2>, ..." (comma-separated, no "avoid" prefix)`,
        response_json_schema: {
          type: 'object',
          properties: {
            suno_prompt: { type: 'string' },
            suno_exclude: { type: 'string' }
          },
          required: ['suno_prompt', 'suno_exclude']
        }
      });
      setPrompt(result.suno_prompt || '');
      setExclude(result.suno_exclude || '');
    } catch (e) {
      setError(e.message || 'Failed to generate Suno prompt.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="w-full">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full py-2 font-mono text-xs uppercase tracking-widest border transition-all"
        style={{ background: 'rgba(168,85,247,0.05)', border: '1px solid rgba(168,85,247,0.25)', color: 'rgba(168,85,247,0.7)', borderRadius: 2 }}
      >
        ✦ HAVEN'T GENERATED THIS TRACK YET
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-2 space-y-3 p-3 border border-purple-500/20 bg-black/40 rounded"
          >
            <div className="flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-purple-400/70 mt-0.5 shrink-0" />
              <p className="font-mono text-[11px] text-purple-300/70 leading-relaxed">
                Generate a copy-ready Suno style prompt from your locked intent. Paste it into Suno's style field, generate your track, then come back and load the Suno link to roast it.
              </p>
            </div>

            {!canGenerate && (
              <p className="font-mono text-[10px] text-red-400/70">
                No locked intent found. Declare intent first to generate a Suno prompt.
              </p>
            )}

            {canGenerate && !prompt && !loading && (
              <button
                onClick={handleGenerate}
                className="w-full py-2 font-mono text-xs font-bold uppercase tracking-widest transition-all"
                style={{ background: 'rgba(168,85,247,0.2)', border: '1px solid rgba(168,85,247,0.5)', color: '#c084fc' }}
              >
                GENERATE SUNO PROMPT FROM INTENT
              </button>
            )}

            {loading && (
              <div className="flex items-center justify-center gap-2 py-3">
                <Loader2 className="w-4 h-4 text-purple-400 animate-spin" />
                <span className="font-mono text-xs text-purple-400/70">Building prompt...</span>
              </div>
            )}

            {error && (
              <p className="font-mono text-[10px] text-red-400/70">{error}</p>
            )}

            {prompt && !loading && (
              <div className="space-y-2">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-[10px] text-purple-400/50 uppercase tracking-widest">Suno Style Prompt</span>
                    <button
                      onClick={() => handleCopy(prompt)}
                      className="flex items-center gap-1 font-mono text-[10px] text-purple-400/70 hover:text-purple-300 transition-colors"
                    >
                      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copied ? 'COPIED' : 'COPY'}
                    </button>
                  </div>
                  <div className="p-2 bg-black border border-purple-500/20 font-mono text-xs text-purple-200/90 whitespace-pre-wrap break-words rounded">
                    {prompt}
                  </div>
                </div>

                {exclude && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-[10px] text-red-400/50 uppercase tracking-widest">Exclude (Negative Terms)</span>
                      <button
                        onClick={() => handleCopy(exclude)}
                        className="flex items-center gap-1 font-mono text-[10px] text-red-400/70 hover:text-red-300 transition-colors"
                      >
                        <Copy className="w-3 h-3" />
                        COPY
                      </button>
                    </div>
                    <div className="p-2 bg-black border border-red-500/20 font-mono text-xs text-red-200/80 whitespace-pre-wrap break-words rounded">
                      {exclude}
                    </div>
                  </div>
                )}

                <button
                  onClick={handleGenerate}
                  className="w-full py-1.5 font-mono text-[10px] text-purple-400/50 hover:text-purple-400 border border-purple-500/20 hover:border-purple-500/40 rounded transition-all"
                >
                  ↻ REGENERATE
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}