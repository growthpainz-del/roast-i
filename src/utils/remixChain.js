// Remix chain-break system — ensures every remix generation corrects back to the
// original source intent, no matter how deep the chain goes. Prevents intent drift
// from compounding across remix-of-remix generations.

import { base44 } from '@/api/base44Client';

// Prepend this directive to every remix prompt generation so the LLM corrects back
// to the original source intent instead of inheriting the parent remix's detected values.
export const CHAIN_BREAK_PREAMBLE =
  'Return to original intent anchors before generating prompt. Do not inherit parent remix detected values.';

// Build a hard BPM lock tag (e.g. "88bpm") from the original source BPM so drift
// cannot compound across generations. Falls back to the track's own bpm if no origin.
export function buildBpmLockTag(analysisData) {
  if (!analysisData) return null;
  const bpm = analysisData.origin_reference?.original_bpm ?? analysisData.bpm ?? null;
  if (bpm == null) return null;
  return `${bpm}bpm`;
}

// Resolve the remix origin for a new remix analysis.
// Follows the origin_reference chain up to the true original source (depth 0),
// anchors the new remix's declared intent to the original's intent values, and
// computes the chain depth + origin_reference block to store on the new record.
//
// parentAnalysisId: the immediate parent remix's Analysis entity ID.
// declaredIntent:   the new remix's declared intent (will be anchored to original).
// Returns { anchoredIntent, originReference, chainDepth, chainWarning }.
export async function resolveRemixOrigin(parentAnalysisId, declaredIntent) {
  let parent = null;
  if (parentAnalysisId) {
    try { parent = await base44.entities.Analysis.get(parentAnalysisId); } catch (_) {}
  }
  if (!parent) {
    // No resolvable parent — treat as a first-generation remix with no anchor.
    return { anchoredIntent: declaredIntent, originReference: null, chainDepth: 1, chainWarning: false };
  }

  // Follow origin_reference up to the true original source (depth 0).
  let source = parent;
  let guard = 0;
  while (source?.origin_reference?.original_analysis_id && guard < 10) {
    guard++;
    let up = null;
    try { up = await base44.entities.Analysis.get(source.origin_reference.original_analysis_id); } catch (_) {}
    if (!up) break;
    source = up;
  }

  const origIntent = source.declared_intent || {};
  const originalBpm = origIntent.bpm ?? source.bpm ?? source.metrics?.detected_bpm ?? null;

  // Anchor the new remix's intent to the ORIGINAL source values — never the parent's detected values.
  const anchoredIntent = {
    ...declaredIntent,
    bpm: originalBpm ?? declaredIntent.bpm,
    feel: origIntent.feel ?? declaredIntent.feel,
    genre: origIntent.genre ?? declaredIntent.genre,
    emotional_target: origIntent.emotional_target ?? declaredIntent.emotional_target,
    ending_type: origIntent.ending_type ?? declaredIntent.ending_type,
    style_spec: origIntent.style_spec ?? declaredIntent.style_spec,
  };

  // Chain depth = immediate parent's depth + 1 (parent is one step closer to source).
  const parentChainDepth = typeof parent.remix_chain_depth === 'number' ? parent.remix_chain_depth : 0;
  const chainDepth = parentChainDepth + 1;

  const originReference = {
    original_analysis_id: source.id,
    original_bpm: originalBpm,
    original_feel: origIntent.feel || null,
    original_ending_type: origIntent.ending_type || null,
    chain_depth: chainDepth,
  };

  return { anchoredIntent, originReference, chainDepth, chainWarning: chainDepth > 2 };
}