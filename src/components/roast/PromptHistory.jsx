import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { History, X, RotateCcw, Trash2 } from 'lucide-react';

const HISTORY_KEY = 'remix_prompt_history';
const MAX_HISTORY = 20;

export function saveToHistory(entry) {
  const existing = loadHistory();
  const newEntry = {
    ...entry,
    id: Date.now(),
    timestamp: new Date().toISOString(),
  };
  const updated = [newEntry, ...existing].slice(0, MAX_HISTORY);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  return updated;
}

export function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  } catch {
    return [];
  }
}

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function PromptHistory({ onRestore }) {
  const [open, setOpen] = React.useState(false);
  const [history, setHistory] = React.useState(loadHistory);

  const refresh = () => setHistory(loadHistory());

  const handleRestore = (entry) => {
    onRestore(entry);
    setOpen(false);
  };

  const handleDelete = (id, e) => {
    e.stopPropagation();
    const updated = history.filter(h => h.id !== id);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    setHistory(updated);
  };

  const clearAll = () => {
    localStorage.removeItem(HISTORY_KEY);
    setHistory([]);
  };

  return (
    <div className="relative">
      <button
        onClick={() => { refresh(); setOpen(o => !o); }}
        className="px-3 py-2 border font-mono text-xs rounded transition-all flex items-center gap-1.5"
        style={{
          background: open ? 'rgba(204,255,0,0.08)' : '#111',
          borderColor: open ? '#CCFF00' : '#333',
          color: open ? '#CCFF00' : '#555',
        }}
        title="Prompt History"
      >
        <History className="w-3 h-3" />
        <span className="hidden sm:inline">HISTORY</span>
        {history.length > 0 && (
          <span className="font-mono text-[9px] px-1 rounded"
            style={{ background: 'rgba(204,255,0,0.2)', color: '#CCFF00' }}>
            {history.length}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-1 z-50 w-80 max-h-96 overflow-y-auto"
            style={{ background: '#0a0a0a', border: '1px solid #CCFF00', borderRadius: 2 }}
          >
            {/* Panel header */}
            <div className="flex items-center justify-between px-3 py-2 sticky top-0 bg-black z-10"
              style={{ borderBottom: '1px solid rgba(204,255,0,0.2)' }}>
              <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: '#CCFF00' }}>
                PROMPT HISTORY
              </span>
              <div className="flex items-center gap-2">
                {history.length > 0 && (
                  <button onClick={clearAll} className="font-mono text-[9px] uppercase tracking-widest px-1 py-0.5 rounded transition-all"
                    style={{ color: 'rgba(255,100,100,0.5)', border: '1px solid rgba(255,100,100,0.2)' }}>
                    CLEAR ALL
                  </button>
                )}
                <button onClick={() => setOpen(false)}>
                  <X className="w-3.5 h-3.5" style={{ color: '#555' }} />
                </button>
              </div>
            </div>

            {history.length === 0 ? (
              <div className="px-4 py-6 text-center font-mono text-xs" style={{ color: '#444' }}>
                No history yet — generate a prompt first
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'rgba(204,255,0,0.08)' }}>
                {history.map(entry => (
                  <div
                    key={entry.id}
                    onClick={() => handleRestore(entry)}
                    className="px-3 py-2.5 cursor-pointer transition-all group"
                    style={{ background: 'transparent' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(204,255,0,0.04)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    {/* Meta row */}
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded"
                          style={{ background: 'rgba(204,255,0,0.12)', color: '#CCFF00', border: '1px solid rgba(204,255,0,0.2)' }}>
                          {entry.platform}
                        </span>
                        {entry.architecture && entry.architecture !== 'none' && (
                          <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded"
                            style={{ background: 'rgba(100,100,255,0.1)', color: '#aaaaff', border: '1px solid rgba(100,100,255,0.2)' }}>
                            ⬡ {entry.architectureLabel || entry.architecture}
                          </span>
                        )}
                        {entry.toneFix && entry.toneFix !== 'none' && (
                          <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded"
                            style={{ background: 'rgba(255,200,0,0.1)', color: '#ffcc00', border: '1px solid rgba(255,200,0,0.2)' }}>
                            {entry.toneFixLabel || entry.toneFix}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[9px]" style={{ color: '#444' }}>
                          {timeAgo(entry.timestamp)}
                        </span>
                        <button
                          onClick={(e) => handleDelete(entry.id, e)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-3 h-3" style={{ color: 'rgba(255,100,100,0.5)' }} />
                        </button>
                      </div>
                    </div>

                    {/* Prompt preview */}
                    <p className="font-mono text-[10px] leading-relaxed line-clamp-2" style={{ color: 'rgba(204,255,0,0.6)' }}>
                      {entry.prompt}
                    </p>

                    {/* Notes preview */}
                    {entry.userNotes && (
                      <p className="font-mono text-[9px] mt-1" style={{ color: 'rgba(150,100,255,0.5)' }}>
                        ✎ {entry.userNotes}
                      </p>
                    )}

                    {/* Restore hint */}
                    <div className="flex items-center gap-1 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <RotateCcw className="w-2.5 h-2.5" style={{ color: '#CCFF00' }} />
                      <span className="font-mono text-[9px] uppercase tracking-widest" style={{ color: '#CCFF00' }}>
                        Click to restore
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}