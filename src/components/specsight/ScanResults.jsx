import React, { useState } from 'react';
import { Copy, Check, AlertTriangle, Waves, Zap, Pencil } from 'lucide-react';
import { toSpecnoIngestPayload } from '@/lib/specSightScan';

const fmtSec = (s) => {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
};

function decodedViaLabel(via) {
  return via === 'streaming_wav_native' ? 'streaming WAV (full-rate)' : 'decodeAudioData';
}

// One element row: separated peak, energy LED, lock badge, separation note.
function ElementRow({ el, onRename }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(el.element);
  const pct = Math.round((el.measured_energy || 0) * 100);
  const separated = el.note && el.note.includes('separated');

  const commitRename = (e) => {
    e.preventDefault();
    const n = name.trim();
    if (n && n !== el.element && onRename) onRename(el.element, n);
    setEditing(false);
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 py-2 border-b border-[#00ff00]/10 last:border-0">
      <div className="sm:w-40 shrink-0">
        {editing ? (
          <form onSubmit={commitRename} className="flex items-center gap-1">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => { if (e.key === 'Escape') setEditing(false); }}
              className="w-full min-w-0 bg-[#0a0a0a] border border-[#00ff00] rounded px-1.5 py-0.5 font-mono text-sm text-white focus:outline-none"
            />
          </form>
        ) : (
          <button
            onClick={() => { setName(el.element); setEditing(true); }}
            title="Relabel as instrument"
            className="flex items-center gap-1 max-w-full text-left hover:text-[#00ff00] transition-colors"
          >
            <p className="font-mono text-sm text-white truncate">{el.element}</p>
            <Pencil className="w-3 h-3 text-[#00ff00]/40 shrink-0" />
          </button>
        )}
        <p className="font-mono text-[10px] text-[#00ff00]/40">{el.declared_range[0]}–{el.declared_range[1]}Hz</p>
      </div>
      <div className="sm:w-28 shrink-0" data-testid={`peak-${el.element}`}>
        <p className={`font-mono text-lg ${separated ? 'text-[#00ff00]' : 'text-white'}`}>
          {el.measured_peak_hz !== null ? `${el.measured_peak_hz} Hz` : '—'}
        </p>
        {separated && <p className="font-mono text-[10px] text-[#00ff00]">SEPARATED</p>}
      </div>
      <div className="flex-1 min-w-[120px]">
        <div className="h-3 bg-[#00ff00]/10 rounded-sm overflow-hidden border border-[#00ff00]/20">
          <div className="h-full bg-[#00ff00]/70" style={{ width: `${pct}%` }} />
        </div>
        <p className="font-mono text-[10px] text-[#00ff00]/40 mt-0.5">energy {pct}% of loudest</p>
      </div>
      <div className="sm:w-24 shrink-0">
        <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded border ${el.within_lock ? 'text-[#00ff00] border-[#00ff00]/40' : 'text-red-400 border-red-400/40'}`}>
          {el.within_lock ? 'IN LOCK' : 'OUT OF LOCK'}
        </span>
      </div>
      {el.note && (
        <p className="font-mono text-[10px] text-[#00ff00]/50 sm:max-w-xs w-full">{el.note}</p>
      )}
    </div>
  );
}

export default function ScanResults({ scan, trackName, onRename }) {
  const [copied, setCopied] = useState(false);

  const copyJson = async () => {
    const payload = toSpecnoIngestPayload(scan, trackName || null);
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (_) {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Scan meta */}
      <div className="bg-black border border-[#00ff00]/20 rounded-lg p-4" data-testid="scan-info">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-[#00ff00]/60">
          <span className="flex items-center gap-1 text-[#00ff00]"><Waves className="w-3.5 h-3.5" /> FULL-RATE SCAN</span>
          <span>{scan.scan_info.sample_rate} Hz source rate</span>
          <span>{scan.scan_info.hz_per_bin} Hz/bin</span>
          <span>{scan.scan_info.frames} frames</span>
          <span>{fmtSec(scan.scan_info.duration_sec)} duration</span>
          <span>decoded via {decodedViaLabel(scan.scan_info.decoded_via)}</span>
        </div>
      </div>

      {/* Elements — separated peaks */}
      <div className="bg-black border border-[#00ff00]/20 rounded-lg p-4">
        <h3 className="font-mono text-sm font-bold text-[#00ff00] mb-2">MEASURED ELEMENTS — TAP A NAME TO RELABEL IT AS THE INSTRUMENT</h3>
        {scan.elements.map((el) => <ElementRow key={el.element} el={el} onRename={onRename} />)}
      </div>

      {/* Zone energy — the full scan */}
      <div className="bg-black border border-[#00ff00]/20 rounded-lg p-4">
        <h3 className="font-mono text-sm font-bold text-[#00ff00] mb-2">ZONE ENERGY — FULL SPECTRUM</h3>
        <div className="space-y-1.5">
          {scan.zones.map((z) => {
            const max = Math.max(...z.time_series, 0);
            const pct = Math.round(max * 100);
            return (
              <div key={z.zone} className="flex items-center gap-3">
                <span className="font-mono text-[11px] text-white w-20">{z.zone}</span>
                <span className="font-mono text-[10px] text-[#00ff00]/40 w-24 hidden sm:inline">{z.hz_range[0]}–{z.hz_range[1]}Hz</span>
                <div className="flex-1 h-2 bg-[#00ff00]/10 rounded-sm overflow-hidden border border-[#00ff00]/20">
                  <div className="h-full bg-gradient-to-r from-[#00ff00]/40 to-[#00ff00]" style={{ width: `${pct}%` }} />
                </div>
                <span className="font-mono text-[10px] text-[#00ff00]/50 w-10 text-right">{pct}%</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Collisions */}
      <div className="bg-black border border-[#00ff00]/20 rounded-lg p-4">
        <h3 className="font-mono text-sm font-bold text-[#00ff00] mb-2 flex items-center gap-1.5">
          <Zap className="w-4 h-4" /> COLLISIONS — ≥70% OF OWN PEAK CO-OCCURRENCE
        </h3>
        {scan.collisions.length === 0 ? (
          <p className="font-mono text-[11px] text-[#00ff00]/50">No collisions detected.</p>
        ) : (
          <div className="space-y-1.5">
            {scan.collisions.map((c, i) => (
              <div key={i} className="flex items-center gap-3 font-mono text-[11px]">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span className="text-[#00ff00]/70 w-28 shrink-0">{fmtSec(c.start_sec)}–{fmtSec(c.end_sec)}</span>
                <span className="text-white">{c.elements.join(' + ')}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Export */}
      <button
        onClick={copyJson}
        className="w-full flex items-center justify-center gap-2 font-mono text-sm font-bold text-black bg-[#00ff00] rounded px-4 py-2.5 hover:bg-[#00ff00]/90 transition-colors"
      >
        {copied ? <><Check className="w-4 h-4" /> COPIED — SPECNO INGEST JSON</> : <><Copy className="w-4 h-4" /> COPY SPECNO INGEST JSON</>}
      </button>
    </div>
  );
}