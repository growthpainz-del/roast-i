import React, { useMemo, useState, useEffect, createContext, useContext } from 'react';
import { AlertTriangle, Settings, Plus, X, ShieldOff } from 'lucide-react';

const DEFAULT_BANNED = [
  { word: 'shimmering', replacement: 'cracked glass static' },
  { word: 'shimmer', replacement: 'spark-cut' },
  { word: 'tapestry', replacement: 'frayed cable' },
  { word: 'delve', replacement: 'cut through' },
  { word: 'resonance', replacement: 'bone-thump' },
  { word: 'resonate', replacement: '60hz rattle' },
  { word: 'ethereal', replacement: 'static hiss' },
  { word: 'haunting', replacement: 'scar-deep' },
  { word: 'lush', replacement: 'bone-dry' },
  { word: 'vibrant', replacement: 'hard-lit' },
  { word: 'journey', replacement: 'grind path' },
  { word: 'anthemic', replacement: 'grid-locked' },
  { word: 'luminous', replacement: 'neon bleed' },
  { word: 'symphony', replacement: 'gear grind' },
  { word: 'infinite', replacement: 'locked gate' },
  { word: 'whisper', replacement: 'dry rasp' },
  { word: 'captivating', replacement: 'grip-tight' },
  { word: 'mesmerizing', replacement: 'lock-in' },
  { word: 'nuanced', replacement: 'precise' },
  { word: 'profound', replacement: 'gut-punch' },
  { word: 'evocative', replacement: 'bone-felt' },
  { word: 'pulsating', replacement: 'kick-driven' },
  { word: 'cascading', replacement: 'drop-cut' },
];

const STORAGE_KEY = 'catalyst_banned_words';
const BYPASS_LOG_KEY = 'catalyst_bypass_log';

// Shared context so PromptOutput / other consumers can read block state
export const CatalystContext = createContext({ isBlocked: false, bypassed: false });
export function useCatalyst() { return useContext(CatalystContext); }

function loadList() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || DEFAULT_BANNED; } catch { return DEFAULT_BANNED; }
}

// Tooltip shown on hover over a flagged word
function SocraticTooltip({ word, replacement }) {
  return (
    <div className="absolute z-50 bottom-full left-0 mb-2 w-56 bg-black border border-red-500/60 rounded p-2 shadow-lg shadow-red-900/40 pointer-events-none">
      <p className="font-mono text-[9px] text-red-400 font-bold uppercase tracking-widest mb-1">⚠ Emotional White Noise</p>
      <p className="font-mono text-[10px] text-white/70 leading-relaxed">
        "<span className="text-red-400">{word}</span>" kills Human Dirt.
      </p>
      {replacement && (
        <p className="font-mono text-[10px] text-yellow-300/90 mt-1">
          Replace with: <span className="font-bold">{replacement}</span>
        </p>
      )}
    </div>
  );
}

// Inline flagged word chip with hover tooltip
function FlaggedWordChip({ word, replacement }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      className="relative inline-flex items-center gap-2 px-2 py-1.5 rounded bg-red-900/20 border border-red-500/30 cursor-help"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <span className="font-mono text-xs text-red-400 underline decoration-red-500 decoration-2"
        style={{ textDecorationStyle: 'wavy' }}>
        {word}
      </span>
      {replacement && (
        <>
          <span className="text-red-500/30 text-xs">→</span>
          <span className="font-mono text-xs text-yellow-300/80 font-bold">{replacement}</span>
        </>
      )}
      {hovered && <SocraticTooltip word={word} replacement={replacement} />}
    </div>
  );
}

export default function CatalystInterceptor({ text, bannedListOverride, onBannedListChange, onBlockChange }) {
  const [list, setList] = useState(() => bannedListOverride || loadList());
  const [editMode, setEditMode] = useState(false);
  const [bypassed, setBypassed] = useState(false);
  const [newWord, setNewWord] = useState('');
  const [newReplacement, setNewReplacement] = useState('');

  // Accept external banned list patches from DNA presets
  useEffect(() => {
    if (bannedListOverride) setList(bannedListOverride);
  }, [bannedListOverride]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    if (onBannedListChange) onBannedListChange(list);
  }, [list]);

  const flagged = useMemo(() => {
    if (!text) return [];
    const lower = text.toLowerCase();
    return list.filter(({ word }) => lower.includes(word.toLowerCase()));
  }, [text, list]);

  const isBlocked = flagged.length > 0 && !bypassed;

  useEffect(() => {
    if (onBlockChange) onBlockChange(isBlocked);
  }, [isBlocked]);

  const addWord = () => {
    if (!newWord.trim()) return;
    setList(prev => [...prev, { word: newWord.trim().toLowerCase(), replacement: newReplacement.trim() }]);
    setNewWord(''); setNewReplacement('');
  };

  const removeWord = (word) => setList(prev => prev.filter(w => w.word !== word));
  const updateReplacement = (word, val) =>
    setList(prev => prev.map(w => w.word === word ? { ...w, replacement: val } : w));
  const resetToDefaults = () => setList(DEFAULT_BANNED);

  const handleBypass = () => {
    const log = JSON.parse(localStorage.getItem(BYPASS_LOG_KEY) || '[]');
    log.push({ timestamp: new Date().toISOString(), words: flagged.map(f => f.word), text: text?.slice(0, 80) });
    localStorage.setItem(BYPASS_LOG_KEY, JSON.stringify(log.slice(-20)));
    setBypassed(true);
  };

  return (
    <CatalystContext.Provider value={{ isBlocked, bypassed }}>
      <div className={`rounded-lg border overflow-hidden transition-all ${isBlocked ? 'border-red-500/60 bg-red-900/10' : 'border-[#00ff00]/10 bg-black/60'}`}>

        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
          <div className="flex items-center gap-2">
            <AlertTriangle className={`w-4 h-4 shrink-0 ${isBlocked ? 'text-red-400 animate-pulse' : 'text-[#00ff00]/40'}`} />
            <span className={`font-mono text-xs font-bold tracking-widest uppercase ${isBlocked ? 'text-red-400' : 'text-[#00ff00]/50'}`}>
              CATALYST INTERCEPTOR
            </span>
            {isBlocked && (
              <span className="font-mono text-[9px] text-red-300/70">
                — {flagged.length} VIOLATION{flagged.length !== 1 ? 'S' : ''} · GENERATE LOCKED
              </span>
            )}
            {bypassed && flagged.length > 0 && (
              <span className="font-mono text-[9px] text-orange-400/70">— BYPASSED · SYMMETRY WARNING LOGGED</span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {isBlocked && (
              <button
                onClick={handleBypass}
                title="Force Generate (logs Symmetry Warning)"
                className="flex items-center gap-1 px-2 py-1 rounded border border-orange-500/40 text-orange-400/70 hover:text-orange-300 font-mono text-[9px] transition-all"
              >
                <ShieldOff className="w-3 h-3" /> FORCE
              </button>
            )}
            {bypassed && (
              <button
                onClick={() => setBypassed(false)}
                className="font-mono text-[9px] text-white/30 hover:text-white/60 px-2 py-1 transition-all"
              >
                RE-LOCK
              </button>
            )}
            <button
              onClick={() => setEditMode(v => !v)}
              className={`p-1.5 rounded transition-all ${editMode ? 'text-[#00ff00] bg-[#00ff00]/10' : 'text-white/30 hover:text-white/60'}`}
              title="Customize banned words"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Flagged words — active intervention view */}
        {!editMode && isBlocked && (
          <div className="px-3 py-3 space-y-1.5">
            <p className="font-mono text-[9px] text-red-300/50 leading-relaxed mb-2">
              Hover a word for the Socratic prompt. Replace it to unlock generation.
            </p>
            <div className="flex flex-wrap gap-2">
              {flagged.map(({ word, replacement }) => (
                <FlaggedWordChip key={word} word={word} replacement={replacement} />
              ))}
            </div>
          </div>
        )}

        {!editMode && !isBlocked && (
          <div className="px-3 py-2">
            <span className="font-mono text-[9px] text-[#00ff00]/30 tracking-widest">
              {flagged.length === 0 ? 'ALL CLEAR — No banned vocabulary detected' : 'BYPASSED — Human Dirt override active'}
            </span>
          </div>
        )}

        {/* Edit / Customize mode */}
        {editMode && (
          <div className="px-3 py-3 space-y-3">
            <p className="font-mono text-[9px] text-white/30 tracking-widest uppercase">Banned Word List — {list.length} entries</p>
            <div className="max-h-48 overflow-y-auto space-y-1">
              {list.map(({ word, replacement }) => (
                <div key={word} className="flex items-center gap-2">
                  <span className="font-mono text-xs text-red-400 w-28 shrink-0 truncate">{word}</span>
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
            <div className="flex gap-2 pt-2 border-t border-white/5">
              <input
                value={newWord}
                onChange={e => setNewWord(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addWord()}
                placeholder="banned word..."
                className="w-28 bg-black border border-red-500/30 rounded px-2 py-1 font-mono text-xs text-red-300 focus:outline-none focus:border-red-400/60"
              />
              <input
                value={newReplacement}
                onChange={e => setNewReplacement(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addWord()}
                placeholder="somatic replacement..."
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
            <button onClick={resetToDefaults} className="font-mono text-[9px] text-white/20 hover:text-white/40 transition-all">
              RESET TO DEFAULTS
            </button>
          </div>
        )}
      </div>
    </CatalystContext.Provider>
  );
}