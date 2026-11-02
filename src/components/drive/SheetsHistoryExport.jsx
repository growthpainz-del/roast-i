import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Table, ExternalLink, Loader2, AlertTriangle, Check } from 'lucide-react';

// Writes the WHOLE roast history (every Analysis record) into the owner's
// "Roast-i Session History" spreadsheet — one row per session plus a
// per-element spectral tab. Backed by syncAnalysisToSheets in history mode.
export default function SheetsHistoryExport() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleSync = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await base44.functions.invoke('syncAnalysisToSheets', { mode: 'history' });
      const d = res.data || res;
      if (d?.error) throw new Error(d.error);
      if (!d?.spreadsheet_url) throw new Error('No spreadsheet URL returned');
      setResult(d);
    } catch (e) {
      setError(e?.data?.error || e.message || 'Sheet sync failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-stretch sm:items-end gap-2 w-full sm:w-auto">
      <button
        onClick={handleSync}
        disabled={busy}
        className="flex items-center gap-1.5 px-3 py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded-lg text-[#00ff00] font-mono text-xs hover:bg-[#00ff00]/20 transition-all disabled:opacity-40 disabled:cursor-wait"
      >
        {busy ? (
          <><Loader2 className="w-3.5 h-3.5 animate-spin" /> SYNCING…</>
        ) : (
          <><Table className="w-3.5 h-3.5" /> SYNC HISTORY TO SHEETS</>
        )}
      </button>

      {error && (
        <div className="flex items-start gap-2 px-3 py-2 w-full sm:max-w-xs bg-red-500/10 border border-red-500/40 rounded font-mono text-[10px] text-red-400">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span className="flex-1 break-words">{error}</span>
          <button onClick={() => setError(null)} className="text-red-400/50 hover:text-red-400">×</button>
        </div>
      )}

      {result && (
        <div className="flex items-center gap-2 px-3 py-2 w-full sm:max-w-xs bg-[#00ff00]/10 border border-[#00ff00]/40 rounded font-mono text-[10px] text-[#00ff00]">
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span className="flex-1">
            {result.sessions_written} sessions · {result.element_rows_written} spectral rows
          </span>
          <a
            href={result.spreadsheet_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-2 py-1 border border-[#00ff00]/50 rounded hover:bg-[#00ff00]/10 transition-colors shrink-0"
          >
            OPEN <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}
    </div>
  );
}