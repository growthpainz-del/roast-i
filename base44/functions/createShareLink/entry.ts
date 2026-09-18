import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';

/**
 * createShareLink — mints the per-record share token that gates anonymous
 * access to a roast through the public /roast/:id page. getSharedRoast
 * refuses anonymous reads unless the link carries ?t=<token> matching the
 * record's stored share_token. Admin-only: only the artist decides which
 * roasts become publicly shareable. Tokens are minted once and reused so
 * links stay stable across shares.
 */
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    let user = null;
    try { user = await base44.auth.me(); } catch { user = null; }
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Admin access required' }, { status: user ? 403 : 401 });
    }

    let body = {};
    try { body = await req.json(); } catch (_) {}
    const analysisId = body.analysis_id || body.id;
    if (!analysisId) {
      return Response.json({ error: 'analysis_id required' }, { status: 400 });
    }

    let analysis;
    try {
      analysis = await base44.asServiceRole.entities.Analysis.get(analysisId);
    } catch (_) {
      return Response.json({ error: 'Roast not found' }, { status: 404 });
    }

    // Reuse an existing token so share links stay stable across shares.
    if (analysis.share_token) {
      return Response.json({ share_token: analysis.share_token });
    }

    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    const token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    await base44.asServiceRole.entities.Analysis.update(analysisId, { share_token: token });

    return Response.json({ share_token: token });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});