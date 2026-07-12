import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { filterSanctionedCommentary } from '@/utils/sanctionFilter';

export default function CorrectionOverlay({ data, onCorrectionApplied }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [correctionPrompt, setCorrectionPrompt] = useState(null);

  if (!data?.metrics) return null;

  // Normalize 0-1 or 0-10 LLM values to 0-1
  const norm = (v) => v == null ? 0.5 : v > 1 ? Math.min(v / 10, 1) : v;
  // Calculate swagger score from metrics (0-10)
  const swaggerScore = (() => {
    const m = data.metrics;
    const avg = (norm(m.energy) + norm(m.danceability) + norm(m.valence)) / 3;
    const cringe = (m.cringe_level ?? 50) / 100;
    return Math.round((avg * 0.7 + (1 - cringe) * 0.3) * 10 * 10) / 10;
  })();

  if (swaggerScore >= 9.0) return null;

  const generateCorrection = async () => {
    setIsGenerating(true);
    // PROTECTION BY OMISSION: sanctioned elements never enter the LLM's context.
    // Same shared filter as RemixPrompt and SuggestionEngine — a ruled element's
    // roast comment is removed before the LLM sees it as a "flaw" to fix.
    const sanctionedCommentary = filterSanctionedCommentary(data.commentary, data.declared_intent);
    const flaws = (sanctionedCommentary || [])
      .filter(c => c.type === 'roast' || c.type === 'technical')
      .slice(0, 3)
      .map(c => c.message)
      .join(' | ') || 'General quality issues detected';

    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `You are a music production correction engine. Based on this roast analysis of "${data.track_name}", generate a surgical correction prompt for Suno/Lyria.

FLAWS IDENTIFIED: ${flaws}
CURRENT REMIX PROMPT: ${data.remix_prompt || 'none'}
SWAGGER SCORE: ${swaggerScore}/10 (target: 9.5+)

Generate a precise correction payload with:
1. A short flaw label (e.g. "SYLLABLE_CONFLICT: VERSE 2" or "MUDDY_MID: 380Hz")  
2. A corrected Suno prompt that directly fixes the identified flaws
3. 2-3 specific technical fixes (e.g. "Sidechain compression on kick", "Remove room reverb from lead vocal")

Keep it surgical. No fluff.`,
      response_json_schema: {
        type: "object",
        properties: {
          flaw_label: { type: "string" },
          corrected_prompt: { type: "string" },
          technical_fixes: { type: "array", items: { type: "string" } }
        },
        required: ["flaw_label", "corrected_prompt", "technical_fixes"]
      }
    });

    setCorrectionPrompt(result);
    setIsGenerating(false);
    setIsExpanded(true);
  };

  const applyCorrection = () => {
    if (correctionPrompt && onCorrectionApplied) {
      onCorrectionApplied(correctionPrompt.corrected_prompt);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full"
    >
      {/* Alert Banner */}
      <div className="bg-black border-2 border-red-500/70 rounded-lg overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <motion.div
              animate={{ opacity: [1, 0.2, 1] }}
              transition={{ duration: 0.8, repeat: Infinity }}
              className="w-2 h-2 rounded-full bg-red-500"
            />
            <span className="font-mono text-red-400 text-xs font-bold tracking-widest">
              {correctionPrompt?.flaw_label || `SWAGGER_DEFICIT: ${swaggerScore}/10 — BELOW 9.0 THRESHOLD`}
            </span>
          </div>
          <button
            onClick={!correctionPrompt ? generateCorrection : () => setIsExpanded(e => !e)}
            disabled={isGenerating}
            className="px-3 py-1 bg-[#c8ff00]/10 border border-[#c8ff00]/50 text-[#c8ff00] 
                       font-mono text-xs rounded hover:bg-[#c8ff00]/20 transition-all disabled:opacity-50"
          >
            {isGenerating ? '[ COMPUTING... ]' : correctionPrompt ? (isExpanded ? '[ HIDE ]' : '[ SHOW FIX ]') : '[ DIAGNOSE ]'}
          </button>
        </div>

        <AnimatePresence>
          {isExpanded && correctionPrompt && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-t border-red-500/30"
            >
              <div className="p-4 space-y-4">
                {/* Technical Fixes */}
                <div>
                  <p className="font-mono text-[#00ff00]/50 text-xs mb-2 tracking-wider">SURGICAL FIXES:</p>
                  <ul className="space-y-1">
                    {correctionPrompt.technical_fixes.map((fix, i) => (
                      <li key={i} className="font-mono text-yellow-400 text-xs flex items-start gap-2">
                        <span className="text-yellow-600 mt-0.5">▸</span>
                        {fix}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Corrected Prompt */}
                <div>
                  <p className="font-mono text-[#00ff00]/50 text-xs mb-2 tracking-wider">REVISION PROMPT:</p>
                  <div className="bg-[#0a0a0a] border border-[#c8ff00]/30 rounded p-3">
                    <p className="font-mono text-[#c8ff00] text-xs leading-relaxed">
                      {correctionPrompt.corrected_prompt}
                    </p>
                  </div>
                </div>

                {/* Apply Button */}
                <button
                  onClick={applyCorrection}
                  className="w-full py-2 bg-[#c8ff00]/20 border-2 border-[#c8ff00] text-[#c8ff00] 
                             font-mono text-xs font-bold rounded tracking-widest
                             hover:bg-[#c8ff00]/30 transition-all"
                >
                  [ APPLY REVISION CORRECTION ]
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}