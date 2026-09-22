import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { checkRoastSecret } from '../../shared/secretAuth.ts';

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

export default async function (req) {
  try {
    if (req.method !== 'POST') return bad('POST only', 405);
    const base44 = createClientFromRequest(req);
    const svc = base44.asServiceRole;
    const Sub = svc.entities.LiveSubmission;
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
        audio_file_url: up.file_url,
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
          queue_position:
            r.status === 'queued' ? queuedAll.findIndex((q) => q.id === r.id) + 1 : null,
        })),
      });
    }

    // Everything below is Frenzy's tool surface — shared-secret gated.
    if (!checkRoastSecret(req)) return bad('Unauthorized', 401);

    if (action === 'next_submission') {
      const [next] = await Sub.filter({ status: 'queued' }, 'created_date', 1);
      if (!next) return Response.json({ found: false, queue: 0 });
      const queued = await Sub.filter({ status: 'queued' }, 'created_date', 50);
      return Response.json({
        found: true,
        queue: queued.length,
        submission: next,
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