// Remix chain-break system — ensures every remix generation corrects back to the
// original source intent, no matter how deep the chain goes. Prevents intent drift
// from compounding across remix-of-remix generations.

import { base44 } from '@/api/base44Client';

// Prepend this directive to every remix prompt generation so the LLM corrects back
// to the original source intent instead of inheriting the parent remix's detected values.
export const CHAIN_BREAK_PREAMBLE =
  'Return to original intent anchors before generating prompt. Do not inherit parent remix detected values.';

// Build a BPM lock tag for the prompt. Under the shift model (2026-08-05 corpus
// audit), BPM resolves PER-RENDER from the current declared intent, not the
// chain root. Falls back to the origin BPM only when this render declared none.
export function buildBpmLockTag(analysisData) {
  if (!analysisData) return null;
  const bpm = analysisData.bpm ?? analysisData.origin_reference?.original_bpm ?? null;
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

  // PER-RENDER BPM RESOLUTION (2026-08-05 corpus audit): the timing audit builds
  // a 16-slot beat grid at the resolved BPM. Root-locking BPM to the chain
  // origin obstructs steering under a shift model — the artist may discover a
  // new groove at a different tempo. Prefer the CURRENT render's declared BPM;
  // fall back to the original only when this render skipped declaring one. This
  // keeps the syllable grid stable per-render without freezing the tempo. Same
  // prefer-current precedence for feel/genre/ending/style_spec — the intent is
  // the thing that moves; each render's declaration is the truth for that render.
  const anchoredIntent = {
    ...declaredIntent,
    bpm: declaredIntent?.bpm ?? originalBpm,
    feel: declaredIntent?.feel ?? origIntent.feel,
    genre: declaredIntent?.genre ?? origIntent.genre,
    emotional_target: declaredIntent?.emotional_target ?? origIntent.emotional_target,
    ending_type: declaredIntent?.ending_type ?? origIntent.ending_type,
    style_spec: declaredIntent?.style_spec ?? origIntent.style_spec,
  };

  // Chain depth = immediate parent's depth + 1 (parent is one step closer to source).
  // Retained for audit, but NO LONGER the drift-warning trigger.
  const parentChainDepth = typeof parent.remix_chain_depth === 'number' ? parent.remix_chain_depth : 0;
  const chainDepth = parentChainDepth + 1;

  // RENDERS SINCE LAST KEEPER (2026-08-05 corpus audit): the shift-model
  // replacement for chain_depth > 2. Distance from the last render the artist
  // actually kept is the useful number; distance from the chain root just
  // objects to normal work. Count analyses for this track since the last
  // is_keeper render — 0 when the parent is a keeper or none exists yet.
  let rendersSinceKeeper = 0;
  try {
    const trackName = declaredIntent?.track_name || parent?.track_name;
    if (trackName) {
      const recent = await base44.entities.Analysis.filter({ track_name: trackName }, '-created_date', 50);
      if (Array.isArray(recent) && recent.length > 0) {
        const keeperIdx = recent.findIndex(a => a?.is_keeper === true);
        rendersSinceKeeper = keeperIdx === -1 ? recent.length : keeperIdx;
      }
    }
  } catch (_) { /* non-blocking — 0 is the safe default */ }

  const originReference = {
    original_analysis_id: source.id,
    original_bpm: originalBpm,
    original_feel: origIntent.feel || null,
    original_ending_type: origIntent.ending_type || null,
    chain_depth: chainDepth,
  };

  // Drift warning fires on renders_since_last_keeper, NOT chain_depth. Depth 8
  // is just Tuesday when steering; many unkept renders in a row may indicate
  // circling without converging. Threshold: 5 unkept renders since the last
  // keeper (tunable).
  const chainWarning = rendersSinceKeeper >= 5;

  return { anchoredIntent, originReference, chainDepth, rendersSinceKeeper, chainWarning };
}