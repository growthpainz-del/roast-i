import React, { useMemo } from 'react';
import { activeCueAt } from '@/lib/captionsExport';
import { Captions } from 'lucide-react';

// Live caption bar — shows the lyric line whose predicted window contains the
// playhead. The verification tool that tells you the SRT/VTT export will land
// in the right place. Only shows usable (anchored/interpolated) lines; an
// estimated line that could land seconds off is deliberately left blank rather
// than shown misleadingly — same gate as the export.
export default function CaptionBar({ captions, playhead }) {
  const cue = useMemo(() => activeCueAt(captions, playhead ?? 0), [captions, playhead]);
  if (!captions || !captions.cues || captions.cues.length === 0) return null;
  const usableCount = captions.cues.filter(c => c.usable).length;
  const total = captions.total || 0;
  return (
    <div className="mx-4 mt-2 px-3 py-2 rounded bg-[#0b0e14] border border-[#d4ff00]/15 min-h-[44px] flex items-center gap-3">
      <Captions className="w-4 h-4 text-[#d4ff00]/60 shrink-0" />
      <div className="flex-1 min-w-0">
        {cue ? (
          <p className="font-mono text-sm text-white truncate" title={cue.text}>{cue.text}</p>
        ) : (
          <p className="font-mono text-sm text-white/25 italic">—</p>
        )}
      </div>
      <div className="text-[9px] font-mono text-white/30 shrink-0 whitespace-nowrap">
        {usableCount}/{total} usable
      </div>
    </div>
  );
}