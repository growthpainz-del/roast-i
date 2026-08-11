import React, { useState, useRef, useEffect } from 'react';
import { Plus, X, AlertTriangle, Waves, Loader2, ShieldCheck } from 'lucide-react';
import { suggestFromStatic, suggestFromLLM, detectCollisions, autoSuggestLockMap } from '@/utils/freqSuggest';

export const DEFAULT_LOCK_MAP = [
  { element: 'bass', hz_range: [80, 250] },
  { element: 'vocals', hz_range: [200, 3500] },
  { element: 'sidechain_kick', hz_range: [50, 100] },
  { element: 'high_pluck', hz_range: [2000, 6000] },
  { element: 'presence', hz_range: [3000, 8000] },
];

export default function LockMapBuilder({ lock_map, onChange, genre, bpm, styleSpec, onProvenanceStamp, proposedElements }) {
  const list = Array.isArray(lock_map) ? lock_map : [];
  const listRef = useRef(list); listRef.current = list;

  // §2.2 — proposed_elements confirm chips. Each candidate from the pre-scan
  // becomes a one-tap ADD into the lock map. The confirmed entry's hz_range is
  // derived from the measured peak (±20%); proposed_range + declared_estimate
  // are stamped alongside so the calibration loop starts from the measurement.
  // range_status follows the calibration doctrine: calibrated only for
  // ratified_ground_truth matches, estimate otherwise.
  const TIER_COLOR = {
    ratified_ground_truth: '#3ddc84',
    standard_range: '#4a9eff',
    generic_zone: '#c8961a',
    unmatched: '#ff4a4a',
  };
  const [addedCandidates, setAddedCandidates] = useState(new Set());
  const confirmCandidate = (c, i) => {
    const peak = c?.measured_peak_hz;
    if (typeof peak !== 'number' || peak <= 0) return;
    const lo = Math.max(20, Math.round(peak * 0.8));
    const hi = Math.round(peak * 1.2);
    const range = hi > lo ? [lo, hi] : [peak, peak];
    // 2026-08-11: this had NO dedup check at all — tapping a pre-scan chip
    // whose name or frequency range already existed in the stored lock_map
    // just appended a straight duplicate every time, no guard whatsoever.
    // Same accumulation family as the auto-suggest bug in freqSuggest.js;
    // fixed the same way — skip if an existing entry already covers this
    // name OR this frequency range.
    const candidateName = (c.candidate_name || '').toLowerCase().trim();
    const alreadyPresent = listRef.current.some((e) => {
      const nameMatch = (e.element || '').toLowerCase().trim() === candidateName;
      const r = e.hz_range;
      const rangeMatch = Array.isArray(r) && r.length === 2 && r[1] > r[0]
        && Math.min(r[1], range[1]) - Math.max(r[0], range[0]) > 0
        && (Math.min(r[1], range[1]) - Math.max(r[0], range[0])) / Math.min(r[1] - r[0], range[1] - range[0]) >= 0.5;
      return nameMatch || rangeMatch;
    });
    if (alreadyPresent) {
      setAddedCandidates((prev) => { const n = new Set(prev); n.add(i); return n; });
      return;
    }
    const entry = {
      element: c.candidate_name,
      hz_range: range,
      range_status: c.registry_match === 'ratified_ground_truth' ? 'calibrated' : 'estimate',
      proposed_range: range,
      declared_estimate: range,
    };
    onChange([...listRef.current, entry]);
    setAddedCandidates((prev) => { const n = new Set(prev); n.add(i); return n; });
  };

  // Auto-suggest: when arriving at the lock map step, scan the style_spec for
  // known instruments/elements and merge any that aren't already declared.
  const autoSuggested = useRef(false);
  useEffect(() => {
    if (autoSuggested.current) return;
    if (!styleSpec || !styleSpec.trim()) return;
    const suggestions = autoSuggestLockMap(styleSpec, listRef.current);
    if (suggestions.length === 0) return;
    autoSuggested.current = true;
    const merged = [...listRef.current, ...suggestions.map(s => ({ element: s.element, hz_range: s.hz_range }))];
    onChange(merged);
    // PROVENANCE: stamp the fingerprint of the style_spec that PRODUCED these
    // elements. Only on fresh derivation (autoSuggested guard ensures one
    // stamp per mount). Lock time and roast time verify against this — they
    // never overwrite it, so a bled map retains the producing spec's
    // fingerprint and is flagged stale at verification, not laundered.
    if (onProvenanceStamp) onProvenanceStamp(styleSpec);
  }, [styleSpec]);

  // On mount: resolve any [0,0] / degenerate entries via the static lookup so a
  // loaded or draft intent with null ranges gets populated before the summary
  // screen blocks the lock. handleNameBlur only fires on user typing, so a
  // restored/loaded intent with pre-set names + [0,0] ranges would otherwise sit
  // null forever. Deterministic (no LLM) — canonical zone names resolve to their
  // correct distinct ranges (sub_bass→20-60, bass→60-250, low_mid→250-800, …).
  useEffect(() => {
    const hasZero = listRef.current.some(e => {
      const r = e.hz_range || [];
      return !r[0] || !r[1] || r[1] <= r[0];
    });
    if (!hasZero) return;
    let changed = false;
    const next = listRef.current.map(e => {
      const r = e.hz_range || [];
      const isZero = !r[0] || !r[1] || r[1] <= r[0];
      if (!isZero) return e;
      const m = suggestFromStatic(e.element);
      if (m) { changed = true; return { ...e, hz_range: m.range }; }
      return e;
    });
    if (changed) onChange(next);
  }, []);

  // Map: index → { source, label, validated_on?, verdict? }
  const [suggestions, setSuggestions] = useState({});
  const [suggesting, setSuggesting] = useState(null);
  const lastSuggested = useRef({});

  const count = list.length;
  const insufficient = count < 2;
  const onlyBass = count === 1 && list[0]?.element === 'bass';
  const showWarning = insufficient || onlyBass;
  const belowRecommended = !insufficient && count < 4;

  const collisions = detectCollisions(list);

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
    // Manual edit clears badge
    setSuggestions(prev => { const next = { ...prev }; delete next[i]; return next; });
  };
  const remove = (i) => {
    setSuggestions(prev => { const next = { ...prev }; delete next[i]; return next; });
    onChange(list.filter((_, idx) => idx !== i));
  };
  const add = () => { onChange([...list, { element: '', hz_range: [0, 0] }]); };

  const fillHz = (i, range, meta) => {
    onChange(listRef.current.map((e, idx) => idx === i ? { ...e, hz_range: range } : e));
    if (meta) setSuggestions(prev => ({ ...prev, [i]: meta }));
  };

  const handleNameBlur = async (i, name) => {
    if (!name || !name.trim()) return;
    const cur = list[i];
    const hasUserHz = cur && cur.hz_range && (cur.hz_range[0] > 0 || cur.hz_range[1] > 0) && !suggestions[i];
    if (hasUserHz) return;
    if (lastSuggested.current[i] === name) return;

    const staticMatch = suggestFromStatic(name);
    if (staticMatch) {
      lastSuggested.current[i] = name;
      fillHz(i, staticMatch.range, staticMatch);
      return;
    }

    setSuggesting(i);
    try {
      const llmMatch = await suggestFromLLM(name, genre, bpm);
      if (listRef.current[i]?.element !== name) return;
      lastSuggested.current[i] = name;
      if (llmMatch) fillHz(i, llmMatch.range, llmMatch);
    } catch (_) {
      // silent — user can type Hz manually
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
        {list.map((e, i) => {
          const meta = suggestions[i];
          const isValidated = meta?.source === 'validated';
          const isEstimated = meta && !isValidated;
          return (
            <div key={i} className="space-y-1">
              <div className={`flex items-center gap-2 px-3 py-2 bg-black/40 border rounded ${isValidated ? 'border-[#00ff00]/60' : isEstimated ? 'border-amber-500/40' : 'border-[#00ff00]/20'}`}>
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
                  className={`w-20 px-2 py-1 bg-black/60 border rounded font-mono text-xs outline-none focus:border-[#00ff00] ${
                    isValidated ? 'border-[#00ff00]/50 text-[#00ff00]' : isEstimated ? 'border-amber-500/50 border-dashed text-amber-300/90' : 'border-[#00ff00]/30 text-white'
                  }`}
                />
                <span className="text-[#00ff00]/40 font-mono text-xs">–</span>
                <input
                  type="number"
                  value={e.hz_range?.[1] ?? 0}
                  onChange={(ev) => updateHz(i, 1, ev.target.value)}
                  className={`w-20 px-2 py-1 bg-black/60 border rounded font-mono text-xs outline-none focus:border-[#00ff00] ${
                    isValidated ? 'border-[#00ff00]/50 text-[#00ff00]' : isEstimated ? 'border-amber-500/50 border-dashed text-amber-300/90' : 'border-[#00ff00]/30 text-white'
                  }`}
                />
                <span className="text-[#00ff00]/40 font-mono text-[10px]">Hz</span>
                {suggesting === i && <Loader2 className="w-3.5 h-3.5 text-amber-400/70 animate-spin shrink-0" />}
                {isValidated && <ShieldCheck className="w-3.5 h-3.5 text-[#00ff00] shrink-0" />}
                <button onClick={() => remove(i)} className="text-red-400/60 hover:text-red-400 shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {/* Badge row */}
              {isValidated && (
                <div className="ml-9 px-2 py-0.5 font-mono text-[10px] text-[#00ff00] bg-[#00ff00]/10 border border-[#00ff00]/30 rounded inline-block">
                  ✓ validated on {meta.validated_on} ({meta.verdict})
                </div>
              )}
              {isEstimated && !isValidated && (
                <div className="ml-9 px-2 py-0.5 font-mono text-[10px] text-amber-400/70 border border-amber-500/30 border-dashed rounded inline-block">
                  {meta?.source === 'llm' ? '~ AI estimated — adjust if needed' : `~ matched: ${meta?.label || 'estimated'} — adjust if needed`}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        onClick={add}
        className="flex items-center gap-1.5 px-3 py-2 rounded border border-[#00ff00]/30 text-[#00ff00]/70 hover:bg-[#00ff00]/10 font-mono text-xs transition-all"
      >
        <Plus className="w-3.5 h-3.5" /> ADD ELEMENT
      </button>

      {/* §2.2 — Proposed elements from the pre-scan. One-tap confirm into the
          lock map. Range derived from measured peak (±20%); artist edits after.
          Ratified matches start calibrated; everything else starts as estimate. */}
      {Array.isArray(proposedElements) && proposedElements.length > 0 && (
        <div className="mt-4 pt-3 border-t border-[#00ff00]/10">
          <div className="flex items-center gap-1.5 mb-1">
            <Waves className="w-3.5 h-3.5 text-[#00ff00]/60" />
            <span className="font-mono text-[11px] text-[#00ff00]/70 uppercase tracking-widest">Proposed from pre-scan</span>
          </div>
          <p className="font-mono text-[10px] text-white/40 mb-2">
            Tap + to confirm a candidate into the lock map. Range is derived from the measured peak — edit after adding. Ratified matches start calibrated; everything else starts as estimate.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {proposedElements.map((c, i) => {
              const added = addedCandidates.has(i);
              const color = TIER_COLOR[c.registry_match] || TIER_COLOR.unmatched;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => confirmCandidate(c, i)}
                  disabled={added}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded border font-mono text-[11px] transition-all ${
                    added
                      ? 'bg-[#00ff00]/10 border-[#00ff00]/30 text-[#00ff00]/50 cursor-default'
                      : 'bg-black/40 border-[#00ff00]/25 text-white/85 hover:border-[#00ff00]/60 hover:bg-[#00ff00]/5'
                  }`}
                >
                  <span style={{ color }}>●</span>
                  <span className="truncate max-w-[140px]">{c.candidate_name}</span>
                  <span className="text-white/40">{Math.round(c.measured_peak_hz)}Hz</span>
                  {added ? <span className="text-[#00ff00]">✓</span> : <Plus className="w-3 h-3" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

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

      {/* Part 4 — Collision warnings */}
      {collisions.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {collisions.map((w, i) => (
            <div key={i} className={`flex items-start gap-2 px-3 py-2 border rounded font-mono text-xs ${
              w.type === 'vocal_burial' || w.type === 'mud'
                ? 'bg-red-500/10 border-red-500/40 text-red-400'
                : 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400'
            }`}>
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{w.message}</span>
            </div>
          ))}
          <p className="font-mono text-[10px] text-white/30 mt-1">Collision warnings are advisory — artist ruling always overrides.</p>
        </div>
      )}
    </>
  );
}