// lockDeclaredIntent — the SHARED intent-lock service.
// ONE code path for locking DeclaredIntent versions, used by:
//   - the studio wizard (via the lockDeclaredIntent backend function)
//   - Pulse / archi_super (same backend function, as an agent tool)
//   - the fan ear-verify lock (frenzySubmission imports this module directly)
// Enforces server-side, so no caller can skip it:
//   - arch_id mint/reuse (lineage survives renames)
//   - INTEGER major.minor version bump — the wizard's parseFloat read "1.10"
//     as 1.1, so a 1.9 track would regenerate "1.10" forever; integers don't
//   - carry-forward of prior is_current fields (append-only clone-then-overlay)
//   - demotion of prior is_current by arch_id OR track_name (the 2026-08-11
//     duplicate-current fix — the $or catches legacy records without arch_id)
//   - whitelist sanitization of caller-supplied fields

export function slugifyName(s) {
  return (
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'track'
  );
}

// Integer major.minor bump over the lineage's max version.
// "1.9" → "1.10" → "1.11" (never the old parseFloat 1.10 → 1.2 regression).
// No lineage → '1.0' (first lock, same as the wizard and fan flow).
export function nextVersion(versions) {
  const list = (versions || []).filter(Boolean);
  if (list.length === 0) return '1.0';
  let maj = 1;
  let min = 0;
  for (const v of list) {
    const parts = String(v || '').split('.');
    const a = parseInt(parts[0], 10);
    const b = parseInt(parts[1] || '0', 10);
    if (isNaN(a)) continue;
    if (a > maj || (a === maj && b > min)) {
      maj = a;
      min = b;
    }
  }
  return `${maj}.${min + 1}`;
}

// Whitelist of DeclaredIntent fields a caller may set. Anything else is
// dropped. Server-owned fields (id, dates, version, is_current, is_draft,
// draft_step) are never accepted from a payload.
const STRING_FIELDS = [
  'track_name', 'arch_id', 'genre', 'subgenre', 'feel', 'emotional_target',
  'flavor_free_text', 'ending_type', 'style_spec', 'arrangement_intent',
  'suno_link', 'lyrics', 'status', 'audit_summary', 'aside_rule',
  'phrase_promotion_rule',
];
const NUMBER_FIELDS = ['bpm', 'emotional_stage'];
const BOOLEAN_FIELDS = ['bpm_skipped', 'phonetic_system', 'phonetic_protect', 'deviation_is_intentional'];
const ARRAY_FIELDS = [
  'emotional_arc', 'flavor_tags', 'vocal_style', 'texture_tags',
  'arrangement_structure', 'delivery_anchors', 'section_boundaries',
  'anchor_history', 'candidate_anchors', 'lock_map', 'proposed_elements',
  'aside_vocabulary', 'validated_element_phrases', 'sanctioned_collisions',
  'line_ids', 'timed_lyrics',
];
const OBJECT_FIELDS = [
  'lock_map_provenance', 'trigger_word_bans', 'gap_authoring_map',
  'vocal_armor', 'bpm_anchor_policy', 'artifact_verdict',
  'engineering_directives',
];

export function sanitizeIntentPayload(raw) {
  const clean = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined) continue;
    if (STRING_FIELDS.includes(k)) {
      // null is a deliberate "leave it blank" — preserve it; wrong types become strings.
      clean[k] = v === null ? null : String(v).slice(0, k === 'lyrics' ? 100000 : 10000);
    } else if (NUMBER_FIELDS.includes(k)) {
      clean[k] = v === null || v === '' ? null : (Number.isFinite(Number(v)) ? Number(v) : null);
    } else if (BOOLEAN_FIELDS.includes(k)) {
      clean[k] = !!v;
    } else if (ARRAY_FIELDS.includes(k)) {
      if (Array.isArray(v)) clean[k] = v;
      else if (typeof v === 'string' && v.trim()) {
        // Agents may pass comma-joined tags — split them into the array the schema wants.
        clean[k] = v.split(',').map((s) => s.trim()).filter(Boolean);
      }
    } else if (OBJECT_FIELDS.includes(k)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) clean[k] = v;
    }
    // Unknown keys are dropped silently — the whitelist IS the sanitizer.
  }
  return clean;
}

// Lock an intent version. `Intent` is a Base44 entity handle (user-scoped for
// the function, service-role for the fan path).
// opts:
//   payload           — intent fields to overlay (sanitized here)
//   archPrefix        — fan lineage scope, e.g. 'live-<handle>-' (default '')
//   demoteByTrackName — studio lineages demote/lookup by arch_id OR track_name;
//                       fan lineages pass false (arch_id only, so a fan track
//                       named like a studio track can never tangle the studio
//                       family's is_current or version lineage)
//   draftId           — promote this draft record in place instead of creating
export async function lockIntent(Intent, opts) {
  const { payload, archPrefix = '', demoteByTrackName = true, draftId = null } = opts || {};
  const clean = sanitizeIntentPayload(payload || {});
  const trackName = typeof clean.track_name === 'string' ? clean.track_name.trim() : '';
  if (!trackName) throw new Error('track_name is required');

  const archHint = clean.arch_id || `${archPrefix}${slugifyName(trackName)}`;
  const lineageQuery = demoteByTrackName
    ? { is_draft: false, $or: [{ arch_id: archHint }, { track_name: trackName }] }
    : { is_draft: false, arch_id: archHint };
  const priors = await Intent.filter(lineageQuery, '-created_date', 100);

  // Reuse the family's existing arch_id when one exists — lineage survives renames.
  let archId = archHint;
  const withArch = priors.find((p) => p.arch_id);
  if (withArch && withArch.arch_id) archId = withArch.arch_id;

  const version = nextVersion(priors.map((p) => p.version).filter(Boolean));

  // Carry-forward: clone the prior current record, overlay the payload — fields
  // the caller didn't send (suno_link, delivery_anchors, engineering_directives,
  // sanctioned_collisions, …) survive the version bump instead of being dropped.
  let base = {};
  const priorCurrent = priors.find((p) => p.is_current && p.id !== draftId);
  if (priorCurrent) {
    base = { ...priorCurrent };
    ['id', 'created_date', 'updated_date', 'created_by_id', 'is_current', 'is_draft', 'draft_step', 'version', 'arch_id']
      .forEach((k) => delete base[k]);
  }
  const merged = {
    ...base,
    ...clean,
    track_name: trackName,
    arch_id: archId,
    version,
    is_current: true,
    is_draft: false,
    draft_step: null,
  };

  // Demote prior currents BEFORE locking — exactly one current per family.
  // By arch_id OR track_name (2026-08-11 fix): a $or on both keys catches
  // legacy records that carry no arch_id, which a single-key demotion silently
  // missed — that miss is what produced two "current" versions of one track.
  const demoteQuery = demoteByTrackName
    ? { is_current: true, is_draft: false, $or: [{ arch_id: archId }, { track_name: trackName }] }
    : { is_current: true, is_draft: false, arch_id: archId };
  const currents = await Intent.filter(demoteQuery, 'created_date', 500);
  if (currents.length > 0) {
    await Intent.updateMany(demoteQuery, { $set: { is_current: false } });
  }

  // Append-only lock: promote a draft in place, else create the new version.
  // Locked records are never updated in place later — a new version always
  // creates a new record so render N-1's spec survives for shift-delta.
  let record;
  if (draftId) {
    record = await Intent.update(draftId, merged);
    record = { id: draftId, ...(record || {}) };
  } else {
    record = await Intent.create(merged);
  }
  return { record, version, arch_id: archId, demoted: currents.length };
}