import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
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

    // Access control: this endpoint backs the PUBLIC shared-roast page, so a
    // raw record ID alone must not be enough — anonymous callers must present
    // the record's share token (minted by createShareLink when the artist
    // shares the roast). An authenticated admin may read without a token.
    let user = null;
    try { user = await base44.auth.me(); } catch { user = null; }
    const isAdmin = !!user && user.role === 'admin';
    const tokenOk = !!body.share_token
      && typeof analysis.share_token === 'string'
      && analysis.share_token.length > 0
      && body.share_token === analysis.share_token;
    if (!isAdmin && !tokenOk) {
      return Response.json({ error: 'This roast is not shared, or the share link is invalid.' }, { status: 403 });
    }

    // Return only public-safe fields — strip internal IDs / ownership / token
    return Response.json({
      id: analysis.id,
      track_name: analysis.track_name,
      verdict: analysis.verdict,
      commentary: analysis.commentary || [],
      metrics: analysis.metrics || {},
      delta: analysis.delta || {},
      detection: analysis.detection || {},
      declared_intent: analysis.declared_intent || {},
      remix_prompt: analysis.remix_prompt || '',
      remix_exclude: analysis.remix_exclude || '',
      has_spectral_data: !!analysis.has_spectral_data,
      spectral_analysis: analysis.spectral_analysis || null,
      lyrics: analysis.lyrics || '',
      created_date: analysis.created_date,
      is_remix: !!analysis.is_remix,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});