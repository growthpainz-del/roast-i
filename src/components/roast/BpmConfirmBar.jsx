import React from 'react';
import { Gauge } from 'lucide-react';

// Artist-confirmable BPM bar — the propose-never-auto-write surface for the
// Essentia-measured tempo. The measurement is a PROPOSAL; the artist confirms
// (or picks ½/2× to resolve the half/double-time octave ambiguity) and THAT
// confirmation writes declaredIntent.bpm + the DB record. The measurement
// never overwrites the declared value on its own — same boundary as
// proposed_range on hz_range, because the whole PSDS prediction layer's
// onsets are derived from BPM and a half/double error would shift every line
// by 2x.
export default function BpmConfirmBar({ measuredBpm, declaredBpm, onConfirm }) {
  if (!measuredBpm) return null;
  const declared = declaredBpm ?? null;
  return (
    <div className="mx-4 mt-2 p-3 rounded-lg bg-[#0b0e14] border border-cyan-500/30">
      <div className="flex items-center gap-2 mb-2">
        <Gauge className="w-4 h-4 text-cyan-400 shrink-0" />
        <span className="font-mono text-[10px] text-cyan-300 uppercase tracking-widest">Measured BPM · Essentia ML</span>
        <span className="font-mono text-[10px] text-white/40 ml-auto">{measuredBpm.source}</span>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-mono text-xs text-white/60">
          Detected <span className="text-cyan-300 font-bold text-base">{measuredBpm.bpm}</span> BPM
        </span>
        {declared != null && (
          <span className="font-mono text-[10px] text-white/40">· declared {declared}</span>
        )}
        <div className="flex gap-1 ml-auto">
          {measuredBpm.candidates.map(c => {
            const isDeclared = c.bpm === declared;
            return (
              <button
                key={c.label}
                onClick={() => onConfirm(c.bpm)}
                className={`px-2 py-1 font-mono text-[10px] rounded border transition-colors ${isDeclared ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300' : 'border-white/15 text-white/60 hover:bg-white/5'}`}
              >
                {c.label} · {c.bpm}
              </button>
            );
          })}
        </div>
      </div>
      <p className="font-mono text-[9px] text-white/35 mt-1.5">
        Tap a candidate to lock it as the declared BPM (resolves the ½/2× octave ambiguity). Proposed only — never auto-written.
      </p>
    </div>
  );
}