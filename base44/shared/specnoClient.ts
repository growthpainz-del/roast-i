import { secrets } from 'base44:runtime';

// Shared cross-app client for the Spec-Sight Lab (SpecNo) spectralAnalyze
// endpoint. Used by fetchSpectralAnalysis (studio scan trigger) and
// specSightQueueScan (queue-time background scan) — ONE implementation of
// the cross-app call, its auth, and its timeout handling.
//
// If the call fails, the caller falls back to local DSP — never fabricates
// spectral data.

// Internal automation key for platform-workflow invocations of Roast-i
// backend functions that have no user session (same pattern as
// onCommentPhoneticAudit's INTERNAL_AUTOMATION_KEY). Anonymous HTTP callers
// cannot know it.
export const SPEC_LAB_INTERNAL_KEY = 'rik_2026_speclab_7c4e9a2b5d8f13';

export const SPECNO_TIMEOUT_MS = 20000;

export function isTimeoutError(err) {
  return !!(err && (err.timeout === true || err.name === 'AbortError' || /timed? ?out|abort/i.test(String(err.message || err))));
}

// Call the Spec-Sight Lab app's spectralAnalyze endpoint.
//   audio_source        — public URL of the track audio (server-side decode)
//   auto_sample_results — pre-computed browser-side scan results (fast path)
//   lock_map            — [{ element, hz_range: [lo, hi] }, ...] (required)
//   declared_bpm        — optional BPM hint
// Returns the raw SpecNo response ({ elements, ...result }) — including
// engine_version and inseparable_pairs when the lab sends them.
export async function callSpecno({
  track_id,
  audio_source,
  auto_sample_results,
  lock_map,
  declared_bpm,
  timeoutMs = SPECNO_TIMEOUT_MS,
  forwardHeaders = {},
}) {
  if (!audio_source && !auto_sample_results) {
    throw new Error('audio_source or auto_sample_results is required');
  }
  if (!Array.isArray(lock_map) || lock_map.length === 0) {
    throw new Error('lock_map is required and must be non-empty');
  }

  const specnoBaseUrl = (secrets.get('SPECNO_APP_URL') || 'https://spec-sight-lab.base44.app').replace(/\/$/, '');
  const endpoint = `${specnoBaseUrl}/functions/spectralAnalyze`;
  const sharedSecret = secrets.get('SPECNO_SHARED_SECRET');

  // When a shared secret is configured, use it ALONE — do not forward the
  // caller's Authorization/Cookie headers. The SpecNo app validates any
  // Authorization header it receives and rejects cross-app session tokens
  // before reaching the X-Roast-Secret fallback. Sending only the shared
  // secret avoids that false rejection.
  const requestHeaders = sharedSecret
    ? { 'Content-Type': 'application/json', 'X-Roast-Secret': sharedSecret }
    : { 'Content-Type': 'application/json', ...forwardHeaders };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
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
    const isAbort = fetchErr.name === 'AbortError';
    const err = new Error(
      isAbort
        ? `SpecNo spectralAnalyze timed out after ${Math.round(timeoutMs / 1000)}s`
        : `SpecNo fetch error: ${fetchErr.message}`
    );
    err.timeout = isAbort;
    throw err;
  }
  clearTimeout(timeout);

  if (!response.ok) {
    const errorText = await response.text();
    const err = new Error(
      `SpecNo spectralAnalyze call failed: HTTP ${response.status}: ${errorText.substring(0, 300)}`
    );
    err.timeout = false;
    throw err;
  }

  const result = await response.json();
  if (!result || !Array.isArray(result.elements) || result.elements.length === 0) {
    const err = new Error('SpecNo returned no spectral elements');
    err.timeout = false;
    err.raw = result;
    throw err;
  }
  return result;
}