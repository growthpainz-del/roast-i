import React, { useState, useRef } from 'react';
import { Plus, X, AlertTriangle, Waves, Loader2 } from 'lucide-react';
import { suggestFromStatic, suggestFromLLM } from '@/utils/freqSuggest';

export const DEFAULT_LOCK_MAP = [
  { element: 'bass', hz_range: [80, 250] },
  { element: 'vocals', hz_range: [200, 3500] },
  { element: 'sidechain_kick', hz_range: [50, 100] },
  { element: 'high_pluck', hz_range: [2000, 6000] },
  { element: 'presence', hz_range: [3000, 8000] },
];

export default function LockMapBuilder({ lock_map, onChange, genre, bpm }) {
  const list = Array.isArray(lock_map) ? lock_map : [];
  const listRef = useRef(list); listRef.current = list;
  const [estimated, setEstimated] = useState(new Set());
  const [suggesting, setSuggesting] = useState(null);
  const lastSuggested = useRef({});
  const count = list.length;
  const onlyBass = count === 1 && list[0]?.element === 'bass';
  const insufficient = count < 2;
  const showWarning = insufficient || onlyBass;
  const belowRecommended = !insufficient && count < 4;

  const updateName = (i, val) => {
    onChange(list.map((e, idx) => (idx === i ? { ...e, element: val } : e)));
  };
  const updateHz = (i, bound, val) => {
    const n = val === '' ? 0 : Number(val);
    onChange(
      list.map((e, idx) => {
        if (idx !== i) return e;
        const range = [e.hz_range?.[0] ?? 0, e.hz_range?.[1] ?? 0];
        range[bound] = isNaN(n) ? 0 : n;
        return { ...e, hz_range: range };
      })
    );
    setEstimated(prev => { if (!prev.has(i)) return prev; const next = new Set(prev); next.delete(i); return next; });
  };
  const remove = (i) => { setEstimated(new Set()); onChange(list.filter((_, idx) => idx !== i)); };
  const add = () => { setEstimated(new Set()); onChange([...list, { element: '', hz_range: [0, 0] }]); };

  const fillHz = (i, range, markEstimated) => {
    onChange(listRef.current.map((e, idx) => idx === i ? { ...e, hz_range: range } : e));
    if (markEstimated) setEstimated(prev => { const next = new Set(prev); next.add(i); return next; });
  };

  const handleNameBlur = async (i, name) => {
    if (!name || !name.trim()) return;
    const cur = list[i];
    if (cur && cur.hz_range && (cur.hz_range[0] > 0 || cur.hz_range[1] > 0) && !estimated.has(i)) return;
    if (lastSuggested.current[i] === name) return;

    const staticMatch = suggestFromStatic(name);
    if (staticMatch) {
      lastSuggested.current[i] = name;
      fillHz(i, staticMatch.range, true);
      return;
    }

    setSuggesting(i);
    try {
      const llmMatch = await suggestFromLLM(name, genre, bpm);
      if (listRef.current[i]?.element !== name) return;
      lastSuggested.current[i] = name;
      if (llmMatch) fillHz(i, llmMatch.range, true);
    } catch (_) {
      // silent — user can still type Hz manually
    } finally {
      setSuggesting(null);
    }
  };

  return (
    <>
      <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-1">Build your spectral lock map.</h2>
      <p className="text-[#00ff00]/50 font-mono text-xs mb-3">
        Declare the frequency anchors the Spectrogram Trainer will measure against. Pre-filled with defaults — edit names or ranges, add or remove elements. Minimum 2 to advance (4+ recommended).
      </p>

      <div className="space-y-2 mb-3">
        {list.map((e, i) => (
          <div key={i} className="flex items-center gap-2 px-3 py-2 bg-black/40 border border-[#00ff00]/20 rounded">
            <Waves className="w-4 h-4 text-[#00ff00]/60 shrink-0" />
            <input
              value={e.element || ''}
              onChange={(ev) => updateName(i, ev.target.value)}
              onBlur={(ev) => handleNameBlur(i, ev.target.value)}
              placeholder="element"
              className="flex-1 min-w-0 bg-transparent border-none font-mono text-sm text-white outline-none placeholder:text-white/30"
            />
            <input
              type="number"
              value={e.hz_range?.[0] ?? 0}
              onChange={(ev) => updateHz(i, 0, ev.target.value)}
              className={`w-20 px-2 py-1 bg-black/60 border rounded font-mono text-xs text-white outline-none focus:border-[#00ff00] ${
                estimated.has(i) ? 'border-amber-500/50 border-dashed text-amber-300/90' : 'border-[#00ff00]/30'
              }`}
            />
            <span className="text-[#00ff00]/40 font-mono text-xs">–</span>
            <input
              type="number"
              value={e.hz_range?.[1] ?? 0}
              onChange={(ev) => updateHz(i, 1, ev.target.value)}
              className={`w-20 px-2 py-1 bg-black/60 border rounded font-mono text-xs text-white outline-none focus:border-[#00ff00] ${
                estimated.has(i) ? 'border-amber-500/50 border-dashed text-amber-300/90' : 'border-[#00ff00]/30'
              }`}
            />
            <span className="text-[#00ff00]/40 font-mono text-[10px]">Hz</span>
            {suggesting === i && <Loader2 className="w-3.5 h-3.5 text-amber-400/70 animate-spin shrink-0" />}
            {estimated.has(i) && suggesting !== i && (
              <span className="font-mono text-[9px] text-amber-400/60 uppercase tracking-wider shrink-0">~est</span>
            )}
            <button onClick={() => remove(i)} className="text-red-400/60 hover:text-red-400 shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      <button
        onClick={add}
        className="flex items-center gap-1.5 px-3 py-2 rounded border border-[#00ff00]/30 text-[#00ff00]/70 hover:bg-[#00ff00]/10 font-mono text-xs transition-all"
      >
        <Plus className="w-3.5 h-3.5" /> ADD ELEMENT
      </button>

      <div className="mt-3 font-mono text-xs">
        <span className={insufficient ? 'text-red-400' : 'text-[#00ff00]/70'}>
          {count} element{count === 1 ? '' : 's'} declared
        </span>
      </div>

      {showWarning && (
        <div className="mt-2 flex items-start gap-2 px-3 py-2 bg-red-500/10 border border-red-500/40 rounded font-mono text-xs text-red-400">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>LOCK_MAP_INCOMPLETE — spectral anchor coverage insufficient for full delta scoring.</span>
        </div>
      )}
      {belowRecommended && (
        <div className="mt-2 px-3 py-2 bg-yellow-500/10 border border-yellow-500/30 rounded font-mono text-xs text-yellow-400/80">
          {count} elements locked — 4+ recommended for full spectral coverage across the mix.
        </div>
      )}
    </>
  );
}