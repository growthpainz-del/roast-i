import React, { useState, useRef, useEffect } from 'react';
import { Terminal, Cpu, Zap, ChevronUp, ChevronDown } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function GeminiConsole({ currentState, onPatch }) {
  const [isOpen, setIsOpen] = useState(false);
  const [command, setCommand] = useState('');
  const [loading, setLoading] = useState(false);
  const [log, setLog] = useState([
    { type: 'system', text: '> Gemini integrated. Awaiting DNA or System instructions...' }
  ]);
  const logRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [log]);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 100);
  }, [isOpen]);

  const addLog = (type, text) => setLog(prev => [...prev, { type, text }]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!command.trim() || loading) return;
    const cmd = command.trim();
    setCommand('');
    addLog('input', `$ ${cmd}`);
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
          addLog('diff', `PATCH: ${Object.keys(patch).join(', ')}`);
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
    system: 'text-emerald-400',
    input: 'text-cyan-300',
    success: 'text-[#00ff00]',
    diff: 'text-[#00ff00]/50',
    warn: 'text-yellow-400',
    error: 'text-red-400',
  };

  return (
    <div
      className={`fixed bottom-0 left-0 w-full bg-[#050505] border-t border-cyan-500/30 transition-all duration-300 z-50`}
      style={{ height: isOpen ? 260 : 40 }}
    >
      {/* Header bar */}
      <div
        className="flex items-center justify-between px-4 h-10 cursor-pointer bg-black/80 border-b border-cyan-500/20 select-none"
        onClick={() => setIsOpen(v => !v)}
      >
        <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs">
          <Cpu className="w-3.5 h-3.5" />
          <span>BASE_44_GEMINI_CONSOLE</span>
          {loading && <span className="text-yellow-400 animate-pulse ml-2">● PROCESSING</span>}
        </div>
        {isOpen
          ? <ChevronDown className="w-4 h-4 text-cyan-400/60" />
          : <ChevronUp className="w-4 h-4 text-cyan-400/60" />
        }
      </div>

      {/* Body */}
      {isOpen && (
        <div className="flex flex-col h-[220px] px-4 py-3 gap-2">
          {/* Log output */}
          <div ref={logRef} className="flex-1 overflow-y-auto font-mono text-xs space-y-0.5 pr-1">
            {log.map((l, i) => (
              <div key={i} className={logColor[l.type] || 'text-white/50'}>{l.text}</div>
            ))}
            {loading && <div className="text-cyan-400 animate-pulse">{'> '} thinking…</div>}
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-cyan-500/20 pt-2">
            <span className="text-cyan-500 font-mono text-sm select-none">$</span>
            <input
              ref={inputRef}
              className="flex-1 bg-transparent border-none outline-none text-white font-mono text-xs placeholder:text-white/20"
              value={command}
              onChange={e => setCommand(e.target.value)}
              placeholder="Inject phonetic DNA, update BPM, add section, refactor arrangement…"
              disabled={loading}
            />
          </form>

          {/* Status chips */}
          <div className="flex gap-4 text-xs text-slate-600 font-mono">
            <span className="flex items-center gap-1"><Zap className="w-3 h-3 text-cyan-800" /> AI_DNA_ACTIVE</span>
            <span className="flex items-center gap-1"><Terminal className="w-3 h-3 text-cyan-800" /> VAULT_SYNC_READY</span>
          </div>
        </div>
      )}
    </div>
  );
}