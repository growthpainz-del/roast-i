import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { callSpecno, isTimeoutError, SPEC_LAB_INTERNAL_KEY } from '../../shared/specnoClient.ts';
import { computeInseparablePairs } from '../../shared/spectralSeparability.ts';

// specSightQueueScan — the QUEUE-TIME background scan. When a fan finishes
// the ear-verify wizard (complete_ear_verify sets calibration_status =
// queue_ready + spec_scan_status = 'pending'), the Queue-Time Spec-Sight
// Lab Scan workflow invokes this handler: run the Spec-Sight Lab scan on the
// submitted audio against the EAR-VERIFIED lock map (retry up to 3 attempts
// on timeout), save it onto the submission's spec_sight_scan via
// ingestSpectralAnalysis, and flip spec_scan_status to 'ready' so the roast
// pan and the co-listen room know the scan exists.
//
// Fallback semantics: when the audio_source attempts fail (timeout), the
// fan's browser pre-computed auto_sample_results are sent instead — and that
// result is saved with source 'local_dsp', NEVER 'specno', so
// SPECTRAL_ANCHOR_ACTIVE never switches on for a scan the Spec-Sight Lab
// didn't compute. Server energies carry the lab's engine_version (default
// specno-2026-09-26 when the response omits it) so absolute energy gates
// can normalize; fallback (browser-computed) energies carry none.

const MAX_ATTEMPTS = 3;

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    let user = null;
    try { user = await base44.auth.me(); } catch { user = null; }
    const body = await req.json().catch(() => ({}));
    // Platform-workflow invocation (internal key) or an authenticated admin.
    if (body.internal_key !== SPEC_LAB_INTERNAL_KEY && (!user || user.role !== 'admin')) {
      return Response.json({ error: 'Forbidden' }, { status: user ? 403 : 401 });
    }

    const svc = base44.asServiceRole;
    const subId = String(body.submission_id || '').trim();
    if (!subId) return Response.json({ error: 'submission_id is required' }, { status: 400 });
    const sub = await svc.entities.LiveSubmission.get(subId).catch(() => null);
    if (!sub) return Response.json({ error: 'Submission not found' }, { status: 404 });
    // Idempotent: a settled scan is never re-run (unrelated submission
    // updates while 'pending' can re-fire the workflow trigger).
    if (sub.spec_scan_status === 'ready' || sub.spec_scan_status === 'failed') {
      return Response.json({ ok: true, status: sub.spec_scan_status, already_settled: true });
    }
    if (sub.calibration_status !== 'queue_ready') {
      return Response.json({ ok: false, error: 'Submission is not queue_ready' }, { status: 409 });
    }

    // The ear-verified lock map (fan ear answers → calibrated ranges on the
    // queue_ready intent version). Falls back to the submit-time synthetic
    // zone map only when no intent is attached.
    let lockMapRaw = [];
    if (sub.intent_id) {
      const intent = await svc.entities.DeclaredIntent.get(sub.intent_id).catch(() => null);
      if (Array.isArray(intent?.lock_map) && intent.lock_map.length > 0) lockMapRaw = intent.lock_map;
    }
    if (lockMapRaw.length === 0 && Array.isArray(sub.scan_lock_map)) lockMapRaw = sub.scan_lock_map;
    const lockMap = (lockMapRaw || [])
      .map((e) => ({
        element: String(e?.element || '').trim().slice(0, 40),
        hz_range: [Number(e?.hz_range?.[0]), Number(e?.hz_range?.[1])],
      }))
      .filter(
        (e) =>
          e.element &&
          Number.isFinite(e.hz_range[0]) &&
          Number.isFinite(e.hz_range[1]) &&
          e.hz_range[1] > e.hz_range[0]
      );
    if (lockMap.length === 0) {
      await svc.entities.LiveSubmission.update(sub.id, { spec_scan_status: 'failed' });
      return Response.json({ ok: false, status: 'failed', error: 'No usable lock map for the scan' });
    }

    // Spec-Sight Lab on the submitted audio. Retry up to 3 attempts on
    // TIMEOUT only — non-timeout errors fail fast to the fallback below.
    let raw = null;
    let fallback = false;
    let lastErr = null;
    let attempts = 0;
    for (let i = 0; i < MAX_ATTEMPTS && !raw; i++) {
      attempts += 1;
      try {
        raw = await callSpecno({ track_id: sub.track_name, audio_source: sub.audio_file_url, lock_map: lockMap });
      } catch (e) {
        lastErr = e;
        if (!isTimeoutError(e)) break;
      }
    }
    if (!raw) {
      // Retry-fallback: the fan's browser pre-computed scan results. Saved
      // with source 'local_dsp' — never 'specno' — so SPECTRAL_ANCHOR_ACTIVE
      // doesn't switch on for a scan the Spec-Sight Lab didn't compute.
      fallback = true;
      attempts += 1;
      try {
        raw = await callSpecno({ track_id: sub.track_name, auto_sample_results: sub.auto_sample_results, lock_map: lockMap });
      } catch (e) {
        lastErr = e;
      }
    }
    if (!raw) {
      await svc.entities.LiveSubmission.update(sub.id, { spec_scan_status: 'failed' });
      return Response.json({ ok: false, status: 'failed', attempts, error: String(lastErr?.message || lastErr) });
    }

    // Normalize into the ingest shape. declared_range comes from the
    // ear-verified lock map when the lab didn't echo one (ingest validates
    // it); elements without a numeric measured peak are dropped — peaks are
    // measured, never invented.
    const rangeByElement = new Map(lockMap.map((e) => [e.element.toLowerCase(), e.hz_range]));
    const elements = [];
    for (const el of raw.elements || []) {
      const name = String(el?.element || '').trim().slice(0, 40);
      if (!name || typeof el.measured_peak_hz !== 'number') continue;
      const range = Array.isArray(el.declared_range) && Number.isFinite(Number(el.declared_range[0])) && Number.isFinite(Number(el.declared_range[1]))
        ? [Number(el.declared_range[0]), Number(el.declared_range[1])]
        : rangeByElement.get(name.toLowerCase());
      if (!range) continue;
      const within = typeof el.within_lock === 'boolean'
        ? el.within_lock
        : el.measured_peak_hz >= range[0] && el.measured_peak_hz <= range[1];
      elements.push({
        element: name,
        declared_range: range,
        measured_peak_hz: el.measured_peak_hz,
        measured_energy: typeof el.measured_energy === 'number' ? el.measured_energy : null,
        within_lock: within,
        ...(Array.isArray(el.time_series) ? { time_series: el.time_series } : {}),
        ...(el.note ? { note: String(el.note).slice(0, 300) } : {}),
      });
    }
    if (elements.length === 0) {
      await svc.entities.LiveSubmission.update(sub.id, { spec_scan_status: 'failed' });
      return Response.json({ ok: false, status: 'failed', attempts, error: 'Spec-Sight Lab returned no usable elements' });
    }

    // The response's inseparable pairs are authoritative; computed from the
    // measured series only when the lab didn't send them.
    const inseparablePairs = Array.isArray(raw.inseparable_pairs)
      ? raw.inseparable_pairs
      : computeInseparablePairs(elements.filter((e) => Array.isArray(e.time_series)));

    // Server-computed energies carry the lab's engine_version (all current
    // lab engines are the hot specno-2026-09-26 scale). The browser-results
    // fallback is browser-scale — no engine_version.
    const engineVersion = fallback ? null : String(raw.engine_version || raw.engine || 'specno-2026-09-26');

    // Collision key bridging: the lab's ts-export engine renamed its collision
    // output to collision_flags ({timestamp, elements} moment flags). The room's
    // collision consumers (commentaryGrounding) read {start_sec, end_sec,
    // elements} windows — map each flag to a 0.75s window starting at the
    // measured moment so a real co-occurrence reaches the grounding block.
    const collisions = Array.isArray(raw.collisions)
      ? raw.collisions
      : Array.isArray(raw.collision_flags)
        ? raw.collision_flags
            .filter((c) => c && Array.isArray(c.elements) && c.elements.length >= 2 && Number.isFinite(Number(c.timestamp)))
            .map((c) => ({ start_sec: Number(c.timestamp), end_sec: Number(c.timestamp) + 0.75, elements: c.elements, source: 'collision_flags' }))
        : null;

    const ing = await svc.functions.invoke('ingestSpectralAnalysis', {
      internal_key: SPEC_LAB_INTERNAL_KEY,
      source: fallback ? 'local_dsp' : 'specno',
      live_submission_id: sub.id,
      save_spec_scan: true,
      engine_version: engineVersion || undefined,
      elements,
      inseparable_pairs: inseparablePairs,
      ...(collisions ? { collisions } : {}),
      ...(Array.isArray(raw.zones) ? { zones: raw.zones } : {}),
    });
    const ingData = ing && typeof ing === 'object' && ing.data && typeof ing.data === 'object' ? ing.data : ing;
    if (!ingData || ingData.success !== true) {
      await svc.entities.LiveSubmission.update(sub.id, { spec_scan_status: 'failed' });
      return Response.json({ ok: false, status: 'failed', attempts, error: String(ingData?.error || 'ingestSpectralAnalysis failed') });
    }

    await svc.entities.LiveSubmission.update(sub.id, { spec_scan_status: 'ready' });
    return Response.json({
      ok: true,
      status: 'ready',
      source: fallback ? 'local_dsp' : 'specno',
      engine_version: engineVersion,
      fallback,
      attempts,
      elements_saved: ingData.elements_saved ?? null,
      saved_to: ingData.saved_to ?? null,
    });
  } catch (error) {
    return Response.json(
      { error: 'Queue scan failed', detail: String(error?.message || error) },
      { status: 500 }
    );
  }
}