import React from 'react';
import { Download, FileText, Waves, Layers } from 'lucide-react';

const downloadJson = (filename, data) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : '');

// One song = one row. Each artifact chip downloads the LATEST version of that
// artifact for the song (the parent page already deduped and picked newest).
export default function TrackFilesRow({ song }) {
  const { track_name, roast, spectral, intent } = song;
  const safeName = (track_name || 'untitled').replace(/[/\\:*?"<>|]/g, '');
  const stamp = (roast?.created_date || Date.now())
    .toString()
    .slice(0, 19)
    .replace(/[-:T]/g, '');

  const chipBase = 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border font-mono text-[10px] tracking-wider transition-all';
  const chipOn = 'bg-[#00ff00]/10 border-[#00ff00]/50 text-[#00ff00] hover:bg-[#00ff00]/20';
  const chipOff = 'bg-black/40 border-white/10 text-white/25 cursor-default';

  return (
    <div className="px-4 py-3 bg-[#0b0e14] border border-[#00ff00]/15 rounded-lg">
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-white font-mono text-sm font-bold uppercase tracking-wide truncate">{track_name}</div>
        <div className="text-white/30 font-mono text-[9px] shrink-0">
          {intent?.version ? `v${intent.version}` : ''}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-2">
        {roast ? (
          <button
            onClick={() => downloadJson(`roast_${safeName}_${stamp}.json`, roast)}
            className={`${chipBase} ${chipOn}`}
            title="Download the latest roast JSON"
          >
            <FileText className="w-3 h-3" /> ROAST
            <span className="opacity-50">{fmtDate(roast.created_date)}</span>
            <Download className="w-3 h-3" />
          </button>
        ) : (
          <span className={`${chipBase} ${chipOff}`}>NO ROAST</span>
        )}
        {spectral?.spectral_analysis ? (
          <button
            onClick={() => downloadJson(`spectral_${safeName}.json`, spectral.spectral_analysis)}
            className={`${chipBase} ${chipOn}`}
            title="Download the latest spectral scan JSON"
          >
            <Waves className="w-3 h-3" /> SPECTRAL
            <span className="opacity-50">{fmtDate(spectral.created_date)}</span>
            <Download className="w-3 h-3" />
          </button>
        ) : (
          <span className={`${chipBase} ${chipOff}`}>NO SPECTRAL</span>
        )}
        {intent ? (
          <button
            onClick={() => downloadJson(`intent_${safeName}.json`, intent)}
            className={`${chipBase} ${chipOn}`}
            title="Download the latest intent JSON"
          >
            <Layers className="w-3 h-3" /> INTENT
            <span className="opacity-50">{fmtDate(intent.created_date)}</span>
            <Download className="w-3 h-3" />
          </button>
        ) : (
          <span className={`${chipBase} ${chipOff}`}>NO INTENT</span>
        )}
      </div>
    </div>
  );
}