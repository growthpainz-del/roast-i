import React, { useState, useRef, useEffect } from 'react';
import { Terminal, Zap, X, Send } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';

export default function GeminiConsole({ currentState, onPatch }) {
  const [isOpen, setIsOpen] = useState(false);
  const [command, setCommand] = useState('');
  const [loading, setLoading] = useState(false);
  const [log, setLog] = useState([
    { type: 'system', text: 'ARCHI v3 online. ROASTER-INTEL-001 loaded. 19 architectures in registry. Ready for DNA injection, lyric audit, or state patch.' }
  ]);
  const logRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 150);
  }, [isOpen]);

  const addLog = (type, text) => setLog(prev => [...prev, { type, text }]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!command.trim() || loading) return;
    const cmd = command.trim();
    setCommand('');
    addLog('input', cmd);
    setLoading(true);
    try {
      const res = await base44.functions.invoke('geminiConsole', { command: cmd, currentState });
      const { patch, log: logMsg, error } = res.data;
      if (error) {
        addLog('error', `✗ ${error}`);
      } else {
        if (patch && Object.keys(patch).length > 0) {
          onPatch(patch);
          addLog('success', `✓ ${logMsg}`);
        } else {
          addLog('warn', `~ ${logMsg}`);
        }
      }
    } catch (err) {
      addLog('error', `✗ ${err.message}`);
    }
    setLoading(false);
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
              <button onClick={() => setIsOpen(false)} className="text-white/30 hover:text-white/70 transition-colors">
                <X className="w-4 h-4" />
              </button>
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