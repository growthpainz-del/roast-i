// Anchor Telemetry — the PSDS payoff. Compares the prediction's line onsets
// against the MEASURED vocal phrase windows (the reality check). Pure logic,
// no side effects.
//
// A line whose predicted onset sits well outside its nearest measured phrase
// window is either a prediction error or a delivery that didn't match intent —
// that's the telemetry signal worth logging. Never used to auto-correct the
// prediction toward the measurement (artist-sovereign — same rule as hz_range
// proposed_range: propose, never overwrite).

// Convert vocal gap windows (low-energy) into phrase windows (the complement —
// the regions where the vocal is actually present) within [0, durationSec].
export function gapsToPhrases(gaps, durationSec) {
  if (!gaps || gaps.length === 0) {
    return durationSec > 0 ? [{ startSec: 0, endSec: durationSec }] : [];
  }
  const sorted = [...gaps].sort((a, b) => a.startSec - b.startSec);
  const phrases = [];
  let cursor = 0;
  for (const g of sorted) {
    if (g.startSec > cursor) phrases.push({ startSec: cursor, endSec: g.startSec });
    cursor = Math.max(cursor, g.endSec);
  }
  if (durationSec > cursor) phrases.push({ startSec: cursor, endSec: durationSec });
  return phrases;
}

// Find the nearest measured phrase window to a predicted onset. Returns the
// window plus whether the onset sits inside it and the distance outside.
export function findNearestPhraseWindow(onsetSec, phraseWindows) {
  if (!phraseWindows || phraseWindows.length === 0) return null;
  let best = null;
  let bestDist = Infinity;
  for (const p of phraseWindows) {
    const inside = onsetSec >= p.startSec && onsetSec <= p.endSec;
    const dist = inside ? 0 : Math.min(Math.abs(onsetSec - p.startSec), Math.abs(onsetSec - p.endSec));
    if (dist < bestDist) {
      bestDist = dist;
      best = { ...p, inside, distanceSec: dist };
    }
  }
  return best;
}

// Divergence for one line. status:
//   aligned   — onset inside a measured phrase window
//   near      — within 1.0s of a window edge
//   divergent — >1.0s outside any window (the PSDS signal)
export function computeDivergence(line, phraseWindows) {
  const nearest = findNearestPhraseWindow(line.predicted_start_sec, phraseWindows);
  if (!nearest) return null;
  const status = nearest.inside ? 'aligned' : (nearest.distanceSec > 1.0 ? 'divergent' : 'near');
  return {
    line_index: line.line_index,
    predicted_onset: line.predicted_start_sec,
    confidence_status: line.confidence_status,
    nearest_phrase: { startSec: round2(nearest.startSec), endSec: round2(nearest.endSec) },
    inside: nearest.inside,
    divergence_sec: round2(nearest.distanceSec),
    status,
  };
}

export function computeAllDivergences(lines, phraseWindows) {
  if (!lines || !phraseWindows || phraseWindows.length === 0) return [];
  return lines.map(l => computeDivergence(l, phraseWindows)).filter(Boolean);
}

function round2(n) { return Math.round(n * 100) / 100; }