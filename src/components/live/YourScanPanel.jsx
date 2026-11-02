import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Loader2, ScanLine } from 'lucide-react';

const fmtHz = (hz) => {
  const n = Number(hz);
  if (!isFinite(n) || n <= 0) return '—';
  return n >= 1000 ? `${(n / 1000).toFixed(2)} kHz` : `${Math.round(n)} Hz`;
};

const fmtClock = (sec) => {
  const s = Number(sec);
  if (!isFinite(s) || s < 0) return '—';
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

const pct = (energy) => Math.max(0, Math.min(100, Math.round((Number(energy) || 0) * 100)));

// "YOUR SCAN" — the scans already saved on a fan's latest submission: the
// browser pre-scan that runs at submit time (auto_sample_results) plus the
// queue-time Spec-Sight scan (spec_sight_scan). Nothing here is computed live;
// it is exactly what the roaster will read.
export default function YourScanPanel({ initialHandle = '' }) {
  const [handle, setHandle] = useState(initialHandle);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [sub, setSub] = useState(null);
  const [error, setError] = useState('');

  const lookup = async (raw) => {
    const h = String(raw || '').replace(/^@+/, '').trim().toLowerCase();
    if (!h) return;
    setLoading(true);
    setError('');
    setSearched(true);
    try {
      const { items } = await base44.entities.LiveSubmission.filter(
        { tiktok_handle: h },
        { sort: '-created_date', limit: 1 }
      );
      setSub(items?.[0] || null);
    } catch (e) {
      setError(e?.message || 'Could not look that up — try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialHandle) lookup(initialHandle);
  }, [initialHandle]);

  const zones = Array.isArray(sub?.auto_sample_results) ? sub.auto_sample_results : [];
  const elements = Array.isArray(sub?.spec_sight_scan?.elements) ? sub.spec_sight_scan.elements : [];
  const hasScan = zones.length > 0 || elements.length > 0;

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') lookup(handle); }}
          placeholder="your tiktok handle"
          className="flex-1 bg-black border border-[#00ff00]/30 rounded-lg px-3 py-2.5 text-white placeholder:text-zinc-600 font-mono text-sm focus:outline-none focus:border-[#00ff00] transition-colors"
        />
        <button
          type="button"
          onClick={() => lookup(handle)}
          disabled={loading || !handle.trim()}
          className="flex items-center gap-2 bg-[#00ff00] text-black font-mono font-bold text-xs rounded-lg px-4 py-2.5 hover:bg-[#ccff00] disabled:opacity-40 transition-colors"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanLine className="w-4 h-4" />}
          FIND
        </button>
      </div>

      {error && <p className="font-mono text-[11px] text-red-400">{error}</p>}

      {searched && !loading && !error && !sub && (
        <p className="font-mono text-[11px] text-zinc-500">
          Nothing under that handle yet — submit a track first.
        </p>
      )}

      {sub && (
        <div className="border border-[#00ff00]/20 rounded-lg bg-black p-3 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-mono text-sm text-white truncate">{sub.track_name}</p>
            <p className="font-mono text-[10px] text-[#00ff00]/50">
              {sub.spec_sight_scan?.saved_at
                ? `SPEC-SIGHT SAVED ${new Date(sub.spec_sight_scan.saved_at).toLocaleString()}`
                : 'SPEC-SIGHT PENDING'}
            </p>
          </div>

          {!hasScan && (
            <p className="font-mono text-[11px] text-zinc-500">
              Submitted, but no scan is stored on it yet.
            </p>
          )}

          {zones.length > 0 && (
            <div>
              <p className="font-mono text-[10px] text-[#00ff00]/60 mb-1.5">BROWSER PRE-SCAN — {zones.length} ZONES</p>
              <div className="divide-y divide-[#00ff00]/10">
                {zones.map((z, i) => (
                  <div key={`${z.element}-${i}`} className="flex items-center gap-2 py-1.5">
                    <span className="font-mono text-[11px] text-zinc-300 flex-1 truncate">{z.element}</span>
                    <span className="font-mono text-[11px] text-[#00ff00] w-20 text-right">{fmtHz(z.measured_peak_hz)}</span>
                    <span className="font-mono text-[10px] text-zinc-500 w-16 text-right">
                      {z.peak_timestamp != null ? fmtClock(z.peak_timestamp) : '—'}
                    </span>
                    <span className="w-14 h-1.5 bg-zinc-800 rounded overflow-hidden shrink-0">
                      <span className="block h-full bg-[#00ff00]" style={{ width: `${pct(z.measured_energy)}%` }} />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {elements.length > 0 && (
            <div>
              <p className="font-mono text-[10px] text-[#00ff00]/60 mb-1.5">
                SPEC-SIGHT — {elements.length} INSTRUMENTS · {sub.spec_sight_scan?.source === 'specno' ? 'LAB' : 'IN-ROOM'}
              </p>
              <div className="divide-y divide-[#00ff00]/10">
                {elements.map((el, i) => (
                  <div key={`${el.element}-${i}`} className="flex items-center gap-2 py-1.5">
                    <span className="font-mono text-[11px] text-zinc-300 flex-1 truncate">{el.element}</span>
                    <span className="font-mono text-[10px] text-zinc-500 w-24 text-right">
                      {Array.isArray(el.declared_range) ? `${el.declared_range[0]}–${el.declared_range[1]}Hz` : '—'}
                    </span>
                    <span className={`font-mono text-[11px] w-20 text-right ${el.within_lock === false ? 'text-amber-400' : 'text-[#00ff00]'}`}>
                      {fmtHz(el.measured_peak_hz)}
                    </span>
                    <span className={`font-mono text-[9px] w-16 text-right ${el.within_lock === false ? 'text-amber-400' : 'text-[#00ff00]/50'}`}>
                      {el.within_lock === false ? 'OUT OF LOCK' : 'IN LOCK'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sub.calibration_status === 'none' && (
            <p className="font-mono text-[10px] text-amber-400/80">
              Intent not locked yet — scan is measured, but the queue waits on ear-verify.
            </p>
          )}
        </div>
      )}
    </div>
  );
}