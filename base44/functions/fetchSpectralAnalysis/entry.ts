import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { secrets } from 'base44:runtime';

// Cross-app call to the SpecNo (Spec-Sight-Lab) app's spectralAnalyze function.
// RoAst-I's scan trigger calls this BEFORE the LLM roast so the roast scores
// against real measured spectral data instead of (or merged with) local browser DSP.
// If the call fails or no audio_source is provided, the caller falls back to
// local DSP — never fabricates spectral data.

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { track_id, audio_source, lock_map, declared_bpm, auto_sample_results } = body;

    // Prefer pre-computed browser-side DSP results — avoids the CPU-heavy
    // server-side WAV decode + autoSample in SpecNo (which hits CPU time limits).
    // Falls back to audio_source if auto_sample_results is not provided.
    if (!audio_source && !auto_sample_results) {
      return Response.json({ error: 'audio_source or auto_sample_results is required' }, { status: 400 });
    }
    if (!Array.isArray(lock_map) || lock_map.length === 0) {
      return Response.json({ error: 'lock_map is required and must be non-empty' }, { status: 400 });
    }

    const specnoBaseUrl = (secrets.get('SPECNO_APP_URL') || 'https://spec-sight-lab.base44.app').replace(/\/$/, '');
    const endpoint = `${specnoBaseUrl}/functions/spectralAnalyze`;

    // Forward the caller's auth headers so the SpecNo endpoint accepts the
    // request. The SpecNo spectralAnalyze requires either a valid session
    // token (Authorization header) or an X-Roast-Secret header. We forward
    // the incoming Authorization header first, then fall back to the shared
    // secret if one is configured.
    const authHeader = req.headers.get('authorization') || req.headers.get('Authorization');
    const cookieHeader = req.headers.get('cookie') || req.headers.get('Cookie');
    const sharedSecret = secrets.get('SPECNO_SHARED_SECRET');
    const headers = { 'Content-Type': 'application/json' };
    if (authHeader) headers['Authorization'] = authHeader;
    if (cookieHeader) headers['Cookie'] = cookieHeader;
    if (sharedSecret) headers['X-Roast-Secret'] = sharedSecret;

    // When a shared secret is configured, use it ALONE — do not forward the
    // caller's Authorization/Cookie headers.  The SpecNo app validates any
    // Authorization header it receives and rejects cross-app session tokens
    // before reaching the X-Roast-Secret fallback.  Sending only the shared
    // secret avoids that false rejection.
    const requestHeaders = sharedSecret
      ? { 'Content-Type': 'application/json', 'X-Roast-Secret': sharedSecret }
      : headers;

    // Timeout after 20s — local DSP results are already available as a fallback,
    // so we don't block the scan for the full 90s. SpecNo with pre-computed
    // auto_sample_results should respond well within this window.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    let response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: requestHeaders,
        body: JSON.stringify({
          track_id: track_id || null,
          audio_source: audio_source || null,
          auto_sample_results: auto_sample_results || null,
          lock_map,
          declared_bpm: declared_bpm || null,
        }),
        signal: controller.signal,
      });
    } catch (fetchErr) {
      clearTimeout(timeout);
      const msg = fetchErr.name === 'AbortError'
        ? 'SpecNo spectralAnalyze timed out after 20s'
        : `SpecNo fetch error: ${fetchErr.message}`;
      return Response.json({ error: msg }, { status: 504 });
    }
    clearTimeout(timeout);

    if (!response.ok) {
      const errorText = await response.text();
      return Response.json({
        error: `SpecNo spectralAnalyze call failed: HTTP ${response.status}`,
        details: errorText.substring(0, 500),
      }, { status: 502 });
    }

    const result = await response.json();

    // Validate the response shape — must have an elements array
    if (!result || !Array.isArray(result.elements) || result.elements.length === 0) {
      return Response.json({ error: 'SpecNo returned no spectral elements', raw: result }, { status: 502 });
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