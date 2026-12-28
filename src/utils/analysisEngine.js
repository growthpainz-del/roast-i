// Shared analysis engine — extracted from Home.jsx so both single-track and bulk flows
// use identical intent-context building, LLM schema, normalization, and save logic.
// Behavior is identical to the original Home.jsx implementations.

import { base44 } from '@/api/base44Client';
import { FREQ_ZONES, PROMPT_WORDS } from '@/components/freq/freqData';
import { getLockMapForIntent, buildLockMapPrompt } from '@/utils/freqLockMap';
import { elementMatches } from '@/utils/spectralCollisionAnalysis';
import { buildDeliveryPrediction } from '@/lib/deliveryPrediction';
import { buildTimingAudit, buildTimingAuditContextBlock } from '@/lib/timingAudit';
import { verifyLockMapProvenance } from '@/lib/lockMapProvenance';
import { buildCaptions, toSRT } from '@/lib/captionsExport';

// Normalize a value to 0-1 range regardless of whether LLM returned 0-1 or 0-10
export function norm01(v) {
  if (v == null) return 0.5;
  return v > 1 ? Math.min(v / 10, 1) : v;
}

// Detect phonetic respelling in lyrics so phonetic_protect auto-activates even
// when the import flow didn't explicitly set phonetic_system. Looks for the
// distinctive markers of phonetic notation: multi-apostrophe tokens
// (Ghost'Ov'good), apostrophe-to-capital joins (t'Ov), and hyphenated syllable
// chains (inn-ten-shunz). These are extremely rare in standard English lyrics.
export function detectPhoneticRespelling(lyrics) {
  if (!lyrics || typeof lyrics !== 'string') return false;
  const multiApos = (lyrics.match(/\w+'\w+'\w+/g) || []).length;
  const aposCapJoin = (lyrics.match(/[a-zA-Z]'[A-Z]/g) || []).length;
  const syllableChains = (lyrics.match(/\w+(?:-\w+){2,}/g) || []).length;
  return (multiApos + aposCapJoin + syllableChains) >= 1;
}

// Role Boundaries Addendum text — injected into every LLM prompt so the Roaster
// respects the v2 role boundary spec: vibe commentary is free, but deviation_classification
// pins to MEASURED DELTAS ONLY; phonetics are out of scope; artist has final classification ruling.
export function buildRoleBoundaryAddendum() {
  return `
ROLE BOUNDARY ADDENDUM (Roaster v2 — Role Boundaries):
ROASTER ROLE: Your voice is funny satire — free rein on vibe commentary, colorful editorial, roast-tone jabs. Go wild on the vibe.
BUT your authority on the measurable is absolute: frequencies, lock-map compliance, energy levels, BPM detection, loudness, lyric-to-grid timing. Verdicts and INTENTIONAL/UNINTENTIONAL classification pin to MEASURED DELTAS ONLY.
- Editorial/vibe commentary can NEVER flip deviation_classification — it is flavor text only. A funny roast about the vibe does NOT change the classification. Only measured delta evidence (BPM drift, frequency miss, energy mismatch, lock-map violation) can set UNINTENTIONAL.
- PHONETICS ARE OUT OF SCOPE — you do not judge, gloss, correct, or score phonetic respellings. You just don't get it. If a commentary item touches phonetic delivery (slurs, holds, terminal consonants, vowel stretches, respelling integrity, homophone intent), set phonetic_handoff: true on that item and prepend [PHONETIC_HANDOFF] to the message. The Phonetic Super Agent rules on it — not you.
- phonetic_integrity is READ-ONLY — never set or populate it. It comes from the Phonetic Super Agent, not the Roaster.
ARTIST ROLE: The artist has final ruling on all INTENTIONAL/UNINTENTIONAL classifications. Restraint-as-design overrides any flag. If the track is deliberately restrained, quiet, or sparse by declared intent, that is INTENTIONAL architecture — not a production failure. Never override an artist-confirmed INTENTIONAL classification with vibe commentary.
VARIANCE RULE: If you are unsure whether a delta reflects a real production issue or a mood swing in your own scoring, set deviation_classification to UNCLEAR rather than guessing. Two passes on the same render that diverge by more than 1.0 delta score with stable hard numbers will be flagged MOODY — the earlier artist-ruled pass stands.`;
}

// v2.0 DELTA-AWARE analysis JSON schema — enforced on every InvokeLLM call
export function buildV2Schema() {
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
            type: { type: "string", enum: ["analysis","roast","praise","technical","vibe_check"] },
            against_declared_intent: { type: "boolean" },
            flag_type: { type: "string", enum: ["production_issue","delta_mismatch","intentional","praise"] },
            phonetic_handoff: { type: "boolean", description: "True when this commentary item touches phonetic delivery and is deferred to the Phonetic Super Agent" }
          },
          required: ["timestamp","message","type","against_declared_intent","flag_type"]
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
        required: ["detected_bpm","energy_level","danceability","valence","loudness","delta_score"]
      },
      detection: {
        type: "object",
        properties: {
          detection_confidence: { type: "string", enum: ["high","medium","low","unconventional_architecture"] },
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
          deviation_classification: { type: "string", enum: ["INTENTIONAL","UNINTENTIONAL","UNCLEAR"] },
          delta_score: { type: "number" },
          delta_note: { type: "string" },
          SPECTRAL_ANCHOR_ACTIVE: { type: "boolean" },
          phonetic_protect: { type: "boolean" },
          spectral_flags: { type: "number", description: "Count of spectral/frequency flags raised against the declared lock map (0 = clean)" },
          moody: { type: "boolean", description: "True when delta score diverges >1.0 from a prior pass on the same render with stable hard numbers" },
          variance_flag: { type: "string", enum: ["STABLE","MOODY","PENDING"], description: "Variance detection flag from prior-pass comparison" }
        },
        required: ["delta_score","deviation_classification","delta_note"]
      },
      overall_verdict: { type: "string" },
      remix_prompt: { type: "string" },
      remix_exclude: { type: "string" }
    },
    required: ["commentary","metrics","detection","delta","overall_verdict","remix_prompt","remix_exclude"]
  };
}

// Build a compact frequency zone reference block for the LLM prompt.
// Feeds the 7 spectral zones + prompt-word conflict map so the LLM evaluates
// renders against actual Hz targets instead of generic frequency vibes.
function buildFrequencyReference() {
  const zones = FREQ_ZONES.map(z =>
    `${z.range} ${z.name.toUpperCase()}: prompt=[${z.prompt}] avoid=[${z.avoid}]`
  ).join('\n');
  const words = PROMPT_WORDS.map(p =>
    `"${p.word}" → ${p.target} (conflicts: ${p.avoid})`
  ).join('\n');
  return `
FREQUENCY ZONE REFERENCE (use for spectral evaluation):
${zones}

PROMPT WORD → FREQUENCY MAP (conflict detection):
${words}

FREQUENCY EVALUATION RULES:
- Identify which frequency zones are present/absent vs declared intent.
- Flag frequency collisions (muddy low-mids, harsh presence) ONLY if they conflict with declared style.
- Cross-check prompt words in declared style_spec against the conflict map — if a word and its avoid-pair both appear, flag as [FREQ_CONFLICT].
- Use zone-specific language in commentary (e.g. "sub weight absent at 20-60Hz", "vocal intimacy missing at 2-5kHz").`;
}

// Build the declared-intent context string injected into the LLM prompt.
// coldStopFailures is passed explicitly (was a closure var in Home).
export function buildIntentContext(intent, trackName, coldStopFailures = 0, arrangementVerdict = '', timingAudit = null) {
  if (!intent) return '';
  // Step 2: first-class evaluation modifier flags
  // (declared spectral_anchor pruned — computed SPECTRAL_ANCHOR_ACTIVE from
  // lock_map length / SpecNo source drives burial/anchor gating downstream)
  const phoneticProtect = intent.phonetic_protect ?? !!intent.phonetic_system ?? detectPhoneticRespelling(intent.lyrics);
  const textureTags = Array.isArray(intent.texture_tags) ? intent.texture_tags : (intent.texture_tags ? String(intent.texture_tags).split(',').map(s => s.trim()).filter(Boolean) : []);
  // Step 3: track-specific frequency lock map (from freqData TRACK_MAPS or intent)
  const frequencyLockMap = getLockMapForIntent(intent, trackName);
  const hasMuddyAnchor = intent.style_spec?.includes('💩') || intent.arrangement_intent?.toLowerCase().includes('muddy shimmer') || intent.arrangement_intent?.toLowerCase().includes('analog grit');
  const stage = intent.emotional_stage;
  const hasStage = stage !== null && stage !== undefined;
  const isLowStage = hasStage && stage <= 1;
  const isHighStage = hasStage && stage >= 3;
  const manicOverride = isLowStage && intent.phonetic_system;
  const coldStopBoost = coldStopFailures >= 3;

  const stageScoring = hasStage ? `
STAGE-WEIGHTED SCORING (Stage ${stage}):
${isLowStage ? `- Stage ${stage} track: SUPPRESS euphoric energy curve expectations. Low energy = intentional architecture, NOT a production failure.
- Score against survival/tension/dread baselines.
- Do NOT flag absence of euphoria. Flag only if structural breakdown contradicts declared emotional target.` : ''}
${isHighStage ? `- Stage ${stage} track: Score against DOMINANCE and PRECISION baselines.
- Flag anything that breaks cold authority or kinetic mastery intention.
- Energy expectations: HIGH. Execution must be surgical.` : ''}
${stage === 2 ? `- Stage 2 track: Score against ENDURANCE and RESOLVE baselines. Quiet intensity is intentional.` : ''}
- Any mismatch between detected energy profile and declared stage = flag_type: delta_mismatch, NOT production_issue.` : '';

  const manicCtx = manicOverride ? `
MANIC_OVERRIDE ACTIVE (Stage ${stage} + PHONETIC_PROTECT):
- Suspend automatic Machete Rule triggers on dense lyric lines.
- DO NOT auto-flag syllable overload. Flag dense lines for HUMAN_REVIEW instead.
- Tag such commentary items as flag_type: intentional, with note [MANIC_OVERRIDE].` : '';

  // 2026-08-11: intent.emotional_arc (the declared narrative-stage progression,
  // e.g. ["Scattered/Restless", "Defiant Self-Acceptance", "Mocking Anthem",
  // "Exhausted/Overstimulated", "Feral Release", "Wry Resignation"]) was never
  // surfaced to the roast prompt at all — only the separate numeric
  // emotional_stage field (0-3) reached the LLM via stageScoring above. Every
  // track's declared arc was stored and never read by a single roast. Added as
  // its own context block with an explicit directive to actually engage with it
  // per-section, not just avoid contradicting it.
  const emotionalArc = Array.isArray(intent.emotional_arc) ? intent.emotional_arc.filter(Boolean) : [];
  const emotionalArcCtx = emotionalArc.length ? `
DECLARED EMOTIONAL ARC (${emotionalArc.length} stages, in order): ${emotionalArc.map((s, i) => `${i + 1}. ${s}`).join(' → ')}
- This is the artist's intended emotional trajectory across the song's sections, not a mood tag. You MUST comment on where the actual delivery lands against this arc — cite which stage a specific section (verse/chorus/bridge/breakdown/outro) is hitting, and flag it if a section's energy or delivery doesn't move where the arc says it should at that point in the song. A generic "the energy shifts throughout" does not satisfy this — name the stage and the section.
- Do not treat arc mismatch as a production_issue by default — deviation_is_intentional on the declared intent governs that the same way it does for any other declared/measured gap. Report the mismatch as delta_mismatch and let intent/measured rules above decide intentional vs unintentional.` : '';

  // Step 2: phonetic protect evaluation modifier (declared spectral_anchor +
  // anti_dynamics_bias_override branches pruned — neither was ever collected;
  // computed SPECTRAL_ANCHOR_ACTIVE drives the anchor downstream)
  const phoneticProtectCtx = phoneticProtect ? `
PHONETIC_PROTECT ACTIVE:
- SUPPRESS any commentary flagging phonetic spelling, apostrophe slurring, intentional misspellings, or mid-word capitalization as errors.
- These are performance notation, not typos. Any detection of phonetic spelling = flag_type: intentional, NOT production_issue.` : '';

  // ROASTER CORRECTIONS (generalization layer): artist-ratified standing rules,
  // fetched fresh and attached onto intent._roaster_corrections by the caller
  // (see src/lib/roasterCorrections.js), same pattern as every other _-prefixed
  // precomputed field this function reads. Distinct from sanctioned_collisions,
  // which only exempts a flag on the one track it was ruled on.
  const roasterCorrectionsCtx = buildRoasterCorrectionsBlock(intent._roaster_corrections);

  return `
DECLARED INTENT (v2.0 — score against this FIRST):
- Track: ${intent.track_name || trackName}
- Genre: ${intent.genre}${intent.subgenre ? ' / ' + intent.subgenre : ''}
- BPM: ${intent.bpm || 'not declared'}
- Feel: ${intent.feel}
- Emotional Target: ${intent.emotional_target || 'not declared'}${hasStage ? ` [STAGE ${stage}]` : ''}
- Vocal Style: ${intent.vocal_style || 'not declared'}
- Flavor: ${Array.isArray(intent.flavor_tags) && intent.flavor_tags.length ? intent.flavor_tags.join(', ') : 'not declared'}${intent.flavor_free_text ? ` — ${intent.flavor_free_text}` : ''}
${textureTags.length ? `- Texture Tags: ${textureTags.join(', ')}\n- TEXTURE DIRECTIVE: These are declared sonic textures. Do NOT flag them as production issues. Bone-dry vocals, no reverb, gated percussion, etc. are intentional architecture.` : ''}
- Phonetic System: ${intent.phonetic_system ? 'YES' : 'NO'}${phoneticProtect ? ' — [PHONETIC_PROTECT] active' : ''}
- Arrangement Intent: ${intent.arrangement_intent || 'not declared'}
- Arrangement Structure: ${Array.isArray(intent.arrangement_structure) && intent.arrangement_structure.length ? intent.arrangement_structure.map(s => `${s.ordinal}.${s.name || '?'}(${s.energy || '?'})${(s.gap_slots || []).length ? ` gaps:${(s.gap_slots || []).map(g => g.fill_element).join('+')}` : ''}`).join(' | ') : 'not declared'}${Array.isArray(intent.arrangement_structure) && intent.arrangement_structure.length ? '\n- ARRANGEMENT DIRECTIVE: The section timeline above is a checkable declaration. Section energy character and gap-slot fills are verified deterministically (see the ARRANGEMENT VERIFIER block below when measured data exists). Score section behavior against the declared energy character; flag a section that does not do what it was declared to do as production_issue.' : ''}
${arrangementVerdict ? arrangementVerdict + '\n' : ''}- Ending Type: ${intent.ending_type}${intent.ending_type === 'cold_stop' ? ' — COLD STOP DOCTRINE: verify hard cut, flag if graceful fade detected instead. NEVER praise graceful resolution.' : ''}
- Deviation Intentional: ${intent.deviation_is_intentional ? 'YES — [INTENTIONAL_ARCH]' : 'NO'}
${hasMuddyAnchor ? '- SPECTRAL_ANCHOR ACTIVE (💩): DO NOT suggest mix cleanup or polish. Flag type: intentional.' : ''}
- Style Spec: ${intent.style_spec || 'not provided'}
${stageScoring}
${manicCtx}
${emotionalArcCtx}
${phoneticProtectCtx}
${roasterCorrectionsCtx}
PERSONA VOICE — R'kZ Protocol:
Speak in stage-aware language throughout all commentary. Do NOT use generic scoring phrases.
INSTEAD use architecture-aware language. Examples:
- NOT "energy level low" → "Architecture is operating at Stage ${stage ?? '?'} threshold — ${isLowStage ? 'kinetic dread active, euphoric energy suppressed by design' : isHighStage ? 'dominance baseline active, precision is the metric' : 'endurance mode, resolve is the texture'}"
- NOT "verse is unclear" → "Lyrical grid locks into the pocket — phonetic chain holds under pressure"
- NOT "the track sounds unfinished" → "The void hasn't resolved — Stage ${stage ?? '?'} architecture holds the tension intentionally"
Keep commentary voice: technical precision + street-level clarity. No academic language. No soft disclaimers.
${buildFrequencyReference()}
${buildLockMapPrompt(frequencyLockMap)}
${timingAudit ? '\n' + buildTimingAuditContextBlock(timingAudit) + '\n' : ''}
SCORING RULES:
1. Score ALL flags as against_declared_intent: true only when they contradict the declared intent above
2. Detection divergence from declared intent = flag_type: delta_mismatch, NOT a production failure
3. Remix prompt MUST be derived from the declared style_spec above, NOT from detected genre baseline
${intent.ending_type === 'cold_stop' ? `4. Append [end] to remix_prompt output${coldStopBoost ? ' — COLD STOP ENFORCEMENT ACTIVE: triple-strength [end] signal. Hard cut doctrine enforced, 3 consecutive prior failures logged.' : ''}` : ''}
5. NEVER append internal process markers to remix_prompt — not [PHONETIC_PROTECT], [INTENTIONAL_ARCH], [SPECTRAL_ANCHOR], [MANIC_OVERRIDE], [ANTI_DYNAMICS_BIAS], [VOCAL_CONFLICT_FLAGGED], [CATALYST_*], [FREQ_CONFLICT], [TAGS_STABLE_INTENT], nor any invented [BRACKET_TAG]. Those live in their own dedicated fields. remix_prompt is PURE render content: genre tags, groove, kick/bass, vocal character, one atmosphere cue. Suno control tags like [end] are the ONLY bracket tags allowed.

SUNO PROMPT BUILDER RULES — MANDATORY for remix_prompt and remix_exclude output:

1. GENRE LEADS, ALWAYS. The remix_prompt MUST start with genre/subgenre tags from declared_intent (e.g. "trap, night trap, rnb"). Suno weights the front of the style field most heavily. NEVER lead with mood, texture, or atmosphere words — those come AFTER the genre anchor.

2. SEPARATE POSITIVE AND NEGATIVE. The remix_prompt contains ONLY positive descriptors. Negative terms (what to avoid) go EXCLUSIVELY in the remix_exclude field as a comma-separated list. NEVER write "avoid X", "no X", or "without X" inside remix_prompt. Inline negation leaks the very token it's trying to exclude.

3. MUD-RISK TERMS — downgrade or drop from positive prompt and move to remix_exclude:
   - "granular" / "glitchy granular" → downgrade to "subtle granular texture" OR drop entirely
   - Stacked reverb cues (e.g. "lush reverb tails" + "airy vocal space" together) → keep AT MOST ONE reverb/space cue
   - "muddy", "washed-out", "cluttered", "lo-fi" → move to remix_exclude, NEVER in remix_prompt

4. NO NO-OP MIX DESCRIPTORS. Drop from remix_prompt: "sleek modern mix", "professional master", "polished production", "glossy finish". These waste token weight without changing Suno output.

5. HONOR DECLARED VOCAL INTENT. Check declared_intent.vocal_style. If it says "dry" or "forward", DO NOT add "airy", "ethereal", "lush reverb" vocal cues that contradict it. Cross-check and resolve toward declared intent. If there is a genuine unresolvable conflict, note it in the verdict commentary — NEVER append a bracket tag to remix_prompt.

6. TIGHT TAG COUNT. After the genre anchor, include ONLY: groove/rhythm character, kick/bass character, vocal character (matching declared vocal_style), and at most ONE atmosphere cue. 5–9 tags total beats a long prose sentence.

REMIX_PROMPT TARGET SHAPE: "<genre>, <subgenre>, <groove/rhythm>, <kick/bass>, <vocal matching intent>, <one atmosphere cue>, [tags]"
REMIX_EXCLUDE TARGET SHAPE: "<negative term 1>, <negative term 2>, ..." (comma-separated, no "avoid" prefix)
${buildRoleBoundaryAddendum()}
`;
}

// Build the LLM analysis prompt. isSuno controls the track label.
export function buildAnalysisPrompt(trackName, intentCtx, isSuno = false) {
  const trackLabel = isSuno ? 'Suno track' : 'track';
  return `You are a legendary music producer and savage critic running a v2.0 DELTA-AWARE analysis on a ${trackLabel} called "${trackName}".
${intentCtx}
Generate DETAILED, TIMESTAMP-BASED live commentary (8-12 moments at 0s, 15s, 30s, 45s, 60s, 75s, 90s, 105s, etc.). For each commentary item, set against_declared_intent and flag_type per the scoring rules above. If a commentary item touches phonetic delivery (slurs, holds, terminal consonants, vowel stretches, respelling integrity), set phonetic_handoff: true and prepend [PHONETIC_HANDOFF] to the message. When you flag a phonetic handoff, the message MUST name the exact word(s) it refers to — format as '[PHONETIC_HANDOFF] "<word>": <observation>' (e.g. '[PHONETIC_HANDOFF] "argue": terminal consonant integrity holds through the phrase transition'). Never emit a phonetic handoff without quoting the specific word(s).

Mix types: technical analysis, savage roasts, occasional genuine praise, vibe checks. Be EXTREMELY SPECIFIC: frequencies, stereo width, compression, reverb, melodic patterns, drum programming. Your vibe commentary is free rein — but deviation_classification MUST pin to measured deltas only, never to editorial flavor.

Generate a v2.0 verdict that separates real production flags (against_declared_intent: true) from delta mismatches. Format:
"[X] production flags against declared intent. [Y] detection mismatches against genre baseline — intentional by design. Delta score: [Z] — [deviation label]."

For the remix_prompt: use the declared style_spec as PRIMARY source. Append architecture tags as instructed.

Generate detection confidence. Trigger unconventional_architecture if BPM diverges >10, genre diverges, or conflicting classifiers detected.`;
}

// FRESH DB READ — safety net for sanctioned_collisions at roast time.
//
// DURABLE FIX: handleCanonicalLock now migrates sanctions forward onto each
// new is_current record at write time (migrate-at-write). This union-at-read
// is the bridge for records created before that fix shipped, and a safety net
// for any future edge where migration is skipped. Once all records are backfilled,
// the is_current record alone carries the full sanction set.
//
// N-COPIES CONTEXT: a track may have many DeclaredIntent records (one per
// canonical lock). The is_current record is the newest. If migration ran, it
// already carries prior sanctions. This union reads ALL records as a backstop.
//
// PROVENANCE STAMP: stamps intent_source, sanction_count, and sanction_source_ids
// onto the returned intent so every embedded declared_intent on an Analysis
// record self-documents where its sanctions came from. This is the diagnostic
// layer — without it, a failed roast produces an undiagnosable record.
export async function refreshSanctionsFromDB(intent, trackName) {
  const sessionSanctionCount = Array.isArray(intent?.sanctioned_collisions) ? intent.sanctioned_collisions.length : 0;
  if (!trackName) return { ...intent, intent_source: 'no_track_name', sanction_count: sessionSanctionCount };
  try {
    // TRACK-NAME RESOLUTION: Analysis records use hyphenated render filenames
    // (ghosts-of-good-intent-1) while DeclaredIntent records use underscored
    // wizard names (ghost_of_good_intent_rustic_hybrid). An exact-match query
    // on the analysis-side name finds the wrong cluster (0 sanctions) while the
    // real sanctions sit under the swapped variant. Query all name variants
    // and union — names have caused the N-copies bug AND this.
    const nameVariants = [...new Set([
      trackName,
      trackName.replace(/-/g, '_'),
      trackName.replace(/_/g, '-'),
      intent?.track_name,  // the intent object carries the wizard-side name
                            // (ghost_of_good_intent_rustic_hybrid) which differs
                            // from the render filename (ghosts-of-good-intent-1).
                            // Without this, the query misses the real sanctions.
    ].filter(Boolean))];
    let allRecords = [];
    const seenIds = new Set();
    for (const variant of nameVariants) {
      const records = await base44.entities.DeclaredIntent.filter(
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
    // Union sanctioned_collisions across ALL records for this track.
    // Dedup by collision_type + element + zone signature.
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
    // Pull status/audit_summary from the most recent sanctioned record, or is_current.
    const currentRec = allRecords.find(r => r.is_current) || allRecords[0];
    const sanctionedRec = allRecords.find(r => Array.isArray(r.sanctioned_collisions) && r.sanctioned_collisions.length > 0);
    const metaRec = sanctionedRec || currentRec;
    // LOCK-MAP PROVENANCE BACKFILL: session intents reach the roast through
    // field whitelists (Home buildIntentFromDb, IntentGate handleConfirm) that
    // historically dropped lock_map_provenance — so verifyLockMapProvenance
    // fell through to 'no_provenance_stamp' (expected_fingerprint null) even
    // when the DeclaredIntent record carries a valid spec_fingerprint. This
    // DB read is the choke point both roast handlers pass through right
    // before normalizeResult, so the stamp is backfilled here: prefer the
    // intent's own record, then is_current, then any record with a stamp.
    // Never fabricated — no stamp anywhere means the check stays unverified.
    const provenanceRec =
      allRecords.find(r => r.id === intent?._intent_id && r?.lock_map_provenance?.spec_fingerprint) ||
      allRecords.find(r => r.is_current && r?.lock_map_provenance?.spec_fingerprint) ||
      allRecords.find(r => r?.lock_map_provenance?.spec_fingerprint) ||
      null;
    return {
      ...intent,
      lock_map_provenance: intent?.lock_map_provenance?.spec_fingerprint
        ? intent.lock_map_provenance
        : (provenanceRec?.lock_map_provenance || intent?.lock_map_provenance || null),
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
    console.error('[refreshSanctionsFromDB] DB read failed, using session intent:', err.message);
    return { ...intent, intent_source: `db_error:${err.message}`, sanction_count: sessionSanctionCount };
  }
}

// Build a spectral ground-truth context block from DSP-measured spectral data.
// Fed into the LLM prompt on re-analysis so the model scores against actual Hz
// measurements instead of estimating frequency content from the render.
export function buildSpectralGroundTruthContext(spectralAnalysis) {
  if (!spectralAnalysis || !Array.isArray(spectralAnalysis.elements) || spectralAnalysis.elements.length === 0) {
    return '';
  }
  const maxEnergy = Math.max(...spectralAnalysis.elements.map(e => typeof e.measured_energy === 'number' ? e.measured_energy : 0), 0.001);
  const lines = spectralAnalysis.elements.map(el => {
    const relPct = typeof el.measured_energy === 'number' ? Math.round((el.measured_energy / maxEnergy) * 100) : '?';
    return `- ${el.element}: declared range ${el.declared_range || 'unknown'}, measured peak ${el.measured_peak_hz ?? '?'}Hz, energy ${typeof el.measured_energy === 'number' ? el.measured_energy.toFixed(2) : '?'} (${relPct}% of track max), within_lock ${el.within_lock}.${el.note ? ` Note: ${el.note}` : ''}`;
  }).join('\n');
  const isSpecno = spectralAnalysis.source === 'specno';
  if (isSpecno) {
    return `
SPECTRAL GROUND TRUTH (SpecNo-VERIFIED — treat as FACT, not estimates):
The following spectral measurements were taken by the standalone SpecNo app. Use these as ground truth. Do NOT guess or estimate frequency content for the elements listed below — use the measured values.
MANDATORY CITATION RULE: Every commentary item that references a measured spectral element MUST cite the actual measured_peak_hz and measured_energy values from the list below inline in the message text. Do NOT write "the kick is clear" — write "kick peaks at 85Hz (energy 1.00, within lock)". Vague frequency language without the measured numbers is FORBIDDEN whenever a measurement exists for that element. If you discuss kick, bass, vocals, hi-hats, reverb, or air, you MUST pull the corresponding measured_peak_hz and measured_energy from this list and state them in the commentary message.
CONSISTENCY RULE: The delta.deviation_classification and overall_verdict MUST agree. If all measured elements are within_lock: true, the deviation is INTENTIONAL by design — do NOT output UNINTENTIONAL in the same breath. A contradictory verdict (e.g. "intentional by design" + "UNINTENTIONAL" in the same record) is a failure.
Flag any element measured OUTSIDE its declared lock range (within_lock: false) as a production_issue with against_declared_intent: true. Flag any element within range but with RELATIVE energy below 15% of the track's loudest element as buried in the mix. Each element's energy is shown as both raw RMS and a relative percentage — use the RELATIVE PERCENTAGE (not raw RMS) for burial detection, because bandpass-filtered RMS is inherently low in absolute terms. NOTE: SpecNo energies are honest per-element measurements (not shared-band inflated), so the burial threshold is halved to 15%.
${lines}
`;
  }
  // DSP pre-flight — peaks NOT authoritative, no peak-dependent verdicts allowed
  return `
SPECTRAL PRE-FLIGHT (local DSP — provisional, peaks NOT authoritative):
The following spectral data was collected via fast in-pipeline DSP scan. Collision timing and rough energy distribution are available. However, per-element peak Hz values are NOT authoritative — the DSP scan collapses shared-band elements to similar peak frequencies. Do NOT cite specific peak frequencies as ground truth. Do NOT flag elements as buried or out-of-lock based on these peaks — those verdicts require standalone SpecNo verification. You MAY reference collision timing, rough energy distribution, and general spectral balance, but do not make peak-frequency verdicts.
${lines}
`;
}

// Normalize the raw LLM result into a canonical analysisData object.
// Energy threshold below which an in-lock element is flagged as buried (buried-vocal case).
export const ENERGY_THRESHOLD_LOW = 0.30;
// Trainer-priority energies are honest (per-element, not shared-band inflated), so
// elements that were never buried under the old 0.30 threshold now fall below it.
// Halve the threshold for trainer-sourced records until element-class-relative
// thresholds are implemented. See dead_ends: raising CROWD_COUNT_MUD failed, but
// this is a different axis — it's the relative-energy burial gate, not crowd count.
export const ENERGY_THRESHOLD_LOW_TRAINER = 0.15;

// Patch the verdict string so it stays consistent with the corrected delta block.
// The LLM generates "[X] production flags... Delta score: [Z]" using its own
// (possibly stale) counts. After spectral overrides or variance reconciliation
// correct the structured data, call this to sync the human-readable verdict.
export function patchVerdictString(verdict, prodFlagCount, deltaScore) {
  if (!verdict) return verdict;
  let patched = verdict;
  // Handle both "[X] production flags" and "X production flags" formats
  patched = patched.replace(/\[?(\d+)\]?\s+production\s+flags/i, `${prodFlagCount} production flags`);
  // Replace stale delta score in any common format
  patched = patched.replace(/delta\s*score:?\s*-?\d+(\.\d+)?/i, `Delta score: ${deltaScore}`);
  // Replace stale absolute "under 0.30" references with relative language
  patched = patched.replace(/under\s+0\.30/gi, 'below 30% of track max');
  return patched;
}

// Read-only sanction lookup for the [SPECTRAL] override layer. Before a DSP
// spectral flag is stamped against_declared_intent, check whether the artist
// already ruled that element intentional in declared_intent.sanctioned_collisions.
// A match resolves the flag (against_declared_intent: false, flag_type:
// 'intentional') and returns the sanction so the caller can stamp
// resolved_by_sanction with the ruling timestamp. The sanction array itself is
// never mutated — this is a lookup, not a migration. Uses the same token-based
// elementMatches the collision layer uses, so a sanction on "air" gates an air
// flag identically everywhere.
export function findSanctionForElement(declaredIntent, elementName) {
  const sanctions = Array.isArray(declaredIntent?.sanctioned_collisions) ? declaredIntent.sanctioned_collisions : [];
  if (sanctions.length === 0 || !elementName) return null;
  return sanctions.find(s => s.element && elementMatches(s.element, elementName)) || null;
}

// Apply DSP-measured spectral analysis overrides to a normalized result.
// - within_lock: false → frequency miss flag (production issue)
// - within_lock: true + measured_energy < threshold → buried-vocal flag
// - LLM frequency commentary for measured zones is suppressed (ground truth replaces guesses)
// - Sanctioned elements (declared_intent.sanctioned_collisions) resolve to
//   intentional instead of being freshly flagged against_declared_intent.
// Cross-reference declared_intent.declared_exclusions ('X opposes Y' pairs)
// against real per-element time-series from a SpecNo-verified spectral scan.
// Distinct from generic collision/burial checks above: those measure mix
// quality against genre norms; this checks a specific artist-declared rule
// ("cello and lead_vocal must never co-occur") that nothing else in this
// pipeline can verify, since arrangement_intent is prose and SpecNo's own
// collision_flags aren't threaded through this call path.
//
// Co-occurrence definition mirrors SpecNo's own detectCollisions: both
// elements at >=70% of their OWN peak energy in the same ~250ms window —
// kept consistent so a violation here means the same thing it would in
// SpecNo's UI, not a different, looser or stricter bar.
//
// Gated to isSpecno only (same partial-gate rule as burial/frequency-miss
// flags above) — local_dsp per-element timing isn't trustworthy enough to
// accuse a declared rule of being violated.
export function checkDeclaredExclusionViolations(spectralAnalysis, declaredIntent) {
  const exclusions = declaredIntent?.declared_exclusions;
  if (!Array.isArray(exclusions) || exclusions.length === 0) return [];
  if (!spectralAnalysis || spectralAnalysis.source !== 'specno') return [];
  const elements = Array.isArray(spectralAnalysis.elements) ? spectralAnalysis.elements : [];

  const byName = {};
  elements.forEach((el) => { byName[el.element] = el; });

  const violations = [];
  for (const exclusion of exclusions) {
    const pair = exclusion.elements || [];
    if (pair.length < 2) continue;
    const series = pair.map((name) => byName[name]);
    if (series.some((el) => !el || !Array.isArray(el.time_series) || el.time_series.length === 0)) continue; // can't check without both time-series

    const peaks = series.map((el) => Math.max(...el.time_series.map((w) => w.energy || 0), 0.0001));
    const occurrences = [];
    // Join on the first element's timestamps, matching the nearest window on
    // every other element (handles minor timestamp-grid drift between elements).
    for (const w0 of series[0].time_series) {
      const active = [pair[0]];
      let allActive = (w0.energy || 0) >= 0.7 * peaks[0];
      for (let i = 1; i < series.length && allActive; i++) {
        const nearest = series[i].time_series.reduce((best, w) =>
          Math.abs(w.timestamp - w0.timestamp) < Math.abs((best?.timestamp ?? Infinity) - w0.timestamp) ? w : best
        , null);
        if (!nearest || (nearest.energy || 0) < 0.7 * peaks[i]) { allActive = false; break; }
        active.push(pair[i]);
      }
      if (allActive) occurrences.push(w0.timestamp);
    }
    if (occurrences.length > 0) {
      violations.push({
        elements: pair,
        rule: exclusion.rule || null,
        count: occurrences.length,
        first_timestamp: occurrences[0],
        sample_timestamps: occurrences.slice(0, 5),
      });
    }
  }
  return violations;
}

export function applySpectralOverrides(normalized, spectralAnalysis) {
  if (!spectralAnalysis || !Array.isArray(spectralAnalysis.elements) || spectralAnalysis.elements.length === 0) {
    return normalized;
  }

  const elements = spectralAnalysis.elements;

  // PARTIAL GATE: peak-dependent logic (commentary suppression, burial flags,
  // frequency-lock miss) only runs when SpecNo-verified. DSP peaks are not
  // authoritative, so LLM commentary is not suppressed and no peak-dependent
  // flags are generated from local_dsp data.
  const isSpecno = spectralAnalysis.source === 'specno';

  // Suppress LLM frequency commentary for zones with SpecNo-verified data
  const suppressedCommentary = isSpecno ? (normalized.commentary || []).filter(c => {
    const text = ((c.message || '') + ' ' + (c.text || '')).toLowerCase();
    return !elements.some(e => {
      const elemName = (e.element || '').toLowerCase();
      return elemName.length > 2 && text.includes(elemName);
    });
  }) : (normalized.commentary || []);

  // Generate spectral delta flags from DSP measurements.
  // Energy normalization: the raw measured_energy is the absolute peak RMS of the
  // bandpass-filtered signal, which is typically 0.01–0.30 regardless of how loud
  // the element actually is in the mix (bandpass removes most signal energy).
  // To make the BURIED threshold meaningful, normalize each element's energy
  // relative to the loudest element in the track (same approach the standalone
  // Spectrogram Trainer timeline uses for its bar heights).
  const maxEnergy = Math.max(...elements.map(e => typeof e.measured_energy === 'number' ? e.measured_energy : 0), 0.001);

  // Source-aware buried threshold: trainer-priority energies are honest per-element
  // measurements (not shared-band inflated), so the 0.30 threshold calibrated against
  // old inflated numbers produces false buried flags. Halve it for trainer records.
  const buriedThreshold = spectralAnalysis.source === 'specno'
    ? ENERGY_THRESHOLD_LOW_TRAINER
    : ENERGY_THRESHOLD_LOW;

  // TEXTURE DIRECTIVE AWARENESS — the DSP override layer must agree with the LLM
  // narrative layer on declared textures. If a spectral element matches a declared
  // texture_tag (e.g. "vocals" ↔ "bone-dry vocals", "reverb_tail" ↔ "no reverb"),
  // its burial or lock-miss is INTENTIONAL architecture, not a production_issue.
  // Without this, the [SPECTRAL] override contradicts the LLM commentary right
  // above it on the same data point (verdict-string bug class).
  const declaredIntent = normalized.declared_intent || {};
  const exclusionViolations = checkDeclaredExclusionViolations(spectralAnalysis, declaredIntent);
  const textureTags = Array.isArray(declaredIntent.texture_tags)
    ? declaredIntent.texture_tags.map(t => String(t).toLowerCase())
    : (declaredIntent.texture_tags ? String(declaredIntent.texture_tags).split(',').map(s => s.trim().toLowerCase()).filter(Boolean) : []);

  const elementMatchesTexture = (el) => {
    const elemName = (el.element || '').toLowerCase();
    if (!elemName || textureTags.length === 0) return false;
    const aliases = STANDARD_LOCK_MAP[elemName]?.aliases || [elemName];
    return textureTags.some(tag => aliases.some(a => tag.includes(a) || tag.includes(elemName)));
  };

  // DYNAMIC THRESHOLD — declared dynamic intent gates energy-based burial.
  // 'low_energy_allowed' means low element energy is intentional architecture
  // (ambient/sparse arrangements); the relative-energy burial flag would
  // false-positive on every quiet element. When set, low-energy elements
  // resolve to intentional (audit trail preserved, no manual override needed).
  // 'full_dynamics_expected' keeps the standard threshold. Track-wide
  // directive from declared_intent.engineering_directives — previously
  // declared, documented, collected, and never read.
  const dynamicThreshold = declaredIntent?.engineering_directives?.dynamic_threshold || null;
  const lowEnergyAllowed = dynamicThreshold === 'low_energy_allowed';

  // Peak-dependent flags only when SpecNo-verified — iterate empty array
  // when local_dsp so no burial or frequency-lock-miss flags are generated.
  const spectralFlags = [];
  for (const el of (isSpecno ? elements : [])) {
    const isDeclaredTexture = elementMatchesTexture(el);
    // SANCTION CROSS-REFERENCE — read-only lookup into
    // declared_intent.sanctioned_collisions. If the artist already ruled this
    // element intentional (e.g. "air" recess is the aesthetic of an intimate
    // ballad), the [SPECTRAL] flag is resolved by that sanction instead of being
    // freshly stamped against_declared_intent. The sanction array is never
    // mutated — this is a lookup, not a migration.
    const sanction = findSanctionForElement(declaredIntent, el.element);
    const isResolved = isDeclaredTexture || !!sanction;
    if (el.within_lock === false) {
      spectralFlags.push({
        timestamp: null,
        message: `[SPECTRAL] ${el.element} measured OUTSIDE declared lock range (${el.declared_range}). Peak: ${el.measured_peak_hz}Hz.${isDeclaredTexture ? ' [TEXTURE_DIRECTIVE] — matches declared texture tag; classified intentional.' : ''}${sanction ? ` [SANCTIONED] — artist ruled this element intentional (${sanction.ruled_at ? new Date(sanction.ruled_at).toISOString().slice(0, 10) : 'n/a'}); classified intentional.` : ''} ${el.note || ''}`.trim(),
        flag_type: isResolved ? 'intentional' : 'production_issue',
        against_declared_intent: !isResolved,
        source: 'spectral_analysis',
        spectral_element: el.element,
        texture_directive: isDeclaredTexture,
        resolved_by_sanction: sanction ? sanction.ruled_at : undefined,
      });
    } else if (el.within_lock === true && typeof el.measured_energy === 'number') {
      const relEnergy = el.measured_energy / maxEnergy;
      if (relEnergy < buriedThreshold) {
        // dynamic_threshold 'low_energy_allowed' resolves energy-only burial
        // to intentional — low element energy is declared architecture, not a
        // mix error. Does NOT resolve frequency lock-miss (different axis).
        const energyExempt = lowEnergyAllowed;
        const resolved = isResolved || energyExempt;
        spectralFlags.push({
          timestamp: null,
          message: `[SPECTRAL] ${el.element} is within lock range but measured energy (${el.measured_energy.toFixed(2)}, ${Math.round(relEnergy * 100)}% of track max) is below threshold (${buriedThreshold}).${isDeclaredTexture ? ' [TEXTURE_DIRECTIVE] — declared as intentional texture (e.g. bone-dry/no reverb); buried presence is architecture, not a mix error.' : ''}${sanction ? ` [SANCTIONED] — artist ruled this recess intentional (${sanction.ruled_at ? new Date(sanction.ruled_at).toISOString().slice(0, 10) : 'n/a'}); not a mix error.` : ''}${energyExempt ? ' [DYNAMIC_THRESHOLD] — low energy allowed by declared dynamic intent; quiet presence is architecture, not a mix error.' : ''}${!resolved ? ' Buried in the mix.' : ''} ${el.note || ''}`.trim(),
          flag_type: resolved ? 'intentional' : 'production_issue',
          against_declared_intent: !resolved,
          source: 'spectral_analysis',
          spectral_element: el.element,
          buried_vocal: true,
          texture_directive: isDeclaredTexture,
          resolved_by_sanction: sanction ? sanction.ruled_at : undefined,
          resolved_by_dynamic_threshold: energyExempt || undefined,
        });
      }
    }
  }

  // Declared-exclusion violations ('X opposes Y' pairs actually co-occurring)
  // — folded into the same spectralFlags array using the same [TAG] commentary
  // convention as the per-element checks above, so they appear as ordinary
  // roast commentary rather than a separate, easy-to-miss UI surface. Distinct
  // tag ([EXCLUSION_VIOLATION]) keeps them greppable/filterable from generic
  // [SPECTRAL] flags. Sanction-checked per pair (using the first element's
  // name) so an artist ruling on this specific pairing can resolve it, same
  // as any other spectral flag.
  for (const violation of exclusionViolations) {
    const sanction = findSanctionForElement(declaredIntent, violation.elements[0]);
    const isResolved = !!sanction;
    const tsList = violation.sample_timestamps.map((t) => `${Math.round(t)}s`).join(', ');
    spectralFlags.push({
      timestamp: violation.first_timestamp,
      message: `[EXCLUSION_VIOLATION] ${violation.elements.join(' + ')} co-occurred ${violation.count}× (e.g. at ${tsList}), violating declared rule: "${violation.rule || 'never co-occur'}".${sanction ? ` [SANCTIONED] — artist ruled this pairing intentional (${sanction.ruled_at ? new Date(sanction.ruled_at).toISOString().slice(0, 10) : 'n/a'}); classified intentional.` : ' This is a declared arrangement rule, not a generic collision — flag distinctly from ordinary mix density.'}`,
      flag_type: isResolved ? 'intentional' : 'production_issue',
      against_declared_intent: !isResolved,
      source: 'declared_exclusion',
      spectral_element: violation.elements.join('+'),
      exclusion_pair: violation.elements,
      resolved_by_sanction: sanction ? sanction.ruled_at : undefined,
    });
  }

  const mergedCommentary = [...suppressedCommentary, ...spectralFlags];
  // SPECTRAL_ANCHOR_ACTIVE only when SpecNo-verified — DSP data is present
  // (has_spectral_data: true) but peaks are not authoritative, so the anchor
  // is not active until real SpecNo data is imported. Delta, BPM, and collision
  // timing still run either way (source-independent).
  const genuineSpectralFlagCount = spectralFlags.filter(f => f.flag_type === 'production_issue').length;
  const spectralDelta = normalized.delta
    ? { ...normalized.delta, spectral_flags: genuineSpectralFlagCount, has_spectral_data: true, SPECTRAL_ANCHOR_ACTIVE: isSpecno }
    : { spectral_flags: genuineSpectralFlagCount, has_spectral_data: true, SPECTRAL_ANCHOR_ACTIVE: isSpecno };

  const actualProdFlagCount = mergedCommentary.filter(c => c.flag_type === 'production_issue' && c.against_declared_intent).length;
  const canonicalScore = spectralDelta?.delta_score ?? normalized.delta?.delta_score ?? 0;
  const patchedVerdict = patchVerdictString(normalized.verdict || '', actualProdFlagCount, canonicalScore);

  return {
    ...normalized,
    verdict: patchedVerdict,
    commentary: mergedCommentary,
    delta: spectralDelta,
    has_spectral_data: true,
    spectral_analysis: spectralAnalysis,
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
// Keywords that indicate an unrecognized audio element (fallback range [100, 500]).
const ELEMENT_KEYWORDS = ['drum', 'perc', 'synth', 'pad', 'lead', 'guitar', 'piano', 'string', 'brass', 'horn', 'clap', '808', 'tom', 'cymbal', 'ride', 'crash', 'fx', 'sfx', 'arp', 'pluck', 'stab', 'bassline', 'saw', 'sine', 'square'];

// Parse a comma-separated style_spec string into a root-level lock_map array.
// Each entry: { element: string, hz_range: [low_hz, high_hz] }.
// Known elements use standard ranges; unrecognized element-like tokens fall back to [100, 500].
export function buildLockMapFromStyleSpec(styleSpec) {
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

// Deterministic catalyst check — replaces the old LLM-emitted [CATALYST_CHECK_REQUIRED]
// / [CATALYST_CLEARED] bracket tags that leaked process markers into Suno's style field.
// Computed from whether declared_intent carries a banned-word list (trigger_word_bans)
// and whether the final remix_prompt actually contains a banned term. Never mutates
// remix_prompt — it stays pure render content. UI/QC layers key off .status instead
// of grepping the prompt string.
export function computeCatalystCheck(declaredIntent, remixPrompt) {
  const bans = declaredIntent?.trigger_word_bans;
  const global = Array.isArray(bans?.global) ? bans.global : [];
  const track = Array.isArray(bans?.track) ? bans.track : [];
  const allBans = [...global, ...track].filter(Boolean);
  if (allBans.length === 0) {
    // No banned words declared → nothing to catalyst-check against. The prompt
    // is trivially clean of declared bans. Resolve to CLEARED (not stuck at
    // REQUIRED) so the clearance rate isn't 0% by default and the field isn't
    // perpetually unresolved. The artist can add trigger_word_bans later; until
    // then there is no list to cleanse, so the check resolves.
    return { status: 'CLEARED', reason: 'no_banned_words_declared', triggered_at: 'normalizeResult', resolved: true };
  }
  const lower = (remixPrompt || '').toLowerCase();
  const hit = allBans.find(w => w && lower.includes(String(w).toLowerCase()));
  if (hit) {
    return { status: 'REQUIRED', reason: `banned_term_detected:${hit}`, triggered_at: 'normalizeResult', resolved: false };
  }
  return { status: 'CLEARED', reason: null, triggered_at: 'normalizeResult', resolved: true };
}

// Strip internal Roaster process markers from a prompt string. These bracket
// tags ([PHONETIC_PROTECT], [INTENTIONAL_ARCH], [CATALYST_*], [TAGS_STABLE_INTENT],
// etc.) are process state, not Suno style content — they leaked into Suno's style
// field when the LLM was instructed to append them, and the LLM generalized to
// inventing its own ([TAGS_STABLE_INTENT]). This is the defensive net: even if a
// process marker slips through (instructed or hallucinated), it never reaches the
// persisted remix_prompt. Real Suno control tags ([end], [Verse], [Chorus],
// [Beat drop]) are NOT stripped — only the known internal Roaster markers.
const PROCESS_TAG_RE = /\s*\[(?:PHONETIC_PROTECT|INTENTIONAL_ARCH|SPECTRAL_ANCHOR|MANIC_OVERRIDE|ANTI_DYNAMICS_BIAS|VOCAL_CONFLICT_FLAGGED|TAGS_STABLE_INTENT|CATALYST_CHECK_REQUIRED|CATALYST_CLEARED|FREQ_CONFLICT)\]\s*/gi;
export function stripProcessTags(s) {
  if (!s || typeof s !== 'string') return s;
  return s
    .replace(PROCESS_TAG_RE, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+,/g, ',')
    .replace(/,\s*$/g, '')
    .trim();
}

// Re-anchor [PHONETIC_HANDOFF] commentary timestamps to the REAL line onset
// where the handoff's target word occurs, using the delivery prediction's
// per-line timing. The LLM assigns handoffs evenly-spaced placeholder timestamps
// (0s, 15s, 30s, …) that have no relation to the actual render — so a handoff
// for "hope" logged at 0:24 lands nowhere near the line that actually contains
// "hope". This extracts the quoted word from the handoff message, finds the
// delivery-prediction line(s) containing it, and snaps the timestamp to that
// line's predicted_start_sec. When the word occurs on multiple lines, the
// occurrence nearest the original (placeholder) timestamp wins. Each handoff
// carries a timing_source so downstream consumers know whether the timestamp is
// transcript-verified (anchored/interpolated line) or still estimated.
export function anchorPhoneticHandoffs(handoffs, deliveryPrediction) {
  if (!Array.isArray(handoffs) || handoffs.length === 0) return handoffs;
  const lines = Array.isArray(deliveryPrediction?.lines) ? deliveryPrediction.lines : [];
  if (lines.length === 0) {
    return handoffs.map(h => ({ ...h, timing_source: 'estimated', line_index: null, word: extractHandoffWord(h.message) }));
  }
  return handoffs.map(h => {
    const word = extractHandoffWord(h.message);
    const origTs = typeof h.timestamp === 'number' ? h.timestamp : null;
    if (!word) {
      return { ...h, timing_source: 'estimated', line_index: null, word: null };
    }
    const wordLower = word.toLowerCase();
    const matches = lines
      .map((l, i) => ({ l, i, text: (l.text || '').toLowerCase() }))
      .filter(x => x.text.includes(wordLower));
    if (matches.length === 0) {
      return { ...h, timing_source: 'estimated', line_index: null, word };
    }
    // Nearest occurrence to the original timestamp; if no original ts, take first.
    let best = matches[0];
    if (origTs != null && matches.length > 1) {
      best = matches.reduce((a, b) =>
        Math.abs((a.l.predicted_start_sec ?? 0) - origTs) <= Math.abs((b.l.predicted_start_sec ?? 0) - origTs) ? a : b
      );
    }
    const conf = best.l.confidence_status;
    const timingSource = (conf === 'anchored' || conf === 'interpolated') ? 'transcript_verified' : 'estimated';
    return {
      ...h,
      timestamp: Number.isFinite(best.l.predicted_start_sec) ? Math.round(best.l.predicted_start_sec * 10) / 10 : h.timestamp,
      timing_source: timingSource,
      line_index: best.i,
      word,
    };
  });
}

// Extract the quoted target word/phrase from a phonetic handoff message.
// Format: '[PHONETIC_HANDOFF] "hope": ...' → 'hope'.
function extractHandoffWord(message) {
  if (!message) return null;
  const m = String(message).match(/\[PHONETIC_HANDOFF\]\s*"([^"]+)"/i);
  return m ? m[1] : null;
}

// This is the single source of truth for delta_score, phonetic_integrity, etc.
export function normalizeResult(result, declaredIntent, resolvedName, resolvedLyrics, spectralAnalysis = null, timingAudit = null) {
  // Step 2: read first-class evaluation modifier flags
  // (declared spectral_anchor pruned — computed SPECTRAL_ANCHOR_ACTIVE from
  // lock_map length / SpecNo source drives the delta; see lock_map gate below)
  const phoneticProtect = declaredIntent?.phonetic_protect ?? !!declaredIntent?.phonetic_system ?? detectPhoneticRespelling(declaredIntent?.lyrics);
  const canonicalDeltaScore = result.delta?.delta_score ?? result.metrics?.delta_score ?? 0;
  // ROLE BOUNDARY: phonetic_integrity is READ-ONLY — the Roaster must never set it.
  // It comes from the Phonetic Super Agent. Strip any value the LLM tried to set.
  const normMetrics = {
    ...result.metrics,
    delta_score: canonicalDeltaScore,
    danceability: norm01(result.metrics?.danceability),
    valence: norm01(result.metrics?.valence),
    energy_level: norm01(result.metrics?.energy_level),
    declared_bpm: declaredIntent?.bpm ? Number(declaredIntent.bpm) : undefined,
    phonetic_integrity: null, // READ-ONLY — set by Phonetic Super Agent, never Roaster
  };
  const canonicalDelta = result.delta ? {
    ...result.delta,
    delta_score: canonicalDeltaScore,
    phonetic_protect: phoneticProtect,
    SPECTRAL_ANCHOR_ACTIVE: false,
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

  // Step 2: commentary suppression safety net — filter flags the LLM should have
  // suppressed based on spectral_anchor and phonetic_protect evaluation modifiers.
  let suppressedCommentary = result.commentary || [];
  // FREQ_CONFLICT suppression: when a spectral anchor is active (lock_map has
  // ≥2 declared elements), declared overlaps are intentional architecture —
  // filter roaster FREQ_CONFLICT jabs so the artist isn't nagged about them.
  // Previously gated on the declared spectral_anchor ghost field, which Home
  // derived from this same lock_map.length check — now driven by the source.
  const anchorActive = Array.isArray(declaredIntent?.lock_map) && declaredIntent.lock_map.length >= 2;
  if (anchorActive) {
    suppressedCommentary = suppressedCommentary.filter(c => !/FREQ_CONFLICT/i.test(c.message || ''));
  }
  if (phoneticProtect) {
    suppressedCommentary = suppressedCommentary.filter(c => {
      if (c.flag_type !== 'production_issue') return true;
      const msg = (c.message || '').toLowerCase();
      return !/phonetic|apostrophe|misspell|slur|intentional spelling|mid-word capital/i.test(msg);
    });
  }

  // ROLE BOUNDARY: detect [PHONETIC_HANDOFF] tags and mark commentary items.
  // Collect handoff items so the Phonetic Super Agent can rule on them later.
  // Also strip any phonetic_integrity the LLM tried to sneak into commentary.
  suppressedCommentary = suppressedCommentary.map(c => {
    const msg = c.message || '';
    const isHandoff = c.phonetic_handoff === true || /\[PHONETIC_HANDOFF\]/i.test(msg);
    return {
      ...c,
      phonetic_handoff: isHandoff,
      message: isHandoff && !msg.includes('[PHONETIC_HANDOFF]') ? `[PHONETIC_HANDOFF] ${msg}` : msg,
    };
  });
  const phoneticHandoffs = suppressedCommentary.filter(c => c.phonetic_handoff);

  // Step 3: attach frequency_lock_map to declared intent if not already present
  const frequencyLockMap = getLockMapForIntent(declaredIntent, resolvedName);
  const declaredIntentWithLockMap = frequencyLockMap && !declaredIntent?.frequency_lock_map
    ? { ...declaredIntent, frequency_lock_map: frequencyLockMap }
    : declaredIntent;

  // --- DIRECTIVE: Roaster Export — Populate lock_map from declared_intent ---
  // The top-level lock_map is populated EXCLUSIVELY from declared_intent.lock_map.
  // No hardcoded defaults, no style_spec-derived fallback — that was letting a
  // bass-only template win over the wizard's declared 5-element map. Empty/missing
  // declared lock_map → empty array + LOCK_MAP_INCOMPLETE warning (warn, never block).
  const lock_map = Array.isArray(declaredIntent?.lock_map) ? declaredIntent.lock_map : [];
  const lock_map_warning = lock_map.length >= 2
    ? null
    : 'LOCK_MAP_INCOMPLETE — spectral anchor coverage insufficient';

  // Validation: after sync, a lock_map with >= 2 elements auto-activates the
  // spectral anchor so delta scoring has real teeth. Preserve an already-true
  // anchor (e.g. from declared spectral_anchor or DSP spectral data).
  const spectralAnchorActive = lock_map.length >= 2;
  const deltaWithAnchor = canonicalDelta
    ? { ...canonicalDelta, SPECTRAL_ANCHOR_ACTIVE: spectralAnchorActive || !!canonicalDelta.SPECTRAL_ANCHOR_ACTIVE }
    : canonicalDelta;

  const deltaWithBoundary = {
    ...deltaWithAnchor,
    spectral_flags: deltaWithAnchor?.spectral_flags ?? 0,
    moody: false,
    variance_flag: 'PENDING',
  };

  // --- BPM provenance for the PSDS prediction layer ---
  // Resolve the BPM the delivery prediction will use, WITH a source tag so an
  // unexplained BPM can never silently corrupt every predicted onset. Priority:
  //   1. declared intent bpm (artist sovereign) → 'declared', or
  //      'artist_confirmed' when the cross-check was artist-confirmed
  //   2. cross-check primaryBpm (essentia / kick_periodicity / confirmed) → its source
  //   3. LLM's detected_bpm → 'llm_guess' (traced, never silent)
  const crossCheck = spectralAnalysis?.bpm_cross_check || null;
  let predBpm = 0;
  let bpmSource = null;
  if (declaredIntent?.bpm != null && Number(declaredIntent.bpm) > 0) {
    predBpm = Number(declaredIntent.bpm);
    bpmSource = crossCheck?.source === 'artist_confirmed' ? 'artist_confirmed' : 'declared';
  } else if (crossCheck?.primaryBpm != null) {
    predBpm = crossCheck.primaryBpm;
    bpmSource = crossCheck.source; // essentia | kick_periodicity | essentia_confirmed_by_kick | kick_periodicity_proxy | disputed
  } else if (normMetrics.detected_bpm) {
    predBpm = normMetrics.detected_bpm;
    bpmSource = 'llm_guess';
  }

  // --- Delivery prediction (built early so phonetic handoffs can anchor to it) ---
  // PSDS prediction layer — derived purely from lyrics + BPM + arrangement_structure
  // + artist anchors. Per-line predicted_start_sec is a REAL timestamp when the
  // line is anchored/interpolated; that's what lets phonetic_handoffs and the
  // arrangement verifier snap to the render instead of the drifted declared
  // structure. Persisted below as delivery_prediction.
  const deliveryPrediction = buildDeliveryPrediction({
    lyrics: resolvedLyrics || declaredIntent?.lyrics || '',
    bpm: predBpm || 0,
    bpmSource,
    crossCheck,
    arrangementStructure: declaredIntent?.arrangement_structure,
    trackName: resolvedName,
    anchors: Array.isArray(declaredIntent?.delivery_anchors) ? declaredIntent.delivery_anchors : undefined,
    sectionBoundaries: Array.isArray(declaredIntent?.section_boundaries) ? declaredIntent.section_boundaries : undefined,
  });

  // DAWgI SRT — render the delivery prediction (which carries the artist's
  // Vocal DAWgI anchors) as an SRT subtitle string so it merges into the roast
  // result: persisted on the Analysis record, surfaced in the roast view, and
  // included in the JSON export. Same buildCaptions/toSRT the Vocal DAWgI
  // export panel uses, so the SRT here matches what the artist built on the
  // graph (anchored/interpolated lines ship; estimated bar-math lines excluded).
  // Guarded like the timing-audit block below: an SRT render error must never
  // abort normalizeResult — if it did, Analysis.create never runs and the roast
  // shows from session state but never persists ("didn't save the last roast").
  let dawgi_srt = '';
  if (deliveryPrediction) {
    try { dawgi_srt = toSRT(buildCaptions(deliveryPrediction)); }
    catch (e) { console.warn('[normalizeResult] dawgi_srt render failed, saving empty:', e?.message || e); }
  }

  // Anchor phonetic handoff timestamps to the real line onset where each
  // handoff's target word occurs, instead of the LLM's evenly-spaced
  // placeholder timestamps. Each handoff gains timing_source + line_index.
  const phoneticHandoffsAnchored = anchorPhoneticHandoffs(phoneticHandoffs, deliveryPrediction);

  // Pre-roast timing audit — persisted on the Analysis record (timing_audit) AND
  // injected into the roast prompt via buildIntentContext. Computed here when the
  // caller (Home) didn't precompute it (bulk path); reused verbatim when passed
  // in so it isn't recomputed twice. Per line: onset source (authored > spectral
  // > predicted) + 16-slot syllable-grid FIT/OVERFLOW/DEAD ZONE.
  if (!timingAudit) {
    try {
      const densityProfile = /rap|hip.?hop|trap/i.test(declaredIntent?.genre || '') ? 'rap' : 'standard';
      timingAudit = buildTimingAudit({
        intent: declaredIntent,
        deliveryPrediction,
        spectralAnalysis,
        bpm: predBpm || 0,
        densityProfile,
      });
    } catch (_) { timingAudit = null; }
  }

  // PURE RENDER CONTENT — strip any internal process markers (bracket tags the
  // LLM was trained to append, or hallucinated ones like [TAGS_STABLE_INTENT])
  // from remix_prompt / remix_exclude. These fields feed Suno's style box and
  // must contain only genre/instrumentation/vocal descriptors. Catalyst-check
  // and intent-stability state live in their own dedicated fields, never here.
  const cleanRemixPrompt = stripProcessTags(result.remix_prompt);
  const cleanRemixExclude = stripProcessTags(result.remix_exclude || '');

  // LOCK_MAP PROVENANCE VERIFICATION (2026-08-05 corpus audit): recompute the
  // spec_fingerprint from the intent being scored and compare to the stored
  // lock_map_provenance. Mismatch = the map was derived from a different
  // style_spec (wrong-track bleed, or style_spec edited after derivation). The
  // map is NEVER silently substituted — the record is flagged so the corpus
  // audit can exclude it from the learnable set. lock_map_source mirrors the
  // intent's provenance source so the Analysis record self-documents trust tier.
  const provenanceCheck = verifyLockMapProvenance(declaredIntent);
  const lock_map_source = declaredIntent?.lock_map_provenance?.source || 'none';
  if (!provenanceCheck.match) {
    console.warn(`[lock_map_provenance] ${provenanceCheck.reason} — track "${resolvedName}": expected ${provenanceCheck.expected_fingerprint || 'none'}, actual ${provenanceCheck.actual_fingerprint}. lock_map flagged as ${provenanceCheck.unverified ? 'unverified' : 'stale'}.`);
  }
  // BUILD STAMP — promoted from the buried spectral_analysis.enforcement_log so
  // every future pipeline fix is cleanly datable: learn only from records built
  // after X, without re-running the corpus audit each time.
  const BUILD_STAMP = 'v2026-09-26-separability';

  const normalized = {
    track_name: resolvedName,
    bpm: normMetrics.detected_bpm ?? declaredIntent?.bpm ?? null,
    lock_map,
    lock_map_warning,
    lock_map_source,
    lock_map_provenance_check: provenanceCheck,
    build_stamp: BUILD_STAMP,
    commentary: suppressedCommentary,
    phonetic_handoffs: phoneticHandoffsAnchored,
    metrics: normMetrics,
    verdict: canonicalVerdict,
    remix_prompt: cleanRemixPrompt,
    remix_exclude: cleanRemixExclude,
    catalyst_check: computeCatalystCheck(declaredIntent, cleanRemixPrompt),
    // Lyrics-flattening safety net: when the caller resolves lyrics to null/empty
    // (e.g. a Suno re-roast path that didn't thread lyrics through), fall back to
    // the declared_intent's vaulted lyrics so the top-level field is never null
    // while the intent holds them. Per schema, lyrics is a flat top-level string.
    lyrics: resolvedLyrics || declaredIntent?.lyrics || '',
    delta: deltaWithBoundary,
    detection: result.detection,
    declared_intent: declaredIntentWithLockMap,
    role_boundary_enforced: true,
    schema_version: 'v2',
    // PSDS prediction layer — derived purely from lyrics + BPM + arrangement_structure.
    // Persisted so it survives to re-roast (same approach as the arrangement verdict).
    // Time positions are PREDICTIONS (predicted_*), confidence: 'estimated'.
    delivery_prediction: deliveryPrediction,
    dawgi_srt,
    timing_audit: timingAudit,
  };
  return spectralAnalysis ? applySpectralOverrides(normalized, spectralAnalysis) : normalized;
}

// VARIANCE DETECTION — Role Boundaries Addendum variance rule.
// If two passes on the same render diverge by more than 1.0 delta score with stable
// hard numbers (BPM, energy, loudness), the verdict layer is flagged MOODY and the
// earlier artist-ruled pass stands. Call this before persisting a new analysis.
// Pass the FULL new analysis data so stable confirmations (has_spectral_data,
// phonetic_protect, spectral_flags) can be folded into the FINAL reconciliation
// and a pass_history log can be built.
export async function detectVariance(trackName, newAnalysisData) {
  const newDeltaScore = newAnalysisData.delta?.delta_score ?? 0;
  const newMetrics = newAnalysisData.metrics || {};
  const noop = { moody: false, variance_flag: 'STABLE', prior_analysis_id: null, final_patch: null };
  try {
    const prior = await base44.entities.Analysis.filter(
      { track_name: trackName },
      '-created_date',
      10
    );
    if (!prior || prior.length === 0) return noop;
    const priorAnalysis = prior.find(a => a.delta?.delta_score != null);
    if (!priorAnalysis) return noop;
    const priorDelta = priorAnalysis.delta.delta_score;
    const divergence = Math.abs(newDeltaScore - priorDelta);
    if (divergence <= 1.0) {
      return { ...noop, prior_analysis_id: priorAnalysis.id };
    }
    // Check if hard numbers are stable (BPM within 2, energy within 1, loudness within 2)
    const pm = priorAnalysis.metrics || {};
    const bpmStable = Math.abs((newMetrics.detected_bpm || 0) - (pm.detected_bpm || 0)) <= 2;
    const energyStable = Math.abs((newMetrics.energy_level || 0) - (pm.energy_level || 0)) <= 1;
    const loudnessStable = Math.abs((newMetrics.loudness || 0) - (pm.loudness || 0)) <= 2;
    if (!(bpmStable && energyStable && loudnessStable)) {
      return { ...noop, prior_analysis_id: priorAnalysis.id };
    }
    // MOODY — build the FINAL reconciliation patch.
    // Fold in pass-3's useful confirmations (stable hard facts), discard the moody
    // verdict (prior artist-ruled verdict stands), and log the pass_history.
    const pass_history = buildPassHistory(prior, newAnalysisData, priorAnalysis, divergence);
    const final_patch = {
      has_spectral_data: newAnalysisData.has_spectral_data ?? priorAnalysis.has_spectral_data ?? false,
      delta: {
        phonetic_protect: newAnalysisData.delta?.phonetic_protect ?? true,
        spectral_flags: newAnalysisData.delta?.spectral_flags ?? 0,
        moody: true,
        variance_flag: 'MOODY',
      },
      // Moody verdict discarded — prior artist-ruled verdict stands
      verdict: priorAnalysis.verdict || newAnalysisData.verdict,
      moody_verdict_discarded: true,
      pass_history,
    };
    return {
      moody: true,
      variance_flag: 'MOODY',
      prior_analysis_id: priorAnalysis.id,
      prior_delta_score: priorDelta,
      divergence: parseFloat(divergence.toFixed(2)),
      final_patch,
    };
  } catch (_) {
    return { moody: false, variance_flag: 'PENDING', prior_analysis_id: null, final_patch: null };
  }
}

// Build a chronological pass_history log from prior analyses + the new (unsaved) pass.
function buildPassHistory(priorAnalyses, newAnalysisData, artistRuledPass, divergence) {
  // prior is newest-first; reverse to chronological (oldest = pass 1).
  const scored = priorAnalyses
    .filter(a => a.delta?.delta_score != null)
    .slice()
    .reverse();
  const history = scored.map((a, i) => ({
    pass_number: i + 1,
    analysis_id: a.id,
    delta_score: a.delta?.delta_score,
    verdict: a.verdict,
    moody: a.delta?.moody ?? false,
    variance_flag: a.delta?.variance_flag ?? 'STABLE',
    timestamp: a.created_date,
  }));
  // The new pass is the latest. Mark it as the discarded moody pass.
  history.push({
    pass_number: history.length + 1,
    analysis_id: null,
    delta_score: newAnalysisData.delta?.delta_score,
    verdict: '[DISCARDED — MOODY]',
    moody: true,
    variance_flag: 'MOODY',
    divergence_from_prior: parseFloat(divergence.toFixed(2)),
    timestamp: new Date().toISOString(),
    artist_ruling_pass: artistRuledPass.id,
  });
  return history;
}

// PREVIOUS NAMES TRACKING — when a file is updated with a new track name,
// the old name is automatically moved into a previous_names list on the
// Analysis record. Searches existing analyses by declared intent ID,
// spectral track_id, remix chain origin, and reverse previous_names lookup.
// Returns a deduplicated array of old names (excluding the current name).
export async function resolvePreviousNames(trackName, { intent, remixMeta, spectral } = {}) {
  if (!trackName) return [];
  const intentId = intent?._intent_id;
  const spectralTrackId = spectral?.track_id;
  const originId = remixMeta?.original_analysis_id;
  if (!intentId && !spectralTrackId && !originId) return [];

  const previousNames = new Set();
  try {
    const recent = await base44.entities.Analysis.filter({}, '-created_date', 50);
    for (const a of recent || []) {
      let isMatch = false;
      if (originId && a.id === originId) isMatch = true;
      if (intentId && a.declared_intent?._intent_id === intentId) isMatch = true;
      if (spectralTrackId && a.spectral_analysis?.track_id === spectralTrackId) isMatch = true;
      if (Array.isArray(a.previous_names) && a.previous_names.includes(trackName)) isMatch = true;

      if (!isMatch) continue;
      const oldName = a.track_name;
      if (oldName && oldName !== trackName) previousNames.add(oldName);
      if (Array.isArray(a.previous_names)) {
        for (const pn of a.previous_names) {
          if (pn && pn !== trackName) previousNames.add(pn);
        }
      }
    }
  } catch (_) {}
  return [...previousNames];
}

// Save the analysis to Analysis + SessionLibrary + BetaSession entities.
// Handles cold-stop failure tracking internally.
// Returns { analysis, betaSession, user, newColdStopCount }.
export async function saveAnalysisRecords(analysisData, { declaredIntent, coldStopFailures, rawVerdict, rawMetrics }) {
  // §2.2 — stamp the lineage arch_id onto every Analysis record so renders
  // carry the architecture identity from day one (survives track renames; the
  // comparison dashboard joins through arch_id, not raw track identity).
  const arch_id = declaredIntent?.arch_id || analysisData?.declared_intent?.arch_id || null;
  const record = arch_id ? { ...analysisData, arch_id } : analysisData;
  const analysis = await base44.entities.Analysis.create(record);

  let user = null;
  try { user = await base44.auth.me(); } catch (_) {}

  await base44.entities.SessionLibrary.create({
    session_type: 'analysis',
    track_name: analysisData.track_name,
    session_date: new Date().toISOString(),
    user_name: user?.full_name || 'Anonymous',
    analysis_id: analysis.id,
    report_data: analysisData,
  });

  let newColdStopCount = coldStopFailures;

  if (declaredIntent?.ending_type === 'cold_stop') {
    const coldStopFlagged = analysisData.commentary?.some(
      c => c.message?.toLowerCase().includes('fade') || c.message?.toLowerCase().includes('graceful')
    );
    if (coldStopFlagged) {
      newColdStopCount = coldStopFailures + 1;
      await base44.entities.SessionLibrary.create({
        session_type: 'analysis',
        track_name: `[COLD_STOP_FAIL #${newColdStopCount}] ${analysisData.track_name}`,
        session_date: new Date().toISOString(),
        user_name: 'SYSTEM',
        report_data: { flag: 'cold_stop_failure', count: newColdStopCount, track: analysisData.track_name },
      });
    } else {
      newColdStopCount = 0;
    }
  }

  const betaSession = await base44.entities.BetaSession.create({
    tester_email: user?.email || '',
    tester_name: user?.full_name || 'Anonymous',
    track_name: analysisData.track_name,
    verdict: rawVerdict,
    metrics: rawMetrics,
  });

  return { analysis, betaSession, user, newColdStopCount };
}