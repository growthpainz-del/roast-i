import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const GAP_DETECTORS = [
  {
    id: 'cold_stop_failure',
    severity: 'P1',
    field: 'outro_type',
    check: (intent, metrics, commentary) => {
      if (intent?.cold_stop !== true) return null;
      const commentaryText = (commentary || []).map(c => c.text || c.message || '').join(' ').toLowerCase();
      if (commentaryText.includes('fade') || commentaryText.includes('fades out')) {
        return { description: 'Cold stop declared but fade detected in outro analysis.' };
      }
      return null;
    },
    fix_tag: '[hard cut no fade cardiac flatline]'
  },
  {
    id: 'manic_override_missed',
    severity: 'P1',
    field: 'stage_scoring',
    check: (intent, metrics) => {
      const stage = intent?.stage;
      const energy = metrics?.energy;
      if ((stage === 0 || stage === 1) && energy !== undefined && energy > 0.7) {
        return { description: `Stage ${stage} declared but high energy baseline (${(energy * 100).toFixed(0)}%) applied — MANIC override should have fired.` };
      }
      return null;
    },
    fix_tag: '[raw urgency manic spiral no polish no gloss]'
  },
  {
    id: 'bpm_delta_error',
    severity: 'P2',
    field: 'bpm',
    check: (intent, metrics) => {
      const declaredBpm = intent?.bpm;
      const detectedBpm = metrics?.bpm;
      if (declaredBpm && detectedBpm && Math.abs(declaredBpm - detectedBpm) > 10) {
        return { description: `BPM delta exceeds 10 — declared ${declaredBpm}, detected ${detectedBpm}. Classify as detection error or production issue.` };
      }
      return null;
    },
    fix_tag: `[strict BPM lock grid-tight tempo]`
  },
  {
    // RE-SCOPED (auto-scan safety): a negative delta alone is NOT a gap —
    // INTENTIONAL deviation is the artist's declared design and logs nothing.
    // P1 fires only when the roast classified the deviation UNINTENTIONAL AND
    // at least one MEASURED spectral flag backs it (spectral_flags is a count;
    // has_spectral_data proves measured, not estimated, backing). Before this
    // gate the post-roast auto-scan logged a P1 on nearly every roast and
    // drowned the real ones.
    id: 'delta_score_negative',
    severity: 'P1',
    field: 'delta_score',
    check: (intent, metrics) => {
      const ds = metrics?.delta_score;
      if (typeof ds !== 'number' || ds >= 0) return null;
      const classification = String(metrics?.deviation_classification || '').toUpperCase();
      if (classification !== 'UNINTENTIONAL') return null;
      const flags = Number(metrics?.spectral_flags) || 0;
      if (flags < 1 || metrics?.has_spectral_data !== true) return null;
      return { description: `Negative delta (${ds}) classified UNINTENTIONAL with ${flags} measured spectral flag(s) — deviation against intent is real. Flag for review.` };
    },
    fix_tag: '[structural rebuild align to intent baseline]'
  },
  {
    id: 'phonetic_protect_flagged',
    severity: 'P1',
    field: 'phonetic_system',
    check: (intent, metrics, commentary) => {
      if (intent?.phonetic_system !== true) return null;
      const commentaryText = (commentary || []).map(c => c.text || c.message || '').join(' ').toLowerCase();
      if (commentaryText.includes('phonetic error') || commentaryText.includes('pronunciation issue')) {
        return { description: 'Phonetic protect active but notation flagged as error in commentary.' };
      }
      return null;
    },
    fix_tag: '[exact phonetic spelling preserve staccato lock]'
  },
  {
    id: 'emotional_stage_mismatch',
    severity: 'P2',
    field: 'emotional_target',
    check: (intent, metrics) => {
      const stage = intent?.stage;
      const emotionalTarget = intent?.emotional_target;
      // Stage 4+ should not have raw/desperate emotional targets
      if (stage >= 4 && emotionalTarget && ['raw', 'desperate', 'manic'].includes(emotionalTarget.toLowerCase())) {
        return { description: `Stage ${stage} declared but low-stage emotional target "${emotionalTarget}" applied — scoring baseline mismatch.` };
      }
      return null;
    },
    fix_tag: '[evolved emotional arc stage-appropriate resonance]'
  },
  {
    id: 'catalyst_not_cleared',
    severity: 'P1',
    field: 'catalyst_interceptor',
    check: (intent, metrics) => {
      if (metrics?.catalyst_status === 'BLOCKED' || metrics?.has_banned_words === true) {
        return { description: 'Catalyst Interceptor not cleared on remix prompt — banned words detected.' };
      }
      return null;
    },
    fix_tag: '[clean language no profanity radio safe]'
  },
  {
    id: 'mud_shimmer_suppressed',
    severity: 'P3',
    field: 'mix_quality',
    check: (intent, metrics, commentary) => {
      if (!intent?.style_spec) return null;
      const styleLower = (intent.style_spec || '').toLowerCase();
      if (styleLower.includes('💩') || styleLower.includes('muddy shimmer')) {
        const commentaryText = (commentary || []).map(c => c.text || c.message || '').join(' ').toLowerCase();
        if (commentaryText.includes('polish') || commentaryText.includes('clean mix')) {
          return { description: '💩 anchor (Muddy Shimmer) present but mix cleanup was recommended — suppress polish recommendations.' };
        }
      }
      return null;
    },
    fix_tag: '[intentional grit muddy shimmer preserve texture]'
  },
  {
    // ELEMENT REGISTRY MISMATCH (§2.3) — a declared lock_map element's measured
    // peak falls outside its declared hz_range. P2 (delta mismatch), never P1:
    // a misaligned range is a calibration correction, not a track-broken block.
    // Artist-sovereign boundary (same as proposed_range / catalyst_check): NEVER
    // fire against range_status:'locked' elements — those are artist-confirmed
    // and frozen, so the roaster must stop proposing changes. Only estimate /
    // calibrated ranges are fair game. measured_elements is sourced from the
    // existing spectral_analysis on the Analysis record (augmented in
    // run_gap_detection below), NOT a new detection call.
    id: 'element_registry_mismatch',
    severity: 'P2',
    field: 'lock_map',
    check: (intent, metrics) => {
      const declared = intent?.lock_map || [];
      const measured = metrics?.measured_elements || [];
      if (!Array.isArray(declared) || !measured.length) return null;
      for (const el of declared) {
        if (!el || el.range_status === 'locked') continue;
        const lo = el.hz_range?.[0];
        const hi = el.hz_range?.[1];
        if (lo == null || hi == null) continue;
        const m = measured.find(x => x.element === el.element);
        if (!m || m.measured_peak_hz == null) continue;
        if (m.measured_peak_hz < lo || m.measured_peak_hz > hi) {
          return { description: `Declared "${el.element}" expects ${lo}-${hi}Hz but measured peak is ${m.measured_peak_hz}Hz — declared range misaligned to measured reality.` };
        }
      }
      return null;
    },
    fix_tag: '[element frequency correction — align declared range to measured peak]'
  }
];

function generateTestPrompt(baseStyleSpec, gapDetector, attemptNumber) {
  const base = baseStyleSpec || 'trap hip-hop';
  const modifier = attemptNumber > 1 ? ` [attempt ${attemptNumber} — increased specificity]` : '';
  return `${base} ${gapDetector.fix_tag}${modifier}`;
}

function generateArchiMessage(gap, attemptNumber) {
  return `P${gap.severity.replace('P', '')} gap detected — [${gap.field}]. ${gap.description} Test prompt engineered and queued (attempt ${attemptNumber}). Submit to Suno. Return result for validation.`;
}

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const user = await base44.auth.me();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { action, ...params } = body;

  // ACTION: run_gap_detection
  if (action === 'run_gap_detection') {
    let { analysis_id, track_name, declared_intent, metrics, commentary, session_id } = params;

    // AUTO-SCAN SUPPORT: when called with just an analysis_id (e.g. the
    // post-roast automation workflow), read the record itself for the intent,
    // metrics and commentary instead of requiring the caller to pass them.
    if (analysis_id && (declared_intent == null || metrics == null || commentary == null)) {
      try {
        const record = await base44.entities.Analysis.get(analysis_id);
        declared_intent = declared_intent ?? record?.declared_intent;
        commentary = commentary ?? record?.commentary;
        track_name = track_name ?? record?.track_name;
        // metrics merge: the record's metrics PLUS the delta block's
        // classification fields — the delta_score_negative detector gates on
        // those, and they live on delta, not metrics.
        if (metrics == null) {
          metrics = {
            ...(record?.metrics || {}),
            ...(record?.delta
              ? {
                  delta_score: record.delta.delta_score,
                  deviation_classification: record.delta.deviation_classification,
                  spectral_flags: record.delta.spectral_flags,
                  has_spectral_data: record.delta.has_spectral_data,
                }
              : {}),
          };
        }
      } catch { /* read failed — detectors skip on missing data */ }
    }

    const detectedGaps = [];

    // Augment metrics with measured_elements pulled from the Analysis record's
    // spectral scan so element_registry_mismatch can compare declared lock_map vs
    // measured peaks without a new detection call — the scan pipeline already
    // measured this. Re-measuring would duplicate work and risk a divergent
    // result. Graceful: if the read fails or there's no spectral data,
    // measured_elements stays empty and the mismatch detector finds nothing
    // to compare (returns null — no false flag).
    let enrichedMetrics = metrics || {};
    if (analysis_id && !(enrichedMetrics.measured_elements && enrichedMetrics.measured_elements.length)) {
      try {
        const analysis = await base44.entities.Analysis.get(analysis_id);
        const els = analysis?.spectral_analysis?.elements;
        if (Array.isArray(els) && els.length) {
          const measured = els
            .filter(e => e && e.element && e.measured_peak_hz != null)
            .map(e => ({ element: e.element, measured_peak_hz: e.measured_peak_hz }));
          if (measured.length) enrichedMetrics = { ...enrichedMetrics, measured_elements: measured };
        }
      } catch { /* analysis read failed — detector skips unmeasured elements */ }
    }

    for (const detector of GAP_DETECTORS) {
      const result = detector.check(declared_intent, enrichedMetrics, commentary);
      if (result) {
        const testPrompt = generateTestPrompt(declared_intent?.style_spec, detector, 1);
        const archiMessage = generateArchiMessage({ ...detector, ...result }, 1);

        // Save gap log
        const gapLog = await base44.entities.AGTLGapLog.create({
          gap_type: detector.id,
          severity: detector.severity,
          field: detector.field,
          description: result.description,
          analysis_id,
          track_name,
          declared_intent_snapshot: declared_intent,
          test_prompt: testPrompt,
          status: 'queued',
          attempt_number: 1,
          session_id: session_id || analysis_id
        });

        // Save to test queue
        await base44.entities.AGTLTestQueue.create({
          gap_log_id: gapLog.id,
          track_name,
          gap_type: detector.id,
          severity: detector.severity,
          test_prompt: testPrompt,
          archi_message: archiMessage,
          status: 'pending',
          attempt_number: 1,
          session_id: session_id || analysis_id
        });

        // Update pattern registry
        const existing = await base44.entities.AGTLPatternRegistry.filter({ gap_type: detector.id });
        if (existing && existing.length > 0) {
          const p = existing[0];
          await base44.entities.AGTLPatternRegistry.update(p.id, {
            occurrence_count: (p.occurrence_count || 0) + 1,
            last_seen: new Date().toISOString(),
            sessions_contributed: [...(p.sessions_contributed || []), session_id || analysis_id]
          });
        } else {
          await base44.entities.AGTLPatternRegistry.create({
            gap_type: detector.id,
            severity: detector.severity,
            occurrence_count: 1,
            closed_count: 0,
            persists_count: 0,
            is_suno_ceiling: false,
            last_seen: new Date().toISOString(),
            sessions_contributed: [session_id || analysis_id]
          });
        }

        detectedGaps.push({
          gap_type: detector.id,
          severity: detector.severity,
          field: detector.field,
          description: result.description,
          test_prompt: testPrompt,
          archi_message: archiMessage,
          gap_log_id: gapLog.id
        });
      }
    }

    return Response.json({ gaps: detectedGaps, count: detectedGaps.length });
  }

  // ACTION: validate_gap
  if (action === 'validate_gap') {
    const { gap_log_id, test_queue_id, before_score, after_score, submitted_url } = params;

    const improvement = after_score - before_score;
    let validation_result;
    if (improvement >= 2) validation_result = 'CLOSED';
    else if (improvement >= 0.5) validation_result = 'PARTIAL';
    else validation_result = 'PERSISTS';

    const gapLog = await base44.entities.AGTLGapLog.filter({ id: gap_log_id });
    const gap = gapLog && gapLog[0];

    let responseMessage = '';
    let nextTestPrompt = null;

    if (validation_result === 'CLOSED') {
      await base44.entities.AGTLGapLog.update(gap_log_id, {
        status: 'closed',
        after_score,
        fix_tag: gap?.test_prompt
      });
      await base44.entities.AGTLTestQueue.update(test_queue_id, {
        status: 'validated',
        validation_result: 'CLOSED'
      });
      // Update pattern registry
      const existing = await base44.entities.AGTLPatternRegistry.filter({ gap_type: gap?.gap_type });
      if (existing && existing[0]) {
        await base44.entities.AGTLPatternRegistry.update(existing[0].id, {
          closed_count: (existing[0].closed_count || 0) + 1,
          top_fix_tag: gap?.test_prompt
        });
      }
      responseMessage = `Gap [${gap?.field}] CLOSED. Fix tag confirmed. Amendment proposal ready for ratification.`;

    } else if (validation_result === 'PARTIAL') {
      const attempt = (gap?.attempt_number || 1) + 1;
      if (attempt <= 3) {
        const detector = GAP_DETECTORS.find(d => d.id === gap?.gap_type);
        nextTestPrompt = detector ? generateTestPrompt(gap?.declared_intent_snapshot?.style_spec, detector, attempt) : null;
        await base44.entities.AGTLGapLog.update(gap_log_id, { attempt_number: attempt, status: 'partial', after_score });

        if (nextTestPrompt && test_queue_id) {
          await base44.entities.AGTLTestQueue.update(test_queue_id, {
            status: 'submitted',
            validation_result: 'PARTIAL',
            submitted_url,
            test_prompt: nextTestPrompt,
            attempt_number: attempt,
            archi_message: `Partial improvement detected on [${gap?.field}]. Attempt ${attempt} of 3 queued.`
          });
        }
        responseMessage = `Partial improvement detected. Attempt ${attempt} of 3 queued.`;
      } else {
        // FIX: repeated PARTIAL results past the 3-attempt cap now resolve to
        // the same suno_ceiling terminal state as PERSISTS, instead of
        // silently falling through with no entity update and an empty
        // response. Previously a gap that kept improving juuust enough to
        // read PARTIAL every time (0.5-2 point improvement) never hit the
        // ceiling check below, which only fired inside the PERSISTS branch —
        // it could loop past attempt 3, 4, 5+ indefinitely without ever
        // reaching a terminal CLOSED or SUNO_CEILING classification.
        await base44.entities.AGTLGapLog.update(gap_log_id, { status: 'suno_ceiling', after_score, attempt_number: attempt });
        if (test_queue_id) {
          await base44.entities.AGTLTestQueue.update(test_queue_id, { status: 'validated', validation_result: 'PERSISTS' });
        }
        const existingPartialCeiling = await base44.entities.AGTLPatternRegistry.filter({ gap_type: gap?.gap_type });
        if (existingPartialCeiling && existingPartialCeiling[0]) {
          await base44.entities.AGTLPatternRegistry.update(existingPartialCeiling[0].id, {
            persists_count: (existingPartialCeiling[0].persists_count || 0) + 1,
            is_suno_ceiling: true
          });
        }
        responseMessage = `Gap [${gap?.field}] stuck at PARTIAL after 3 attempts — never fully closed. Classified as Suno ceiling, same as PERSISTS. Logged.`;
      }

    } else {
      // PERSISTS after attempt 3
      const attempt = gap?.attempt_number || 1;
      if (attempt >= 3) {
        await base44.entities.AGTLGapLog.update(gap_log_id, { status: 'suno_ceiling', after_score });
        await base44.entities.AGTLTestQueue.update(test_queue_id, { status: 'validated', validation_result: 'PERSISTS' });
        const existing = await base44.entities.AGTLPatternRegistry.filter({ gap_type: gap?.gap_type });
        if (existing && existing[0]) {
          await base44.entities.AGTLPatternRegistry.update(existing[0].id, {
            persists_count: (existing[0].persists_count || 0) + 1,
            is_suno_ceiling: true
          });
        }
        responseMessage = `Gap [${gap?.field}] unresolved after 3 attempts. Classified as Suno ceiling — not architecture failure. Logged.`;
      } else {
        const newAttempt = attempt + 1;
        const detector = GAP_DETECTORS.find(d => d.id === gap?.gap_type);
        nextTestPrompt = detector ? generateTestPrompt(gap?.declared_intent_snapshot?.style_spec, detector, newAttempt) : null;
        await base44.entities.AGTLGapLog.update(gap_log_id, { attempt_number: newAttempt, status: 'partial', after_score });
        responseMessage = `Gap persists. Attempt ${newAttempt} of 3 queued.`;
      }
    }

    return Response.json({ validation_result, message: responseMessage, next_test_prompt: nextTestPrompt });
  }

  // ACTION: ratify_amendment
  if (action === 'ratify_amendment') {
    const { gap_log_id, amendment_description, evidence, contributing_scan_ids, gap_type, fix_tag } = params;

    // Get current version
    const versions = await base44.entities.AGTLProtocolVersion.list('-version_number', 1);
    const currentVersionNum = versions && versions[0] ? (versions[0].version_number || 1) : 1;
    const newVersionNum = currentVersionNum + 0.1;
    const newVersionStr = `R'kZ v${newVersionNum.toFixed(1)}`;

    // Mark old version not current
    if (versions && versions[0]) {
      await base44.entities.AGTLProtocolVersion.update(versions[0].id, { is_current: false });
    }

    // Create new version
    const newVersion = await base44.entities.AGTLProtocolVersion.create({
      version: newVersionStr,
      version_number: newVersionNum,
      amendment_description,
      evidence,
      contributing_scan_ids: contributing_scan_ids || [],
      gap_type_resolved: gap_type,
      fix_tag_added: fix_tag,
      ratified_at: new Date().toISOString(),
      ratified_by: user.full_name || user.email,
      is_current: true
    });

    // Mark gap log as ratified
    if (gap_log_id) {
      await base44.entities.AGTLGapLog.update(gap_log_id, { ratified: true });
    }

    return Response.json({ success: true, new_version: newVersionStr, version_id: newVersion.id });
  }

  // ACTION: generate_pattern_report
  if (action === 'generate_pattern_report') {
    const patterns = await base44.entities.AGTLPatternRegistry.list('-occurrence_count', 20);
    const gapLogs = await base44.entities.AGTLGapLog.list('-created_date', 50);
    const versions = await base44.entities.AGTLProtocolVersion.list('-version_number', 5);
    const currentVersion = versions && versions.find(v => v.is_current);

    const topGaps = (patterns || []).slice(0, 3);
    const topFixes = (patterns || []).filter(p => p.top_fix_tag && p.closed_count > 0).slice(0, 3);
    const sunoCeilings = (patterns || []).filter(p => p.is_suno_ceiling).slice(0, 3);

    // Emotional stage distribution
    const stageDist = {};
    (gapLogs || []).forEach(g => {
      const stage = g.declared_intent_snapshot?.stage;
      if (stage !== undefined) {
        stageDist[stage] = (stageDist[stage] || 0) + 1;
      }
    });

    return Response.json({
      pattern_report: {
        generated_at: new Date().toISOString(),
        current_protocol: currentVersion?.version || "R'kZ v1.0",
        top_recurring_gaps: topGaps.map(p => ({ gap_type: p.gap_type, count: p.occurrence_count, severity: p.severity })),
        top_confirmed_fixes: topFixes.map(p => ({ gap_type: p.gap_type, fix_tag: p.top_fix_tag, closed_count: p.closed_count })),
        suno_ceilings: sunoCeilings.map(p => ({ gap_type: p.gap_type, attempts: p.persists_count * 3 })),
        emotional_stage_distribution: stageDist,
        total_scans: gapLogs?.length || 0,
        protocol_versions: versions?.length || 0
      }
    });
  }

  // ACTION: score_remix
  if (action === 'score_remix') {
    const { parent_analysis_id, remix_analysis_data, remix_config, session_id } = params;

    // Fetch parent analysis
    const parentList = await base44.asServiceRole.entities.Analysis.filter({ id: parent_analysis_id });
    const parent = parentList && parentList[0];
    if (!parent) return Response.json({ error: 'Parent analysis not found' }, { status: 404 });

    const pm = parent.metrics || {};
    const rm = remix_analysis_data?.metrics || {};

    // Compute field deltas (remix - parent, normalized)
    const norm = v => (v == null ? 0 : v > 1 ? v / 10 : v);
    const fieldDeltas = {
      bpm_delta: (rm.detected_bpm || 0) - (pm.detected_bpm || 0),
      energy_level_delta: parseFloat(((norm(rm.energy_level) - norm(pm.energy_level)) * 10).toFixed(2)),
      vocal_presence_delta: parseFloat(((norm(rm.valence) - norm(pm.valence)) * 10).toFixed(2)),
      rhythmic_pocket_delta: parseFloat(((norm(rm.danceability) - norm(pm.danceability)) * 10).toFixed(2)),
      freq_health_delta: parseFloat(((norm(rm.loudness) - norm(pm.loudness)) * 10).toFixed(2)),
      commercial_grit_delta: parseFloat(((norm(rm.delta_score) - norm(pm.delta_score)) * 10).toFixed(2)),
    };

    // Determine improved / regressed fields
    const improved = Object.entries(fieldDeltas).filter(([, v]) => v > 0.5).map(([k]) => k.replace('_delta', '').replace(/_/g, ' '));
    const regressed = Object.entries(fieldDeltas).filter(([, v]) => v < -0.5).map(([k]) => k.replace('_delta', '').replace(/_/g, ' '));

    // Net delta movement 0-100
    const positiveSum = Object.values(fieldDeltas).filter(v => v > 0).reduce((a, b) => a + b, 0);
    const totalMagnitude = Object.values(fieldDeltas).reduce((a, b) => a + Math.abs(b), 0) || 1;
    const netDelta = Math.round((positiveSum / totalMagnitude) * 100);

    // Gap validation
    let gapResult = 'PERSISTS';
    const targetGapId = remix_config?.targetGapId;
    let targetGapLog = null;
    if (targetGapId) {
      const gapList = await base44.entities.AGTLGapLog.filter({ id: targetGapId });
      targetGapLog = gapList && gapList[0];
    }

    if (netDelta >= 60) {
      gapResult = 'CLOSED';
    } else if (netDelta >= 30) {
      gapResult = 'PARTIAL';
    } else if (regressed.length > improved.length && netDelta >= 20) {
      gapResult = 'OVERCORRECTED';
    }

    const isOvercorrected = gapResult === 'OVERCORRECTED';

    // Update gap log status if targeted
    if (targetGapLog) {
      const newStatus = gapResult === 'CLOSED' ? 'closed' : gapResult === 'PARTIAL' ? 'partial' : 'persists';
      await base44.entities.AGTLGapLog.update(targetGapLog.id, {
        status: newStatus,
        after_score: netDelta,
        attempt_number: (targetGapLog.attempt_number || 1) + 1
      });
    }

    // Build ARCHI voice
    const attemptNum = remix_config?.attemptNumber || 1;
    const parentName = parent.track_name || 'parent';
    let archiVoice = `Remix attempt ${attemptNum} scanned against parent [${parentName}]. ${improved.length} field(s) improved. ${regressed.length} field(s) regressed. Target gap [${remix_config?.targetGapType || '—'}]: ${gapResult}. Net delta movement: ${netDelta}/100 toward declared intent.`;
    if (isOvercorrected) {
      archiVoice += ` Overcorrection detected on [${regressed.join(', ')}] — compensating tag recommended for attempt ${attemptNum + 1}.`;
    }

    // Build compensating tag recommendation
    let compensatingTag = null;
    if (isOvercorrected && regressed.length > 0) {
      compensatingTag = `[compensate ${regressed[0].replace(/ /g, '_')} regression — balance with neutral anchor]`;
    }

    // Log side effects to cause-effect library
    const fixTag = remix_config?.styleSpecDelta || targetGapLog?.test_prompt || 'unspecified';
    const targetGapType = remix_config?.targetGapType || targetGapLog?.gap_type || 'unknown';
    const existingCE = await base44.entities.AGTLCauseEffectLibrary.filter({ fix_tag: fixTag });

    if (existingCE && existingCE.length > 0) {
      const ce = existingCE[0];
      const newConfirmed = [...(ce.confirmed_on || []), session_id || remix_analysis_data?.track_name];
      const newConfidence = Math.min(100, (ce.confidence_score || 0) + 10);
      const dist = ce.gap_result_distribution || {};
      dist[gapResult] = (dist[gapResult] || 0) + 1;
      const newNetAvg = Math.round(((ce.net_delta_avg || netDelta) + netDelta) / 2);
      await base44.entities.AGTLCauseEffectLibrary.update(ce.id, {
        confirmed_on: newConfirmed,
        confidence_score: newConfidence,
        gap_result_distribution: dist,
        net_delta_avg: newNetAvg,
        protocol_proposed: newConfidence >= 80,
        compensating_tag: compensatingTag || ce.compensating_tag,
        archi_summary: `Fix [${fixTag}] closes [${targetGapType}] but historically regresses [${regressed.join(', ') || 'none'}]. Net delta improvement: ${newNetAvg}/100.`
      });
    } else {
      const dist = {};
      dist[gapResult] = 1;
      await base44.entities.AGTLCauseEffectLibrary.create({
        fix_tag: fixTag,
        target_gap_type: targetGapType,
        positive_side_effects: improved,
        negative_side_effects: regressed,
        confidence_score: 10,
        first_observed_track_id: parent_analysis_id,
        first_observed_date: new Date().toISOString(),
        confirmed_on: [session_id || remix_analysis_data?.track_name],
        gap_result_distribution: dist,
        net_delta_avg: netDelta,
        protocol_proposed: false,
        protocol_ratified: false,
        compensating_tag: compensatingTag,
        archi_summary: `Fix [${fixTag}] applied to target [${targetGapType}]. First observation. Net delta: ${netDelta}/100.`
      });
    }

    // Pattern report trigger (every 3 remix scans on same parent)
    const remixHistory = await base44.entities.Analysis.filter({ original_analysis_id: parent_analysis_id });
    const triggerPatternReport = remixHistory && remixHistory.length % 3 === 0;

    return Response.json({
      gap_result: gapResult,
      is_overcorrected: isOvercorrected,
      field_deltas: fieldDeltas,
      side_effects_positive: improved,
      side_effects_negative: regressed,
      net_delta_movement: netDelta,
      target_gap: remix_config?.targetGapType,
      fix_applied: fixTag,
      archi_voice: archiVoice,
      compensating_tag: compensatingTag,
      trigger_pattern_report: triggerPatternReport
    });
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 });
});