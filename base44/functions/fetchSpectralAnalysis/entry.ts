import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { callSpecno, SPEC_LAB_INTERNAL_KEY } from '../../shared/specnoClient.ts';

// Cross-app call to the SpecNo (Spec-Sight-Lab) app's spectralAnalyze
// function, through the shared specnoClient (the same client the queue-time
// background scan runs on). RoAst-I's scan trigger calls this BEFORE the
// LLM roast so the roast scores against real measured spectral data instead
// of (or merged with) local browser DSP. If the call fails or no
// audio_source is provided, the caller falls back to local DSP — never
// fabricates spectral data.

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();

    let user = null;
    try { user = await base44.auth.me(); } catch { user = null; }
    // App user, or the platform workflow's internal key (queue-time scans).
    if (!user && body.internal_key !== SPEC_LAB_INTERNAL_KEY) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { track_id, audio_source, lock_map, declared_bpm, auto_sample_results } = body;

    if (!audio_source && !auto_sample_results) {
      return Response.json({ error: 'audio_source or auto_sample_results is required' }, { status: 400 });
    }
    if (!Array.isArray(lock_map) || lock_map.length === 0) {
      return Response.json({ error: 'lock_map is required and must be non-empty' }, { status: 400 });
    }

    // Forward the caller's auth headers for the no-shared-secret fallback
    // (when SPECNO_SHARED_SECRET is configured, callSpecno uses it ALONE —
    // see the rationale in shared/specnoClient.ts).
    const forwardHeaders = {};
    const authHeader = req.headers.get('authorization') || req.headers.get('Authorization');
    const cookieHeader = req.headers.get('cookie') || req.headers.get('Cookie');
    if (authHeader) forwardHeaders['Authorization'] = authHeader;
    if (cookieHeader) forwardHeaders['Cookie'] = cookieHeader;

    // Timeout after 20s — local DSP results are already available as a
    // fallback, so we don't block the scan for the full 90s. SpecNo with
    // pre-computed auto_sample_results should respond well within this
    // window.
    let result;
    try {
      result = await callSpecno({ track_id, audio_source, auto_sample_results, lock_map, declared_bpm, forwardHeaders });
    } catch (err) {
      if (/is required/.test(String(err?.message || ''))) {
        return Response.json({ error: err.message }, { status: 400 });
      }
      return Response.json({ error: err.message, timeout: !!err.timeout }, { status: err.timeout ? 504 : 502 });
    }

    return Response.json({
      success: true,
      spectral_analysis: {
        source: 'specno',
        track_id: track_id || null,
        elements: result.elements,
        ...result,
      },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}