import React, { useMemo } from 'react';
import { activeCueAt } from '@/lib/captionsExport';
import { Captions } from 'lucide-react';

const CONF_STYLE = {
  anchored:     { text: 'text-white',            tag: 'text-cyan-300',     dot: 'bg-cyan-400',     label: 'ANCHORED' },
  interpolated: { text: 'text-white/90',          tag: 'text-blue-300',     dot: 'bg-blue-400',     label: 'INTERP' },
  extrapolated: { text: 'text-amber-100/80',     tag: 'text-amber-300',    dot: 'bg-amber-400',    label: 'EXTRAP' },
  estimated:    { text: 'text-white/35 italic',   tag: 'text-amber-300/70', dot: 'bg-amber-400/70', label: 'EST' },
};

// Live caption bar — the verification tool. Shows the lyric line whose
// predicted window contains the playhead, large enough to read along with.
// Confidence is shown visually (same provenance discipline as everywhere):
// anchored reads bright, interpolated slightly softer, and estimated
// (bar-math guesswork) is dimmed + flagged so the artist can see exactly
// which lines still need anchoring before exporting — never present an
// estimate with the same weight as a measurement. Nothing shows during
// instrumental gaps (no cue whose window contains the playhead).
export default function CaptionBar({ captions, playhead }) {
  // usableOnly=false so estimated lines still surface (dimmed) — this is the
  // eyeball tool; hiding guesses would hide the very thing the artist needs
  // to see and fix.
  const cue = useMemo(() => activeCueAt(captions, playhead ?? 0, false), [captions, playhead]);
  if (!captions || !captions.cues || captions.cues.length === 0) return null;
  const usableCount = captions.cues.filter(c => c.usable).length;
  const total = captions.total || 0;
  const style = cue ? CONF_STYLE[cue.confidence_status] || CONF_STYLE.estimated : null;
  return (
    <div className="mx-4 mt-2 px-4 py-3 rounded bg-[#0b0e14] border border-[#d4ff00]/15 min-h-[64px] flex items-center gap-3">
      <Captions className="w-5 h-5 text-[#d4ff00]/50 shrink-0" />
      <div className="flex-1 min-w-0">
        {cue ? (
          <p className={`font-mono text-lg leading-snug line-clamp-2 ${style.text}`} title={cue.text}>{cue.text}</p>
        ) : (
          <p className="font-mono text-lg text-white/20 italic">—</p>
        )}
      </div>
      {cue && (
        <div className={`flex items-center gap-1 shrink-0 text-[9px] font-mono ${style.tag}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
          {style.label}
        </div>
      )}
      <div className="text-[9px] font-mono text-white/30 shrink-0 whitespace-nowrap ml-1">
        {usableCount}/{total}
      </div>
    </div>
  );
}