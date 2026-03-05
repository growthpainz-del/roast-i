import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Wand2, Link, FileText, Copy, Check, ChevronDown, ChevronUp, Zap } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function StyleTransferPanel({ onApplyPatch }) {
  const [mode, setMode] = useState('url'); // 'url' | 'text'
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(true);

  const handleAnalyze = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const payload = mode === 'url'
        ? { referenceUrl: input.trim() }
        : { referenceText: input.trim() };
      const res = await base44.functions.invoke('styleTransfer', payload);
      setResult(res.data);
    } catch (err) {
      setError(err.message || 'Style transfer failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (result?.patch) {
      onApplyPatch(result.patch);
    }
  };

  const handleCopy = () => {
    if (result?.suno_prompt) {
      navigator.clipboard.writeText(result.suno_prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="bg-black border border-[#00ff00]/20 rounded-lg overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#00ff00]/5 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Wand2 className="w-4 h-4 text-[#00ff00]" />
          <span className="font-mono text-sm text-[#00ff00] font-bold">STYLE TRANSFER</span>
          <span className="font-mono text-xs text-[#00ff00]/40">— extract DNA from any track</span>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-[#00ff00]/50" /> : <ChevronDown className="w-4 h-4 text-[#00ff00]/50" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-4 border-t border-[#00ff00]/10 pt-4">
              {/* Mode toggle */}
              <div className="flex gap-2">
                <button
                  onClick={() => { setMode('url'); setInput(''); setResult(null); }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs transition-all ${
                    mode === 'url'
                      ? 'bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00]'
                      : 'border border-[#00ff00]/20 text-[#00ff00]/50 hover:text-[#00ff00]/80'
                  }`}
                >
                  <Link className="w-3 h-3" /> URL
                </button>
                <button
                  onClick={() => { setMode('text'); setInput(''); setResult(null); }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs transition-all ${
                    mode === 'text'
                      ? 'bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00]'
                      : 'border border-[#00ff00]/20 text-[#00ff00]/50 hover:text-[#00ff00]/80'
                  }`}
                >
                  <FileText className="w-3 h-3" /> DESCRIBE
                </button>
              </div>

              {/* Input */}
              {mode === 'url' ? (
                <input
                  type="url"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder="https://suno.com/song/... or YouTube / SoundCloud URL"
                  className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 
                             font-mono text-xs text-[#00ff00] placeholder-[#00ff00]/30
                             focus:outline-none focus:border-[#00ff00]/60"
                />
              ) : (
                <textarea
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder='Describe the track: "90s NY boom-bap, dusty samples, 90 BPM, raw gritty vocals, lo-fi crackle..."'
                  rows={3}
                  className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 
                             font-mono text-xs text-[#00ff00] placeholder-[#00ff00]/30
                             focus:outline-none focus:border-[#00ff00]/60 resize-none"
                />
              )}

              <button
                onClick={handleAnalyze}
                disabled={loading || !input.trim()}
                className="w-full flex items-center justify-center gap-2 py-2 
                           bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00]
                           font-mono text-xs rounded hover:bg-[#00ff00]/20 transition-all
                           disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                      className="w-3 h-3 border border-[#00ff00]/60 border-t-[#00ff00] rounded-full"
                    />
                    EXTRACTING DNA...
                  </>
                ) : (
                  <>
                    <Wand2 className="w-3 h-3" /> EXTRACT STYLE DNA
                  </>
                )}
              </button>

              {error && (
                <p className="font-mono text-xs text-red-400">⚠ {error}</p>
              )}

              {/* Results */}
              <AnimatePresence>
                {result && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-3"
                  >
                    {/* Analysis chips */}
                    {result.analysis && (
                      <div className="space-y-2">
                        <p className="font-mono text-xs text-[#00ff00]/60 uppercase tracking-wider">Analysis</p>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            result.analysis.genre,
                            result.analysis.sub_genre,
                            result.analysis.mood,
                            `${result.analysis.bpm} BPM`,
                            result.analysis.era,
                          ].filter(Boolean).map((tag, i) => (
                            <span key={i} className="px-2 py-0.5 bg-[#00ff00]/10 border border-[#00ff00]/20 rounded font-mono text-xs text-[#00ff00]/80">
                              {tag}
                            </span>
                          ))}
                        </div>
                        {result.analysis.instrumentation?.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {result.analysis.instrumentation.map((inst, i) => (
                              <span key={i} className="px-2 py-0.5 bg-purple-500/10 border border-purple-500/20 rounded font-mono text-xs text-purple-400">
                                {inst}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Summary */}
                    {result.summary && (
                      <p className="font-mono text-xs text-[#00ff00]/60 leading-relaxed border-l-2 border-[#00ff00]/30 pl-3">
                        {result.summary}
                      </p>
                    )}

                    {/* Suno prompt */}
                    {result.suno_prompt && (
                      <div className="bg-[#00ff00]/5 border border-[#00ff00]/20 rounded p-3 space-y-2">
                        <p className="font-mono text-xs text-[#00ff00]/50 uppercase tracking-wider">Suno Prompt</p>
                        <p className="font-mono text-xs text-[#00ff00] leading-relaxed">{result.suno_prompt}</p>
                        <button
                          onClick={handleCopy}
                          className="flex items-center gap-1.5 px-3 py-1 bg-black border border-[#00ff00]/30 
                                     rounded font-mono text-xs text-[#00ff00]/70 hover:text-[#00ff00] transition-all"
                        >
                          {copied ? <><Check className="w-3 h-3" /> COPIED!</> : <><Copy className="w-3 h-3" /> COPY PROMPT</>}
                        </button>
                      </div>
                    )}

                    {/* Apply to Architect */}
                    <button
                      onClick={handleApply}
                      className="w-full flex items-center justify-center gap-2 py-2 
                                 bg-purple-500/10 border border-purple-500/40 text-purple-400
                                 font-mono text-xs rounded hover:bg-purple-500/20 transition-all"
                    >
                      <Zap className="w-3 h-3" /> APPLY DNA TO ARCHITECT
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}