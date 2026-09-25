import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { CloudUpload, ExternalLink, Loader2, AlertTriangle, Check } from 'lucide-react';

// Saves the current roast's readable summary to Google Drive as a text
// document, via the exportRoastSummaryToDrive backend function (googledrive
// connector). Requires a persisted analysis record — the function reads it
// by analysis_id and writes to GrowthpAInz/Roaster/Roast Summaries.
export default function DriveExportButton({ analysisId }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleExport = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await base44.functions.invoke('exportRoastSummaryToDrive', {
        analysis_id: analysisId || null,
      });
      const d = res.data || res;
      if (d?.error) throw new Error(d.error);
      if (!d?.drive_link) throw new Error('No Drive link returned');
      setResult(d);
    } catch (e) {
      setError(e.message || 'Export failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        onClick={handleExport}
        disabled={busy || !analysisId}
        className="w-full flex items-center justify-center gap-2 py-3 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/30 transition-all disabled:opacity-40 disabled:cursor-wait"
      >
        {busy ? (
          <><Loader2 className="w-4 h-4 animate-spin" /> SAVING TO DRIVE…</>
        ) : (
          <><CloudUpload className="w-4 h-4" /> SAVE SUMMARY TO DRIVE</>
        )}
      </button>
      {error && (
        <div className="flex items-start gap-2 px-3 py-2 bg-red-500/10 border border-red-500/40 rounded font-mono text-xs text-red-400">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} className="text-red-400/50 hover:text-red-400">×</button>
        </div>
      )}
      {result && (
        <div className="flex items-center gap-2 px-3 py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded font-mono text-xs text-[#00ff00]">
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span className="flex-1 truncate">Summary saved — {result.track_name || 'track'}</span>
          <a
            href={result.drive_link}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-2 py-1 border border-[#00ff00]/50 rounded hover:bg-[#00ff00]/10 transition-colors shrink-0"
          >
            OPEN <ExternalLink className="w-3 h-3" />
          </a>
          <button onClick={() => setResult(null)} className="text-[#00ff00]/50 hover:text-[#00ff00]">×</button>
        </div>
      )}
    </div>
  );
}