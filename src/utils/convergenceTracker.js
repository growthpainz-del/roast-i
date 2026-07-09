// Render-lineage convergence tracking for flagged spectral elements.
// Adds render-to-render memory so the system can recognize when an issue is
// persisting, converging, or diverging across consecutive renders of the
// same track lineage — instead of repeating a single-snapshot verdict.
//
// Lineage is resolved via the same keys resolvePreviousNames uses:
// declared_intent._intent_id (strongest — same intent = same lineage, always
// set when intent is locked), spectral_analysis.track_id, remix chain origin,
// track_name, and the previous_names chain. No new data collection required —
// derives entirely from Analysis records already being saved.

import { base44 } from '@/api/base44Client';

// Consecutive flagged renders required before convergence guidance surfaces.
// Tunable — 3 is a starting guess (see spec open question #3).
export const CONVERGENCE_TRIGGER_N = 3;

// Relative-energy threshold below which an in-lock element is "buried".
// Mirrors ENERGY_THRESHOLD_LOW (0.30) from analysisEngine.js so convergence
// classification agrees with the per-render burial detection.
export const BURIED_THRESHOLD_PCT = 30;

// Minimum prior flagged streak required to call a newly-clearing element RESOLVED.
const RESOLVED_MIN_PRIOR = 2;

// Slope (pct-points per render) above which a flagged sequence is trending.
// |slope| <= this → STAGNANT (no clear trend / oscillating).
const TREND_SLOPE_EPSILON = 2;

// Resolve all Analysis records in the same lineage as the given identifiers.
// Returns chronological order (oldest first). Mirrors resolvePreviousNames
// matching so lineage tracking stays consistent with name-history resolution.
export async function resolveLineage({ trackName, intentId, spectralTrackId, originId }) {
  if (!trackName && !intentId && !spectralTrackId && !originId) return [];
  try {
    const recent = await base44.entities.Analysis.filter({}, '-created_date', 50);
    const matched = (recent || []).filter(a => {
      if (trackName && a.track_name === trackName) return true;
      if (intentId && a.declared_intent?._intent_id === intentId) return true;
      if (spectralTrackId && a.spectral_analysis?.track_id === spectralTrackId) return true;
      if (originId && a.id === originId) return true;
      if (trackName && Array.isArray(a.previous_names) && a.previous_names.includes(trackName)) return true;
      return false;
    });
    const seen = new Set();
    const dedup = matched.filter(a => {
      if (seen.has(a.id)) return false;
      seen.add(a.id);
      return true;
    });
    dedup.sort((a, b) => new Date(a.created_date || 0) - new Date(b.created_date || 0));
    return dedup;
  } catch (_) {
    return [];
  }
}

// Compute relative-energy % + flagged status for each element in one render.
// flagged = out of lock OR buried (rel energy < threshold), matching the
// applySpectralOverrides burial logic so the history layer agrees with the
// per-render [SPECTRAL] flags.
function elementStatusMap(analysisData) {
  const elements = analysisData?.spectral_analysis?.elements;
  if (!Array.isArray(elements) || elements.length === 0) return null;
  const maxEnergy = Math.max(
    ...elements.map(e => typeof e.measured_energy === 'number' ? e.measured_energy : 0),
    0.001
  );
  const map = {};
  for (const el of elements) {
    const relPct = typeof el.measured_energy === 'number'
      ? Math.round((el.measured_energy / maxEnergy) * 100)
      : null;
    const outOfLock = el.within_lock === false;
    const buried = relPct != null && relPct < BURIED_THRESHOLD_PCT;
    map[el.element] = {
      relPct,
      flagged: outOfLock || buried,
      flagReason: outOfLock ? 'out_of_lock' : (buried ? 'buried' : null),
      measuredPeakHz: el.measured_peak_hz ?? null,
      declaredRange: el.declared_range ?? null,
    };
  }
  return map;
}

// Build per-element history across the lineage (oldest → newest).
// Only renders with spectral data contribute — renders without DSP measurements
// carry no comparable element values and are skipped.
export function computeElementHistories(lineage) {
  const histories = {};
  for (const a of lineage) {
    const map = elementStatusMap(a);
    if (!map) continue;
    for (const [element, status] of Object.entries(map)) {
      if (!histories[element]) histories[element] = [];
      histories[element].push({
        render_id: a.id,
        track_name: a.track_name,
        timestamp: a.created_date,
        relPct: status.relPct,
        flagged: status.flagged,
        flagReason: status.flagReason,
        measuredPeakHz: status.measuredPeakHz,
        declaredRange: status.declaredRange,
      });
    }
  }
  return histories;
}

// Least-squares slope of a value sequence (pct-points per step).
function linearSlope(values) {
  const n = values.length;
  if (n < 2) return 0;
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - meanX) * (values[i] - meanY);
    den += (i - meanX) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

// Classify the trend for one element's history (oldest → newest).
// Returns { trend, trailingFlagged, priorStreak?, slope?, sequence? }
// trend ∈ CONVERGING | DIVERGING | STAGNANT | RESOLVED | NONE
export function classifyTrend(history) {
  if (!history || history.length === 0) return { trend: 'NONE', trailingFlagged: 0 };
  const flagged = history.map(h => h.flagged);

  // Trailing consecutive flagged (from the most recent render backward).
  let trailingFlagged = 0;
  for (let i = flagged.length - 1; i >= 0; i--) {
    if (flagged[i]) trailingFlagged++;
    else break;
  }

  // RESOLVED — current render clears the flag after a prior flagged streak.
  if (trailingFlagged === 0 && history.length >= 2) {
    let priorStreak = 0;
    for (let i = flagged.length - 2; i >= 0; i--) {
      if (flagged[i]) priorStreak++;
      else break;
    }
    if (priorStreak >= RESOLVED_MIN_PRIOR) {
      return { trend: 'RESOLVED', trailingFlagged: 0, priorStreak };
    }
    return { trend: 'NONE', trailingFlagged: 0 };
  }

  // Persistent — trailing flagged streak meets the trigger threshold.
  if (trailingFlagged >= CONVERGENCE_TRIGGER_N) {
    const seq = history.slice(history.length - trailingFlagged);
    const rels = seq.map(h => h.relPct).filter(v => v != null);
    const slope = linearSlope(rels);
    let trend;
    if (rels.length >= 2 && slope > TREND_SLOPE_EPSILON) trend = 'CONVERGING';
    else if (rels.length >= 2 && slope < -TREND_SLOPE_EPSILON) trend = 'DIVERGING';
    else trend = 'STAGNANT';
    return { trend, trailingFlagged, slope, sequence: seq };
  }

  return { trend: 'NONE', trailingFlagged };
}

// Main entry — detect persistent issues across the lineage of the current analysis.
// The current render's saved Analysis record is included in the lineage query
// (it was persisted before roastData was set), so its flags count toward the
// trailing streak. Returns { issues, lineageSize, available }.
export async function detectPersistentIssues(currentAnalysisData) {
  if (!currentAnalysisData?.spectral_analysis?.elements?.length) {
    return { issues: [], lineageSize: 0, available: false };
  }
  const trackName = currentAnalysisData.track_name;
  const intentId = currentAnalysisData.declared_intent?._intent_id;
  const spectralTrackId = currentAnalysisData.spectral_analysis?.track_id;
  const originId = currentAnalysisData.original_analysis_id || null;

  const lineage = await resolveLineage({ trackName, intentId, spectralTrackId, originId });
  const histories = computeElementHistories(lineage);

  const issues = [];
  for (const [element, history] of Object.entries(histories)) {
    const cls = classifyTrend(history);
    if (cls.trend === 'NONE') continue;
    issues.push({
      element,
      trend: cls.trend,
      trailingFlagged: cls.trailingFlagged,
      priorStreak: cls.priorStreak || 0,
      slope: cls.slope ?? null,
      history,
    });
  }

  // Surface the most actionable first: DIVERGING (getting worse) → STAGNANT
  // (stuck) → CONVERGING (improving) → RESOLVED (positive callout).
  const order = { DIVERGING: 0, STAGNANT: 1, CONVERGING: 2, RESOLVED: 3 };
  issues.sort((a, b) => (order[a.trend] ?? 9) - (order[b.trend] ?? 9));

  return { issues, lineageSize: lineage.length, available: true };
}

// Generate lineage-aware guidance via LLM, reusing the SuggestionEngine
// InvokeLLM pattern but with render history in the context payload instead
// of a single snapshot. Only persistent (non-RESOLVED) issues get guidance —
// RESOLVED is a positive callout that needs no fix suggestion.
export async function generateConvergenceGuidance(issues) {
  const persistent = (issues || []).filter(i => i.trend !== 'RESOLVED');
  if (!persistent.length) return [];

  const contextLines = persistent.map(i => {
    const seqLen = Math.max(i.trailingFlagged, CONVERGENCE_TRIGGER_N);
    const seq = i.history.slice(-seqLen);
    const vals = seq.map(h => h.relPct != null ? `${h.relPct}%` : '?').join(' → ');
    const latest = i.history[i.history.length - 1];
    return `- ${i.element}: ${i.trend} across ${i.trailingFlagged} consecutive flagged renders (${vals}). Latest peak ${latest?.measuredPeakHz ?? '?'}Hz, declared range ${latest?.declaredRange ?? '?'}.`;
  }).join('\n');

  const res = await base44.integrations.Core.InvokeLLM({
    prompt: `You are a mix engineer reviewing a track that has been rendered multiple times. Unlike a single-snapshot fix, your guidance must account for the REPEATED-ATTEMPT context — the artist has already tried full remixes and the issue persists or is trending.

PERSISTENT ISSUES ACROSS RENDERS (relative energy % of track max; buried threshold 30%):
${contextLines}

Guidance rules:
- CONVERGING: acknowledge the trend toward threshold, but note it is still unresolved. Recommend a targeted single-element gain/frequency adjustment rather than another full regeneration.
- STAGNANT: repeated full remixes are not converging. Recommend a different approach (targeted fix, accept the architecture, or isolate the element).
- DIVERGING: warn the element is getting worse across attempts — stop full remixes and isolate the regression.
- Cite the actual measured percentages and Hz from the data above in each suggestion.
- One concise sentence per issue.`,
    response_json_schema: {
      type: 'object',
      properties: {
        guidance: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              element: { type: 'string' },
              text: { type: 'string' }
            },
            required: ['element', 'text']
          }
        }
      },
      required: ['guidance']
    }
  });

  return res.guidance || [];
}