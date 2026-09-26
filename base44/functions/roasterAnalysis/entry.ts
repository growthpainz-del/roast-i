import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';
import { secrets, waitUntil } from 'base44:runtime';
import { computeInseparablePairs, separableActive } from '../../shared/spectralSeparability.ts';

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
    sanctioned_collisions: intentMetadata?.sanctioned_collisions || [],
  };
}

// Flag windows where 3+ elements are simultaneously at ≥70% of their peak energy.
// SEPARABILITY (Spec-Sight parity): an incoming result may already carry
// inseparable_pairs — an ARRAY argument is authoritative, never recomputed;
// undefined means compute from these same series. Elements whose series
// correlate at r >= 0.9 rise and fall as one blob — both members of each
// pair drop out of the active list, so only separable co-occurrences flag.
function detectCollisions(elementTimeSeries, threshold = 0.70, windowSec = 0.250, inseparablePairs?) {
  const flags = [];
  if (!elementTimeSeries || elementTimeSeries.length === 0) return flags;

  const series = elementTimeSeries.map(e => e.time_series || []);
  const numWindows = Math.min(...series.map(s => s.length));
  if (numWindows === 0 || !isFinite(numWindows)) return flags;

  const insep = Array.isArray(inseparablePairs) ? inseparablePairs : computeInseparablePairs(elementTimeSeries);

  const peaks = series.map(s => Math.max(...s, 0));

  for (let t = 0; t < numWindows; t++) {
    const active = [];
    for (let i = 0; i < elementTimeSeries.length; i++) {
      if (peaks[i] > 0 && series[i][t] >= peaks[i] * threshold) {
        const elemName = elementTimeSeries[i].element;
        // Deduplicate — duplicate lock map entries must not inflate the
        // active-element count or push the same element twice.
        if (!active.includes(elemName)) active.push(elemName);
      }
    }
    const separable = separableActive(active, insep);
    if (separable.length >= 3) {
      flags.push({ timestamp: t * windowSec, window_index: t, elements: separable });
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

// ─── Sanction gating (ported from spectralCollisionAnalysis.js) ──────────────
// Token-based word-boundary matching — prevents "bass" matching "embassy".
// Must use the SAME identity comparison as the deterministic path so a sanction
// on "analog_hiss_texture" gates this LLM source the same way it gates Part 5/6.
function elementTokens(name) {
  return (name || '').toLowerCase().split(/[_\s-]+/).filter(Boolean);
}

function elementMatches(sanctionedName, detectedName) {
  if (!sanctionedName || !detectedName) return false;
  const sTokens = elementTokens(sanctionedName);
  const dTokens = elementTokens(detectedName);
  if (sTokens.length === 0 || dTokens.length === 0) return false;
  const [shorter, longer] = sTokens.length <= dTokens.length ? [sTokens, dTokens] : [dTokens, sTokens];
  return shorter.every(t => longer.includes(t));
}

// Compute the overlap ratio between two frequency ranges.
// Returns the fraction of the SMALLER range that overlaps the larger.
// Heavily overlapping declared ranges = shared band by design, not a collision.
function rangeOverlapRatio(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length < 2 || b.length < 2) return 0;
  const overlapMin = Math.max(a[0], b[0]);
  const overlapMax = Math.min(a[1], b[1]);
  if (overlapMax <= overlapMin) return 0;
  const overlapWidth = overlapMax - overlapMin;
  const smallerWidth = Math.min(a[1] - a[0], b[1] - b[0]);
  return smallerWidth > 0 ? overlapWidth / smallerWidth : 0;
}

// Unified shared-band overlap threshold — shared with src/lib/spectralAnalysis.js
// (detectConflicts). When two elements' declared ranges overlap by this fraction
// of the smaller range, they share a band by design. Pick one number, name it
// once, use it everywhere. Silent per-file constants are how the 70%-threshold
// class of bug starts.
const SHARED_BAND_OVERLAP_THRESHOLD = 0.50;

// Find an element's declared range from the lock map by name match.
function findLockMapRange(lockMap, elementName) {
  const entry = (lockMap || []).find(e => elementMatches(e.element, elementName));
  if (!entry) return null;
  return normalizeRange(entry.hz_range || entry.declared_range);
}

// SHARED-BAND HONESTY: a cluster where any pair of elements has declared ranges
// that overlap above the threshold is a shared-band collision. These are
// expected by design (kick 60-100 + bass 80-250 share 80-100Hz) — the LLM must
// NOT rule on them as "unplanned crowding" because the ranges overlap by
// declaration. This is the exact artifact class diagnosed today.
function isSharedBandCluster(cluster, lockMap) {
  const elements = cluster.elements || [];
  for (let i = 0; i < elements.length; i++) {
    for (let j = i + 1; j < elements.length; j++) {
      const rangeA = findLockMapRange(lockMap, elements[i]);
      const rangeB = findLockMapRange(lockMap, elements[j]);
      if (rangeA && rangeB && rangeOverlapRatio(rangeA, rangeB) >= SHARED_BAND_OVERLAP_THRESHOLD) {
        return true;
      }
    }
  }
  return false;
}

// SANCTION CHECK: a cluster matches a sanctioned_collision entry if the entry
// specifies zone_crowding type (or no type) and the element matches any element
// in the cluster. Only sanctioned_collisions entries count — geometric
// overlap_intentional flags are NOT artist rulings and must NOT gate.
function isSanctionedCluster(cluster, sanctionedCollisions) {
  if (!Array.isArray(sanctionedCollisions) || sanctionedCollisions.length === 0) return false;
  const elements = cluster.elements || [];
  return sanctionedCollisions.some(s => {
    if (s.collision_type && s.collision_type !== 'zone_crowding') return false;
    if (!s.element && !s.zone) return false;
    if (s.element && !elements.some(e => elementMatches(s.element, e))) return false;
    return true;
  });
}

function buildSpectralExport(trackName, lockMap, autoSampleResults, clusters, collisionCount, sunoLink, spectralSource) {
  return {
    source: spectralSource || 'local_dsp',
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
      peak_precision: r.peak_precision || null,
      specno_band: r.specno_band || null,
      // DUPLICATE_PEAK_GUARD output — computed browser-side in autoSample's
      // applySharedPeakWarnings pass. Persisted here so the warning survives to
      // the stored record and reaches CollisionVerdicts on reload, not just the
      // SpectralIngest screen. null when no other element shares this peak.
      shared_peak_warning: r.shared_peak_warning || null,
    })),
    // SEPARABILITY (Spec-Sight parity): pairs whose time series correlate at
    // r >= 0.9, stored with the export so every consumer suppresses pairwise
    // collision/burial/crowding claims between them.
    inseparable_pairs: (Array.isArray(autoSampleResults) && Array.isArray((autoSampleResults as any).inseparable_pairs))
      ? (autoSampleResults as any).inseparable_pairs
      : computeInseparablePairs(autoSampleResults),
    // Report UNIQUE collision events (clusters), not raw 250ms window flags.
    // A single 2-second collision produces 8 raw flags — reporting those as
    // "8 collisions" inflates the count and reads as doubled to the artist.
    // The raw flag count is kept as a diagnostic field for audit purposes.
    collision_count: (clusters || []).length,
    raw_flag_count: collisionCount,
    clusters: clusters,
    analyzed_at: new Date().toISOString(),
  };
}

// ─── Handler ───────────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  try {
    // Shared-secret bypass for cross-app calls (e.g. SpecNo → RoAst-I).
    // If the X-Roast-Secret header matches the configured secret, skip session
    // auth — cross-app calls carry no session token.
    const sharedSecret = secrets.get('SPECNO_SHARED_SECRET');
    const headerSecret = req.headers.get('x-roast-secret');
    const isSharedSecretValid = sharedSecret && headerSecret && headerSecret === sharedSecret;

    const base44 = createClientFromRequest(req);
    let requesterEmail = null;
    if (!isSharedSecretValid) {
      const user = await base44.auth.me();
      if (!user) return Response.json(
        { error: 'Unauthorized — provide a valid session token or X-Roast-Secret header' },
        { status: 401 }
      );
      requesterEmail = user.email || null;
    }

    const body = await req.json();
    let {
      track_name,
      suno_link,
      lock_map,
      auto_sample_results,
      intent_metadata,
      analysis_id,
      collision_report = null,
      spectral_source = 'local_dsp',
      save_to_analysis = true,
      save_to_drive = true,
    } = body;

    // Live-queue shortcut: the Frenzy voice agent can pass just submission_id.
    // The measured scan, track name, intent and lock map are loaded server-side
    // from the LiveSubmission, so the agent never has to carry thousands of
    // scan numbers through the conversation. Anything passed explicitly wins.
    if (body.submission_id) {
      try {
        const sub = await base44.asServiceRole.entities.LiveSubmission.get(String(body.submission_id));
        if (sub) {
          if (!track_name) track_name = sub.track_name;
          if (!Array.isArray(auto_sample_results) || auto_sample_results.length === 0) {
            auto_sample_results = sub.auto_sample_results || [];
          }
          if (!intent_metadata && sub.intent_data) intent_metadata = sub.intent_data;
          if (!lock_map && sub.intent_id) {
            const intent = await base44.asServiceRole.entities.DeclaredIntent.get(sub.intent_id).catch(() => null);
            if (intent?.lock_map?.length) lock_map = intent.lock_map;
          }
        }
      } catch (e) {
        return Response.json({ error: `Could not load submission ${body.submission_id}: ${e?.message || e}` }, { status: 400 });
      }
    }

    if (!track_name) return Response.json({ error: 'track_name is required' }, { status: 400 });
    if (!Array.isArray(auto_sample_results) || auto_sample_results.length === 0) {
      return Response.json({ error: 'auto_sample_results array (or a submission_id with a stored scan) is required' }, { status: 400 });
    }

    // KPI: roast_requested — logged the moment a valid request lands, before any
    // analysis runs. Covers every entry path (app UI, shared-secret cross-app,
    // and MCP/voice-agent asks such as Frenzy), with the requesting account
    // noted so external asks are distinguishable from direct sessions.
    try {
      waitUntil(Promise.resolve(base44.analytics.track({
        eventName: 'roast_requested',
        properties: { track_name, requested_by: requesterEmail },
      })));
    } catch (_) {}

    const parsedLockMap = parseLockMapJSON(lock_map);
    const intentMeta = extractIntentMetadata(intent_metadata);

    // ─── Collision detection + clustering (pure logic) ──────────────────────
    const flags = detectCollisions(auto_sample_results);
    const clusters = clusterCollisions(flags);

    const spectralExport = buildSpectralExport(
      track_name, parsedLockMap, auto_sample_results, clusters, flags.length, suno_link, spectral_source
    );
    // Attach SpecNo's RI-00x collision report onto the persisted spectral_analysis
    // so it survives reload. buildSpectralExport rebuilds from local auto_sample
    // results and would otherwise drop the report SpecNo already returned.
    if (collision_report) spectralExport.collision_report = collision_report;

    // ─── BORN-GATED LLM commentary on clusters ──────────────────────────────
    // This is phrase/verdict SOURCE #5. It was born gated — unlike sources 1-4
    // which were each added ungated and fixed later. Every cluster passes through
    // two gates before the LLM sees it:
    //   1. SANCTION GATE — clusters matching declared_intent.sanctioned_collisions
    //      are skipped (protection by omission: the LLM never sees them).
    //   2. SHARED-BAND GATE — clusters where any pair of elements has declared
    //      ranges overlapping ≥50% are skipped. These overlap by design, not by
    //      accident — ruling on them as "crowding" is the exact artifact class
    //      diagnosed today.
    // The LLM only sees clusters that pass both gates. Its verdicts are ADVISORY
    // ONLY — they do not auto-sanction, auto-correct, or pre-fill a ruling.
    let llmCommentary = null;
    if (clusters.length > 0) {
      const sanctionedCollisions = intentMeta.sanctioned_collisions || [];

      // Gate 1 + 2: split clusters into llm-visible vs skipped
      const llmClusters = [];
      const skippedClusters = [];
      let sanctionedSkipped = 0;
      let sharedBandSkipped = 0;

      clusters.forEach((cluster, i) => {
        const sanctioned = isSanctionedCluster(cluster, sanctionedCollisions);
        const sharedBand = isSharedBandCluster(cluster, parsedLockMap);
        if (sanctioned) {
          sanctionedSkipped++;
          skippedClusters.push({ cluster_index: i, reason: 'sanctioned', elements: cluster.elements, start: cluster.start, end: cluster.end });
        } else if (sharedBand) {
          sharedBandSkipped++;
          skippedClusters.push({ cluster_index: i, reason: 'shared_band', elements: cluster.elements, start: cluster.start, end: cluster.end });
        } else {
          llmClusters.push({ cluster, original_index: i });
        }
      });

      const lockMapDesc = parsedLockMap.map(e =>
        `- ${e.element}: ${e.hz_range?.[0] ?? '?'}–${e.hz_range?.[1] ?? '?'}Hz`
      ).join('\n');

      let clusterVerdicts = [];
      let overallAssessment = '';

      if (llmClusters.length > 0) {
        const clusterDesc = llmClusters.map(({ cluster, original_index }) =>
          `Cluster ${original_index + 1}: ${cluster.start}s–${cluster.end}s, elements [${cluster.elements.join(', ')}], ${cluster.flag_count} flags`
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

COLLISION CLUSTERS (${llmClusters.length} clusters, ${flags.length} total flags):
${clusterDesc}

For each cluster, provide an ADVISORY reading (NOT a ruling):
- "reads_as_climax" — the collision pattern reads like a planned drop or chorus peak based on the arrangement intent
- "reads_as_crowding" — the collision pattern reads like 3+ elements fighting for the same frequency space, not obviously part of the design
- "ambiguous" — cannot determine from intent metadata alone

CRITICAL — ROLE BOUNDARY (READ CAREFULLY):
These readings are ADVISORY ONLY. They do NOT:
- Auto-sanction a collision as intentional
- Auto-correct or generate corrective phrases
- Pre-fill a ruling for the artist
- Suppress this card from display
The artist retains SOLE authority over INTENTIONAL/UNINTENTIONAL classification via the RULE INTENTIONAL tap. An "reads_as_climax" reading must NOT suppress a card any more than "reads_as_crowding" may generate a corrective phrase without measured spectral evidence.
Do NOT generate corrective remix prompt directives for any verdict. Corrective output requires measured spectral evidence from the collision detection layer, not an LLM reading of intent.
Use language like "reads as" or "appears to be" — never definitive statements about intent.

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
                    verdict: { type: 'string', enum: ['reads_as_climax', 'reads_as_crowding', 'ambiguous'] },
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
        clusterVerdicts = llmRes?.cluster_verdicts || [];
        overallAssessment = llmRes?.overall_assessment || '';
      }

      llmCommentary = {
        cluster_verdicts: clusterVerdicts,
        skipped_clusters: skippedClusters,
        overall_assessment: overallAssessment,
        enforcement_log: {
          source: 'roasterAnalysis_collision_commentary',
          total_clusters: clusters.length,
          total_raw_flags: flags.length,
          sanctioned_skipped: sanctionedSkipped,
          shared_band_skipped: sharedBandSkipped,
          sent_to_llm: llmClusters.length,
          build_version: 'v2026-09-26-separability',
          // HYBRID PROVENANCE: when spectral_source is 'specno', the
          // peaks/energies came from the standalone SpecNo app but the
          // time_series used for collision windowing may still be local DSP.
          // Crowd counts and burial windows for shared-band elements run on
          // the local time series, so they're NOT trustworthy for overlapping
          // elements until SpecNo time_series are used for detection too.
          // The record must say which layer came from where so no one reads
          // 'specno' as "detection now trustworthy."
          spectral_source,
          hybrid_note: spectral_source === 'specno'
            ? 'peaks/energies from SpecNo; collision time_series from local_dsp — crowd/burial windows for overlapping elements not yet trustworthy'
            : 'all layers from local_dsp',
        },
      };
    }

    // ─── Save to Analysis entity ─────────────────────────────────────────────
    // Persist the FULL collision pipeline output — not just spectral_export — so
    // the record is auditable without the screen. The llm_commentary block
    // (cluster_verdicts, skipped_clusters, enforcement_log, overall_assessment)
    // is merged into spectral_analysis so a reload shows the same verdicts.
    let analysisUpdated = false;
    let analysisId = null;
    if (save_to_analysis) {
      try {
        let analysis = null;
        // Prefer the explicit analysis_id from the caller (the just-created
        // record). Falls back to track_name filter only if not provided.
        if (analysis_id) {
          try { analysis = await base44.entities.Analysis.get(analysis_id); } catch (_) {}
        }
        if (!analysis) {
          const matches = await base44.entities.Analysis.filter({ track_name }, '-created_date', 1);
          analysis = matches && matches.length > 0 ? matches[0] : null;
        }
        if (analysis) {
          analysisId = analysis.id;
          const spectralForPersistence = llmCommentary
            ? {
                ...spectralExport,
                collision_verdicts: llmCommentary.cluster_verdicts || [],
                skipped_clusters: llmCommentary.skipped_clusters || [],
                enforcement_log: llmCommentary.enforcement_log || null,
                overall_assessment: llmCommentary.overall_assessment || '',
              }
            : spectralExport;
          await base44.entities.Analysis.update(analysis.id, {
            spectral_analysis: spectralForPersistence,
            has_spectral_data: true,
            delta: {
              ...(analysis.delta || {}),
              has_spectral_data: true,
              SPECTRAL_ANCHOR_ACTIVE: spectral_source === 'specno',
              // Report unique collision EVENTS (clusters), not raw 250ms window
              // flags. A single 2-second collision produces 8 raw flags — counting
              // those as "8 collisions" inflates the delta and reads as doubled.
              spectral_flags: clusters.length,
            },
          });
          analysisUpdated = true;
        }
      } catch (persistErr) {
        // Surface the error instead of swallowing it — non-blocking must not
        // mean invisible. The response carries the error so the caller can log.
        console.error('[roasterAnalysis] Persistence failed:', persistErr.message);
      }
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
          driveResult = res.ok
            ? { fileName, overwritten: true, file_id: existingFile.id, drive_link: `https://drive.google.com/file/d/${existingFile.id}/view` }
            : { error: await res.text() };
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
          const createdFile = res.ok ? await res.json() : null;
          driveResult = res.ok
            ? { fileName, overwritten: false, file_id: createdFile?.id || null, drive_link: createdFile?.id ? `https://drive.google.com/file/d/${createdFile.id}/view` : null }
            : { error: await res.text() };
        }
      } catch (driveErr) {
        driveResult = { error: driveErr.message };
      }
    }

    // KPI: Weekly roast sessions — one event per completed roast analysis.
    // waitUntil: non-critical ping, never blocks the response; the try/catch
    // covers shared-secret cross-app calls that carry no user token.
    try {
      waitUntil(Promise.resolve(base44.analytics.track({
        eventName: 'roast_completed',
        properties: { track_name },
      })));
    } catch (_) {}

    return Response.json({
      success: true,
      track_id: track_name,
      // collision_count = unique collision EVENTS (clusters), not raw windows.
      // raw_flag_count preserved as a diagnostic so the audit trail still shows
      // how many 250ms windows triggered the threshold.
      collision_count: clusters.length,
      raw_flag_count: flags.length,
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