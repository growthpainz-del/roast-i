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
    const { action, track_name } = await req.json();
    const Intent = createClientFromRequest(req).asServiceRole.entities.DeclaredIntent;

    if (action === 'list_tracks') {
      const rows = await Intent.filter({ is_current: true }, '-updated_date', 50);
      return Response.json({ tracks: rows.map((r) => r.track_name) });
    }
    if (action === 'get_intent') {
      if (!track_name) return Response.json({ error: 'track_name required' }, { status: 400 });
      const [r] = await Intent.filter({ track_name, is_current: true }, '-updated_date', 1);
      if (!r) return Response.json({ found: false });
      return Response.json({ found: true, intent: {
        track_name: r.track_name, genre: r.genre, bpm: r.bpm,
        lock_map: r.lock_map, updated_date: r.updated_date } });
    }
    return Response.json({ error: 'unknown action' }, { status: 400 });
  } catch (_) {
    return Response.json({ error: 'Lookup failed' }, { status: 500 });
  }
});