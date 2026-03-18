import React, { useState } from 'react';
import { Zap } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function FrictionAudit({ state }) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    if (!state.lyrics?.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a Contextual Friction Auditor for the Growth pAInz system.

Compare the STYLE PROMPT against the LYRICAL CONTENT and detect friction mismatches.

STYLE PROMPT:
Sub-genre: ${state.sub_genre}
Mood: ${state.mood}
Vocal Persona: ${state.vocal_persona}
BPM: ${state.bpm}

LYRICAL CONTENT:
${state.lyrics}

Detect:
1. friction_level: "LOW" | "MEDIUM" | "HIGH"
2. friction_reason: one sentence explaining the mismatch (e.g. "Grit prompt with lush emotional language")
3. machete_suggestion: one concrete fix (e.g. "Replace 'beautiful pain' with 'bone-crack ache'")
4. somatic_nouns: array of 3-5 replacement words that match the style prompt (e.g. ["crack", "thump", "scar", "grid"])
5. verdict: one-line overall assessment

Return ONLY valid JSON.`,
        response_json_schema: {
          type: 'object',
          properties: {
            friction_level: { type: 'string' },
            friction_reason: { type: 'string' },
            machete_suggestion: { type: 'string' },
            somatic_nouns: { type: 'array', items: { type: 'string' } },
            verdict: { type: 'string' },
          }
        }
      });
      setResult(res);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const frictionColor = {
    LOW: 'text-green-400 border-green-500/40 bg-green-900/10',
    MEDIUM: 'text-yellow-400 border-yellow-500/40 bg-yellow-900/10',
    HIGH: 'text-red-400 border-red-500/40 bg-red-900/10',
  };

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-mono text-[#00ff00] text-sm font-bold tracking-wider flex items-center gap-2">
          <Zap className="w-4 h-4" /> CONTEXTUAL FRICTION AUDIT
        </h2>
        <button
          onClick={run}
          disabled={loading || !state.lyrics?.trim()}
          className="font-mono text-xs px-3 py-1 rounded border border-[#00ff00]/30 text-[#00ff00]/70 hover:border-[#00ff00]/60 hover:text-[#00ff00] transition-all disabled:opacity-30"
        >
          {loading ? 'AUDITING...' : 'RUN AUDIT'}
        </button>
      </div>

      {!state.lyrics?.trim() && (
        <p className="font-mono text-[#00ff00]/30 text-xs">Add lyrics to run friction audit.</p>
      )}

      {result && (
        <div className="space-y-3">
          <div className={`flex items-center gap-3 px-3 py-2 rounded border ${frictionColor[result.friction_level] || 'text-white border-white/20 bg-white/5'}`}>
            <span className="font-mono text-sm font-black">{result.friction_level} FRICTION</span>
            <span className="font-mono text-xs opacity-70">{result.friction_reason}</span>
          </div>

          {result.machete_suggestion && (
            <div className="px-3 py-2 rounded border border-yellow-500/30 bg-yellow-900/10">
              <p className="font-mono text-[9px] text-yellow-400/60 tracking-widest uppercase mb-1">PROMPT MACHETE SUGGESTION</p>
              <p className="font-mono text-xs text-yellow-300/90">{result.machete_suggestion}</p>
            </div>
          )}

          {result.somatic_nouns?.length > 0 && (
            <div>
              <p className="font-mono text-[9px] text-[#00ff00]/40 tracking-widest uppercase mb-1.5">SOMATIC REPLACEMENTS</p>
              <div className="flex flex-wrap gap-2">
                {result.somatic_nouns.map(n => (
                  <span key={n} className="font-mono text-xs px-2 py-1 rounded bg-[#00ff00]/10 border border-[#00ff00]/30 text-[#00ff00]">{n}</span>
                ))}
              </div>
            </div>
          )}

          {result.verdict && (
            <p className="font-mono text-[9px] text-white/30 border-t border-white/5 pt-2">{result.verdict}</p>
          )}
        </div>
      )}
    </div>
  );
}