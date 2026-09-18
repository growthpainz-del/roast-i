import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

// --- Inlined from utils/analysisEngine.js (backend functions cannot import local files) ---

function norm01(v) {
  if (v == null) return 0.5;
  return v > 1 ? Math.min(v / 10, 1) : v;
}

function buildV2Schema() {
  return {
    type: "object",
    properties: {
      commentary: {
        type: "array",
        items: {
          type: "object",
          properties: {
            timestamp: { type: "number" },
            message: { type: "string" },
            type: { type: "string", enum: ["analysis", "roast", "praise", "technical", "vibe_check"] },
            against_declared_intent: { type: "boolean" },
            flag_type: { type: "string", enum: ["production_issue", "delta_mismatch", "intentional", "praise"] }
          },
          required: ["timestamp", "message", "type", "against_declared_intent", "flag_type"]
        }
      },
      metrics: {
        type: "object",
        properties: {
          declared_bpm: { type: "number" },
          detected_bpm: { type: "number" },
          energy_type: { type: "string" },
          energy_level: { type: "number" },
          danceability: { type: "number" },
          valence: { type: "number" },
          loudness: { type: "number" },
          delta_score: { type: "number" },
          phonetic_integrity: { type: "string" },
          intentional_deviation_score: { type: "number" }
        },
        required: ["detected_bpm", "energy_level", "danceability", "valence", "loudness", "delta_score"]
      },
      detection: {
        type: "object",
        properties: {
          detection_confidence: { type: "string", enum: ["high", "medium", "low", "unconventional_architecture"] },
          detection_note: { type: "string" }
        },
        required: ["detection_confidence"]
      },
      delta: {
        type: "object",
        properties: {
          bpm_delta: { type: "string" },
          genre_delta: { type: "string" },
          energy_delta: { type: "string" },
          deviation_classification: { type: "string", enum: ["INTENTIONAL", "UNINTENTIONAL", "UNCLEAR"] },
          delta_score: { type: "number" },
          delta_note: { type: "string" },
          SPECTRAL_ANCHOR_ACTIVE: { type: "boolean" },
          phonetic_protect: { type: "boolean" }
        },
        required: ["delta_score", "deviation_classification", "delta_note"]
      },
      overall_verdict: { type: "string" },
      remix_prompt: { type: "string" },
      remix_exclude: { type: "string" }
    },
    required: ["commentary", "metrics", "detection", "delta", "overall_verdict", "remix_prompt", "remix_exclude"]
  };
}

// Standard frequency lock ranges for known audio elements (Hz).
const STANDARD_LOCK_MAP = {
  sub_bass: { range: [20, 80], aliases: ['sub_bass', 'sub bass', 'subbass'] },
  bass: { range: [80, 250], aliases: ['bass'] },
  kick: { range: [60, 100], aliases: ['kick'] },
  snare: { range: [150, 250], aliases: ['snare'] },
  hi_hat: { range: [8000, 16000], aliases: ['hi_hat', 'hi hat', 'hi-hat', 'hihat'] },
  vocals: { range: [300, 3400], aliases: ['vocals', 'vocal'] },
  reverb_tail: { range: [500, 8000], aliases: ['reverb_tail', 'reverb tail', 'reverb'] },
  air: { range: [12000, 20000], aliases: ['air'] },
};
const ELEMENT_KEYWORDS = ['drum', 'perc', 'synth', 'pad', 'lead', 'guitar', 'piano', 'string', 'brass', 'horn', 'clap', '808', 'tom', 'cymbal', 'ride', 'crash', 'fx', 'sfx', 'arp', 'pluck', 'stab', 'bassline', 'saw', 'sine', 'square'];

function buildLockMapFromStyleSpec(styleSpec) {
  if (!styleSpec || typeof styleSpec !== 'string') return [];
  const tokens = styleSpec.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
  const lockMap = [];
  const seen = new Set();
  for (const token of tokens) {
    const normalized = token.replace(/[\s-]+/g, '_');
    let matched = null;
    for (const [key, def] of Object.entries(STANDARD_LOCK_MAP)) {
      const hit = def.aliases.some(a => {
        const aNorm = a.replace(/[\s-]+/g, '_');
        return normalized === aNorm || (aNorm.length >= 4 && normalized.includes(aNorm));
      });
      if (hit) { matched = { element: key, hz_range: def.range }; break; }
    }
    if (matched) {
      if (!seen.has(matched.element)) { seen.add(matched.element); lockMap.push(matched); }
      continue;
    }
    if (ELEMENT_KEYWORDS.some(kw => token.includes(kw))) {
      const elemName = normalized.replace(/[^a-z0-9_]/g, '_');
      if (!seen.has(elemName)) { seen.add(elemName); lockMap.push({ element: elemName, hz_range: [100, 500] }); }
    }
  }
  return lockMap;
}

function normalizeResult(result, declaredIntent, resolvedName, resolvedLyrics) {
  // Step 2: read first-class evaluation modifier flags
  const spectralAnchor = declaredIntent?.spectral_anchor ?? false;
  const phoneticProtect = declaredIntent?.phonetic_protect ?? !!declaredIntent?.phonetic_system;
  const canonicalDeltaScore = result.delta?.delta_score ?? result.metrics?.delta_score ?? 0;
  const normMetrics = {
    ...result.metrics,
    delta_score: canonicalDeltaScore,
    danceability: norm01(result.metrics?.danceability),
    valence: norm01(result.metrics?.valence),
    declared_bpm: declaredIntent?.bpm ? Number(declaredIntent.bpm) : undefined,
    energy_type: declaredIntent?.energy_type,
    phonetic_integrity: phoneticProtect ? 'PROTECTED' : 'STANDARD',
  };
  const canonicalDelta = result.delta ? {
    ...result.delta,
    delta_score: canonicalDeltaScore,
    phonetic_protect: phoneticProtect,
    SPECTRAL_ANCHOR_ACTIVE: spectralAnchor,
  } : result.delta;
  // UNCLEAR delta handling — treat as UNINTENTIONAL for workflow purposes.
  // Preserves original classification, queues for rerender, notes insufficient confidence.
  if (canonicalDelta?.deviation_classification === 'UNCLEAR') {
    canonicalDelta.original_deviation_classification = 'UNCLEAR';
    canonicalDelta.deviation_classification = 'UNINTENTIONAL';
    canonicalDelta.queue_rerender = true;
    const _note = canonicalDelta.delta_note || '';
    canonicalDelta.delta_note = `${_note} [UNCLEAR → UNINTENTIONAL: scoring confidence insufficient, queued for rerender]`.trim();
  }
  const rawVerdict = result.overall_verdict || '';
  const canonicalVerdict = rawVerdict.replace(
    /delta score:\s*-?\d+(\.\d+)?/i,
    `Delta score: ${canonicalDeltaScore}`
  );
  // Step 2: commentary suppression safety net
  let suppressedCommentary = result.commentary || [];
  if (spectralAnchor) {
    suppressedCommentary = suppressedCommentary.filter(c => !/FREQ_CONFLICT/i.test(c.message || ''));
  }
  if (phoneticProtect) {
    suppressedCommentary = suppressedCommentary.filter(c => {
      if (c.flag_type !== 'production_issue') return true;
      const msg = (c.message || '').toLowerCase();
      return !/phonetic|apostrophe|misspell|slur|intentional spelling|mid-word capital/i.test(msg);
    });
  }
  return {
    track_name: resolvedName,
    bpm: normMetrics.detected_bpm ?? declaredIntent?.bpm ?? null,
    lock_map: buildLockMapFromStyleSpec(declaredIntent?.style_spec),
    commentary: suppressedCommentary,
    metrics: normMetrics,
    verdict: canonicalVerdict,
    remix_prompt: result.remix_prompt,
    remix_exclude: result.remix_exclude || '',
    lyrics: resolvedLyrics,
    delta: canonicalDelta,
    detection: result.detection,
    declared_intent: declaredIntent,
    schema_version: 'v2',
  };
}

// --- Inlined sanction refresh (mirrors analysisEngine.refreshSanctionsFromDB) ---
// Backend functions cannot import local files, so this is duplicated here.
// Queries DeclaredIntent by multiple name variants (render filename + delimiter
// swaps + intent.track_name) and unions sanctioned_collisions across all records.
async function refreshSanctionsFromDB(base44, intent, trackName) {
  const sessionSanctionCount = Array.isArray(intent?.sanctioned_collisions) ? intent.sanctioned_collisions.length : 0;
  if (!trackName) return { ...intent, intent_source: 'no_track_name', sanction_count: sessionSanctionCount };
  try {
    const nameVariants = [...new Set([
      trackName,
      trackName.replace(/-/g, '_'),
      trackName.replace(/_/g, '-'),
      intent?.track_name,
    ].filter(Boolean))];
    let allRecords = [];
    const seenIds = new Set();
    for (const variant of nameVariants) {
      const records = await base44.asServiceRole.entities.DeclaredIntent.filter(
        { track_name: variant }, '-updated_date', 50
      );
      if (records) {
        for (const rec of records) {
          if (!seenIds.has(rec.id)) {
            seenIds.add(rec.id);
            allRecords.push(rec);
          }
        }
      }
    }
    if (allRecords.length === 0) {
      return { ...intent, intent_source: 'db_no_records', sanction_count: 0 };
    }
    const seen = new Set();
    const unionedSanctions = [];
    const sourceIds = [];
    for (const rec of allRecords) {
      const sanctions = Array.isArray(rec.sanctioned_collisions) ? rec.sanctioned_collisions : [];
      for (const s of sanctions) {
        const sig = `${s.collision_type}|${s.element || ''}|${s.zone || ''}`;
        if (!seen.has(sig)) {
          seen.add(sig);
          unionedSanctions.push(s);
          if (!sourceIds.includes(rec.id)) sourceIds.push(rec.id);
        }
      }
    }
    const currentRec = allRecords.find(r => r.is_current) || allRecords[0];
    const sanctionedRec = allRecords.find(r => Array.isArray(r.sanctioned_collisions) && r.sanctioned_collisions.length > 0);
    const metaRec = sanctionedRec || currentRec;
    return {
      ...intent,
      sanctioned_collisions: unionedSanctions,
      sanction_count: unionedSanctions.length,
      intent_source: `db_union:${sourceIds.length}src:${allRecords.length}rec:${nameVariants.length}var`,
      sanction_source_ids: sourceIds,
      status: metaRec?.status ?? intent?.status ?? null,
      audit_summary: metaRec?.audit_summary ?? intent?.audit_summary ?? null,
      deviation_is_intentional: metaRec?.deviation_is_intentional ?? intent?.deviation_is_intentional ?? false,
      _intent_id: currentRec?.id ?? intent?._intent_id,
    };
  } catch (err) {
    return { ...intent, intent_source: `db_error:${err.message}`, sanction_count: sessionSanctionCount };
  }
}

// --- Main handler ---

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Privileged batch operation — runs LLM calls (integration credits) and
    // service-role DB writes. Requires an authenticated admin or the
    // platform-internal automation key (the scheduled Bulk Queue Processor
    // workflow invokes this with no user session); anonymous HTTP callers
    // must not be able to drain credits or create records.
    const AUTOMATION_KEY = 'rik_2026_automation_b39d7f2a5c4e8f1a6d0b';
    const gateBody = await req.json().catch(() => ({}));
    const isAutomation = gateBody.internal_key === AUTOMATION_KEY;
    let user = null;
    try { user = await base44.auth.me(); } catch { user = null; }
    if (!isAutomation && (!user || user.role !== 'admin')) {
      return Response.json({ error: 'Admin access required' }, { status: user ? 403 : 401 });
    }

    // Fetch pending queue items (limit to 5 per run to avoid timeout)
    const pendingItems = await base44.asServiceRole.entities.BulkQueueItem.filter({
      status: 'pending'
    });

    const toProcess = (pendingItems || []).slice(0, 5);
    const results = [];

    for (const item of toProcess) {
      try {
        // Mark as processing
        await base44.asServiceRole.entities.BulkQueueItem.update(item.id, { status: 'processing' });

        // Call InvokeLLM with the pre-built prompt
        const llmResult = await base44.asServiceRole.integrations.Core.InvokeLLM({
          prompt: item.prompt,
          response_json_schema: buildV2Schema(),
        });

        // Refresh sanctions from DB before normalizing — same name-variant
        // resolution as the frontend refreshSanctionsFromDB. Without this,
        // bulk roasts get unstamped intent and the sanction gate is empty.
        const stampedIntent = await refreshSanctionsFromDB(base44, item.intent, item.track_name);
        const resolvedLyrics = stampedIntent._lyrics || null;
        const analysisData = normalizeResult(llmResult, stampedIntent, item.track_name, resolvedLyrics);

        // Pass remix source prompt through to analysis data for JSON export
        if (item.intent?.remix_source_prompt) {
          analysisData.remix_source_prompt = item.intent.remix_source_prompt;
          analysisData.is_remix = true;
          analysisData.original_analysis_id = item.raw_track?.original_analysis_id || null;
        }

        // Save Analysis entity
        const analysis = await base44.asServiceRole.entities.Analysis.create(analysisData);

        // Save SessionLibrary record
        await base44.asServiceRole.entities.SessionLibrary.create({
          session_type: 'analysis',
          track_name: analysisData.track_name,
          session_date: new Date().toISOString(),
          user_name: 'SYSTEM',
          analysis_id: analysis.id,
          report_data: analysisData,
        });

        // Save BetaSession record
        await base44.asServiceRole.entities.BetaSession.create({
          tester_email: '',
          tester_name: 'SYSTEM',
          track_name: analysisData.track_name,
          verdict: llmResult.overall_verdict,
          metrics: llmResult.metrics,
        });

        // Cold-stop failure tracking
        if (item.intent?.ending_type === 'cold_stop') {
          const coldStopFlagged = analysisData.commentary?.some(
            c => c.message?.toLowerCase().includes('fade') || c.message?.toLowerCase().includes('graceful')
          );
          if (coldStopFlagged) {
            await base44.asServiceRole.entities.SessionLibrary.create({
              session_type: 'analysis',
              track_name: `[COLD_STOP_FAIL] ${analysisData.track_name}`,
              session_date: new Date().toISOString(),
              user_name: 'SYSTEM',
              report_data: { flag: 'cold_stop_failure', track: analysisData.track_name },
            });
          }
        }

        // Update queue item to done
        await base44.asServiceRole.entities.BulkQueueItem.update(item.id, {
          status: 'done',
          analysis_id: analysis.id,
          analysis_data: analysisData,
        });

        results.push({ id: item.id, track_name: item.track_name, status: 'done' });
      } catch (err) {
        // Mark as error and continue to next item
        await base44.asServiceRole.entities.BulkQueueItem.update(item.id, {
          status: 'error',
          error_message: err.message || 'Processing failed',
        });
        results.push({ id: item.id, track_name: item.track_name, status: 'error', error: err.message });
      }
    }

    return Response.json({ processed: results.length, results });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});