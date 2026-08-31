// Intent manifest import recovery.
//
// An "intent manifest" can arrive in two shapes:
//   1. A plain DeclaredIntent export — fields at the top level.
//   2. An Analysis export — fields nested under `declared_intent`, while
//      `lock_map` / `lyrics` / `track_name` live at the Analysis TOP level.
//
// The compact IntentFileUploader validated the raw top level, so an Analysis
// manifest passed validation (lock_map present at top level) but then staged
// the ENTIRE analysis object as the intent. Downstream the wizard read intent
// fields off the top level (where they were missing — real fields nested under
// declared_intent) and crashed on unguarded accesses. ImportIntentPanel
// extracted declared_intent but dropped the top-level lock_map/lyrics, so it
// failed validation instead.
//
// recoverIntent() normalizes either shape into a clean intent object, coercing
// array-typed fields to arrays, defaulting strings, and recording every field
// it had to backfill so the UI can show the user what was recovered.

const ARRAY_FIELDS = [
  'emotional_arc', 'flavor_tags', 'vocal_style', 'texture_tags',
  'lock_map', 'aside_vocabulary', 'validated_element_phrases',
  'sanctioned_collisions', 'arrangement_structure',
  'delivery_anchors', 'anchor_history', 'candidate_anchors', 'timed_lyrics',
];

const STRING_FIELDS = [
  'track_name', 'genre', 'subgenre', 'feel', 'lyrics', 'style_spec',
  'ending_type', 'arrangement_intent', 'suno_link', 'flavor_free_text',
  'aside_rule', 'status', 'audit_summary',
];

export function recoverIntent(raw) {
  const recovered = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { intent: null, recovered, source: 'invalid' };
  }

  let source = 'intent';
  let obj = raw;

  // Analysis-file detection: declared_intent nested object → extract it, but
  // backfill lock_map / lyrics / track_name from the Analysis top level when
  // the embedded snapshot omitted them.
  if (raw.declared_intent && typeof raw.declared_intent === 'object' && !Array.isArray(raw.declared_intent)) {
    source = 'analysis';
    obj = { ...raw.declared_intent };
    if ((!Array.isArray(obj.lock_map) || obj.lock_map.length === 0) && Array.isArray(raw.lock_map)) {
      obj.lock_map = raw.lock_map;
      recovered.push('lock_map (from analysis top level)');
    }
    if (obj.lyrics == null && typeof raw.lyrics === 'string') {
      obj.lyrics = raw.lyrics;
      recovered.push('lyrics (from analysis top level)');
    }
    if (!obj.track_name && typeof raw.track_name === 'string') {
      obj.track_name = raw.track_name;
      recovered.push('track_name (from analysis top level)');
    }
    if (!obj.genre && typeof raw.genre === 'string') {
      obj.genre = raw.genre;
      recovered.push('genre (from analysis top level)');
    }
  } else {
    obj = { ...raw };
  }

  // Coerce array-typed fields. A string is split on commas; anything else
  // non-array defaults to [] so downstream .map / .length never throws.
  for (const f of ARRAY_FIELDS) {
    if (Array.isArray(obj[f])) continue;
    if (typeof obj[f] === 'string' && obj[f].trim()) {
      obj[f] = obj[f].split(',').map(s => s.trim()).filter(Boolean);
      recovered.push(`${f} (split from string)`);
    } else {
      if (obj[f] != null) recovered.push(`${f} (defaulted to [])`);
      obj[f] = [];
    }
  }

  // SpecNo-shape fallback (2026-08-31): SpecNo's lock-map files use track_id,
  // not track_name — the two apps don't share a field name here. A pure
  // SpecNo export was silently failing this importer's track_name check even
  // when the track was otherwise identifiable. This does NOT make SpecNo
  // files fully interchangeable — genre is never present in a SpecNo file
  // (SpecNo has no concept of genre) and can't be recovered by field-mapping,
  // so genre still requires the artist. This only closes the track_name half
  // of the gap, as a safety net; the real fix is originating intent files
  // from RoAst-I's full DeclaredIntent in the first place.
  if (!obj.track_name && typeof raw.track_id === 'string' && raw.track_id.trim()) {
    obj.track_name = raw.track_id.trim();
    recovered.push('track_name (from SpecNo-shape track_id)');
  }

  // String field defaults — never let downstream read undefined where a string
  // is expected.
  for (const f of STRING_FIELDS) {
    if (typeof obj[f] !== 'string') {
      obj[f] = '';
    }
  }

  // BPM: coerce to number or null (null = roaster detects).
  if (obj.bpm == null || obj.bpm === '') {
    obj.bpm = null;
  } else {
    const n = Number(obj.bpm);
    obj.bpm = isNaN(n) ? null : n;
  }

  // Booleans
  obj.phonetic_system = !!obj.phonetic_system;
  obj.phonetic_protect = !!(obj.phonetic_protect || obj.phonetic_system);
  obj.deviation_is_intentional = !!obj.deviation_is_intentional;

  // Strip built-ins + internal session fields so the imported manifest gets a
  // fresh identity on save.
  delete obj.id;
  delete obj.created_date;
  delete obj.updated_date;
  delete obj.created_by_id;
  delete obj._intent_id;
  delete obj._lyrics;

  return { intent: obj, recovered, source };
}