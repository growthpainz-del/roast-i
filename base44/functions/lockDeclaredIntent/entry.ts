import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { lockIntent } from '../../shared/lockDeclaredIntent.ts';

// lockDeclaredIntent — the shared intent-lock endpoint. The studio wizard and
// Pulse (archi_super) both call this; the fan ear-verify lock uses the same
// shared module directly inside frenzySubmission. One code path, so the
// versioning discipline (arch_id lineage, integer version bump, carry-forward,
// prior-current demotion) can never be skipped by a caller.

export default async function (req) {
  try {
    if (req.method !== 'POST') return Response.json({ error: 'POST only' }, { status: 405 });
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const intent = body.intent && typeof body.intent === 'object' ? body.intent : {};
    if (!intent.track_name) {
      return Response.json({ error: 'track_name is required' }, { status: 400 });
    }

    // arch_scoped: lock strictly inside the intent's arch_id lineage. Needed
    // when a STUDIO lineage shares its track name with a fan ear-verify
    // lineage ('live-<handle>-<slug>') — the default track-name $or would
    // reuse the FAN lineage's arch_id and demote the fan's ear-verified
    // current as collateral. Same opt the fan path already uses
    // (demoteByTrackName=false) — exposed here for deliberate studio locks.
    const result = await lockIntent(base44.entities.DeclaredIntent, {
      payload: intent,
      draftId: body.draft_id || null,
      demoteByTrackName: !body.arch_scoped,
    });

    return Response.json({
      ok: true,
      intent_id: result.record.id,
      version: result.version,
      arch_id: result.arch_id,
      demoted: result.demoted,
      intent: result.record,
    });
  } catch (error) {
    return Response.json({ error: error?.message || 'Lock failed' }, { status: 400 });
  }
}