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
    const { track_id, audio_source, lock_map, declared_bpm } = body;

    if (!audio_source) return Response.json({ error: 'audio_source is required' }, { status: 400 });
    if (!Array.isArray(lock_map) || lock_map.length === 0) {
      return Response.json({ error: 'lock_map is required and must be non-empty' }, { status: 400 });
    }

    const specnoBaseUrl = (secrets.get('SPECNO_APP_URL') || 'https://spec-sight-lab.base44.app').replace(/\/$/, '');
    const endpoint = `${specnoBaseUrl}/functions/spectralAnalyze`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        track_id: track_id || null,
        audio_source,
        lock_map,
        declared_bpm: declared_bpm || null,
      }),
    });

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