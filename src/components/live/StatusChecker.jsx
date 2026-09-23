import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Loader2, ExternalLink } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const STATUS_META = {
  queued: { label: 'IN THE PAN', cls: 'text-yellow-300 border-yellow-300/40 bg-yellow-300/5' },
  cleared: { label: 'CLEARED FOR THE SHOW', cls: 'text-cyan-300 border-cyan-300/40 bg-cyan-300/5' },
  roasting: { label: 'ON AIR RIGHT NOW', cls: 'text-orange-400 border-orange-400/40 bg-orange-400/5' },
  roasted: { label: 'ROASTED', cls: 'text-[#00ff00] border-[#00ff00]/40 bg-[#00ff00]/5' },
  skipped: { label: 'SKIPPED THIS STREAM', cls: 'text-zinc-400 border-zinc-400/30 bg-zinc-400/5' },
};

export default function StatusChecker() {
  const [handle, setHandle] = useState('');
  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const check = async (e) => {
    e.preventDefault();
    setError('');
    setRows(null);
    setLoading(true);
    try {
      const res = await base44.functions.invoke('frenzySubmission', {
        action: 'check_status',
        tiktok_handle: handle,
      });
      setRows(res.data?.submissions ?? []);
    } catch (_) {
      setError('Could not look that up — check the handle and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <form onSubmit={check} className="flex gap-2">
        <input
          className="flex-1 bg-black border border-[#00ff00]/30 rounded-lg px-3 py-2.5 text-white placeholder:text-zinc-600 font-mono text-sm focus:outline-none focus:border-[#00ff00] transition-colors"
          placeholder="Your TikTok handle…"
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
        />
        <button
          type="submit"
          disabled={loading}
          className="flex items-center gap-1.5 bg-[#00ff00] text-black font-mono font-bold text-sm rounded-lg px-4 hover:bg-[#ccff00] disabled:opacity-40 transition-colors"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          CHECK
        </button>
      </form>

      {error && (
        <p className="text-red-400 font-mono text-xs mt-3">{error}</p>
      )}

      {rows && rows.length === 0 && (
        <p className="text-zinc-400 font-mono text-sm mt-4">
          No submissions under that handle yet — drop a track above.
        </p>
      )}

      {rows && rows.length > 0 && (
        <div className="mt-4 space-y-2">
          {rows.map((r) => {
            const meta = STATUS_META[r.status] || STATUS_META.queued;
            return (
              <div
                key={r.id}
                className="flex flex-wrap items-center gap-2 justify-between border border-zinc-800 rounded-lg px-3 py-2.5 bg-black"
              >
                <div className="min-w-0">
                  <p className="text-white font-mono text-sm truncate">{r.track_name}</p>
                  <p className="text-zinc-500 font-mono text-[10px]">
                    {r.queue_position ? `Queue position #${r.queue_position}` : new Date(r.created_date).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {r.calibration_status === 'needs_calibration' && (
                    <Link
                      to={`/EarVerify?handle=${encodeURIComponent(handle.replace(/^@+/, '').trim().toLowerCase())}`}
                      className="text-[#00ff00] font-mono text-[10px] underline hover:text-[#ccff00]"
                    >
                      EAR-VERIFY
                    </Link>
                  )}
                  <span className={`border rounded-full px-2.5 py-1 font-mono text-[10px] ${meta.cls}`}>
                    {meta.label}
                  </span>
                  {r.colisten_session_id && (
                    <Link
                      to={`/CoListen?session=${encodeURIComponent(r.colisten_session_id)}`}
                      className="bg-[#00ff00] text-black font-mono font-bold text-[10px] rounded-full px-2.5 py-1 hover:bg-[#ccff00] transition-colors"
                    >
                      JOIN THE ROOM
                    </Link>
                  )}
                  {r.roast_url && (
                    <a
                      href={r.roast_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-[#00ff00] font-mono text-[10px] underline hover:text-[#ccff00]"
                    >
                      VIEW ROAST <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}