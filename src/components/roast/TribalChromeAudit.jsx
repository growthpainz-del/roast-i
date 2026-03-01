import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, Copy, Check } from 'lucide-react';

export default function TribalChromeAudit({ spec }) {
  const [expandedAudits, setExpandedAudits] = useState({});
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  if (!spec) return null;

  const toggleAudit = (index) => {
    setExpandedAudits(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  const copyPrompt = () => {
    navigator.clipboard.writeText(spec.remix_prompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 bg-black border border-[#00ff00]/30 rounded-lg p-4"
    >
      {/* Header */}
      <div className="border-b border-[#00ff00]/20 pb-3">
        <p className="font-mono text-[#00ff00] text-xs tracking-widest font-black">
          TRIBAL_CHROME_V3_AUDIT
        </p>
        <p className="font-mono text-[#00ff00]/50 text-[10px] mt-1">
          {spec.project_status} • {spec.completion_percentage}% Complete
        </p>
      </div>

      {/* Audio Engine Commands */}
      <div className="space-y-2">
        <p className="font-mono text-[#00ff00]/70 text-[9px] tracking-widest">ENGINE_COMMANDS</p>
        <div className="flex flex-wrap gap-2">
          {spec.audio_engine_commands?.map((cmd, i) => (
            <span
              key={i}
              className="px-2 py-1 bg-[#00ff00]/10 border border-[#00ff00]/30 rounded text-[#00ff00] font-mono text-[8px] tracking-wider"
            >
              {cmd}
            </span>
          ))}
        </div>
      </div>

      {/* Syllable Audit */}
      <div className="space-y-2 border-t border-[#00ff00]/20 pt-3">
        <p className="font-mono text-[#00ff00]/70 text-[9px] tracking-widest">SYLLABLE_AUDIT</p>
        <div className="space-y-2">
          {spec.syllable_audit?.map((audit, i) => (
            <motion.div
              key={i}
              className="bg-[#0a0a0a] border border-[#00ff00]/20 rounded overflow-hidden"
            >
              <button
                onClick={() => toggleAudit(i)}
                className="w-full px-3 py-2 flex items-center justify-between hover:bg-[#00ff00]/5 transition-colors"
              >
                <div className="text-left">
                  <p className="font-mono text-[#c8ff00] text-[9px] leading-tight">
                    {audit.original.slice(0, 40)}...
                  </p>
                </div>
                <ChevronDown
                  className="w-4 h-4 text-[#00ff00]/50 transition-transform"
                  style={{
                    transform: expandedAudits[i] ? 'rotate(180deg)' : 'rotate(0deg)'
                  }}
                />
              </button>

              {expandedAudits[i] && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="px-3 py-3 bg-[#000000] border-t border-[#00ff00]/20 space-y-2"
                >
                  <div>
                    <p className="font-mono text-[#00ff00]/50 text-[8px] tracking-widest">ORIGINAL</p>
                    <p className="font-mono text-[#00ff00] text-[9px] leading-tight mt-1">
                      {audit.original}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[#00ff00]/50 text-[8px] tracking-widest">TRIM</p>
                    <p className="font-mono text-[#c8ff00] text-[9px] leading-tight mt-1 font-bold">
                      {audit.trim}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-[#00ff00]/50 text-[8px] tracking-widest">REASON</p>
                    <p className="font-mono text-[#00ff00]/70 text-[8px] leading-tight mt-1">
                      {audit.reason}
                    </p>
                  </div>
                </motion.div>
              )}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Production Notes */}
      <div className="space-y-2 border-t border-[#00ff00]/20 pt-3">
        <p className="font-mono text-[#00ff00]/70 text-[9px] tracking-widest">PRODUCTION_NOTES</p>
        <div className="grid grid-cols-2 gap-2 text-[8px]">
          {Object.entries(spec.production_notes || {}).map(([key, value]) => (
            <div key={key} className="bg-[#0a0a0a] border border-[#00ff00]/20 rounded p-2">
              <p className="font-mono text-[#00ff00]/50 tracking-widest uppercase mb-1">{key}</p>
              <p className="font-mono text-[#00ff00]/70 leading-tight">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Verdict */}
      <div className="border-t border-[#00ff00]/20 pt-3">
        <p className="font-mono text-[#00ff00]/70 text-[9px] tracking-widest mb-2">VERDICT</p>
        <p className="font-mono text-[#c8ff00] text-[9px] leading-relaxed italic">
          {spec.verdict}
        </p>
      </div>

      {/* Remix Prompt */}
      <div className="border-t border-[#00ff00]/20 pt-3">
        <p className="font-mono text-[#00ff00]/70 text-[9px] tracking-widest mb-2">REMIX_PROMPT</p>
        <div className="bg-[#0a0a0a] border border-[#00ff00]/20 rounded p-3 flex items-start justify-between gap-3">
          <p className="font-mono text-[#00ff00] text-[8px] leading-tight flex-1">
            {spec.remix_prompt}
          </p>
          <button
            onClick={copyPrompt}
            className="flex-shrink-0 p-2 hover:bg-[#00ff00]/10 rounded transition-colors"
            title="Copy prompt"
          >
            {copiedPrompt ? (
              <Check className="w-4 h-4 text-[#00ff00]" />
            ) : (
              <Copy className="w-4 h-4 text-[#00ff00]/50 hover:text-[#00ff00]" />
            )}
          </button>
        </div>
      </div>
    </motion.div>
  );
}