import React from 'react';
import { FileJson, Activity } from 'lucide-react';

// Host-only: where the room's spectral results actually LIVE. The live
// analyser's key-frames and the host's Spec-Sight scan used to die with the
// browser tab (or vanish into a wrong-roast track-name match). Now the
// key-frames save to the room's own record — the fan's submission for
// roast-pan rooms, the session record for own-track rooms — and this panel
// says where they went and hands the scan back as a download.
export default function SpectralResultsPanel({ specStatus, specScan, lastSaved, savedTo }) {
  const downloadScan = () => {
    if (!specScan) return;
    const blob = new Blob([JSON.stringify(specScan, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spec_sight_scan_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="border border-[#00ff00]/20 rounded px-3 py-2 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] text-[#00ff00]/60">SPECTRAL RESULTS</span>
        <span className="font-mono text-[10px] text-[#00ff00]/40">
          saved to this room's {savedTo}
        </span>
      </div>
      <div className="flex items-center gap-1.5 font-mono text-[10px]">
        <Activity className="w-3 h-3 text-[#00ff00]/50 flex-shrink-0" />
        {lastSaved ? (
          <span className="text-[#00ff00]/80">
            live snapshot saved at {Math.floor(lastSaved.playhead)}s → {lastSaved.target} (every 5s)
          </span>
        ) : (
          <span className="text-[#00ff00]/40">live snapshots: waiting for playback</span>
        )}
      </div>
      <div className="flex items-center gap-1.5 font-mono text-[10px]">
        <FileJson className="w-3 h-3 text-[#00ff00]/50 flex-shrink-0" />
        {specScan ? (
          <button
            onClick={downloadScan}
            className="text-[#00ff00] underline underline-offset-2 hover:text-white transition-colors text-left"
          >
            download the Spec-Sight scan ({specScan.elements?.length || 0} instruments)
          </button>
        ) : (
          <span className="text-[#00ff00]/40">
            Spec-Sight scan:{' '}
            {specStatus === 'unavailable'
              ? 'unavailable for this track host'
              : specStatus === 'scanning'
                ? 'scanning…'
                : 'not run yet'}
          </span>
        )}
      </div>
    </div>
  );
}