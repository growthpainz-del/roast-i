// Wall + roast memory for Frenzy's LIVE CALL agent (ElevenLabs).
// The call agent only receives LIVE pushes (new comments, playhead pulses) —
// without this she has no knowledge of the feedback wall that built up before
// the call opened, nor of the written roast the caller is usually calling
// about. Fetches both and hands them to the room's non-interrupting context
// push. Voice-sized: capped item counts, each line truncated.

import { base44 } from '@/api/base44Client';

export async function pushFrenzyCallMemory({ sessionId, liveSubmissionId, trackName, sendContext }) {
  // 1. The room's feedback wall so far — her own measured lines and listener
  //    chat, oldest first, so a caller's "you said at 1:30…" is answerable.
  try {
    const wall = await base44.entities.Comment.filter({ session_id: sessionId }, '-created_date', 20);
    const wallText = [...wall]
      .reverse()
      .map((c) => {
        const who = c.is_ai_commentary ? 'YOU' : (c.user_name || 'a listener');
        const msg = String(c.message || '').slice(0, 200);
        return `${who} @ ${Math.floor(Number(c.timestamp) || 0)}s: "${msg}"`;
      })
      .join('\n');
    if (wallText) {
      sendContext(
        `FEEDBACK WALL so far this room (oldest first — your own measured lines and listener chat):\n${wallText}`
      );
    }
  } catch (e) {
    console.error('Wall history push to live call failed:', e?.message || e);
  }

  // 2. The written roast record, when this room has one: verdict, delta, and
  //    the timestamped roast lines. The honesty contract says she cites the
  //    roast context she was given — this is what makes that context exist.
  try {
    let analysis = null;
    if (liveSubmissionId) {
      const sub = await base44.entities.LiveSubmission.get(liveSubmissionId).catch(() => null);
      if (sub?.analysis_id) analysis = await base44.entities.Analysis.get(sub.analysis_id).catch(() => null);
    } else {
      // Own-track room: the room itself already resolves the studio intent by
      // track name (same fallback tier) — same key for the roast record.
      const rows = await base44.entities.Analysis.filter({ track_name: trackName }, '-created_date', 1);
      analysis = rows?.[0] || null;
    }
    if (analysis) {
      const items = (analysis.commentary || [])
        .slice(0, 10)
        .map((c) => `@${Math.floor(Number(c.timestamp) || 0)}s: ${String(c.message || '').slice(0, 200)}`)
        .join('\n');
      sendContext(
        'WRITTEN ROAST for this track (already recorded — the caller may argue with it; cite it, never invent beyond it):\n' +
          `Verdict: ${String(analysis.verdict || '(none)').slice(0, 300)}\n` +
          `Delta score vs declared intent: ${analysis.delta?.delta_score ?? 'n/a'}\n` +
          (items ? `Timestamped roast lines:\n${items}` : '')
      );
    }
  } catch (e) {
    console.error('Roast digest push to live call failed:', e?.message || e);
  }
}