import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, MessageCircle } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const WELCOME_MSG = "Beta session detected. I'm watching your analysis. Ask me anything — or I'll guide you through what to check next.";

const QUICK_PROMPTS = [
  'What should I try next?',
  'Explain the verdict',
  'What do these metrics mean?',
  'How do I use the Remix Prompt?',
];

export default function ArchiBetaGuide({ sessionContext, onOpenFeedback }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'model', text: WELCOME_MSG }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [hasNewMsg, setHasNewMsg] = useState(true);
  const logRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages, loading]);

  useEffect(() => {
    if (isOpen) {
      setHasNewMsg(false);
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);

  // Proactively greet when analysis completes
  useEffect(() => {
    if (sessionContext?.verdict && messages.length === 1) {
      const proactiveMsg = { role: 'model', text: `Analysis locked in for "${sessionContext.trackName}". The verdict is in — want me to break it down, or should we dig into what the remix prompt can do with this?` };
      setMessages(prev => [...prev, proactiveMsg]);
      setHasNewMsg(true);
    }
  }, [sessionContext?.verdict]);

  const send = async (text) => {
    const msg = text || input.trim();
    if (!msg || loading) return;
    setInput('');
    const userMsg = { role: 'user', text: msg };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    const history = messages.map(m => ({ role: m.role, text: m.text }));
    const res = await base44.functions.invoke('archiBetaGuide', {
      message: msg,
      sessionContext,
      history
    });

    const reply = res.data?.reply || '…';
    setMessages(prev => [...prev, { role: 'model', text: reply }]);
    setLoading(false);

    // Nudge to submit report if we're several turns in
    if (messages.length >= 8 && !messages.some(m => m.text.includes('beta report'))) {
      setTimeout(() => {
        setMessages(prev => [...prev, { role: 'model', text: "You've had a solid session. Ready to lock in your beta report?" }]);
        setHasNewMsg(true);
      }, 1200);
    }
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.88, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            className="w-80 md:w-96 rounded-2xl overflow-hidden shadow-2xl border border-cyan-500/30"
            style={{ background: '#060c0c' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-cyan-500/20 bg-black/70">
              <div className="flex items-center gap-2">
                <img
                  src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6982f546fc359e9b5f79911f/a110c0a8a_35E741B6-68CC-462E-8387-A577D40C8253.png"
                  alt="Archi"
                  className="w-7 h-7"
                />
                <div>
                  <span className="text-cyan-300 font-mono text-sm font-bold tracking-widest">ARCHI</span>
                  <span className="ml-2 text-[10px] font-mono text-cyan-500/50">BETA GUIDE</span>
                </div>
                {loading && <span className="text-yellow-400 animate-pulse font-mono text-xs ml-1">● THINKING</span>}
              </div>
              <div className="flex items-center gap-2">
                {onOpenFeedback && (
                  <button
                    onClick={() => { setIsOpen(false); onOpenFeedback(); }}
                    className="text-yellow-400/60 hover:text-yellow-400 font-mono text-xs border border-yellow-400/20 px-2 py-0.5 rounded transition-colors"
                  >
                    REPORT
                  </button>
                )}
                <button onClick={() => setIsOpen(false)} className="text-white/30 hover:text-white/70 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div ref={logRef} className="h-56 overflow-y-auto px-4 py-3 space-y-3 font-mono text-xs">
              {messages.map((m, i) => (
                <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {m.role === 'model' && (
                    <img
                      src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6982f546fc359e9b5f79911f/a110c0a8a_35E741B6-68CC-462E-8387-A577D40C8253.png"
                      className="w-5 h-5 shrink-0 mt-0.5"
                      alt="Archi"
                    />
                  )}
                  <div className={`max-w-[80%] px-3 py-2 rounded-xl leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-cyan-500/15 text-white border border-cyan-500/20'
                      : 'bg-white/5 text-white/80 border border-white/5'
                  }`}>
                    {m.text}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex gap-2 items-center">
                  <img
                    src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6982f546fc359e9b5f79911f/a110c0a8a_35E741B6-68CC-462E-8387-A577D40C8253.png"
                    className="w-5 h-5 shrink-0"
                    alt="Archi"
                  />
                  <span className="text-cyan-400/60 animate-pulse">…</span>
                </div>
              )}
            </div>

            {/* Quick prompts */}
            {messages.length <= 2 && (
              <div className="px-4 pb-2 flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map(q => (
                  <button key={q} onClick={() => send(q)}
                    className="text-[10px] font-mono px-2 py-1 rounded border border-cyan-500/20 text-cyan-400/60 hover:text-cyan-300 hover:border-cyan-500/40 transition-all"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {/* Input */}
            <div className="flex items-center gap-2 px-3 py-2.5 border-t border-cyan-500/20 bg-black/40">
              <input
                ref={inputRef}
                className="flex-1 bg-transparent border border-white/10 rounded-lg px-3 py-1.5 outline-none text-white font-mono text-xs placeholder:text-white/20 focus:border-cyan-500/40 transition-colors"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Ask Archi anything…"
                disabled={loading}
              />
              <button
                onClick={() => send()}
                disabled={loading || !input.trim()}
                className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 disabled:opacity-30 transition-all"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating bubble */}
      <motion.button
        onClick={() => setIsOpen(v => !v)}
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.94 }}
        className="relative w-20 h-20 rounded-full border-2 border-cyan-500/40 overflow-hidden bg-black flex items-center justify-center"
        style={{ boxShadow: '0 0 28px rgba(0,255,200,0.25)' }}
      >
        <img
          src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6982f546fc359e9b5f79911f/a110c0a8a_35E741B6-68CC-462E-8387-A577D40C8253.png"
          alt="Archi"
          className="w-16 h-16"
        />
        <span className="absolute bottom-1.5 right-1.5 w-3.5 h-3.5 rounded-full bg-[#00ff00] border-2 border-black" />
        {hasNewMsg && !isOpen && (
          <span className="absolute top-1 right-1 w-3 h-3 rounded-full bg-yellow-400 border-2 border-black animate-pulse" />
        )}
      </motion.button>
    </div>
  );
}