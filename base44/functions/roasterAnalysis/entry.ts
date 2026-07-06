import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

// ─── Pure logic (Deno-safe) ───────────────────────────────────────────────────

function parseLockMapJSON(lockMap) {
  if (typeof lockMap === 'string') {
    try { return JSON.parse(lockMap); } catch (_) { return []; }
  }
  return Array.isArray(lockMap) ? lockMap : [];
}

function extractIntentMetadata(intentMetadata) {
  return {
    emotional_arc: intentMetadata?.emotional_arc || [],
    arrangement_intent: intentMetadata?.arrangement_intent || '',
    style_spec: intentMetadata?.style_spec || '',
    ending_type: intentMetadata?.ending_type || '',
    genre: intentMetadata?.genre || '',
    subgenre: intentMetadata?.subgenre || '',
  };
}

// Flag windows where 3+ elements are simultaneously at ≥70% of their peak energy.
function detectCollisions(elementTimeSeries, threshold = 0.70, windowSec = 0.250) {
  const flags = [];
  if (!elementTimeSeries || elementTimeSeries.length === 0) return flags;

  const series = elementTimeSeries.map(e => e.time_series || []);
  const numWindows = Math.min(...series.map(s => s.length));
  if (numWindows === 0 || !isFinite(numWindows)) return flags;

  const peaks = series.map(s => Math.max(...s, 0));

  for (let t = 0; t < numWindows; t++) {
    const active = [];
    for (let i = 0; i < elementTimeSeries.length; i++) {
      if (peaks[i] > 0 && series[i][t] >= peaks[i] * threshold) {
        active.push(elementTimeSeries[i].element);
      }
    }
    if (active.length >= 3) {
      flags.push({ timestamp: t * windowSec, window_index: t, elements: active });
    }
  }
  return flags;
}

// Group adjacent collision flags (within gapThreshold seconds) into clusters.
function clusterCollisions(flags, gapThreshold = 1.0) {
  if (flags.length === 0) return [];
  const clusters = [];
  let cur = {
    start: flags[0].timestamp,
    end: flags[0].timestamp,
    elements: new Set(flags[0].elements),
    flag_count: 1,
  };
  for (let i = 1; i < flags.length; i++) {
    if (flags[i].timestamp - cur.end <= gapThreshold) {
      cur.end = flags[i].timestamp;
      cur.flag_count++;
      flags[i].elements.forEach(e => cur.elements.add(e));
    } else {
      clusters.push({
        start: parseFloat(cur.start.toFixed(2)),
        end: parseFloat(cur.end.toFixed(2)),
        elements: [...cur.elements],
        flag_count: cur.flag_count,
      });
      cur = {
        start: flags[i].timestamp,
        end: flags[i].timestamp,
        elements: new Set(flags[i].elements),
        flag_count: 1,
      };
    }
  }
  clusters.push({
    start: parseFloat(cur.start.toFixed(2)),
    end: parseFloat(cur.end.toFixed(2)),
    elements: [...cur.elements],
    flag_count: cur.flag_count,
  });
  return clusters;
}

function normalizeRange(range) {
  if (Array.isArray(range) && range.length >= 2) return [Number(range[0]), Number(range[1])];
  if (typeof range === 'string') {
    const nums = range.match(/\d+(?:\.\d+)?/g);
    if (nums && nums.length >= 2) return [parseFloat(nums[0]), parseFloat(nums[1])];
  }
  return [0, 0];
}

function buildSpectralExport(trackName, lockMap, autoSampleResults, clusters, collisionCount, sunoLink) {
  return {
    source: 'spectrogram_trainer',
    track_id: trackName,
    track_name: trackName,
    suno_link: sunoLink || null,
    elements: autoSampleResults.map(r => ({
      element: r.element,
      declared_range: normalizeRange(r.declared_range),
      measured_peak_hz: r.measured_peak_hz,
      measured_energy: parseFloat((r.measured_energy || 0).toFixed(3)),
      within_lock: r.within_lock !== false,
      sample_timestamp: r.peak_timestamp,
    })),
    collision_count: collisionCount,
    clusters: clusters,
    analyzed_at: new Date().toISOString(),
  };
}

// ─── Handler ───────────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const {
      track_name,
      suno_link,
      lock_map,
      auto_sample_results,
      intent_metadata,
      save_to_analysis = true,
      save_to_drive = true,
    } = body;

    if (!track_name) return Response.json({ error: 'track_name is required' }, { status: 400 });
    if (!Array.isArray(auto_sample_results) || auto_sample_results.length === 0) {
      return Response.json({ error: 'auto_sample_results array is required' }, { status: 400 });
    }

    const parsedLockMap = parseLockMapJSON(lock_map);
    const intentMeta = extractIntentMetadata(intent_metadata);

    // ─── Collision detection + clustering (pure logic) ──────────────────────
    const flags = detectCollisions(auto_sample_results);
    const clusters = clusterCollisions(flags);

    const spectralExport = buildSpectralExport(
      track_name, parsedLockMap, auto_sample_results, clusters, flags.length, suno_link
    );

    // ─── LLM commentary on clusters ─────────────────────────────────────────
    let llmCommentary = null;
    if (clusters.length > 0) {
      const clusterDesc = clusters.map((c, i) =>
        `Cluster ${i + 1}: ${c.start}s–${c.end}s, elements [${c.elements.join(', ')}], ${c.flag_count} flags`
      ).join('\n');

      const lockMapDesc = parsedLockMap.map(e =>
        `- ${e.element}: ${e.hz_range?.[0] ?? '?'}–${e.hz_range?.[1] ?? '?'}Hz`
      ).join('\n');

      const llmRes = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a spectral analysis engine examining collision clusters in a track called "${track_name}".

LOCK MAP:
${lockMapDesc}

DECLARED INTENT:
- Genre: ${intentMeta.genre || 'not declared'}
- Arrangement: ${intentMeta.arrangement_intent || 'not declared'}
- Style: ${intentMeta.style_spec || 'not declared'}
- Ending: ${intentMeta.ending_type || 'not declared'}

COLLISION CLUSTERS (${clusters.length} clusters, ${flags.length} total flags):
${clusterDesc}

For each cluster, provide a verdict:
- "intended_climax" — the collision matches the declared arrangement intent (e.g. a planned drop or chorus peak)
- "unplanned_crowding" — 3+ elements fighting for the same frequency space, not part of the design
- "ambiguous" — needs human ruling

Keep each commentary to 1-2 sentences. Reference the actual element names and timestamps.`,
        response_json_schema: {
          type: 'object',
          properties: {
            cluster_verdicts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  cluster_index: { type: 'number' },
                  verdict: { type: 'string', enum: ['intended_climax', 'unplanned_crowding', 'ambiguous'] },
                  commentary: { type: 'string' },
                },
                required: ['cluster_index', 'verdict', 'commentary'],
              },
            },
            overall_assessment: { type: 'string' },
          },
          required: ['cluster_verdicts', 'overall_assessment'],
        },
      });
      llmCommentary = llmRes;
    }

    // ─── Save to Analysis entity ─────────────────────────────────────────────
    let analysisUpdated = false;
    let analysisId = null;
    if (save_to_analysis) {
      try {
        let analysis = null;
        try { analysis = await base44.entities.Analysis.get(track_name); } catch (_) {}
        if (!analysis) {
          const matches = await base44.entities.Analysis.filter({ track_name }, '-created_date', 1);
          analysis = matches && matches.length > 0 ? matches[0] : null;
        }
        if (analysis) {
          analysisId = analysis.id;
          await base44.entities.Analysis.update(analysis.id, {
            spectral_analysis: spectralExport,
            has_spectral_data: true,
            delta: {
              ...(analysis.delta || {}),
              has_spectral_data: true,
              SPECTRAL_ANCHOR_ACTIVE: true,
              spectral_flags: flags.length,
            },
          });
          analysisUpdated = true;
        }
      } catch (_) {}
    }

    // ─── Save to Drive (GrowthpAInz/Roaster/Spectral/) ───────────────────────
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
          return data.files?.[0] || null;
        };
        const createFolder = async (name, parentId) => {
          const res = await fetch(`${DRIVE_API}/files?fields=id,name`, {
            method: 'POST',
            headers: { ...dAuth, 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: parentId ? [parentId] : undefined }),
          });
          return await res.json();
        };
        const findOrCreateFolder = async (name, parentId) =>
          (await findFolder(name, parentId)) || (await createFolder(name, parentId));

        const root = await findOrCreateFolder('GrowthpAInz', null);
        const roaster = await findOrCreateFolder('Roaster', root.id);
        const spectralFolder = await findOrCreateFolder('Spectral', roaster.id);

        const snakeName = String(track_name).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'untitled';
        const fileName = `spectral_${snakeName}.json`;

        const fq = `name='${fileName}' and trashed=false and '${spectralFolder.id}' in parents`;
        const fRes = await fetch(`${DRIVE_API}/files?q=${encodeURIComponent(fq)}&fields=files(id,name)&pageSize=1`, { headers: dAuth });
        const fData = await fRes.json();
        const existingFile = fData.files?.[0] || null;

        const content = JSON.stringify(spectralExport, null, 2);

        if (existingFile) {
          const res = await fetch(`${UPLOAD_API}/files/${existingFile.id}?uploadType=media&fields=id,name`, {
            method: 'PATCH', headers: { ...dAuth, 'Content-Type': 'application/json' }, body: content,
          });
          driveResult = res.ok ? { fileName, overwritten: true } : { error: await res.text() };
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
          driveResult = res.ok ? { fileName, overwritten: false } : { error: await res.text() };
        }
      } catch (driveErr) {
        driveResult = { error: driveErr.message };
      }
    }

    return Response.json({
      success: true,
      track_id: track_name,
      collision_count: flags.length,
      cluster_count: clusters.length,
      clusters: clusters,
      spectral_export: spectralExport,
      llm_commentary: llmCommentary,
      analysis_updated: analysisUpdated,
      analysis_id: analysisId,
      drive_result: driveResult,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});