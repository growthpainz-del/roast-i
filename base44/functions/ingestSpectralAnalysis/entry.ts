import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

// Energy threshold below which an in-lock element is flagged as buried (buried-vocal case).
const ENERGY_THRESHOLD_LOW = 0.30;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { source, track_id, suno_link, elements, save_to_drive } = body;

    // Validate shape
    if (!track_id) return Response.json({ error: 'track_id is required' }, { status: 400 });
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
      if (typeof el.measured_energy !== 'number') reasons.push('measured_energy must be a number');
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
      ingested_at: new Date().toISOString(),
    };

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
        const DRIVE_API = 'https://www.googleapis.com/drive/v3';
        const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

        const findFolder = async (name, parentId) => {
          const q = parentId
            ? `name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${parentId}' in parents`
            : `name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
          const res = await fetch(`${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=1`, { headers: dAuth });
          const data = await res.json();
          return data.files && data.files[0] ? data.files[0] : null;
        };
        const createFolder = async (name, parentId) => {
          const res = await fetch(`${DRIVE_API}/files?fields=id,name`, {
            method: 'POST',
            headers: { ...dAuth, 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: parentId ? [parentId] : undefined }),
          });
          return await res.json();
        };
        const findOrCreateFolder = async (name, parentId) => {
          const existing = await findFolder(name, parentId);
          return existing || await createFolder(name, parentId);
        };

        // Resolve GrowthpAInz/Roaster/Spectral tree
        const root = await findOrCreateFolder('GrowthpAInz', null);
        const roaster = await findOrCreateFolder('Roaster', root.id);
        const spectralFolder = await findOrCreateFolder('Spectral', roaster.id);

        // Build filename
        const snakeName = String(analysis.track_name || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'untitled';
        const fileName = `spectral_${snakeName}.json`;

        // Find existing file by name
        const fq = `name='${fileName}' and trashed=false and '${spectralFolder.id}' in parents`;
        const fRes = await fetch(`${DRIVE_API}/files?q=${encodeURIComponent(fq)}&fields=files(id,name)&pageSize=1`, { headers: dAuth });
        const fData = await fRes.json();
        const existing = fData.files && fData.files[0] ? fData.files[0] : null;

        const dataToSave = { ...spectralAnalysis, track_name: analysis.track_name, previous_names: analysis.previous_names || [] };
        const content = JSON.stringify(dataToSave, null, 2);

        if (existing) {
          const res = await fetch(`${UPLOAD_API}/files/${existing.id}?uploadType=media&fields=id,name`, {
            method: 'PATCH', headers: { ...dAuth, 'Content-Type': 'application/json' }, body: content,
          });
          driveResult = res.ok ? { ...await res.json(), fileName, overwritten: true } : { error: await res.text(), fileName };
        } else {
          const metadata = { name: fileName, parents: [spectralFolder.id] };
          const boundary = 'roaster_' + Math.random().toString(36).slice(2);
          const bodyParts = [
            `--${boundary}`, 'Content-Type: application/json; charset=UTF-8', '', JSON.stringify(metadata),
            `--${boundary}`, 'Content-Type: application/json', '', content,
            `--${boundary}--`, '',
          ].join('\r\n');
          const res = await fetch(`${UPLOAD_API}/files?uploadType=multipart&fields=id,name`, {
            method: 'POST', headers: { ...dAuth, 'Content-Type': `multipart/related; boundary=${boundary}` }, body: bodyParts,
          });
          driveResult = res.ok ? { ...await res.json(), fileName, overwritten: false } : { error: await res.text(), fileName };
        }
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