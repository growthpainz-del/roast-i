import React, { useMemo, useState } from 'react';
import { Download, AlertTriangle, Captions, Info, Copy, Check } from 'lucide-react';
import { buildCaptions, toSRT, toVTT, downloadCaptions } from '@/lib/captionsExport';

// Caption export — the payoff side of the PSDS captions build. Generates an
// .srt / .vtt file straight from the delivery prediction, verbatim lyric
// text (phonetic respellings preserved — the system never transcribes, it
// only places text it was given). Lines still flagged 'estimated' (bar-math
// only) are skipped by default — a caption landing in the wrong place is
// worse than a missing one. Same gate as the collision layer refusing to act
// on range_status:'estimate'.
export default function CaptionsExportPanel({ prediction, trackName }) {
  const [includeEstimated, setIncludeEstimated] = useState(false);
  const [copied, setCopied] = useState(false);

  const captions = useMemo(
    () => buildCaptions(prediction, { includeEstimated }),
    [prediction, includeEstimated]
  );

  if (!prediction || !Array.isArray(prediction.lines) || prediction.lines.length === 0) return null;

  const base = (trackName || 'track').replace(/[^a-z0-9_-]+/gi, '_').toLowerCase() || 'track';
  const handleSRT = () => downloadCaptions(toSRT(captions), `${base}.srt`, 'text/plain');
  const handleVTT = () => downloadCaptions(toVTT(captions), `${base}.vtt`, 'text/vtt');
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(toSRT(captions));
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch (_) { /* clipboard blocked */ }
  };
  const skipped = captions.skipped || 0;
  const usable = captions.cues.filter(c => c.usable).length;
  const total = captions.total || 0;

  return (
    <div className="mx-4 mt-2 px-3 py-3 rounded bg-[#0b0e14] border border-white/10">
      <div className="flex items-center gap-2 mb-2">
        <Captions className="w-4 h-4 text-[#d4ff00]/70" />
        <h3 className="font-mono text-[11px] font-bold text-white/80">CAPTIONS</h3>
      </div>

      {/* Export report */}
      <p className="font-mono text-[10px] text-white/55 mb-2 leading-relaxed">
        Exported <span className="text-[#d4ff00] font-bold">{usable}</span> of {total} lines.
        {(captions.flagged?.length || 0) > 0 ? (
          <> <span className="text-amber-300/90">{captions.flagged.length} extrapolated</span> (projected from nearest anchor — spot-check by ear).</>
        ) : null}
        {skipped > 0 ? (
          <> {skipped} excluded <span className="text-amber-300/80">(estimated — no anchor behind them; anchor to include).</span></>
        ) : null}
      </p>

      {skipped > 0 && (
        <div className="flex items-start gap-2 mb-2 px-2 py-1.5 rounded bg-amber-500/10 border border-amber-500/25">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
          <p className="font-mono text-[10px] text-amber-300/90 leading-relaxed">
            {skipped} line{skipped === 1 ? '' : 's'} still estimated — bar-math only, could land seconds off. Anchor at least one line before and after those regions to interpolate them into usable confidence.
          </p>
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={handleCopy}
          disabled={usable === 0}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#d4ff00]/10 border border-[#d4ff00]/30 text-[#d4ff00] hover:bg-[#d4ff00]/20 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-mono font-bold"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'COPIED' : 'COPY SRT'}
        </button>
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

      {/* Known limitation — alignment is capped by lyric/render match */}
      <div className="flex items-start gap-2 mt-2 px-2 py-1.5 rounded bg-white/[0.03] border border-white/10">
        <Info className="w-3.5 h-3.5 text-white/40 shrink-0 mt-0.5" />
        <p className="font-mono text-[10px] text-white/45 leading-relaxed">
          Caption accuracy depends on the intent lyrics matching the render. If the vocal differs from the declared lyrics, update the intent's lyric field to match what was actually sung — alignment needs "what came back," not "what was asked for."
        </p>
      </div>
    </div>
  );
}