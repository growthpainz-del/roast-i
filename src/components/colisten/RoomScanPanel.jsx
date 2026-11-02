import React from 'react';
import { Activity } from 'lucide-react';

const fmtHz = (hz) => {
  const n = Number(hz);
  if (!isFinite(n) || n <= 0) return '—';
  return n >= 1000 ? `${(n / 1000).toFixed(2)} kHz` : `${Math.round(n)} Hz`;
};

const pct = (energy) => Math.max(0, Math.min(100, Math.round((Number(energy) || 0) * 100)));

// The room's measured Spec-Sight scan, shown to everyone in the room — the
// queue-time lab scan (or a saved in-room scan) that Frenzy's commentary is
// grounded in. Read-only: nothing here re-scans.
export default function RoomScanPanel({ scan, source, status }) {
  const elements = Array.isArray(scan?.elements) ? scan.elements : [];
  const collisions = Array.isArray(scan?.collisions) ? scan.collisions : [];

  if (elements.length === 0) {
    if (status === 'scanning') {
      return (
        <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-4">
          <p className="font-mono text-[11px] text-yellow-400">SPEC-SIGHT: SCANNING THIS TRACK…</p>
        </div>
      );
    }
    return null;
  }

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="flex items-center gap-1.5 font-mono text-xs text-[#00ff00]/70">
          <Activity className="w-4 h-4" /> SPEC-SIGHT SCAN
        </span>
        <span className="font-mono text-[10px] text-[#00ff00]/40">
          {source === 'lab' ? 'QUEUE-TIME LAB' : 'IN-ROOM'} · {elements.length} INSTRUMENTS
        </span>
      </div>

      <div className="divide-y divide-[#00ff00]/10">
        {elements.map((el, i) => {
          const outOfLock = el.within_lock === false;
          return (
            <div key={`${el.element}-${i}`} className="flex items-center gap-2 py-1.5">
              <span className="font-mono text-[11px] text-zinc-200 flex-1 truncate">{el.element}</span>
              <span className="font-mono text-[10px] text-zinc-500 w-24 text-right">
                {Array.isArray(el.declared_range) ? `${el.declared_range[0]}–${el.declared_range[1]}Hz` : '—'}
              </span>
              <span className={`font-mono text-[11px] w-20 text-right ${outOfLock ? 'text-amber-400' : 'text-[#00ff00]'}`}>
                {fmtHz(el.measured_peak_hz)}
              </span>
              <span className="w-14 h-1.5 bg-zinc-800 rounded overflow-hidden shrink-0">
                <span
                  className={`block h-full ${outOfLock ? 'bg-amber-400' : 'bg-[#00ff00]'}`}
                  style={{ width: `${pct(el.measured_energy)}%` }}
                />
              </span>
              <span className={`font-mono text-[9px] w-16 text-right ${outOfLock ? 'text-amber-400' : 'text-[#00ff00]/50'}`}>
                {outOfLock ? 'OUT OF LOCK' : 'IN LOCK'}
              </span>
            </div>
          );
        })}
      </div>

      {collisions.length > 0 && (
        <p className="font-mono text-[10px] text-amber-400/80 mt-2">
          {collisions.length} measured collision{collisions.length === 1 ? '' : 's'}
        </p>
      )}
    </div>
  );
}