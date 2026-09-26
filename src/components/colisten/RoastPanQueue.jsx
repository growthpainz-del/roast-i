import React, { useEffect, useState } from 'react';
import { Flame, Loader2, DoorOpen, LogIn } from 'lucide-react';
import { base44 } from '@/api/base44Client';

// Host-only bridge from the LiveSubmit roast pan to Co-Listen.
// Fans submit on /LiveSubmit (a LiveSubmission with its audio already uploaded).
// OPEN ROOM turns that submission into a Co-Listen Session in one click — no
// second upload — carrying the track, the fan's handle, the intent's lyrics and
// a link back to the submission (so the room can use the fan's measured scan).
// The room id is written back onto the submission so the fan's status check
// shows JOIN THE ROOM.

const OPEN_STATUSES = ['queued', 'cleared', 'roasting'];

const STATUS_LABEL = {
  queued: 'IN THE PAN',
  cleared: 'CLEARED',
  roasting: 'ON AIR',
};

export default function RoastPanQueue({ onOpenSession }) {
  const [subs, setSubs] = useState([]);
  const [roastedSubs, setRoastedSubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      // Newest 100, then keep the open ones and show oldest first (queue order).
      const rows = await base44.entities.LiveSubmission.list('-created_date', 100);
      setSubs(
        rows
          .filter((r) => OPEN_STATUSES.includes(r.status) && r.audio_file_url)
          .reverse()
      );
      // Roasted tracks stay reachable — RE-ROAST puts one back in the pan.
      setRoastedSubs(rows.filter((r) => r.status === 'roasted' && r.audio_file_url));
    } catch (e) {
      console.error('Roast pan load failed:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const joinExisting = async (sub) => {
    try {
      const session = await base44.entities.Session.get(sub.colisten_session_id);
      if (session) return onOpenSession(session);
    } catch {
      // Room was deleted — fall through and open a fresh one.
    }
    return openRoom(sub, true);
  };

  const openRoom = async (sub, replacing = false) => {
    setError('');
    setBusyId(sub.id);
    try {
      const user = await base44.auth.me();

      // Fan's own pasted lyrics first, then the intent's.
      let lyrics = (sub.lyrics || '').trim();
      if (!lyrics && sub.intent_id) {
        try {
          const intent = await base44.entities.DeclaredIntent.get(sub.intent_id);
          lyrics = (intent?.lyrics || '').trim();
        } catch {
          // No readable intent — room still works, commentary just runs without lyrics.
        }
      }

      const session = await base44.entities.Session.create({
        track_name: sub.track_name,
        track_url: sub.audio_file_url,
        artist_name: `@${sub.tiktok_handle}`,
        lyrics,
        host_user: user?.email,
        is_active: true,
        listener_count: 0,
        live_submission_id: sub.id,
      });

      try {
        await base44.entities.LiveSubmission.update(sub.id, { colisten_session_id: session.id });
      } catch (e) {
        // Room works either way; the fan just won't see JOIN THE ROOM in their status.
        console.error('Could not link room back to submission:', e);
        setError(`Room opened, but the fan's status link couldn't be saved (${e?.message || 'permission'}).`);
      }

      try {
        await base44.entities.SessionLibrary.create({
          session_type: 'colisten',
          track_name: sub.track_name,
          session_date: new Date().toISOString(),
          user_name: user?.full_name || 'Host',
          colisten_session_id: session.id,
          report_data: {
            session,
            track_name: sub.track_name,
            artist_name: `@${sub.tiktok_handle}`,
            track_url: sub.audio_file_url,
            live_submission_id: sub.id,
          },
        });
      } catch (e) {
        console.error('Session library save failed:', e);
      }

      onOpenSession(session);
    } catch (e) {
      console.error('Open room failed:', e);
      setError(`Couldn't open the room${replacing ? ' (old room was gone)' : ''} — ${e?.message || 'try again'}`);
    } finally {
      setBusyId(null);
    }
  };

  // RE-ROAST: put a roasted track back in the pan. The fan's ear-verify and
  // intent are kept (Frenzy can pull it again right away); the roast pointers
  // are cleared so the fan's status shows queued again, and the old room is
  // unlinked so a fresh one opens (the old room's fingerprint memory would
  // leave Frenzy silent on a second pass).
  const reRoast = async (sub) => {
    setError('');
    setBusyId(sub.id);
    try {
      await base44.entities.LiveSubmission.update(sub.id, {
        status: 'queued',
        roasted_at: null,
        roast_url: null,
        analysis_id: null,
        colisten_session_id: null,
      });
      await load();
    } catch (e) {
      console.error('Re-roast reset failed:', e);
      setError(`Couldn't re-queue that roast — ${e?.message || 'try again'}`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="max-w-4xl mx-auto mb-10 border border-orange-400/30 rounded-lg bg-black/60 p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="flex items-center gap-2 text-orange-400 font-mono text-sm font-bold">
          <Flame className="w-4 h-4" /> FROM THE ROAST PAN
        </h2>
        <button
          onClick={load}
          className="text-orange-400/60 hover:text-orange-400 font-mono text-[10px]"
        >
          REFRESH
        </button>
      </div>
      <p className="text-zinc-500 font-mono text-[10px] mb-3">
        Live submissions, oldest first. OPEN ROOM puts the fan's track straight into Co-Listen — no re-upload.
      </p>

      {error && (
        <p className="text-red-400 font-mono text-xs border border-red-400/30 rounded px-3 py-2 mb-3">{error}</p>
      )}

      {loading ? (
        <p className="text-orange-400/50 font-mono text-xs flex items-center gap-2">
          <Loader2 className="w-3 h-3 animate-spin" /> Loading the pan…
        </p>
      ) : subs.length === 0 ? (
        <p className="text-zinc-500 font-mono text-xs">Nothing in the pan right now.</p>
      ) : (
        <div className="space-y-2">
          {subs.map((sub, i) => (
            <div
              key={sub.id}
              className="flex flex-wrap items-center justify-between gap-2 border border-zinc-800 rounded px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-white font-mono text-sm truncate">
                  <span className="text-zinc-500">#{i + 1}</span> {sub.track_name}
                </p>
                <p className="text-zinc-500 font-mono text-[10px]">
                  @{sub.tiktok_handle} · {STATUS_LABEL[sub.status] || sub.status}
                  {sub.calibration_status === 'queue_ready' ? ' · EAR-VERIFIED' : ' · not ear-verified yet'}
                  {sub.calibration_status === 'queue_ready' && (
                    <span
                      className={
                        sub.spec_scan_status === 'ready'
                          ? 'text-[#00ff00]'
                          : sub.spec_scan_status === 'failed'
                            ? 'text-red-400'
                            : 'text-yellow-400'
                      }
                    >
                      {' · SPEC SCAN: '}
                      {sub.spec_scan_status === 'ready'
                        ? 'READY ✓'
                        : sub.spec_scan_status === 'failed'
                          ? 'FAILED — room scans in-browser'
                          : 'SCANNING…'}
                    </span>
                  )}
                </p>
              </div>
              {sub.colisten_session_id ? (
                <button
                  onClick={() => joinExisting(sub)}
                  disabled={busyId === sub.id}
                  className="flex items-center gap-1.5 border border-[#00ff00]/40 text-[#00ff00] font-mono text-xs rounded px-3 py-1.5 hover:bg-[#00ff00]/10 disabled:opacity-50"
                >
                  <LogIn className="w-3 h-3" /> JOIN ROOM
                </button>
              ) : (
                <button
                  onClick={() => openRoom(sub)}
                  disabled={busyId === sub.id}
                  className="flex items-center gap-1.5 bg-orange-400/20 border border-orange-400/50 text-orange-300 font-mono text-xs rounded px-3 py-1.5 hover:bg-orange-400/30 disabled:opacity-50"
                >
                  {busyId === sub.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <DoorOpen className="w-3 h-3" />}
                  OPEN ROOM
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {roastedSubs.length > 0 && (
        <div className="mt-4 border-t border-zinc-800 pt-3">
          <p className="text-zinc-500 font-mono text-[10px] mb-2">
            ALREADY ROASTED — RE-ROAST puts one back in the pan. The fan keeps their ear-verify;
            a fresh room opens next (the old room already heard everything once).
          </p>
          <div className="space-y-2">
            {roastedSubs.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-2 border border-zinc-800 rounded px-3 py-2"
              >
                <p className="text-zinc-400 font-mono text-xs truncate">
                  {sub.track_name}{' '}
                  <span className="text-zinc-600">@{sub.tiktok_handle}</span>
                </p>
                <button
                  data-testid={`reroast-${sub.id}`}
                  onClick={() => reRoast(sub)}
                  disabled={busyId === sub.id}
                  className="flex items-center gap-1.5 bg-pink-500/20 border border-pink-500/50 text-pink-300 font-mono text-xs rounded px-3 py-1.5 hover:bg-pink-500/30 disabled:opacity-50"
                >
                  {busyId === sub.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Flame className="w-3 h-3" />}
                  RE-ROAST
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}