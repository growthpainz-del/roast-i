import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Copy, Check } from 'lucide-react';

export default function SunoTransferPayload({ roasterData, lyrics }) {
  const [copied, setCopied] = useState(false);

  const payload = useMemo(() => {
    const stylePrompt = roasterData?.remix_prompt || '';
    const tempoLock = '[143 BPM Pocket Lock]';
    const mudFix = '[Surgical Mid-Range Cut at 300Hz]';
    const negativePrompts = '[Avoid: muddy reverb, acoustic guitars, plastic synths, thin 808s]';
    
    const fullPayload = `=== REVISION 76 SUNO STUDIO TRANSFER ===

[LYRICS]
${lyrics || '(Paste trimmed lyrics here)'}

[PRODUCTION_STYLE]
${stylePrompt}

[TECHNICAL_LOCKS]
${tempoLock}
${mudFix}

[NEGATIVE_PROMPTS]
${negativePrompts}

[MOOD_TAGS]
Clean • Punchy • Vocal-Forward • Professional Mix

=== END TRANSFER ===`;

    return fullPayload;
  }, [roasterData?.remix_prompt, lyrics]);

  const handleCopy = () => {
    navigator.clipboard.writeText(payload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black border border-[#00ff00]/20 rounded-lg overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#00ff00]/20">
        <p className="font-mono text-[#00ff00]/70 text-xs tracking-widest">SUNO_STUDIO_PAYLOAD</p>
      </div>

      {/* Payload Preview */}
      <div className="p-4 space-y-3">
        <div className="bg-[#0a0a0a] rounded border border-[#00ff00]/20 p-3 max-h-48 overflow-y-auto font-mono text-[9px] text-[#c8ff00]/80 whitespace-pre-wrap break-words leading-relaxed">
          {payload}
        </div>

        <button
          onClick={handleCopy}
          className="w-full flex items-center justify-center gap-2 py-2 font-mono text-xs font-black
                     bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] rounded
                     hover:bg-[#00ff00]/20 transition-all"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4" /> COPIED
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" /> COPY_TO_SUNO
            </>
          )}
        </button>

        <p className="text-[9px] text-[#00ff00]/50 font-mono text-center">
          Paste directly into Suno Studio prompt field
        </p>
      </div>
    </motion.div>
  );
}