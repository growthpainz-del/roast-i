// Vocal Delivery Speed Curve — pure logic for measuring vocal delivery speed
// against intended phonetic pacing markers (apostrophe_slur, hyphen, spaced_ellipsis, etc.).
// Depends on the fixed spectral analyzer's 250ms windowed energy time-series.

const WINDOW_SECONDS = 0.250;

// Find the vocal element's time-series from autoSample results.
// Matches common lead-vocal naming: 'vocal', 'voice', 'lead', 'sing', 'vox',
// 'topline', 'top_line', 'melody', 'human'. 'lead' is matched first because a
// 'lead_vocal' / 'lead vox' entry should resolve to the vocal lane, not a
// 'lead synth' fallback — the primary list is tried before the secondary one.
export function extractVocalEnergySeries(autoSampleResults) {
  if (!autoSampleResults || autoSampleResults.length === 0) return null;
  const byKey = (keys) => autoSampleResults.find(r => {
    const el = (r.element || '').toLowerCase();
    return keys.some(k => el.includes(k));
  });
  const vocal = byKey(['vocal', 'voice', 'lead', 'sing', 'vox', 'topline', 'top_line'])
    || byKey(['melody', 'human']);
  if (!vocal) return null;
  return {
    element: vocal.element,
    timeSeries: vocal.time_series || [],
    declaredRange: vocal.declared_range || [],
    windowSeconds: WINDOW_SECONDS,
  };
}

// Detect pacing-ladder markers in a phrase text.
export function detectPacingMarkers(text) {
  const markers = [];
  if (/\.\.\./.test(text) || /\u2026/.test(text)) markers.push('spaced_ellipsis');
  if (/['']/.test(text)) markers.push('apostrophe_slur');
  if (/[a-z]-[a-z]/i.test(text)) markers.push('hyphen');
  if (/\s{2,}/.test(text)) markers.push('space');
  if (/[A-Z]/.test(text)) markers.push('capitalization');
  if (/[bcdfghjklmnpqrstvwxyz]{2,}$/i.test(text.trim())) markers.push('trailing_consonant');
  return markers;
}

// Heuristic syllable count: vowel groups per word.
export function countSyllables(text) {
  const clean = (text || '').toLowerCase().replace(/[^a-z\s]/g, ' ');
  const words = clean.split(/\s+/).filter(Boolean);
  let count = 0;
  for (const w of words) {
    const matches = w.match(/[aeiouy]+/g);
    count += matches ? matches.length : 1;
  }
  return Math.max(count, 1);
}

// Compute delivery metrics for a single phrase.
// Returns: syllableCount, durationSec, syllablesPerSecond, energyVolatility, peakEnergy, meanEnergy
export function computePhraseMetrics(vocalSeries, phrase) {
  const { startSec, endSec, text } = phrase;
  if (startSec == null || endSec == null) return null;

  const windowSec = vocalSeries.windowSeconds;
  const series = vocalSeries.timeSeries;
  const startIdx = Math.max(0, Math.floor(startSec / windowSec));
  const endIdx = Math.min(series.length - 1, Math.ceil(endSec / windowSec));
  const phraseWindows = series.slice(startIdx, endIdx + 1);

  const syllableCount = countSyllables(text);
  const durationSec = endSec - startSec;

  if (phraseWindows.length < 2 || durationSec <= 0) {
    return {
      syllableCount,
      durationSec: parseFloat(durationSec.toFixed(2)),
      syllablesPerSecond: 0,
      energyVolatility: 0,
      peakEnergy: 0,
      meanEnergy: 0,
      windowCount: phraseWindows.length,
    };
  }

  // Energy volatility: mean absolute first derivative across windows.
  let derivSum = 0;
  for (let i = 1; i < phraseWindows.length; i++) {
    derivSum += Math.abs(phraseWindows[i] - phraseWindows[i - 1]);
  }
  const energyVolatility = derivSum / (phraseWindows.length - 1);
  const syllablesPerSecond = syllableCount / durationSec;

  return {
    syllableCount,
    durationSec: parseFloat(durationSec.toFixed(2)),
    syllablesPerSecond: parseFloat(syllablesPerSecond.toFixed(2)),
    energyVolatility: parseFloat(energyVolatility.toFixed(4)),
    peakEnergy: parseFloat(Math.max(...phraseWindows).toFixed(3)),
    meanEnergy: parseFloat((phraseWindows.reduce((a, b) => a + b, 0) / phraseWindows.length).toFixed(3)),
    windowCount: phraseWindows.length,
  };
}

// Compute boundary gap between consecutive phrases, BPM-normalized (beats) + raw ms.
export function computeBoundaryGap(currentPhrase, nextPhrase, bpm) {
  if (currentPhrase?.endSec == null || nextPhrase?.startSec == null) {
    return { gapMs: 0, gapBeats: 0 };
  }
  const gapSec = Math.max(0, nextPhrase.startSec - currentPhrase.endSec);
  const beatsPerSecond = (bpm || 120) / 60;
  return {
    gapMs: Math.round(gapSec * 1000),
    gapBeats: parseFloat((gapSec * beatsPerSecond).toFixed(2)),
  };
}

// Assess whether measured delivery matches intended pacing markers.
// Returns: { status: 'PASS'|'WARN'|'FAIL'|'N/A', note }
function assessProtocolAdherence(markers, metrics, boundaryGap) {
  if (markers.length === 0) {
    return { status: 'N/A', note: 'No pacing markers detected' };
  }

  const rate = metrics?.syllablesPerSecond || 0;
  const hasEllipsis = markers.includes('spaced_ellipsis');
  const hasApostrophe = markers.includes('apostrophe_slur');
  const hasHyphen = markers.includes('hyphen');

  if (hasEllipsis) {
    if (rate > 3.5) return { status: 'FAIL', note: 'Ellipsis marks slow delivery but rate is fast' };
    if (boundaryGap.gapBeats < 0.5) return { status: 'WARN', note: 'Ellipsis expects larger boundary gap' };
    return { status: 'PASS', note: 'Slow delivery + gap confirmed' };
  }
  if (hasApostrophe) {
    if (rate < 2.0) return { status: 'FAIL', note: 'Apostrophe slur expects fast rate' };
    return { status: 'PASS', note: 'Fast delivery confirmed' };
  }
  if (hasHyphen) {
    if (rate < 1.5 || rate > 5.0) return { status: 'WARN', note: 'Hyphen staccato expects mid-range rate' };
    return { status: 'PASS', note: 'Staccato delivery confirmed' };
  }
  return { status: 'N/A', note: 'Capitalization/spacing markers present — no rate expectation' };
}

// Derive the PLANNED syllables/second from intended pacing markers.
// This is the "planned phonetic pacing" the dashboard plots against measured speed.
export function getPlannedRate(markers) {
  if (!markers || markers.length === 0) return 3.0; // baseline conversational
  if (markers.includes('spaced_ellipsis')) return 1.5; // slow, held
  if (markers.includes('apostrophe_slur')) return 4.5; // fast, slurred
  if (markers.includes('hyphen')) return 3.0; // staccato mid
  if (markers.includes('trailing_consonant')) return 2.5; // percussive close
  if (markers.includes('capitalization')) return 3.5; // emphatic
  return 3.0;
}

// Aggregate summary across the confidence table for dashboard header cards.
export function buildSummary(confidenceTable) {
  if (!confidenceTable || confidenceTable.length === 0) {
    return { total: 0, pass: 0, warn: 0, fail: 0, na: 0, avgGapBeats: 0, avgVolatility: 0, avgDeltaRate: 0 };
  }
  const counts = { pass: 0, warn: 0, fail: 0, na: 0 };
  let gapSum = 0, gapN = 0, volSum = 0, deltaSum = 0;
  for (const row of confidenceTable) {
    const s = row.adherence?.status || 'N/A';
    const key = s.toLowerCase().replace('/', 'a');
    if (counts[key] != null) counts[key]++;
    else counts.na++;
    if (row.boundaryGap?.gapBeats > 0) { gapSum += row.boundaryGap.gapBeats; gapN++; }
    volSum += row.energyVolatility || 0;
    const planned = getPlannedRate(row.markers);
    deltaSum += Math.abs((row.syllablesPerSecond || 0) - planned);
  }
  return {
    total: confidenceTable.length,
    pass: counts.pass,
    warn: counts.warn,
    fail: counts.fail,
    na: counts.na,
    avgGapBeats: gapN ? parseFloat((gapSum / gapN).toFixed(2)) : 0,
    avgVolatility: parseFloat((volSum / confidenceTable.length).toFixed(4)),
    avgDeltaRate: parseFloat((deltaSum / confidenceTable.length).toFixed(2)),
  };
}

// Build the full confidence table: per-phrase metrics + boundary gap + adherence.
export function buildConfidenceTable(phrases, vocalSeries, bpm) {
  if (!vocalSeries || phrases.length === 0) return [];

  return phrases.map((phrase, i) => {
    const markers = detectPacingMarkers(phrase.text);
    const metrics = computePhraseMetrics(vocalSeries, phrase) || {};
    const boundaryGap = i < phrases.length - 1
      ? computeBoundaryGap(phrase, phrases[i + 1], bpm)
      : { gapMs: 0, gapBeats: 0 };
    const adherence = assessProtocolAdherence(markers, metrics, boundaryGap);

    return {
      index: i,
      text: phrase.text,
      markers,
      ...metrics,
      boundaryGap,
      adherence,
    };
  });
}