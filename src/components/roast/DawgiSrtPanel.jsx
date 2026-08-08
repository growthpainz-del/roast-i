import React, { useState } from 'react';
import { FileText, Copy, Download, Check } from 'lucide-react';
import { downloadCaptions } from '@/lib/captionsExport';

// Surfaces the DAWgI SRT that was merged into the roast result (Analysis.dawgi_srt)
// — the timed-lyrics subtitle string rendered from the delivery_prediction, which
// itself carries the artist's Vocal DAWgI delivery_anchors. Computed in
// normalizeResult so the SRT the artist built on the Vocal DAWgI page travels with
// the roast: persisted on the record, shown here, and included in the JSON export.
export default function DawgiSrtPanel({ srt, trackName }) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  if (!srt || !srt.trim()) return null;

  // SRT cue count = number of integer-only index lines (1, 2, 3, …).
  const cueCount = (srt.match(/^\d+\s*$/gm) || []).length;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(srt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch (_) { /* clipboard blocked — user can select the pre instead */ }
  };

  const handleDownload = () => {
    const safe = (trackName || 'dawgi').replace(/[^a-z0-9_-]+/gi, '_');
    downloadCaptions(srt, `${safe}.srt`, 'application/x-subrip');
  };

  return (
    <div className="rounded-lg border border-cyan-500/30 bg-[#0b0e14] overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-4 py-3 text-left"
      >
        <FileText className="w-4 h-4 text-cyan-400 shrink-0" />
        <span className="font-mono text-xs font-bold text-cyan-300">DAWgI SRT — timed lyrics from your anchors</span>
        <span className="font-mono text-[10px] text-white/40 ml-1">{cueCount} cue{cueCount === 1 ? '' : 's'}</span>
        <span className="ml-auto font-mono text-[10px] text-white/40">{open ? 'hide' : 'show'}</span>
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-3">
          <div className="flex gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 font-mono text-[11px] px-3 py-1.5 rounded border border-white/15 text-white/70 hover:bg-white/5 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'COPIED' : 'COPY'}
            </button>
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 font-mono text-[11px] px-3 py-1.5 rounded border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/10 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> .SRT
            </button>
            <span className="font-mono text-[10px] text-white/40 self-center ml-1">
              anchored/interpolated lines only — estimated lines excluded
            </span>
          </div>
          <pre className="font-mono text-[10px] text-white/70 whitespace-pre-wrap max-h-72 overflow-y-auto bg-black/40 border border-white/5 rounded p-3 leading-relaxed">
            {srt}
          </pre>
        </div>
      )}
    </div>
  );
}