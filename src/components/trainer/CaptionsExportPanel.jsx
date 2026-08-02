import React, { useMemo, useState } from 'react';
import { Download, AlertTriangle, Captions } from 'lucide-react';
import { buildCaptions, toSRT, toVTT, downloadCaptions } from '@/lib/captionsExport';

// Caption export — the payoff side of the PSDS captions build. Generates an
// .srt / .vtt file straight from the delivery prediction. Lines still flagged
// 'estimated' (bar-math only) are skipped by default — shipping a caption that
// lands in the wrong place is worse than a gap. A toggle lets you include them
// (flagged) if you want to eyeball the full timing map.
export default function CaptionsExportPanel({ prediction, trackName }) {
  const [includeEstimated, setIncludeEstimated] = useState(false);

  const captions = useMemo(
    () => buildCaptions(prediction, { includeEstimated }),
    [prediction, includeEstimated]
  );

  if (!prediction || !Array.isArray(prediction.lines) || prediction.lines.length === 0) return null;

  const base = (trackName || 'track').replace(/[^a-z0-9_-]+/gi, '_').toLowerCase() || 'track';
  const handleSRT = () => downloadCaptions(toSRT(captions), `${base}.srt`, 'text/plain');
  const handleVTT = () => downloadCaptions(toVTT(captions), `${base}.vtt`, 'text/vtt');
  const skipped = captions.skipped || 0;
  const usable = captions.cues.filter(c => c.usable).length;

  return (
    <div className="mx-4 mt-2 px-3 py-3 rounded bg-[#0b0e14] border border-white/10">
      <div className="flex items-center gap-2 mb-2">
        <Captions className="w-4 h-4 text-[#d4ff00]/70" />
        <h3 className="font-mono text-[11px] font-bold text-white/80">CAPTIONS</h3>
        <span className="ml-auto font-mono text-[9px] text-white/30">{usable} cues · {skipped} skipped</span>
      </div>

      {skipped > 0 && (
        <div className="flex items-start gap-2 mb-2 px-2 py-1.5 rounded bg-amber-500/10 border border-amber-500/25">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
          <p className="font-mono text-[10px] text-amber-300/90 leading-relaxed">
            {skipped} line{skipped === 1 ? '' : 's'} skipped — still estimated (bar-math only, could be seconds off).
            Anchor at least one line before and after those regions to interpolate them.
          </p>
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={handleSRT}
          disabled={usable === 0}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#d4ff00]/10 border border-[#d4ff00]/30 text-[#d4ff00] hover:bg-[#d4ff00]/20 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-mono font-bold"
        >
          <Download className="w-3.5 h-3.5" /> .SRT
        </button>
        <button
          onClick={handleVTT}
          disabled={usable === 0}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#d4ff00]/10 border border-[#d4ff00]/30 text-[#d4ff00] hover:bg-[#d4ff00]/20 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-mono font-bold"
        >
          <Download className="w-3.5 h-3.5" /> .VTT
        </button>
        <label className="flex items-center gap-1.5 ml-1 text-[10px] font-mono text-white/50 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeEstimated}
            onChange={(e) => setIncludeEstimated(e.target.checked)}
            className="accent-[#d4ff00]"
          />
          include estimated
        </label>
      </div>
    </div>
  );
}