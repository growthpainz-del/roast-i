import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { checkRoastSecret } from '../../shared/secretAuth.ts';
import { lockIntent, nextVersion } from '../../shared/lockDeclaredIntent.ts';

// frenzySubmission — the TikTok Live roast queue.
// Public half (no auth):  create_submission (multipart, anonymous viewer upload +
//   browser-measured scan), check_status (lookup by TikTok handle).
// Secret half (X-Roast-Secret = SPECNO_SHARED_SECRET, Frenzy's webhook tools):
//   next_submission, get_queue, update_intent, set_status, set_result.

const MAX_QUEUED = 30;
const MAX_PER_HANDLE_PER_DAY = 3;
const MAX_FILE_BYTES = 60 * 1024 * 1024;
const DAY_MS = 24 * 60 * 60 * 1000;
const STATUSES = ['queued', 'cleared', 'roasting', 'roasted', 'skipped'];

const bad = (msg, status = 400) => Response.json({ error: msg }, { status });

function normHandle(raw) {
  const h = String(raw || '').trim().replace(/^@+/, '').toLowerCase();
  return /^[a-z0-9._-]{2,30}$/.test(h) ? h : null;
}

function cleanStr(v, max) {
  return String(v || '').trim().slice(0, max);
}

// arch_id slug — minted on first intent lock, carried forward on every version.
function slugify(s) {
  return (
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'track'
  );
}

const num = (v) => {
  // Reject missing values explicitly — Number(null) is 0, which would turn an
  // absent timestamp into a false "starts at 0:00" datum.
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

// Whitelist sanitizers for the anonymous lock_intent payload — only known
// fields survive, lengths/counts capped, enum values checked.
const SECTION_ENERGIES = ['sparse', 'simmer', 'full', 'build', 'explode', 'breakdown', 'drift'];
const GAP_CHARACTERS = ['punch', 'roll', 'stab', 'sweep', 'pluck', 'sustain'];
const GAP_DENSITIES = ['sparse', 'steady', 'dense'];

function sanitizeSections(v) {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 16)
    .map((s, i) => {
      const name = cleanStr(s?.name, 40);
      if (!name) return null;
      const out = { ordinal: num(s?.ordinal) ?? i + 1, name };
      if (SECTION_ENERGIES.includes(s?.energy)) out.energy = s.energy;
      const start = num(s?.start_sec);
      const end = num(s?.end_sec);
      if (start != null) out.start_sec = start;
      if (end != null) out.end_sec = end;
      if (Array.isArray(s?.gap_slots)) {
        out.gap_slots = s.gap_slots
          .slice(0, 6)
          .map((g) => {
            const fe = cleanStr(g?.fill_element, 40);
            if (!fe) return null;
            const gs = { fill_element: fe };
            if (GAP_CHARACTERS.includes(g?.character)) gs.character = g.character;
            if (GAP_DENSITIES.includes(g?.density)) gs.density = g.density;
            return gs;
          })
          .filter(Boolean);
      }
      return out;
    })
    .filter(Boolean);
}

// Uploaded intent lock maps ride along as ESTIMATES — the ear-verify wizard
// replaces them with measured calibrated ranges at complete_ear_verify.
function sanitizeLockMap(v) {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 24)
    .map((e) => {
      const lo = num(e?.hz_range?.[0]);
      const hi = num(e?.hz_range?.[1]);
      const element = cleanStr(e?.element, 40);
      if (!element || lo == null || hi == null || hi <= lo) return null;
      return { element, hz_range: [lo, hi], range_status: 'estimate', declared_estimate: [lo, hi] };
    })
    .filter(Boolean);
}

function sanitizeTimedLyrics(v) {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 300)
    .map((l, i) => {
      const start = num(l?.start_sec);
      const text = cleanStr(l?.text, 400);
      if (start == null || !text) return null;
      const out = { line_index: num(l?.line_index) ?? i, text, start_sec: start };
      const end = num(l?.end_sec);
      if (end != null) out.end_sec = end;
      return out;
    })
    .filter(Boolean);
}

function sanitizeAnchors(v) {
  if (!Array.isArray(v)) return [];
  return v
    .slice(0, 300)
    .map((a) => {
      const idx = num(a?.line_index);
      const t = num(a?.anchored_start_sec);
      if (idx == null || t == null) return null;
      const out = {
        line_index: idx,
        anchored_start_sec: t,
        set_by: 'artist', // anchors are artist-authored, never AI-generated
        set_at: cleanStr(a?.set_at, 40) || new Date().toISOString(),
        method: cleanStr(a?.method, 40) || 'intent_upload',
      };
      if (a?.line_id) out.line_id = cleanStr(a.line_id, 40);
      return out;
    })
    .filter(Boolean);
}

// Artist-uploaded intent file (DeclaredIntent JSON) — anonymous callers get a
// strict whitelist, not the raw object: only known intent fields survive, with
// length/count caps and the same array sanitizers used by the wizard path.
function sanitizeIntentUpload(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out = {};
  const s = (k, max) => { const val = cleanStr(v[k], max); if (val) out[k] = val; };
  const arr = (k, max, itemMax) => {
    if (Array.isArray(v[k])) {
      const items = v[k].map((x) => String(x || '').slice(0, itemMax)).filter(Boolean).slice(0, max);
      if (items.length) out[k] = items;
    }
  };
  s('track_name', 120); s('genre', 60); s('subgenre', 60); s('feel', 60);
  s('style_spec', 4000); s('lyrics', 8000); s('ending_type', 60); s('flavor_free_text', 500);
  arr('emotional_arc', 8, 40); arr('flavor_tags', 10, 40);
  arr('vocal_style', 8, 40); arr('texture_tags', 12, 60);
  const bpmN = num(v.bpm);
  if (bpmN != null) out.bpm = bpmN;
  if (typeof v.phonetic_system === 'boolean') out.phonetic_system = v.phonetic_system;
  if (typeof v.phonetic_protect === 'boolean') out.phonetic_protect = v.phonetic_protect;
  if (Array.isArray(v.arrangement_structure)) out.arrangement_structure = sanitizeSections(v.arrangement_structure);
  if (Array.isArray(v.lock_map)) out.lock_map = sanitizeLockMap(v.lock_map);
  if (Array.isArray(v.timed_lyrics)) out.timed_lyrics = sanitizeTimedLyrics(v.timed_lyrics);
  if (Array.isArray(v.delivery_anchors)) out.delivery_anchors = sanitizeAnchors(v.delivery_anchors);
  if (Array.isArray(v.sanctioned_collisions)) {
    const sc = v.sanctioned_collisions
      .slice(0, 50)
      .filter((c) => c && typeof c === 'object')
      .map((c) => {
        const o = {};
        if (cleanStr(c.collision_type, 40)) o.collision_type = cleanStr(c.collision_type, 40);
        if (cleanStr(c.element, 40)) o.element = cleanStr(c.element, 40);
        if (cleanStr(c.zone, 40)) o.zone = cleanStr(c.zone, 40);
        if (cleanStr(c.rationale, 500)) o.rationale = cleanStr(c.rationale, 500);
        return o;
      })
      .filter((o) => Object.keys(o).length > 0);
    if (sc.length) out.sanctioned_collisions = sc;
  }
  if (v.trigger_word_bans && typeof v.trigger_word_bans === 'object') {
    const twb = {};
    if (Array.isArray(v.trigger_word_bans.global)) {
      twb.global = v.trigger_word_bans.global.map((x) => String(x || '').slice(0, 40)).filter(Boolean).slice(0, 30);
    }
    if (Array.isArray(v.trigger_word_bans.track)) {
      twb.track = v.trigger_word_bans.track.map((x) => String(x || '').slice(0, 40)).filter(Boolean).slice(0, 30);
    }
    if (Object.keys(twb).length) out.trigger_word_bans = twb;
  }
  return Object.keys(out).length > 0 ? out : null;
}

// Append-only version bump lives in the shared lock service now
// (../../shared/lockDeclaredIntent.ts) — integer major.minor, one code path
// with the studio wizard and Pulse.

export default async function (req) {
  try {
    if (req.method !== 'POST') return bad('POST only', 405);
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const Sub = svc.entities.LiveSubmission;
    const Intent = svc.entities.DeclaredIntent;
    const contentType = req.headers.get('content-type') || '';

    // ─── Public: anonymous submission (multipart: fields + audio file + scan) ───
    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData();
      const handle = normHandle(form.get('tiktok_handle'));
      if (!handle) return bad('A valid TikTok handle is required (letters, numbers, dots, dashes).');
      const trackName = cleanStr(form.get('track_name'), 120);
      if (!trackName) return bad('Track name is required.');

      const file = form.get('file');
      if (!(file instanceof File) || file.size === 0) return bad('Your track file is required.');
      if (file.size > MAX_FILE_BYTES) return bad('Track too big — keep it under 60MB.');

      let scan = null;
      try {
        scan = JSON.parse(String(form.get('scan') || ''));
      } catch (_) {
        return bad('Invalid scan data.');
      }
      const results = Array.isArray(scan?.results) ? scan.results : [];
      const measured = results.filter(
        (r) => r && typeof r.element === 'string' && Array.isArray(r.time_series) && r.time_series.length > 0
      );
      if (measured.length === 0) {
        return bad('Scan measurements are required — the scan runs in your browser before you submit.');
      }

      // Optional artist-uploaded intent file ( DeclaredIntent JSON, sanitized ).
      let intentData = null;
      if (form.get('intent_data')) {
        try {
          intentData = sanitizeIntentUpload(JSON.parse(String(form.get('intent_data'))));
        } catch (_) {
          return bad('The intent file is not valid JSON — re-export it from the studio.');
        }
      }

      // Abuse caps: queue depth + per-handle daily limit.
      const queued = await Sub.filter({ status: 'queued' }, 'created_date', MAX_QUEUED + 1);
      if (queued.length >= MAX_QUEUED) {
        return bad('The roast pan is FULL — the queue reopens as Frenzy clears tracks. Check back mid-stream.');
      }
      const recent = await Sub.filter({ tiktok_handle: handle }, '-created_date', 10);
      const dayAgo = Date.now() - DAY_MS;
      const todayCount = recent.filter((r) => new Date(r.created_date).getTime() > dayAgo).length;
      if (todayCount >= MAX_PER_HANDLE_PER_DAY) {
        return bad('Daily submission limit reached for this handle — come back tomorrow.');
      }

      const up = await svc.integrations.Core.UploadPublicFile({ file });
      if (!up?.file_url) return bad('Audio upload failed — try again.', 500);

      const rec = await Sub.create({
        tiktok_handle: handle,
        track_name: trackName,
        genre: cleanStr(form.get('genre'), 60),
        vibe_tags: cleanStr(form.get('vibe_tags'), 200)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 8),
        notes: cleanStr(form.get('notes'), 2000),
        lyrics: cleanStr(form.get('lyrics'), 8000),
        audio_file_url: up.file_url,
        ...(intentData ? { intent_data: intentData } : {}),
        scan_lock_map: Array.isArray(scan?.lock_map) ? scan.lock_map : [],
        auto_sample_results: measured,
        status: 'queued',
      });

      return Response.json({
        ok: true,
        submission: { id: rec.id, track_name: rec.track_name, position: queued.length + 1 },
      });
    }

    // ─── JSON actions ───
    const body = await req.json().catch(() => ({}));
    const { action } = body;

    if (action === 'check_status') {
      const handle = normHandle(body.tiktok_handle);
      if (!handle) return bad('A valid TikTok handle is required.');
      const rows = await Sub.filter({ tiktok_handle: handle }, '-created_date', 20);
      const queuedAll = await Sub.filter({ status: 'queued' }, 'created_date', 50);
      return Response.json({
        submissions: rows.map((r) => ({
          id: r.id,
          track_name: r.track_name,
          status: r.status,
          created_date: r.created_date,
          analysis_id: r.analysis_id || null,
          roast_url: r.roast_url || null,
          colisten_session_id: r.colisten_session_id || null,
          calibration_status: r.calibration_status || 'none',
          queue_position:
            r.status === 'queued' ? queuedAll.findIndex((q) => q.id === r.id) + 1 : null,
        })),
      });
    }

    // ─── Public: ear-verify wizard (anonymous, handle-keyed) ────────────────────
    // The last leg of fan submission completion: intent lock → (the scan already
    // ran at submit) → ear-verify. Fans have no login, so all writes are
    // service-role and scoped to the requesting handle's own submission.

    if (action === 'wizard_state') {
      const handle = normHandle(body.tiktok_handle);
      if (!handle) return bad('A valid TikTok handle is required.');
      const rows = await Sub.filter({ tiktok_handle: handle }, '-created_date', 20);
      if (rows.length === 0) return Response.json({ found: false, pending: false });
      // Newest queued submission still awaiting ear-verification — the fan
      // expects to verify the track they just submitted, not an old one.
      const pending = rows.filter(
        (r) => r.status === 'queued' && (r.calibration_status || 'none') !== 'queue_ready'
      );
      // Resume hint: when the fan reloads mid-verification, their browser passes
      // the submission id it was working on — they come back to the SAME track
      // instead of the wizard silently swapping to the newest pending one.
      const hint = cleanStr(body.submission_id, 60);
      const hinted = hint ? pending.find((r) => r.id === hint) : null;
      const target = hinted || (pending.length > 0 ? pending[0] : null);
      const ready = rows.find((r) => r.calibration_status === 'queue_ready');
      const row = target || ready || rows[0];
      let intent = null;
      if (row.intent_id) {
        intent = await Intent.get(row.intent_id).catch(() => null);
      }
      return Response.json({
        found: true,
        pending: !!target,
        submission: {
          id: row.id,
          track_name: row.track_name,
          genre: row.genre || '',
          vibe_tags: Array.isArray(row.vibe_tags) ? row.vibe_tags : [],
          notes: row.notes || '',
          lyrics: row.lyrics || '',
          audio_file_url: row.audio_file_url || '',
          auto_sample_results: Array.isArray(row.auto_sample_results) ? row.auto_sample_results : [],
          intent_data: row.intent_data || null,
          status: row.status,
          calibration_status: row.calibration_status || 'none',
        },
        intent,
      });
    }

    if (action === 'lock_intent') {
      const handle = normHandle(body.tiktok_handle);
      if (!handle) return bad('A valid TikTok handle is required.');
      const subId = cleanStr(body.submission_id, 60);
      if (!subId) return bad('submission_id is required.');
      const sub = await Sub.get(subId).catch(() => null);
      if (!sub || sub.tiktok_handle !== handle) return bad('Submission not found for this handle.', 404);
      if (sub.calibration_status === 'queue_ready') return bad('This submission is already queue-ready.');

      // Quick-mode wizard payload: the FULL declared_intent object (same schema
      // and same output as the studio wizard). Fields the fan never answered
      // arrive null/empty — the roast stays silent on those, it never guesses.
      const intentIn = body.intent && typeof body.intent === 'object' ? body.intent : null;
      if (!intentIn) return bad('intent is required.');
      const genre = cleanStr(intentIn.genre, 60);
      if (!genre) return bad('Genre is required.');
      const strArr = (v, max, cap) =>
        Array.isArray(v) ? v.map((x) => cleanStr(x, max)).filter(Boolean).slice(0, cap) : [];
      const flavorTags = strArr(intentIn.flavor_tags, 40, 8);
      const bpmNum = Number(intentIn.bpm);
      const noBpm = intentIn.bpm === '' || intentIn.bpm == null || isNaN(bpmNum);

      // An imported intent file is its own identity: it always creates a NEW
      // DeclaredIntent from the file's fields — never merges into the
      // currently open record, and the idempotent re-lock below never swallows
      // it.
      const imported = !!body.imported;

      // Idempotent re-lock: an existing needs_calibration version is returned
      // as-is — repeat taps never stack duplicate versions. (Imported files
      // bypass this: every import is a new record.)
      if (!imported && sub.intent_id) {
        const existing = await Intent.get(sub.intent_id).catch(() => null);
        if (existing && existing.status === 'needs_calibration') {
          return Response.json({
            ok: true,
            intent_id: existing.id,
            version: existing.version,
            status: existing.status,
          });
        }
      }

      // Append-only versioning through the SHARED lock service — one code
      // path with the studio wizard and Pulse. Live-lineage scope stays the
      // same: fan intents get their OWN arch_id family (live-<handle>-<slug>)
      // and demote by that arch_id ONLY, so a fan track named like a studio
      // track (or another fan's) can never demote that intent's is_current
      // or tangle the studio family's version lineage.
      const locked = await lockIntent(Intent, {
        payload: {
          // Imported files keep the file's own track_name (fall back to the
          // submission's only when the file omits it); typed locks stay
          // anchored to the submission's track name.
          track_name: imported ? cleanStr(intentIn.track_name, 120) || sub.track_name : sub.track_name,
          genre,
        subgenre: cleanStr(intentIn.subgenre, 80) || (flavorTags.length ? flavorTags.join(', ') : null),
        bpm: noBpm ? null : bpmNum,
        bpm_skipped: noBpm,
        feel: cleanStr(intentIn.feel, 40) || null,
        emotional_arc: strArr(intentIn.emotional_arc, 40, 8),
        emotional_stage: [1, 2, 3].includes(Number(intentIn.emotional_stage)) ? Number(intentIn.emotional_stage) : null,
        flavor_tags: flavorTags,
        flavor_free_text: cleanStr(intentIn.flavor_free_text, 500) || null,
        vocal_style: strArr(intentIn.vocal_style, 40, 12),
        texture_tags: strArr(intentIn.texture_tags, 60, 12),
        phonetic_system: !!intentIn.phonetic_system,
        phonetic_protect: !!intentIn.phonetic_system,
        arrangement_intent: cleanStr(intentIn.arrangement_intent, 2000) || null,
        arrangement_structure: sanitizeSections(intentIn.arrangement_structure),
        ending_type: cleanStr(intentIn.ending_type, 40) || null,
        // Blank stays blank — falling back to the genre here would put words in
        // the fan's mouth and break the "blank = the roast stays silent" rule.
        style_spec: cleanStr(intentIn.style_spec, 2000) || null,
        deviation_is_intentional: !!intentIn.deviation_is_intentional,
        lyrics: cleanStr(intentIn.lyrics, 8000) || cleanStr(sub.lyrics, 8000) || null,
        // INTENT-UPLOAD carry-through: an uploaded intent file's measured /
        // artistic fields survive the lock instead of being dropped by the
        // wizard-only output. lock_map entries ride as range_status 'estimate'
        // until ear-verify replaces them with measured calibrated ranges.
        lock_map: sanitizeLockMap(intentIn.lock_map),
        timed_lyrics: sanitizeTimedLyrics(intentIn.timed_lyrics),
          delivery_anchors: sanitizeAnchors(intentIn.delivery_anchors),
          status: 'needs_calibration',
        },
        archPrefix: `live-${handle}-`,
        demoteByTrackName: false,
      });
      const rec = locked.record;
      await Sub.update(sub.id, {
        intent_id: rec.id,
        calibration_status: 'needs_calibration',
      });
      return Response.json({ ok: true, intent_id: rec.id, version: locked.version, status: 'needs_calibration' });
    }

    if (action === 'complete_ear_verify') {
      const handle = normHandle(body.tiktok_handle);
      if (!handle) return bad('A valid TikTok handle is required.');
      const subId = cleanStr(body.submission_id, 60);
      if (!subId) return bad('submission_id is required.');
      const sub = await Sub.get(subId).catch(() => null);
      if (!sub || sub.tiktok_handle !== handle) return bad('Submission not found for this handle.', 404);
      if (sub.calibration_status === 'queue_ready') return bad('This submission is already queue-ready.');
      if (!sub.intent_id) return bad('Lock the intent first — the ear wizard runs after intent lock.');

      const answers = Array.isArray(body.answers) ? body.answers : [];
      if (answers.length > 8) return bad('Ear-verify answers are capped at 8.');
      // Build the lock_map in the manual Tap Lock Audit shape, merging zones the
      // fan labeled with the same element into one range (min lo, max hi).
      const byElement = new Map();
      for (const a of answers) {
        const element = cleanStr(a?.element, 40);
        const range = a?.hz_range;
        if (!element) return bad('Each answer needs an element label.');
        if (
          !Array.isArray(range) ||
          typeof range[0] !== 'number' ||
          typeof range[1] !== 'number' ||
          range[1] <= range[0]
        ) {
          return bad('Each answer needs a valid measured Hz range.');
        }
        const prev = byElement.get(element);
        byElement.set(
          element,
          prev ? [Math.min(prev[0], range[0]), Math.max(prev[1], range[1])] : [range[0], range[1]]
        );
      }
      const lockMap = [...byElement.entries()].map(([element, hzRange]) => ({
        element,
        hz_range: hzRange,
        range_status: 'calibrated',
        declared_estimate: hzRange,
      }));

      const current = await Intent.get(sub.intent_id).catch(() => null);
      if (!current || current.status !== 'needs_calibration') {
        return bad('This intent is not awaiting calibration.');
      }

      // Append-only version bump: the ear-verified map lives on a NEW version —
      // the locked needs_calibration version is never edited in place.
      const archId = current.arch_id || slugify(sub.track_name);
      await Intent.updateMany({ arch_id: archId }, { $set: { is_current: false } });
      const next = { ...current };
      delete next.id;
      delete next.created_date;
      delete next.updated_date;
      delete next.created_by_id;
      next.arch_id = archId;
      next.version = nextVersion([current.version]);
      next.lock_map = lockMap;
      next.status = 'queue_ready';
      next.is_current = true;
      const rec = await Intent.create(next);
      await Sub.update(sub.id, {
        intent_id: rec.id,
        calibration_status: 'queue_ready',
        // Queue-time scan gate: the Queue-Time Spec-Sight Lab Scan workflow
        // fires on this calibration_status change and flips this field to
        // ready/failed once the background scan settles. Absent until now.
        spec_scan_status: 'pending',
        intent_data: {
          ...(sub.intent_data || {}),
          ear_verify: { completed_at: new Date().toISOString(), lock_map_entries: lockMap.length },
        },
      });
      return Response.json({
        ok: true,
        intent_id: rec.id,
        version: rec.version,
        status: 'queue_ready',
        intent: rec,
      });
    }

    // Everything below is Frenzy's tool surface — shared-secret gated.
    if (!checkRoastSecret(req)) return bad('Unauthorized', 401);

    // Voice-agent-sized view of a submission: what Frenzy can actually talk about.
    // The raw 250ms scan arrays (thousands of numbers) are left out on purpose —
    // they bloat her context and slow her down; the room does the measuring.
    const agentView = (r) => ({
      id: r.id,
      tiktok_handle: r.tiktok_handle,
      track_name: r.track_name,
      genre: r.genre || null,
      vibe_tags: r.vibe_tags || [],
      notes: r.notes || null,
      lyrics: r.lyrics || null,
      intent_id: r.intent_id || null,
      intent_data: r.intent_data || null,
      calibration_status: r.calibration_status || 'none',
      status: r.status,
      room_open: !!r.colisten_session_id,
      colisten_session_id: r.colisten_session_id || null,
      created_date: r.created_date,
    });

    if (action === 'next_submission') {
      // Only hand Frenzy a track she's allowed to pull: set_status blocks
      // anything not ear-verified, so returning one would stall her on air.
      const queued = await Sub.filter({ status: 'queued' }, 'created_date', 50);
      const ready = queued.filter((r) => r.calibration_status === 'queue_ready');
      const next = ready[0];
      if (!next) {
        return Response.json({
          found: false,
          queue: queued.length,
          waiting_on_ear_verify: queued.length - ready.length,
        });
      }
      return Response.json({
        found: true,
        queue: queued.length,
        ready_count: ready.length,
        waiting_on_ear_verify: queued.length - ready.length,
        submission: agentView(next),
      });
    }

    if (action === 'get_queue') {
      const rows = await Sub.filter({ status: 'queued' }, 'created_date', 50);
      return Response.json({
        count: rows.length,
        submissions: rows.map((r) => ({
          id: r.id,
          tiktok_handle: r.tiktok_handle,
          track_name: r.track_name,
          genre: r.genre || null,
          calibration_status: r.calibration_status || 'none',
          has_lyrics: !!(r.lyrics && r.lyrics.trim()),
          room_open: !!r.colisten_session_id,
        })),
      });
    }

    if (action === 'update_intent') {
      const { submission_id, intent_data } = body;
      if (!submission_id || typeof intent_data !== 'object' || !intent_data) {
        return bad('submission_id and intent_data are required.');
      }
      await Sub.update(submission_id, { intent_data });
      return Response.json({ ok: true });
    }

    if (action === 'set_status') {
      const { submission_id, status } = body;
      if (!submission_id || !STATUSES.includes(status)) {
        return bad(`submission_id and a valid status (${STATUSES.join(', ')}) are required.`);
      }
      // Live queue gate — only queue_ready submissions may be cleared / roasted.
      // The ear-verify wizard flips the intent's needs_calibration → queue_ready;
      // until then Frenzy cannot pull this track on air.
      if (status === 'cleared' || status === 'roasting') {
        const gate = await Sub.get(submission_id).catch(() => null);
        if (gate?.calibration_status !== 'queue_ready') {
          return bad('This submission is not queue-ready yet — the fan has not finished the ear-verify wizard.');
        }
      }
      const patch = { status };
      if (status === 'cleared') patch.cleared_at = new Date().toISOString();
      if (status === 'roasting') patch.cleared_at = patch.cleared_at || new Date().toISOString();
      if (status === 'roasted') patch.roasted_at = new Date().toISOString();
      await Sub.update(submission_id, patch);
      return Response.json({ ok: true });
    }

    if (action === 'set_result') {
      const { submission_id, analysis_id, roast_url } = body;
      if (!submission_id || !analysis_id) return bad('submission_id and analysis_id are required.');
      await Sub.update(submission_id, {
        analysis_id,
        roast_url: typeof roast_url === 'string' ? roast_url : null,
        status: 'roasted',
        roasted_at: new Date().toISOString(),
      });
      return Response.json({ ok: true });
    }

    return bad('Unknown action.');
  } catch (error) {
    return Response.json(
      { error: 'Submission handler failed', detail: String(error?.message || error) },
      { status: 500 }
    );
  }
}