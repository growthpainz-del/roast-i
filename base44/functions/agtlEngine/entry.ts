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
    id: 'delta_score_negative',
    severity: 'P1',
    field: 'delta_score',
    check: (intent, metrics) => {
      if (metrics?.delta_score !== undefined && metrics.delta_score < 0) {
        return { description: `Delta score is negative (${metrics.delta_score}). Must be floored at 0 — flag for review.` };
      }
      return null;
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
    const { analysis_id, track_name, declared_intent, metrics, commentary, session_id } = params;

    const detectedGaps = [];

    for (const detector of GAP_DETECTORS) {
      const result = detector.check(declared_intent, metrics, commentary);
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

  return Response.json({ error: 'Unknown action' }, { status: 400 });
});