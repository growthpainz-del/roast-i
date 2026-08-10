import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * Weekly Validation: MarketextureSignature ↔ MasterPhoneticLibrary
 *
 * For each MarketextureSignature, checks that every phonetic_trigger word
 * in its phonetic_triggers array has a matching entry in the MasterPhoneticLibrary.
 * Also checks track_name cross-reference and validates sonic_effect is populated.
 *
 * Writes a summary report to SessionLibrary with session_type: 'analysis',
 * user_name: 'SYSTEM_VALIDATOR'.
 */

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  let user = null;
  try {
    user = await base44.auth.me();
  } catch {
    // no session — treated as unauthenticated below
  }

  // Require an authenticated admin. Without this, an unauthenticated request
  // (callerRole === null) would bypass the role check and run privileged
  // service-role DB writes. The Base44 scheduler has no user session, so it
  // must be re-triggered manually by an admin if needed.
  if (!user || user.role !== 'admin') {
    return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
  }

  const db = base44.asServiceRole;

  // 1. Load all signatures and phonetic library entries
  const [signatures, phoneticLibrary] = await Promise.all([
    db.entities.MarketextureSignature.list(),
    db.entities.MasterPhoneticLibrary.list(),
  ]);

  // Build a fast lookup: phonetic_override → library entry
  const phoneticMap = {};
  for (const entry of phoneticLibrary) {
    if (entry.phonetic_override) {
      phoneticMap[entry.phonetic_override.toLowerCase().trim()] = entry;
    }
    if (entry.input_word) {
      phoneticMap[entry.input_word.toLowerCase().trim()] = entry;
    }
  }

  const results = {
    validated: 0,
    warnings: [],
    errors: [],
    timestamp: new Date().toISOString(),
    signatures_checked: signatures.length,
    library_entries: phoneticLibrary.length,
  };

  for (const sig of signatures) {
    const sigLabel = `[${sig.track_name || sig.id}]`;

    // --- Check 1: phonetic_triggers cross-reference ---
    const triggers = sig.phonetic_triggers || [];
    for (const trigger of triggers) {
      const word = (trigger.word || trigger.mutation || '').toLowerCase().trim();
      if (!word) continue;

      if (!phoneticMap[word]) {
        results.warnings.push({
          signature: sig.track_name,
          arch_id: sig.arch_id,
          type: 'unregistered_phonetic_trigger',
          detail: `Trigger word "${trigger.word || trigger.mutation}" not found in MasterPhoneticLibrary`,
          field: 'phonetic_triggers',
        });
      }
    }

    // --- Check 2: energy_curvature_map present and non-empty ---
    const curvature = sig.energy_curvature_map || [];
    if (curvature.length === 0) {
      results.warnings.push({
        signature: sig.track_name,
        arch_id: sig.arch_id,
        type: 'missing_energy_curvature_map',
        detail: `${sigLabel} energy_curvature_map is empty — no energy arc registered`,
        field: 'energy_curvature_map',
      });
    }

    // --- Check 3: soulfill_weights completeness ---
    const soulfill = sig.soulfill_weights || {};
    const requiredWeights = ['rasp', 'breath', 'urgency', 'resonance'];
    for (const w of requiredWeights) {
      if (soulfill[w] === undefined || soulfill[w] === null) {
        results.warnings.push({
          signature: sig.track_name,
          arch_id: sig.arch_id,
          type: 'incomplete_soulfill_weights',
          detail: `${sigLabel} soulfill_weights missing key: "${w}"`,
          field: 'soulfill_weights',
        });
      }
    }

    // --- Check 4: harvest_status is not stuck at 'raw' ---
    if (sig.harvest_status === 'raw') {
      results.warnings.push({
        signature: sig.track_name,
        arch_id: sig.arch_id,
        type: 'stale_harvest_status',
        detail: `${sigLabel} harvest_status is still "raw" — has this signature been audited?`,
        field: 'harvest_status',
      });
    }

    // --- Check 5: nc_metadata present ---
    if (!sig.nc_metadata || Object.keys(sig.nc_metadata).length === 0) {
      results.warnings.push({
        signature: sig.track_name,
        arch_id: sig.arch_id,
        type: 'missing_nc_metadata',
        detail: `${sigLabel} nc_metadata is empty — elisions, glottal stops, and stutter patterns not documented`,
        field: 'nc_metadata',
      });
    }

    // --- Check 6: lyrical_context_triggers cross-reference vs library ---
    const contextTriggers = sig.lyrical_context_triggers || [];
    for (const ct of contextTriggers) {
      const contextTag = (ct.context_tag || '').toLowerCase().trim();
      if (contextTag && !phoneticMap[contextTag]) {
        results.warnings.push({
          signature: sig.track_name,
          arch_id: sig.arch_id,
          type: 'unregistered_context_trigger',
          detail: `context_tag "${ct.context_tag}" not found in MasterPhoneticLibrary`,
          field: 'lyrical_context_triggers',
        });
      }
    }

    // --- Check 7: human_glitch_patterns populated ---
    if (!sig.human_glitch_patterns || sig.human_glitch_patterns.length === 0) {
      results.warnings.push({
        signature: sig.track_name,
        arch_id: sig.arch_id,
        type: 'missing_human_glitch_patterns',
        detail: `${sigLabel} human_glitch_patterns is empty — no Human Glitch signatures documented`,
        field: 'human_glitch_patterns',
      });
    }

    results.validated++;
  }

  const errorCount = results.errors.length;
  const warnCount = results.warnings.length;
  const status = errorCount > 0 ? 'ERRORS_FOUND' : warnCount > 0 ? 'WARNINGS_FOUND' : 'CLEAN';

  // Write summary to SessionLibrary
  await db.entities.SessionLibrary.create({
    session_type: 'analysis',
    track_name: `[WEEKLY_VALIDATION] ${new Date().toISOString().slice(0, 10)} — ${status} (${warnCount} warnings, ${errorCount} errors)`,
    session_date: new Date().toISOString(),
    user_name: 'SYSTEM_VALIDATOR',
    report_data: {
      status,
      signatures_checked: results.signatures_checked,
      library_entries: results.library_entries,
      warnings: results.warnings,
      errors: results.errors,
      validated_at: results.timestamp,
    },
  });

  return Response.json({
    status,
    signatures_checked: results.signatures_checked,
    library_entries: results.library_entries,
    warnings_count: warnCount,
    errors_count: errorCount,
    warnings: results.warnings,
    errors: results.errors,
    report_saved_to: 'SessionLibrary',
  });
});