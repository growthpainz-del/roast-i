import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Hand } from 'lucide-react';

// Tap-tempo — tap the head-nod pulse, get a BPM. For material where a transient
// detector can't tell a ghost note from a beat (your ear does it instantly), this
// is the cleanest way to get that judgment into the system. Same propose-then-
// confirm division of labor as the rest of the BPM stack.
//
// Spec (ratified 2026-08-02):
//   - 8-tap rolling average (window of the last 8 taps)
//   - 4-tap minimum before a number is shown
//   - outlier rejection — intervals outside 0.5×–2× of the running median are
//     dropped (a stumble or double-tap), median is robust to a single bad gap
//   - 2.5s inactivity reset — a pause longer than this clears the buffer so a
//     distracted mid-tap gap can't get folded into the average and wreck it
//
// PROPOSE-NEVER-AUTO-WRITE: emits onBpm(bpm) with the stable value. Never writes
// the parent's field directly — the parent decides what to do with it (same
// boundary as the ½/1×/2× candidate buttons and proposed_range).

const MAX_TAPS = 8;
const MIN_TAPS = 4;
const RESET_MS = 2500;

export default function TapTempoButton({ onBpm }) {
  const [taps, setTaps] = useState([]);
  const [bpm, setBpm] = useState(null);
  const [active, setActive] = useState(false);
  const lastTapRef = useRef(0);
  const resetTimerRef = useRef(null);
  // Keep the callback in a ref so the emit effect doesn't re-fire when the parent
  // passes a fresh (non-memoized) onBpm each render.
  const onBpmRef = useRef(onBpm);
  onBpmRef.current = onBpm;

  const clear = useCallback(() => {
    setTaps([]);
    setBpm(null);
    setActive(false);
    lastTapRef.current = 0;
  }, []);

  const handleTap = useCallback(() => {
    const now = performance.now();
    setActive(true);
    // Inactivity reset (tap-side guard): if the last tap was > RESET_MS ago,
    // start fresh — the gap between them is not a beat interval.
    const prev = lastTapRef.current;
    lastTapRef.current = now;
    if (prev && now - prev > RESET_MS) {
      setTaps([now]);
      setBpm(null);
      return;
    }
    setTaps(prevTaps => {
      const next = [...prevTaps, now].slice(-MAX_TAPS);
      if (next.length < MIN_TAPS) {
        setBpm(null);
        return next;
      }
      const intervals = [];
      for (let i = 1; i < next.length; i++) intervals.push(next[i] - next[i - 1]);
      const sorted = [...intervals].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      const kept = intervals.filter(iv => iv >= median * 0.5 && iv <= median * 2);
      if (kept.length < 2) {
        setBpm(null);
        return next;
      }
      const avgMs = kept.reduce((a, b) => a + b, 0) / kept.length;
      const computed = Math.round(60000 / avgMs);
      setBpm(computed >= 40 && computed <= 300 ? computed : null);
      return next;
    });
  }, []);

  // Re-arm the inactivity timer on every tap; fire the reset when taps stop.
  useEffect(() => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    if (active) resetTimerRef.current = setTimeout(clear, RESET_MS);
    return () => { if (resetTimerRef.current) clearTimeout(resetTimerRef.current); };
  }, [taps, active, clear]);

  // Emit the stable BPM to the parent (propose — parent writes).
  useEffect(() => {
    if (bpm != null) onBpmRef.current?.(bpm);
  }, [bpm]);

  const count = taps.length;

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={handleTap}
        className={`px-3 py-1.5 rounded font-mono text-[10px] border transition-all flex items-center gap-1.5 select-none ${active ? 'bg-[#00ff00]/20 border-[#00ff00] text-[#00ff00]' : 'border-white/15 text-white/70 hover:bg-white/10'}`}
        aria-label="Tap tempo"
      >
        <Hand className="w-3 h-3" />
        TAP TEMPO
      </button>
      {count > 0 && (
        <span className="font-mono text-[10px] text-white/45">
          {count < MIN_TAPS
            ? `${count}/${MIN_TAPS} taps…`
            : bpm != null
              ? `${bpm} BPM`
              : '…'}
        </span>
      )}
    </div>
  );
}