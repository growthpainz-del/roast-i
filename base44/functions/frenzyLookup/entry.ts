import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { secrets } from 'base44:runtime';

// Read-only lookup for the FRENZY voice agent (ElevenLabs server tool).
// Auth: X-Roast-Secret must equal SPECNO_SHARED_SECRET (same secret as roasterAnalysis — one shared-secret family for all external tool calls). No writes; whitelisted fields only.
const safeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};

Deno.serve(async (req) => {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'POST only' }, { status: 405 });
    const secret = secrets.get('SPECNO_SHARED_SECRET');
    const given = req.headers.get('x-roast-secret') || '';
    if (!secret || !safeEqual(given, secret)) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { action, track_name, submission_id, tiktok_handle } = await req.json();
    const svc = createClientFromRequest(req).asServiceRole;
    const Intent = svc.entities.DeclaredIntent;

    // Whitelisted intent view for the agent (lyrics included so she can react to the writing).
    const intentView = (r) => ({
      track_name: r.track_name, genre: r.genre, bpm: r.bpm,
      lock_map: r.lock_map, lyrics: r.lyrics || null,
      version: r.version, updated_date: r.updated_date,
    });
    // Names can carry stray quotes / odd spacing (e.g. '"f•A•h-you-s•I•on'),
    // so compare on a normalized form when an exact match misses.
    const norm = (s) => String(s || '').toLowerCase().replace(/["'“”‘’`]/g, '').replace(/\s+/g, ' ').trim();

    if (action === 'list_tracks') {
      const rows = await Intent.filter({ is_current: true }, '-updated_date', 50);
      return Response.json({ tracks: rows.map((r) => r.track_name) });
    }
    if (action === 'get_intent') {
      if (!track_name) return Response.json({ error: 'track_name required' }, { status: 400 });
      let [r] = await Intent.filter({ track_name, is_current: true }, '-updated_date', 1);
      if (!r) {
        const want = norm(track_name);
        const rows = await Intent.filter({ is_current: true }, '-updated_date', 200);
        r = rows.find((x) => norm(x.track_name) === want);
      }
      if (!r) return Response.json({ found: false });
      return Response.json({ found: true, intent: intentView(r) });
    }
    // Live-queue lookup: by submission_id (preferred) or the fan's TikTok handle
    // (their newest submission). Returns the submission's own intent — no name matching.
    if (action === 'get_submission') {
      const Sub = svc.entities.LiveSubmission;
      let sub = null;
      if (submission_id) {
        sub = await Sub.get(String(submission_id)).catch(() => null);
      } else if (tiktok_handle) {
        const h = String(tiktok_handle).trim().replace(/^@+/, '').toLowerCase();
        [sub] = await Sub.filter({ tiktok_handle: h }, '-created_date', 1);
      } else {
        return Response.json({ error: 'submission_id or tiktok_handle required' }, { status: 400 });
      }
      if (!sub) return Response.json({ found: false });
      const intent = sub.intent_id ? await Intent.get(sub.intent_id).catch(() => null) : null;
      return Response.json({ found: true, submission: {
        id: sub.id, tiktok_handle: sub.tiktok_handle, track_name: sub.track_name,
        genre: sub.genre || null, notes: sub.notes || null,
        lyrics: sub.lyrics || intent?.lyrics || null,
        status: sub.status, calibration_status: sub.calibration_status || 'none',
        room_open: !!sub.colisten_session_id,
        roast_url: sub.roast_url || null,
      }, intent: intent ? intentView(intent) : null });
    }
    return Response.json({ error: 'unknown action' }, { status: 400 });
  } catch (_) {
    return Response.json({ error: 'Lookup failed' }, { status: 500 });
  }
});