// Step 3: Track-specific frequency lock maps.
// Converts TRACK_MAPS from freqData.js into the frequency_lock_map schema
// (element, hz_range, overlap_intentional, listen_for) and provides lookup by track name.

import { TRACK_MAPS } from '@/components/freq/freqData';

// Parse "60–120Hz" or "20-80Hz" → [60, 120]
function parseHzRange(hzStr) {
  const match = hzStr?.match(/(\d+)\s*[\u2013\-]\s*(\d+)/);
  if (!match) return null;
  return [parseInt(match[1]), parseInt(match[2])];
}

// True if two [low, high] ranges overlap
function rangesOverlap(a, b) {
  return a[0] < b[1] && b[0] < a[1];
}

// Convert a TRACK_MAP to the frequency_lock_map schema
function trackMapToLockMap(trackMap) {
  const rows = trackMap.rows.map(r => ({
    element: r.element,
    hz_range: r.hz,
    _parsed: parseHzRange(r.hz),
    listen_for: r.listen,
  }));
  return rows.map(r => ({
    element: r.element,
    hz_range: r.hz,
    overlap_intentional: r._parsed
      ? rows.some(o => o !== r && o._parsed && rangesOverlap(r._parsed, o._parsed))
      : false,
    listen_for: r.listen_for,
  }));
}

// Pre-compute all lock maps keyed by lowercase track title
const LOCK_MAP_BY_TITLE = TRACK_MAPS.reduce((acc, tm) => {
  acc[tm.title.toLowerCase().trim()] = trackMapToLockMap(tm);
  return acc;
}, {});

// Look up the frequency_lock_map for a track by name (case-insensitive).
// Returns the lock map array or null if no match.
export function getFrequencyLockMap(trackName) {
  if (!trackName) return null;
  return LOCK_MAP_BY_TITLE[trackName.toLowerCase().trim()] || null;
}

// Normalize a declared lock_map from the intent wizard format
// ([{element, hz_range: [low, high]}]) into the shape buildLockMapPrompt expects
// ([{element, hz_range: "low–highHz", overlap_intentional, listen_for}]).
export function normalizeDeclaredLockMap(declaredLockMap) {
  if (!Array.isArray(declaredLockMap) || declaredLockMap.length === 0) return null;
  const parsed = declaredLockMap.map(e => {
    const range = Array.isArray(e.hz_range) ? e.hz_range : parseHzRange(e.hz_range);
    return {
      element: e.element,
      hz_range: range ? `${range[0]}–${range[1]}Hz` : String(e.hz_range || 'unknown'),
      _parsed: range,
      listen_for: e.listen_for || e.listen || null,
    };
  });
  return parsed.map(r => ({
    element: r.element,
    hz_range: r.hz_range,
    overlap_intentional: r._parsed
      ? parsed.some(o => o !== r && o._parsed && rangesOverlap(r._parsed, o._parsed))
      : false,
    listen_for: r.listen_for,
  }));
}

// Resolve the lock map for an intent: declared lock_map first (live data),
// static TRACK_MAPS as fallback only when no declared map exists.
export function getLockMapForIntent(intent, trackName) {
  const declared = normalizeDeclaredLockMap(intent?.lock_map);
  if (declared) return declared;
  return getFrequencyLockMap(intent?.track_name || trackName);
}

// Resolve the lock map in RAW array format ([{element, hz_range: [low, high]}])
// for the browser DSP autoSample function. Declared lock_map first (already arrays),
// TRACK_MAPS fallback parsed from strings.
export function getRawLockMapForIntent(intent, trackName) {
  if (Array.isArray(intent?.lock_map) && intent.lock_map.length > 0) {
    const valid = intent.lock_map.filter(e =>
      Array.isArray(e.hz_range) && e.hz_range.length === 2 && e.hz_range[0] > 0 && e.hz_range[1] > 0
    );
    if (valid.length > 0) {
      // Dedup by element name — keep the first entry per element so duplicate
      // lock_map rows don't produce duplicate spectral scan results.
      const seen = new Set();
      const deduped = valid.filter(e => {
        const key = String(e.element || '').toLowerCase().trim();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      return deduped.map(e => ({ element: e.element, hz_range: e.hz_range }));
    }
  }
  const lockMap = getFrequencyLockMap(intent?.track_name || trackName);
  if (!lockMap) return null;
  const parsed = lockMap.map(e => ({ element: e.element, hz_range: parseHzRange(e.hz_range) })).filter(e => e.hz_range);
  return parsed.length > 0 ? parsed : null;
}

// Build a prompt block for the LLM from a frequency_lock_map.
// Returns empty string when no lock map is available (generic zone table applies).
export function buildLockMapPrompt(lockMap) {
  if (!lockMap || lockMap.length === 0) return '';
  const lines = lockMap.map(e =>
    `  - ${e.element} -> ${e.hz_range}${e.overlap_intentional ? ' [OVERLAP INTENTIONAL]' : ''}${e.listen_for ? ` -- listen for: ${e.listen_for}` : ''}`
  ).join('\n');
  return `
TRACK FREQUENCY LOCK MAP (evaluate against these track-specific Hz targets, NOT the generic zone table):
${lines}

FREQUENCY LOCK EVALUATION RULES:
- A frequency flag should ONLY fire if an element falls OUTSIDE its declared hz_range above.
- If an element is within its declared hz_range, do NOT flag it as a production issue -- even if the zone is crowded.
- If overlap_intentional is true for an element, its overlap with another element is by design. Do NOT flag the overlap as a collision.`;
}