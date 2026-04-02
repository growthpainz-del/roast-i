import React, { useState, useRef, useEffect } from 'react';
import { Terminal, Zap, X, Send, Wrench } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';

export default function GeminiConsole({ currentState, onPatch }) {
  const [isOpen, setIsOpen] = useState(false);
  const [command, setCommand] = useState('');
  const [loading, setLoading] = useState(false);
  const [lyricDiff, setLyricDiff] = useState(null); // { before, after }
  const [log, setLog] = useState([
    { type: 'system', text: 'ARCHI v3 online. ROASTER-INTEL-001 loaded. 19 architectures in registry. Ready for DNA injection, lyric audit, or state patch.' }
  ]);
  const logRef = useRef(null);
  const inputRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 150);
  }, [isOpen]);

  const [repairing, setRepairing] = useState(false);

  const addLog = (type, text) => {
    if (mountedRef.current) setLog(prev => [...prev, { type, text }]);
  };

  const handleAutoRepair = async () => {
    if (repairing || loading) return;
    setRepairing(true);
    if (!isOpen) setIsOpen(true);
    addLog('system', '⚙ AUTO REPAIR initiated — scanning state for issues…');
    try {
      const repairCommand = `PERFORM AUTO REPAIR on the current project state. Audit and fix ALL of the following:
1. PHONETIC CONSISTENCY: If phonetic vowel_spells or staccato_locks are missing or sparse, populate them based on the active sub_genre and vocal_persona DNA.
2. BPM VALIDATION: If BPM seems wrong for the sub_genre, correct it.
3. SECTIONS AUDIT: If sections array is empty or has fewer than 3 sections, generate appropriate sections (intro, verse, chorus, outro minimum) matching the sub_genre energy and vocal style.
4. PRODUCTION TAGS: If any section has empty or generic production arrays, add specific SFX tags, drum directives, and engineering commands appropriate for the genre.
5. HOOK EXTENSION: If hook_extension is missing or generic, generate a sharp phonetic hook extension from the phonetic DNA.
6. MOOD/PERSONA ALIGNMENT: If mood and vocal_persona are mismatched with sub_genre, correct them.
Return a comprehensive patch that fixes everything. Be surgical. Be specific. No filler.`;
      const res = await base44.functions.invoke('geminiConsole', { command: repairCommand, currentState });
      const { patch, log: logMsg, error } = res.data || {};
      if (error) {
        addLog('error', `✗ Repair failed: ${error}`);
      } else if (patch && Object.keys(patch).length > 0) {
        if (patch.lyrics && currentState?.lyrics && patch.lyrics !== currentState.lyrics) {
          setLyricDiff({ before: currentState.lyrics, after: patch.lyrics });
          if (!isOpen) setIsOpen(true);
        }
        onPatch(patch);
        addLog('success', `✓ AUTO REPAIR complete — ${logMsg}`);
      } else {
        addLog('warn', `~ No repairs needed — ${logMsg}`);
      }
    } catch (err) {
      addLog('error', `✗ ${err.message}`);
    }
    if (mountedRef.current) setRepairing(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!command.trim() || loading) return;
    const cmd = command.trim();
    setCommand('');
    addLog('input', cmd);
    if (mountedRef.current) setLoading(true);
    try {
      const res = await base44.functions.invoke('geminiConsole', { command: cmd, currentState });
      const { patch, log: logMsg, error } = res.data || {};
      if (error) {
        addLog('error', `✗ ${error}`);
      } else if (logMsg) {
        if (patch && Object.keys(patch).length > 0) {
          if (patch.lyrics && currentState?.lyrics && patch.lyrics !== currentState.lyrics) {
            setLyricDiff({ before: currentState.lyrics, after: patch.lyrics });
          }
          onPatch(patch);
          addLog('success', `✓ ${logMsg}`);
        } else {
          addLog('warn', `~ ${logMsg}`);
        }
      } else {
        addLog('error', '✗ Empty response from ARCHI — check function logs');
      }
    } catch (err) {
      addLog('error', `✗ ${err.message}`);
    }
    if (mountedRef.current) setLoading(false);
  };

  const logColor = {
    system: 'text-emerald-400/80',
    input: 'text-white',
    success: 'text-[#00ff00]',
    warn: 'text-yellow-400',
    error: 'text-red-400',
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      {/* Chat bubble panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            className="w-80 md:w-96 rounded-2xl overflow-hidden shadow-2xl border border-cyan-500/30"
            style={{ background: '#060c0c' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-cyan-500/20 bg-black/60">
              <div className="flex items-center gap-2">
                <img
                  src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6982f546fc359e9b5f79911f/a110c0a8a_35E741B6-68CC-462E-8387-A577D40C8253.png"
                  alt="Archi"
                  className="w-7 h-7"
                />
                <span className="text-cyan-300 font-mono text-sm font-bold tracking-widest">ARCHI</span>
                {loading && <span className="text-yellow-400 animate-pulse font-mono text-xs ml-1">● THINKING</span>}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleAutoRepair}
                  disabled={repairing || loading}
                  title="Auto Repair"
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono text-[10px] font-bold tracking-wider transition-all disabled:opacity-40 ${
                    repairing
                      ? 'border-orange-400/60 text-orange-300 bg-orange-900/20 animate-pulse'
                      : 'border-orange-400/40 text-orange-300/70 hover:text-orange-300 hover:border-orange-400/70 hover:bg-orange-900/20'
                  }`}
                >
                  <Wrench className={`w-3 h-3 ${repairing ? 'animate-spin' : ''}`} />
                  {repairing ? 'REPAIRING…' : 'AUTO REPAIR'}
                </button>
                <button onClick={() => setIsOpen(false)} className="text-white/30 hover:text-white/70 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Log */}
            <div ref={logRef} className="h-52 overflow-y-auto px-4 py-3 space-y-2 font-mono text-xs">
              {log.map((l, i) => (
                <div key={i} className="flex gap-2">
                  {l.type === 'input' ? (
                    <>
                      <span className="text-cyan-500 shrink-0">you</span>
                      <span className={logColor[l.type] || 'text-white/50'}>{l.text}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-[#00ff00]/40 shrink-0">ai</span>
                      <span className={logColor[l.type] || 'text-white/50'}>{l.text}</span>
                    </>
                  )}
                </div>
              ))}
              {loading && (
                <div className="flex gap-2">
                  <span className="text-[#00ff00]/40 shrink-0">ai</span>
                  <span className="text-cyan-400 animate-pulse">processing…</span>
                </div>
              )}
            </div>

            {/* Lyric Diff Panel */}
            {lyricDiff && (
              <div className="border-t border-cyan-500/20 bg-black/60">
                <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/5">
                  <span className="font-mono text-[9px] text-cyan-300/70 tracking-widest uppercase font-bold">LYRIC CORRECTIONS</span>
                  <button onClick={() => setLyricDiff(null)} className="text-white/20 hover:text-white/50 font-mono text-[9px]">DISMISS</button>
                </div>
                <div className="grid grid-cols-2 divide-x divide-white/10 max-h-40 overflow-y-auto">
                  <div className="px-2 py-2">
                    <p className="font-mono text-[8px] text-red-400/60 tracking-widest uppercase mb-1">BEFORE</p>
                    <pre className="font-mono text-[9px] text-red-300/60 whitespace-pre-wrap leading-relaxed">{lyricDiff.before}</pre>
                  </div>
                  <div className="px-2 py-2">
                    <p className="font-mono text-[8px] text-[#00ff00]/60 tracking-widest uppercase mb-1">AFTER</p>
                    <pre className="font-mono text-[9px] text-[#00ff00]/80 whitespace-pre-wrap leading-relaxed">{lyricDiff.after}</pre>
                  </div>
                </div>
              </div>
            )}

            {/* Input */}
            <form onSubmit={handleSubmit} className="flex items-center gap-2 px-3 py-2.5 border-t border-cyan-500/20 bg-black/40">
              <input
                ref={inputRef}
                className="flex-1 bg-transparent border border-white/10 rounded-lg px-3 py-1.5 outline-none text-white font-mono text-xs placeholder:text-white/20 focus:border-cyan-500/40 transition-colors"
                value={command}
                onChange={e => setCommand(e.target.value)}
                placeholder="Inject DNA, update BPM, add section…"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !command.trim()}
                className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 disabled:opacity-30 transition-all"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating AUTO REPAIR quick-button */}
      <motion.button
        onClick={handleAutoRepair}
        disabled={repairing || loading}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-full border font-mono text-[10px] font-bold tracking-wider shadow-lg transition-all disabled:opacity-40 ${
          repairing
            ? 'border-orange-400/80 text-orange-300 bg-orange-900/40 animate-pulse shadow-orange-500/20'
            : 'border-orange-400/40 text-orange-300/70 bg-black/80 hover:border-orange-400/70 hover:text-orange-300 shadow-orange-500/10'
        }`}
      >
        <Wrench className={`w-3.5 h-3.5 ${repairing ? 'animate-spin' : ''}`} />
        {repairing ? 'REPAIRING…' : 'AUTO REPAIR'}
      </motion.button>

      {/* Floating logo bubble button */}
      <motion.button
        onClick={() => setIsOpen(v => !v)}
        animate={{ y: [0, -12, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.94 }}
        className="relative w-20 h-20 rounded-full shadow-lg shadow-cyan-500/20 border-2 border-cyan-500/40 overflow-hidden bg-black flex items-center justify-center"
        style={{ boxShadow: '0 0 28px rgba(0,255,200,0.3)' }}
      >
        <img
          src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6982f546fc359e9b5f79911f/a110c0a8a_35E741B6-68CC-462E-8387-A577D40C8253.png"
          alt="Archi"
          className="w-16 h-16"
        />
        {/* Online dot */}
        <span className="absolute bottom-1.5 right-1.5 w-3.5 h-3.5 rounded-full bg-[#00ff00] border-2 border-black" />
      </motion.button>
    </div>
  );
}