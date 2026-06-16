/**
 * SYLLABLE MATH ENGINE
 * Shared utility for both Wizard and Wash modes.
 */

// Basic syllable counter (English approximation)
function countBaseSyllables(word) {
  if (!word) return 0;
  word = word.toLowerCase().replace(/[^a-z']/g, '');
  if (word.length <= 2) return 1;
  // Remove trailing e unless the word is short
  word = word.replace(/e$/, '');
  const vowelGroups = word.match(/[aeiouy]+/g);
  return Math.max(1, vowelGroups ? vowelGroups.length : 1);
}

// Detect elongation: repeated vowels/letters (e.g. "staaay", "yeeeah")
function elongationWeight(word) {
  const elongated = /(.)\1{2,}/.test(word); // 3+ repeated chars
  const vowelStretch = /[aeiou]{3,}/.test(word.toLowerCase());
  if (elongated || vowelStretch) return 0.5; // adds 0.5 rhythmic beat weight
  return 0;
}

// Detect apostrophe contractions / slurs (e.g. "th'Oh", "lafft'er", "ain't")
function contractionReduction(word) {
  const apostrophes = (word.match(/'/g) || []).length;
  return apostrophes * 0.5; // each apostrophe slur = -0.5 rhythmic beat weight
}

// Calculate rhythmic weight of a single word
function wordWeight(word) {
  const base = countBaseSyllables(word);
  const elong = elongationWeight(word);
  const contract = contractionReduction(word);
  return Math.max(0.5, base + elong - contract);
}

// Calculate rhythmic weight of a full line
export function lineWeight(line) {
  const words = line.trim().split(/\s+/).filter(Boolean);
  return words.reduce((sum, w) => sum + wordWeight(w), 0);
}

// Calculate expected syllables per bar from BPM + feel
export function expectedSyllablesPerBar(bpm, feel) {
  if (!bpm || bpm <= 0) return null;
  // Base: assume 4/4 time, 1 beat per syllable target
  let beatsPerBar = 4;
  let densityMultiplier = 1;

  switch (feel) {
    case 'half-time':
      // Half-time feel: groove breathes over 8 beats effectively
      densityMultiplier = 0.75; // fewer syllables fill the bar
      break;
    case 'double-time':
      densityMultiplier = 1.5;
      break;
    case 'swing':
      densityMultiplier = 0.9;
      break;
    case 'rubato':
      densityMultiplier = 1.0;
      break;
    default:
      densityMultiplier = 1.0;
  }

  // At 120 BPM straight, ~4 syllables/bar is neutral
  // Scale: expected = (bpm / 120) * beatsPerBar * multiplier capped at 8
  const raw = (bpm / 120) * beatsPerBar * densityMultiplier;
  return Math.round(Math.min(8, Math.max(2, raw)));
}

// Analyze lyrics lines and return per-line annotation
export function analyzeLyrics(lyricsText, bpm, feel) {
  if (!lyricsText || !lyricsText.trim()) return [];

  const expected = expectedSyllablesPerBar(bpm, feel);
  const lines = lyricsText.split('\n');
  const results = [];

  // Group lines by section (detect verse/chorus markers)
  let currentSection = 'intro';

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();

    // Detect section headers like [Verse], [Chorus], etc.
    if (/^\[.+\]$/.test(trimmed)) {
      currentSection = trimmed.replace(/[\[\]]/g, '').toLowerCase();
      results.push({ lineIndex: idx, raw: rawLine, isHeader: true, section: currentSection });
      return;
    }

    if (!trimmed) {
      results.push({ lineIndex: idx, raw: rawLine, isEmpty: true });
      return;
    }

    const weight = lineWeight(trimmed);
    let flag = null;
    let flagDetail = null;

    if (expected !== null) {
      const ratio = weight / expected;
      if (ratio > 1.4) {
        flag = 'rush';
        flagDetail = `${weight.toFixed(1)} beats vs ${expected} expected — line runs LONG`;
      } else if (ratio < 0.6) {
        flag = 'drag';
        flagDetail = `${weight.toFixed(1)} beats vs ${expected} expected — line runs SHORT`;
      }
    }

    // Check for intentional phonetic markers (apostrophe slurs, elongations)
    const hasPhoneticMarkers = /[aeiou]{3,}|(.)\1{2,}|'/.test(trimmed);

    results.push({
      lineIndex: idx,
      raw: rawLine,
      section: currentSection,
      weight: parseFloat(weight.toFixed(1)),
      expected,
      flag,
      flagDetail,
      hasPhoneticMarkers,
      isHeader: false,
      isEmpty: false,
    });
  });

  // Cross-check: detect inconsistent syllable patterns in same-section repeats
  const sectionLines = {};
  results.forEach(r => {
    if (r.isHeader || r.isEmpty || !r.section) return;
    if (!sectionLines[r.section]) sectionLines[r.section] = [];
    sectionLines[r.section].push(r);
  });

  Object.values(sectionLines).forEach(sectionGroup => {
    if (sectionGroup.length < 2) return;
    const weights = sectionGroup.map(l => l.weight);
    const avg = weights.reduce((a, b) => a + b, 0) / weights.length;
    sectionGroup.forEach(r => {
      if (!r.flag && Math.abs(r.weight - avg) > avg * 0.35) {
        r.flag = 'inconsistent';
        r.flagDetail = `${r.weight.toFixed(1)} beats — inconsistent with section average of ${avg.toFixed(1)}`;
      }
    });
  });

  return results;
}