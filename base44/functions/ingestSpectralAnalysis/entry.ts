import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { resolveRoasterSubfolder, findFile, uploadJsonFile, snakeName } from '../../shared/driveFolders.ts';

// Energy threshold below which an in-lock element is flagged as buried (buried-vocal case).
const ENERGY_THRESHOLD_LOW = 0.30;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { source, track_id, suno_link, elements, save_to_drive, live_submission_id, session_id, playhead_sec, zone_snapshot, inseparable_pairs } = body;

    // Validate shape — live co-listen rooms attach by REAL id (their
    // submission or session); a bare track name is only accepted for the
    // studio ingest flows.
    if (!track_id && !live_submission_id && !session_id) {
      return Response.json({ error: 'track_id, live_submission_id or session_id is required' }, { status: 400 });
    }
    if (!Array.isArray(elements) || elements.length === 0) {
      return Response.json({ error: 'elements array is required and must be non-empty' }, { status: 400 });
    }
    // Fail-fast validation: collect rejections per element, keep only valid ones
    const rejected_elements = [];
    const validElements = [];
    for (const el of elements) {
      const reasons = [];
      if (!el.element) reasons.push('missing element name');
      if (!el.declared_range) reasons.push('missing declared_range');
      if (typeof el.measured_peak_hz !== 'number') reasons.push('measured_peak_hz must be a number');
      // null/absent energy is valid — SpecNo can't always measure an element's
      // energy on a given pass. Wrong-typed values still reject. The burial
      // check below already guards with a typeof-number test.
      if (el.measured_energy != null && typeof el.measured_energy !== 'number') reasons.push('measured_energy must be a number or null');
      if (typeof el.within_lock !== 'boolean') reasons.push('within_lock must be a boolean');
      if (reasons.length > 0) rejected_elements.push({ element: el.element || '(unnamed)', reasons });
      else validElements.push(el);
    }
    if (validElements.length === 0) {
      return Response.json({ error: 'All elements failed validation', rejected_elements }, { status: 400 });
    }

    // Normalize declared_range: accept "20-80Hz" string or [20, 80] array → always [low, high] array
    const normalizedElements = validElements.map(el => {
      let range = el.declared_range;
      if (typeof range === 'string') {
        const nums = range.match(/\d+(?:\.\d+)?/g);
        range = nums && nums.length >= 2 ? [parseFloat(nums[0]), parseFloat(nums[1])] : [0, 0];
      }
      return { ...el, declared_range: range };
    });

    const spectralAnalysis = {
      source: source || 'local_dsp',
      track_id,
      suno_link: suno_link || null,
      elements: normalizedElements,
      // SEPARABILITY (Spec-Sight parity): the producer's inseparable pairs
      // (Pearson r >= 0.9 between element time series) pass through verbatim
      // — stored so every consumer suppresses pairwise collision/burial/
      // crowding claims between them without recomputing.
      ...(Array.isArray(inseparable_pairs) ? { inseparable_pairs } : {}),
      ingested_at: new Date().toISOString(),
    };

    // ── Live co-listen key-frames ─────────────────────────────────────────────
    // Attached by REAL id, never by track name: a fan room named like a studio
    // track used to overwrite the studio roast's spectral_analysis every 5
    // seconds, and fan tracks with no name match saved NOTHING. Fan rooms
    // save onto their LiveSubmission (live_spectral); own-track rooms onto
    // the session record. Live key-frames never touch Analysis records.
    if (live_submission_id || session_id) {
      const isSubmission = !!live_submission_id;
      const target = isSubmission
        ? await base44.entities.LiveSubmission.get(live_submission_id).catch(() => null)
        : await base44.entities.Session.get(session_id).catch(() => null);
      if (!target) {
        return Response.json(
          { error: isSubmission ? 'LiveSubmission not found' : 'Session not found' },
          { status: 404 }
        );
      }
      const snapshot = {
        playhead_sec: Number.isFinite(Number(playhead_sec)) ? Number(playhead_sec) : null,
        zones: Array.isArray(zone_snapshot) ? zone_snapshot : null,
        elements: normalizedElements,
        ingested_at: new Date().toISOString(),
      };
      const prev = target.live_spectral || {};
      const history = [...(prev.history || []), snapshot].slice(-24); // ~2 min of 5s key-frames
      const updated = isSubmission
        ? await base44.entities.LiveSubmission.update(target.id, {
            live_spectral: { latest: snapshot, history, updated_at: snapshot.ingested_at },
          })
        : await base44.entities.Session.update(target.id, {
            live_spectral: { latest: snapshot, history, updated_at: snapshot.ingested_at },
          });
      return Response.json({
        success: true,
        saved_to: isSubmission ? 'live_submission' : 'session',
        target_id: updated.id,
        history_size: history.length,
      });
    }

    if (!track_id) return Response.json({ error: 'track_id is required for studio ingest' }, { status: 400 });

    // Find the Analysis entity by track_id — try entity ID first, then track_name match
    let analysis = null;
    try {
      analysis = await base44.entities.Analysis.get(track_id);
    } catch (_) { /* not a valid entity ID */ }

    if (!analysis) {
      const matches = await base44.entities.Analysis.filter({ track_name: track_id }, '-created_date', 1);
      analysis = matches && matches.length > 0 ? matches[0] : null;
    }

    if (!analysis) {
      return Response.json({ error: `No Analysis found for track_id: ${track_id}` }, { status: 404 });
    }

    // --- Apply spectral overrides to stored commentary and delta ---

    // Suppress LLM frequency commentary for zones with real spectral data
    const suppressedCommentary = (analysis.commentary || []).filter(c => {
      const text = ((c.message || '') + ' ' + (c.text || '')).toLowerCase();
      return !normalizedElements.some(e => {
        const elemName = (e.element || '').toLowerCase();
        return elemName.length > 2 && text.includes(elemName);
      });
    });

    // Generate spectral delta flags from DSP measurements
    const spectralFlags = [];
    for (const el of normalizedElements) {
      if (el.within_lock === false) {
        // Real frequency miss — element measured outside declared lock range
        spectralFlags.push({
          timestamp: null,
          message: `[SPECTRAL] ${el.element} measured OUTSIDE declared lock range [${el.declared_range[0]}-${el.declared_range[1]}Hz]. Peak: ${el.measured_peak_hz}Hz. ${el.note || ''}`.trim(),
          flag_type: 'production_issue',
          against_declared_intent: true,
          source: 'spectral_analysis',
          spectral_element: el.element,
        });
      } else if (el.within_lock === true && typeof el.measured_energy === 'number' && el.measured_energy < ENERGY_THRESHOLD_LOW) {
        // Buried-vocal case — in lock range but energy too low
        spectralFlags.push({
          timestamp: null,
          message: `[SPECTRAL] ${el.element} is within lock range but measured energy (${el.measured_energy.toFixed(2)}) is below threshold (${ENERGY_THRESHOLD_LOW}). Buried in the mix. ${el.note || ''}`.trim(),
          flag_type: 'production_issue',
          against_declared_intent: true,
          source: 'spectral_analysis',
          spectral_element: el.element,
          buried_vocal: true,
        });
      }
    }

    const mergedCommentary = [...suppressedCommentary, ...spectralFlags];
    const updatedDelta = {
      ...(analysis.delta || {}),
      spectral_flags: spectralFlags.length,
      has_spectral_data: true,
      SPECTRAL_ANCHOR_ACTIVE: (source || 'local_dsp') === 'specno',
    };

    const updated = await base44.entities.Analysis.update(analysis.id, {
      spectral_analysis: spectralAnalysis,
      commentary: mergedCommentary,
      delta: updatedDelta,
      has_spectral_data: true,
    });

    // Optionally save spectral data to Drive directly (bypasses driveRoasterFolders admin gate)
    let driveResult = null;
    if (save_to_drive) {
      try {
        const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
        const dAuth = { Authorization: `Bearer ${accessToken}` };

        const spectralFolder = await resolveRoasterSubfolder(dAuth, 'Spectral');
        const fileName = `spectral_${snakeName(analysis.track_name)}.json`;
        const existing = await findFile(dAuth, fileName, spectralFolder.id);
        const dataToSave = { ...spectralAnalysis, track_name: analysis.track_name, previous_names: analysis.previous_names || [] };
        const uploaded = await uploadJsonFile(dAuth, fileName, spectralFolder.id, dataToSave, existing ? existing.id : null);
        driveResult = uploaded.error
          ? { error: uploaded.error, fileName }
          : { ...uploaded, fileName, overwritten: !!existing };
      } catch (driveErr) {
        driveResult = { error: driveErr.message };
      }
    }

    return Response.json({
      success: true,
      analysis_id: analysis.id,
      track_name: analysis.track_name,
      spectral_flags_generated: spectralFlags.length,
      commentary_suppressed: (analysis.commentary || []).length - suppressedCommentary.length,
      buried_vocal_flags: spectralFlags.filter(f => f.buried_vocal).length,
      frequency_miss_flags: spectralFlags.filter(f => !f.buried_vocal).length,
      rejected_elements: rejected_elements.length > 0 ? rejected_elements : undefined,
      drive_synced: save_to_drive && driveResult && !driveResult.error,
      drive_result: driveResult,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});