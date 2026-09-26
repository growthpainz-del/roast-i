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

    const result = await lockIntent(base44.entities.DeclaredIntent, {
      payload: intent,
      draftId: body.draft_id || null,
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