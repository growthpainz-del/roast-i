import React from 'react';
import { Scissors, Hammer, AlertTriangle, Activity } from 'lucide-react';

// Read the delta score from either the delta block or metrics.
export function getDeltaScore(analysisData) {
  return analysisData?.delta?.delta_score ?? analysisData?.metrics?.delta_score ?? null;
}

export function getDeviationClassification(analysisData) {
  return analysisData?.delta?.deviation_classification ?? null;
}

// Default intensity mode per the Remix Intensity directive:
//   delta_score -1 to -8  -> SURGICAL
//   delta_score -9 to -12 -> null (user must choose)
//   delta_score below -12 -> FULL_REBUILD
//   no score / > -1       -> SURGICAL (no significant deviation)
export function defaultIntensityMode(deltaScore) {
  if (deltaScore == null || deltaScore > -1) return 'surgical';
  if (deltaScore <= -12) return 'full_rebuild';
  if (deltaScore <= -8) return null; // -9 to -12: prompt user to choose
  return 'surgical';
}

const MODES = [
  {
    id: 'surgical',
    label: 'SURGICAL',
    icon: Scissors,
    desc: 'Target only flagged delta_mismatch elements. Preserve declared style, feel, arrangement. 3–5 fixes max. BPM locked unless bpm_delta is UNINTENTIONAL.',
  },
  {
    id: 'full_rebuild',
    label: 'FULL REBUILD',
    icon: Hammer,
    desc: 'Complete production rewrite toward declared intent. BPM, arrangement, layering, vocals all adjustable. Use only for significant unintentional deviation.',
  },
];

export default function RemixIntensitySelector({ value, onChange, deltaScore, defaultMode, classification }) {
  const needsChoice = defaultMode == null && value == null;
  const showRebuildWarning = value === 'full_rebuild';

  return (
    <div className="space-y-2 px-3 py-2 rounded" style={{ background: 'rgba(204,255,0,0.04)', border: '1px solid rgba(204,255,0,0.2)' }}>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: 'rgba(204,255,0,0.7)' }}>
          REMIX INTENSITY
        </span>
        <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest" style={{ color: deltaScore != null && deltaScore <= -9 ? '#ffb400' : '#CCFF00' }}>
          <Activity className="w-3 h-3" />
          DELTA SCORE: {deltaScore != null ? deltaScore : '—'}
          {classification && <span style={{ color: 'rgba(204,255,0,0.4)' }}> · {classification}</span>}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {MODES.map(m => {
          const Icon = m.icon;
          const active = value === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onChange(m.id)}
              className={`flex flex-col items-start gap-1 px-3 py-2 rounded border font-mono text-left transition-all ${active ? 'bg-[#00ff00]/20 border-[#00ff00] text-[#00ff00]' : 'bg-black/40 border-[#00ff00]/20 text-white/70 hover:border-[#00ff00]/50'}`}
            >
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                <Icon className="w-3.5 h-3.5" /> {m.label}
              </span>
              <span className="text-[10px] leading-snug opacity-80">{m.desc}</span>
            </button>
          );
        })}
      </div>

      {needsChoice && (
        <div className="flex items-center gap-1.5 px-2 py-1.5 rounded font-mono text-[10px] text-yellow-300" style={{ background: 'rgba(255,180,0,0.08)', border: '1px solid rgba(255,180,0,0.3)' }}>
          <AlertTriangle className="w-3 h-3" /> Delta score is in the choice band (-9 to -12) — pick SURGICAL or FULL REBUILD before generating.
        </div>
      )}

      {showRebuildWarning && (
        <div className="flex items-center gap-1.5 px-2 py-1.5 rounded font-mono text-[10px] text-red-300" style={{ background: 'rgba(255,80,80,0.08)', border: '1px solid rgba(255,80,80,0.3)' }}>
          <AlertTriangle className="w-3 h-3" /> FULL REBUILD MODE — significant deviation detected.
        </div>
      )}
    </div>
  );
}