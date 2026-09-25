import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { recordConcededFingerprint } from '../../shared/concededFingerprints.ts';

// Live-call concession recorder. Frenzy's ElevenLabs agent calls the
// record_concession client tool when she gives up an argument on the phone;
// the host-side handler in CoListenRoom invokes this to persist the conceded
// fingerprint onto the room's session record (conceded_fingerprints) so the
// roast engine never re-raises the issue on any later play.

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { session_id, fingerprint } = await req.json();
    const fp = String(fingerprint || '').trim();
    if (!session_id || !/^[^:]+:[^:]+$/.test(fp)) {
      return Response.json(
        { error: 'session_id and a "element:issue" fingerprint are required' },
        { status: 400 }
      );
    }

    const added = await recordConcededFingerprint(base44.asServiceRole, session_id, fp);
    return Response.json({ success: true, added });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}