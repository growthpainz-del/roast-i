import React, { useMemo, useState, useEffect } from 'react';
import { AlertTriangle, Settings, Plus, X } from 'lucide-react';

const DEFAULT_BANNED = [
  { word: 'shimmering', replacement: 'cracked glass static' },
  { word: 'shimmer', replacement: 'spark-cut' },
  { word: 'tapestry', replacement: 'grid-locked stack' },
  { word: 'delve', replacement: 'cut through' },
  { word: 'resonance', replacement: 'bone-thump' },
  { word: 'resonate', replacement: 'land in the chest' },
  { word: 'ethereal', replacement: 'smoke-cut' },
  { word: 'haunting', replacement: 'scar-deep' },
  { word: 'lush', replacement: 'bone-dry' },
  { word: 'vibrant', replacement: 'hard-lit' },
  { word: 'journey', replacement: 'grind path' },
  { word: 'anthemic', replacement: 'grid-locked' },
  { word: 'captivating', replacement: 'grip-tight' },
  { word: 'mesmerizing', replacement: 'lock-in' },
  { word: 'nuanced', replacement: 'precise' },
  { word: 'profound', replacement: 'gut-punch' },
  { word: 'evocative', replacement: 'bone-felt' },
  { word: 'pulsating', replacement: 'kick-driven' },
  { word: 'cascading', replacement: 'drop-cut' },
];

const STORAGE_KEY = 'catalyst_banned_words';

function loadList() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || DEFAULT_BANNED; } catch { return DEFAULT_BANNED; }
}

export default function CatalystInterceptor({ text }) {
  const [list, setList] = useState(loadList);
  const [editMode, setEditMode] = useState(false);
  const [newWord, setNewWord] = useState('');
  const [newReplacement, setNewReplacement] = useState('');

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }, [list]);

  const flagged = useMemo(() => {
    if (!text) return [];
    const lower = text.toLowerCase();
    return list.filter(({ word }) => lower.includes(word.toLowerCase()));
  }, [text, list]);

  const addWord = () => {
    if (!newWord.trim()) return;
    setList(prev => [...prev, { word: newWord.trim().toLowerCase(), replacement: newReplacement.trim() }]);
    setNewWord('');
    setNewReplacement('');
  };

  const removeWord = (word) => setList(prev => prev.filter(w => w.word !== word));

  const updateReplacement = (word, val) =>
    setList(prev => prev.map(w => w.word === word ? { ...w, replacement: val } : w));

  const resetToDefaults = () => setList(DEFAULT_BANNED);

  return (
    <div className="rounded-lg border border-red-500/30 bg-black/60 overflow-hidden">
      {/* Header — always visible */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-red-500/20">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span className="font-mono text-xs text-red-400 font-bold tracking-widest uppercase">
            CATALYST INTERCEPTOR
          </span>
          {flagged.length > 0 && (
            <span className="font-mono text-[9px] text-red-300/60 animate-pulse">
              — {flagged.length} BANNED WORD{flagged.length !== 1 ? 'S' : ''} DETECTED
            </span>
          )}
        </div>
        <button
          onClick={() => setEditMode(v => !v)}
          className={`p-1.5 rounded transition-all ${editMode ? 'text-[#00ff00] bg-[#00ff00]/10' : 'text-white/30 hover:text-white/60'}`}
          title="Customize banned words"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Flagged words — shown when violations exist */}
      {!editMode && flagged.length > 0 && (
        <div className="px-3 py-3 space-y-1.5">
          <p className="font-mono text-[9px] text-red-300/50 leading-relaxed mb-2">
            Replace with concrete somatic nouns (bone, crack, thump, scar, grid). AI clichés kill the Somatic Surge.
          </p>
          {flagged.map(({ word, replacement }) => (
            <div key={word} className="flex items-center gap-2 px-2 py-1.5 rounded bg-red-900/20 border border-red-500/20">
              <span className="font-mono text-xs text-red-400 line-through">{word}</span>
              {replacement && (
                <>
                  <span className="text-red-500/30 text-xs">→</span>
                  <span className="font-mono text-xs text-yellow-300/80 font-bold">{replacement}</span>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {!editMode && flagged.length === 0 && (
        <div className="px-3 py-2">
          <span className="font-mono text-[9px] text-[#00ff00]/30 tracking-widest">ALL CLEAR — No banned vocabulary detected</span>
        </div>
      )}

      {/* Edit mode — customize the list */}
      {editMode && (
        <div className="px-3 py-3 space-y-3">
          <p className="font-mono text-[9px] text-white/30 tracking-widest uppercase">Banned Word List — {list.length} entries</p>

          <div className="max-h-48 overflow-y-auto space-y-1">
            {list.map(({ word, replacement }) => (
              <div key={word} className="flex items-center gap-2">
                <span className="font-mono text-xs text-red-400 w-28 shrink-0">{word}</span>
                <input
                  value={replacement}
                  onChange={e => updateReplacement(word, e.target.value)}
                  placeholder="replacement..."
                  className="flex-1 bg-black border border-white/10 rounded px-2 py-0.5 font-mono text-xs text-yellow-300/80 focus:outline-none focus:border-yellow-400/40"
                />
                <button onClick={() => removeWord(word)} className="text-red-500/50 hover:text-red-400">
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {/* Add new word */}
          <div className="flex gap-2 pt-2 border-t border-white/5">
            <input
              value={newWord}
              onChange={e => setNewWord(e.target.value)}
              placeholder="banned word..."
              className="w-28 bg-black border border-red-500/30 rounded px-2 py-1 font-mono text-xs text-red-300 focus:outline-none focus:border-red-400/60"
            />
            <input
              value={newReplacement}
              onChange={e => setNewReplacement(e.target.value)}
              placeholder="replacement..."
              className="flex-1 bg-black border border-yellow-500/20 rounded px-2 py-1 font-mono text-xs text-yellow-300/70 focus:outline-none focus:border-yellow-400/40"
            />
            <button
              onClick={addWord}
              disabled={!newWord.trim()}
              className="px-2 py-1 bg-[#00ff00]/10 border border-[#00ff00]/30 text-[#00ff00] rounded font-mono text-xs hover:bg-[#00ff00]/20 disabled:opacity-30 transition-all"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <button
            onClick={resetToDefaults}
            className="font-mono text-[9px] text-white/20 hover:text-white/40 transition-all"
          >
            RESET TO DEFAULTS
          </button>
        </div>
      )}
    </div>
  );
}