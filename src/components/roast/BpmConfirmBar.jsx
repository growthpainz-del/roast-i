import React from 'react';
import { Gauge, Drum } from 'lucide-react';
import TapTempoButton from '@/components/shared/TapTempoButton';

// Artist-confirmable BPM bar for the Essentia + kick-periodicity cross-check.
//
// PROPOSE-NEVER-AUTO-WRITE: the measured tempo is a PROPOSAL. Tapping a
// candidate writes declaredIntent.bpm (via handleConfirmBpm) — the
// measurement never overwrites the declared value on its own. Same boundary
// as proposed_range on hz_range, because the whole PSDS prediction layer's
// onsets are derived from BPM and a half/double error would shift every line
// by 2×.
//
// The cross-check status drives the surface:
//   match         — green, high confidence, ½/1×/2× candidates
//   half_double   — amber, octave-corrected to the kick value, candidates
//   disagree      — orange, BOTH essentia + kick shown as picks (no auto-fill)
//   essentia_only — blue, no kick element in lock map (fails clearly)
//   kick_only     — purple, Essentia unavailable

const STATUS_STYLE = {
  match:        { badge: 'MATCH',        color: 'text-emerald-300', border: 'border-emerald-500/40', bg: 'bg-emerald-500/10' },
  half_double:  { badge: 'OCTAVE FIX',    color: 'text-amber-300',   border: 'border-amber-500/40',   bg: 'bg-amber-500/10' },
  disagree:     { badge: 'DISAGREE',     color: 'text-orange-300',  border: 'border-orange-500/40',  bg: 'bg-orange-500/10' },
  essentia_only:{ badge: 'ESSentIA ONLY',color: 'text-sky-300',      border: 'border-sky-500/40',     bg: 'bg-sky-500/10' },
  kick_only:    { badge: 'KICK ONLY',    color: 'text-violet-300',  border: 'border-violet-500/40',  bg: 'bg-violet-500/10' },
  none:         { badge: 'NONE',         color: 'text-white/40',    border: 'border-white/20',       bg: 'bg-white/5' },
};

function buildCandidates(cc) {
  const { status, primaryBpm, essentiaBpm, kickBpm } = cc;
  if (status === 'disagree' && essentiaBpm != null && kickBpm != null) {
    return [
      { label: `Essentia · ${essentiaBpm}`, bpm: essentiaBpm },
      { label: `Kick · ${kickBpm}`, bpm: kickBpm },
    ];
  }
  if (primaryBpm == null) return [];
  return [
    { label: `½ · ${Math.round(primaryBpm / 2)}`, bpm: Math.round(primaryBpm / 2) },
    { label: `1× · ${primaryBpm}`, bpm: primaryBpm },
    { label: `2× · ${primaryBpm * 2}`, bpm: primaryBpm * 2 },
  ];
}

export default function BpmConfirmBar({ crossCheck, declaredBpm, onConfirm }) {
  if (!crossCheck || crossCheck.status === 'none') return null;
  const style = STATUS_STYLE[crossCheck.status] || STATUS_STYLE.none;
  const declared = declaredBpm ?? null;
  const candidates = buildCandidates(crossCheck);
  const autoFilled = crossCheck.primaryBpm != null;

  return (
    <div className={`mx-0 sm:mx-4 mt-2 p-3 rounded-lg ${style.bg} border ${style.border}`}>
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        <Gauge className="w-4 h-4 text-cyan-400 shrink-0" />
        <span className="font-mono text-[10px] text-white/70 uppercase tracking-widest">Measured BPM · Cross-Check</span>
        <span className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border ${style.border} ${style.color}`}>
          {style.badge}
        </span>
        <span className="font-mono text-[10px] text-white/35 ml-auto">{crossCheck.source}</span>
      </div>

      <div className="flex items-center gap-3 flex-wrap mb-2">
        <span className="font-mono text-xs text-white/60 flex items-center gap-1.5">
          <Gauge className="w-3 h-3 text-cyan-400/70" />
          Essentia <span className="text-cyan-300 font-bold">{crossCheck.essentiaBpm ?? '—'}</span>
        </span>
        <span className="font-mono text-xs text-white/60 flex items-center gap-1.5">
          <Drum className="w-3 h-3 text-amber-400/70" />
          Kick <span className="text-amber-300 font-bold">{crossCheck.kickBpm ?? '—'}</span>
          {crossCheck.kickPeakCount > 0 && (
            <span className="text-white/30 text-[10px]">({crossCheck.kickPeakCount} hits{crossCheck.kickElement ? ` · ${crossCheck.kickElement}` : ''})</span>
          )}
        </span>
        {declared != null && (
          <span className="font-mono text-[10px] text-white/40">· declared {declared}</span>
        )}
      </div>

      <p className={`font-mono text-[11px] ${style.color} mb-2`}>{crossCheck.note}</p>

      {crossCheck.sanity_flag && (
        <p className="font-mono text-[11px] text-red-300 mb-2">
          ⚠ {crossCheck.sanity_flag === 'out_of_range'
            ? 'Kick tempo outside the sane 50-200 band — likely a misread, do not auto-fill.'
            : `Detected ${crossCheck.declared_deviation_bpm ?? ''} BPM off declared ${declared ?? '?'} — ${
                crossCheck.status === 'kick_only' ? 'Essentia may have failed to load (kick-only fallback)'
                : crossCheck.status === 'essentia_only' ? 'no kick/808/sub_bass element in the lock map to cross-check'
                : crossCheck.status === 'half_double' ? 'detectors landed an octave apart'
                : 'low-confidence read'
              }; confirm the tempo before trusting.`}
        </p>
      )}

      {candidates.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-mono text-[9px] text-white/40 uppercase mr-1">
            {autoFilled ? 'Auto-filled detected_bpm' : 'Pick'} · tap to lock declared:
          </span>
          {candidates.map(c => {
            const isDeclared = c.bpm === declared;
            return (
              <button
                key={c.label}
                onClick={() => onConfirm(c.bpm)}
                className={`px-2 py-1 font-mono text-[10px] rounded border transition-colors ${isDeclared ? 'bg-cyan-500/25 border-cyan-500 text-cyan-200' : 'border-white/15 text-white/70 hover:bg-white/10'}`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap mt-2">
        <span className="font-mono text-[9px] text-white/40 uppercase">or tap it out:</span>
        <TapTempoButton onBpm={onConfirm} />
      </div>

      <p className="font-mono text-[9px] text-white/35 mt-1.5">
        Confirming writes the declared BPM to the DB (future roasts score against it). {autoFilled ? 'This roast already scored against the measured tempo.' : 'This roast kept the LLM’s guess — re-roast after confirming to score against your pick.'}
      </p>
    </div>
  );
}