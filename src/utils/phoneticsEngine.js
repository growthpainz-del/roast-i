/**
 * Phonetics Engine — Part 3
 * Foundation: CMUdict syllable counter + pacing detection + stress detection.
 * Detection only — NEVER mutates, normalizes, or corrects lyric text.
 */

import { lineWeight } from './syllableMath.js';

// Syllable count for a single word via the shared engine
function countSyllables(word) {
  return Math.round(lineWeight(word));
}

// ─── Tool 1: Pacing Detection ─────────────────────────────────────────────────
// Four-rung pacing ladder (fastest → slowest):
//   normal → tight (apostrophe) → hyphen → drawn_out (ellipsis)
// Trailing hyphen/! = hard-stop marker, NOT a pacing rung.

export function detectPacing(word) {
  if (!word) return { rung: 'normal', flag: null };
  // Strip trailing punctuation before checking internal markers
  const stripped = word.replace(/[-!.,;:?]+$/, '');

  if (stripped.includes('…') || stripped.includes('...')) {
    return { rung: 'drawn_out', flag: null };
  }
  // Internal hyphen (not trailing — already stripped)
  if (/-/.test(stripped)) {
    return { rung: 'hyphen', flag: null };
  }
  // Internal apostrophe — flag ambiguity (pacing vs word-boundary elision)
  if (/'/.test(stripped)) {
    // Common contractions that are word-boundary elision, not pacing
    const contractions = /^(it's|don't|can't|won't|i'm|you're|they're|we're|he's|she's|that's|what's|there's|i've|you've|we've|they've|i'd|you'd|he'd|she'd|we'd|they'd|i'll|you'll|he'll|she'll|we'll|they'll|isn't|aren't|wasn't|weren't|hasn't|haven't|hadn't|doesn't|didn't|wouldn't|couldn't|shouldn't|mustn't|let's|who's|how's|here's)$/i;
    if (contractions.test(stripped)) {
      return { rung: 'normal', flag: null };
    }
    return { rung: 'tight', flag: 'apostrophe_ambiguity' };
  }
  return { rung: 'normal', flag: null };
}

// Verification traces:
// "ah-may-zing" → hyphen
// "ah … may … zing" → drawn_out
// "ah'may'zing" → tight + apostrophe_ambiguity
// "amazing" → normal
// "wee'had" → tight + apostrophe_ambiguity

// ─── Tool 2: Stress Detection ─────────────────────────────────────────────────
// Reuses mixed-case detection logic from phoneticFriction.
// Reports WHICH syllable carries the capital.

export function detectStress(word) {
  if (!word) return { hasStress: false, syllable: null, totalSyllables: null };
  // Strip trailing punctuation for analysis
  const clean = word.replace(/[-!.,;:?…]+$/, '');

  const hasMixedLower = /[a-z][A-Z]/.test(clean);
  const hasAllCaps = /[A-Z]{2,}[a-z]/.test(clean) || /[a-z][A-Z]{2,}/.test(clean);
  if (!hasMixedLower && !hasAllCaps && !/[A-Z]/.test(clean.slice(1))) {
    return { hasStress: false, syllable: null, totalSyllables: countSyllables(clean.toLowerCase()) };
  }

  const syllables = countSyllables(clean.toLowerCase());
  // Find which syllable carries the uppercase — heuristic: split into char groups
  // by vowel clusters and find the one with the capital
  const chars = clean.split('');
  let capsPos = -1;
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] === chars[i].toUpperCase() && chars[i] !== chars[i].toLowerCase()) {
      capsPos = i;
      break;
    }
  }
  // Estimate syllable index from character position
  const totalChars = clean.length;
  const syllableIndex = syllables > 1 && totalChars > 0
    ? Math.min(Math.ceil((capsPos / totalChars) * syllables), syllables)
    : 1;

  return {
    hasStress: true,
    syllable: syllableIndex,
    totalSyllables: syllables,
    label: `syllable ${syllableIndex} of ${syllables}`
  };
}

// ─── Tool 3: Combined Per-Line Output ─────────────────────────────────────────
// Pacing and stress are independent axes — never collapsed into one number.

export function analyzeLinePhonetics(line) {
  if (!line || typeof line !== 'string') return null;
  const text = line.replace(/\[.*?\]/g, '').trim(); // strip bracket prompts
  if (!text) return null;

  const words = text.split(/\s+/);
  const syllableCount = countSyllables(text);

  // Per-word analysis
  const wordAnalysis = words.map(w => ({
    word: w,
    pacing: detectPacing(w),
    stress: detectStress(w),
  }));

  // Line-level pacing: most restrictive rung wins
  const pacingRanking = { normal: 0, tight: 1, hyphen: 2, drawn_out: 3 };
  const dominantPacing = wordAnalysis.reduce((best, wa) => {
    return (pacingRanking[wa.pacing.rung] > pacingRanking[best.rung]) ? wa.pacing : best;
  }, { rung: 'normal', flag: null });

  // Apostrophe ambiguity flags
  const ambiguityFlags = wordAnalysis.filter(wa => wa.pacing.flag === 'apostrophe_ambiguity').map(wa => wa.word);

  // Stress summary: first stressed word
  const firstStressed = wordAnalysis.find(wa => wa.stress.hasStress);

  // Friction: consonant cluster complexity
  const frictionScore = calcFriction(text, words);
  // Pocket: groove alignment (syllables vs expected bar capacity)
  const pocketScore = null; // computed per-context in audit; null here

  return {
    text: line,
    syllableCount,
    words: wordAnalysis.length,
    pacing: dominantPacing,
    stress: firstStressed?.stress || { hasStress: false },
    ambiguityFlags,
    frictionScore,
    flags: buildLineFlags(dominantPacing, firstStressed?.stress, ambiguityFlags),
  };
}

// ─── Tool 4: Intensity Heatmap data builder ───────────────────────────────────
// Friction = resistance, density, complexity. Pocket = groove alignment, rhythmic lock.

function calcFriction(text, words) {
  if (!words.length) return 0;
  let score = 0;
  words.forEach(w => {
    const clean = w.toLowerCase().replace(/[^a-z]/g, '');
    // Consonant clusters (3+ consecutive consonants)
    const clusters = (clean.match(/[bcdfghjklmnpqrstvwxyz]{3,}/g) || []).length;
    score += clusters * 2;
    // Hard stop markers (trailing !)
    if (w.endsWith('!')) score += 1;
  });
  // Normalize 0-10
  return Math.min(Math.round((score / Math.max(words.length, 1)) * 10), 10);
}

function buildLineFlags(pacing, stress, ambiguityFlags) {
  const flags = [];
  if (pacing.rung === 'drawn_out') flags.push('DRAWN_OUT_PACING');
  if (ambiguityFlags.length > 0) flags.push(`APOSTROPHE_AMBIGUITY: ${ambiguityFlags.join(', ')}`);
  return flags;
}

// ─── Tool 6: Timing Audit v2 ──────────────────────────────────────────────────
// Count and categorize: over-syllabled, under-syllabled, stress misalignments, pacing conflicts.

export function timingAuditV2(lines, bpm) {
  const beatsPerBar = 4;
  const barsPerLine = 2;
  const secondsPerBeat = bpm > 0 ? 60 / bpm : 0.5;
  const secondsPerLine = secondsPerBar(beatsPerBar, secondsPerBeat) * barsPerLine;

  // Syllable capacity: rough target based on BPM and feel
  // Standard: ~8-16 syllables per 2-bar phrase at 90 BPM
  const targetSyllables = Math.round((bpm / 90) * 12);

  const lineResults = lines.map((line, i) => {
    const analysis = analyzeLinePhonetics(line);
    if (!analysis) return null;
    const { syllableCount, pacing, stress, frictionScore, ambiguityFlags } = analysis;
    const delta = syllableCount - targetSyllables;
    const isOver = delta > 3;
    const isUnder = delta < -4;
    const hasStressConflict = stress.hasStress && pacing.rung === 'drawn_out';

    return {
      lineIndex: i,
      text: line,
      syllableCount,
      targetSyllables,
      delta,
      pacing: pacing.rung,
      stress: stress.hasStress ? stress.label : 'none',
      frictionScore,
      pocketScore: Math.max(0, 10 - Math.abs(delta)),
      flags: [
        ...(isOver ? ['OVER_SYLLABLED'] : []),
        ...(isUnder ? ['UNDER_SYLLABLED'] : []),
        ...(hasStressConflict ? ['STRESS_PACING_CONFLICT'] : []),
        ...(ambiguityFlags.length ? [`APOSTROPHE_AMB: ${ambiguityFlags.join(',')}`] : []),
      ],
    };
  }).filter(Boolean);

  const totalFrictionFlags = lineResults.filter(r => r.flags.some(f => f.includes('OVER') || f.includes('CONFLICT'))).length;
  const totalPocketLocks = lineResults.filter(r => r.pocketScore >= 8).length;
  const pacingDist = { normal: 0, tight: 0, hyphen: 0, drawn_out: 0 };
  lineResults.forEach(r => { pacingDist[r.pacing] = (pacingDist[r.pacing] || 0) + 1; });
  const stressedLines = lineResults.filter(r => r.stress !== 'none').length;

  return {
    lines: lineResults,
    summary: {
      totalLines: lineResults.length,
      totalFrictionFlags,
      totalPocketLocks,
      pacingDistribution: pacingDist,
      stressedLines,
      stressPatternNote: `${stressedLines} of ${lineResults.length} lines carry deliberate stress markers`,
    }
  };
}

function secondsPerBar(beatsPerBar, secondsPerBeat) {
  return beatsPerBar * secondsPerBeat;
}

// ─── Full line-by-line phonetics for display in Phonetics Tab ─────────────────
export function buildPhoneticsReport(lyricsText, bpm) {
  const lines = lyricsText
    .split('\n')
    .map(l => l.replace(/\[.*?\]/g, '').trim()) // strip bracket prompts
    .filter(l => l.length > 0);

  const audit = timingAuditV2(lines, bpm || 90);
  return audit;
}