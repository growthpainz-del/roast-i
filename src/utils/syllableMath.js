/**
 * SYLLABLE MATH ENGINE
 * Shared utility for both Wizard and Wash modes.
 */

import CMUDICT from './cmudictLexicon';

// Basic syllable counter (English approximation)
// v3: Check the CMUdict lexicon FIRST for real dictionary words. Coined /
//     phonetic words (Tayst, ClawZitt, Sunz, etc.) are absent from the lexicon
//     and fall through to the spelling-based estimate below, so they stay
//     un-normalized exactly as before.
// Changelog v2:
//   - Strip common silent-e suffixes BEFORE vowel-group counting so words like
//     "rules" (rul-es→ruls), "makes" (mak-es→maks), "times" (tim-es→tims) don't
//     over-count the trailing vowel cluster.
//   - Suffix priority: -tion/-sion → 1 syl; -ed (after consonant) → silent;
//     -es/-e at end → silent unless the stem would become 0 vowels.
//   - Deliberate apostrophe design note: contractionReduction(-0.5) and
//     phoneticFriction(+0.3) both react to apostrophes but model different
//     things — rhythmic fit (easier to slot) vs. delivery difficulty (harder
//     to articulate). Both effects are intentional and additive.
function countBaseSyllables(word) {
  if (!word) return 0;
  let w = word.toLowerCase().replace(/[^a-z]/g, ''); // strip non-alpha (apostrophes handled by caller)
  if (!w) return 0;

  // 0. Dictionary lookup — real words use their true CMUdict syllable count.
  //    Coined/phonetic words are absent and fall through to the estimate.
  if (CMUDICT[w] != null) return CMUDICT[w];

  if (w.length <= 2) return 1;

  // 1. Collapse common 1-syllable suffixes first
  //    -tion / -sion → count as 1 vowel group; replace with 'shun' placeholder vowel
  w = w.replace(/tions?$/, 'X').replace(/sions?$/, 'X');

  // 2. Silent -ed: only silent when preceded by a non-t/d consonant (e.g. "walked" but not "wanted")
  w = w.replace(/([^td])ed$/, '$1');

  // 3. Silent trailing -e and -es
  //    Only strip if the stem still has at least one vowel (prevents "the"→"th" losing its syllable)
  const stemEs = w.replace(/es$/, '');
  if (/[aeiouy]/.test(stemEs)) w = stemEs;
  else {
    const stemE = w.replace(/e$/, '');
    if (/[aeiouy]/.test(stemE)) w = stemE;
  }

  // 4. Silent -le ending after consonant (e.g. "little"→"littl", "people"→already stripped by step 3)
  //    but only strip the e; the 'l' still contributes a syllable nucleus handled by vowel groups
  //    (already handled by step 3 above for most cases)

  // 5. -ious / -eous / -uous → treat ia/ea/ua as one syllable nucleus
  w = w.replace(/ious$/, 'X').replace(/eous$/, 'X').replace(/uous$/, 'X');

  // 6. Remaining vowel groups = syllable count
  const vowelGroups = w.match(/[aeiouyX]+/g);
  return Math.max(1, vowelGroups ? vowelGroups.length : 1);
}

// Quick spot-check (countBaseSyllables):
//   "rules"  → stem "rul"  → 1 vowel group → 1 ✓  (was 2)
//   "makes"  → stem "mak"  → 1 vowel group → 1 ✓  (was 2)
//   "times"  → stem "tim"  → 1 vowel group → 1 ✓  (was 2)
//   "walked" → stem "walk" → 1 vowel group → 1 ✓
//   "wanted" → kept "want-ed" (t+ed rule) → "wantd" placeholder → 2 ✓
//   "nation" → "naX"       → 2 vowel groups (a + X) → 2 ✓
//   "the"    → stem would be "th" (no vowel) → kept as "the" → 1 ✓
//   "precipiss'hitz" apostrophe stripped → "precipisshitz" → 4 groups → 4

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

// ─── TIMING AUDIT (v2) ────────────────────────────────────────────────────

/**
 * Returns the number of sixteenth-note slots in one bar at 4/4.
 * subdivision = 16 by default (sixteenth notes).
 */
export function slotsPerBar(beatsPerBar = 4, subdivision = 16) {
  return beatsPerBar * (subdivision / 4); // normalises: 4/4 @ 16 = 16 slots
}

/**
 * Grid capacity for one lyric line.
 * barsForLine: how many bars this line occupies (default 1).
 */
export function lineCapacity(barsForLine = 1, beatsPerBar = 4, subdivision = 16) {
  return slotsPerBar(beatsPerBar, subdivision) * barsForLine;
}

/**
 * Severity band from a raw delta.
 * Returns { band: 'green'|'amber'|'red', label: string }
 */
export function severityBand(delta) {
  const abs = Math.abs(delta);
  if (abs === 0) return { band: 'green', label: 'LOCKED' };
  if (abs <= 2)  return { band: 'amber', label: delta > 0 ? 'TIGHT' : 'LOOSE' };
  return { band: 'red',   label: delta > 0 ? 'SPILLOVER' : 'DEAD ZONE' };
}

/**
 * Prescription from delta direction.
 */
export function prescriptionFor(delta) {
  if (delta === 0) return null;
  if (delta > 0)   return 'ACCELERATE + BREAK (Machete) — compress syllables, drop weak fillers';
  return 'DECELERATE + BOND — elongate key words or add a syllable';
}

/**
 * BPM + density-aware syllable capacity per bar.
 *
 * densityProfile options:
 *   'ballad'      ~1 syl/beat  → 4  base at 120bpm
 *   'folk'        ~1.5 syl/beat → 6  base
 *   'standard'    ~2 syl/beat  → 8  base  (DEFAULT)
 *   'rap'         ~3 syl/beat  → 12 base
 *   'dense'       ~4 syl/beat  → 16 base
 *
 * BPM scaling: slower tempo = slightly fewer syllables fit cleanly;
 * faster tempo = more room. Scale is mild (±25% over 60–180bpm range).
 */
export function syllableCapacityPerBar(bpm, densityProfile = 'standard', beatsPerBar = 4) {
  const BASE_DENSITY = {
    ballad:   1.0,
    folk:     1.5,
    standard: 2.0,
    rap:      3.0,
    dense:    4.0,
  };
  const density = BASE_DENSITY[densityProfile] ?? BASE_DENSITY.standard;
  // BPM scalar: anchored at 120bpm = 1.0x, ranges ~0.8x at 60bpm to ~1.15x at 180bpm
  const bpmScalar = bpm > 0 ? Math.max(0.8, Math.min(1.15, bpm / 120)) : 1.0;
  return Math.round(beatsPerBar * density * bpmScalar);
}

/**
 * Full per-line timing audit.
 * Returns array of line objects with delta, band, flag, prescription.
 *
 * barsPerLineDefault: global default (1 or 2).
 * barsPerLineOverrides: { lineIndex: barsCount } map for per-line overrides.
 * densityProfile: 'ballad' | 'folk' | 'standard' | 'rap' | 'dense'
 */
export function timingAudit(lyricsText, bpm, {
  beatsPerBar = 4,
  subdivision = 16,
  barsPerLineDefault = 1,
  barsPerLineOverrides = {},
  densityProfile = 'standard',
} = {}) {
  if (!lyricsText?.trim() || !bpm) return { lines: [], summary: null };

  const rawLines = lyricsText.split('\n');
  const lines = [];
  let lineN = 0; // counts only non-empty, non-header lines

  rawLines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();

    // Section headers: entire line is a [prompt] tag
    if (/^\[.+\]$/.test(trimmed)) {
      lines.push({ idx, raw: rawLine, isHeader: true, section: trimmed.replace(/[\[\]]/g, '').toLowerCase() });
      return;
    }
    if (!trimmed) {
      lines.push({ idx, raw: rawLine, isEmpty: true });
      return;
    }

    // Strip ALL inline [prompt tags] before syllable counting — they are Suno directives, not lyrics
    const lyricOnly = trimmed.replace(/\[[^\]]*\]/g, '').trim();

    // If nothing remains after stripping, treat as a prompt-only line (skip from audit)
    if (!lyricOnly) {
      lines.push({ idx, raw: rawLine, isHeader: true, section: trimmed.replace(/[\[\]]/g, '').toLowerCase() });
      return;
    }

    lineN++;
    const n = lineN;
    const barsForThis = barsPerLineOverrides[idx] ?? barsPerLineDefault;
    // Capacity = BPM/density-aware syllable target × bars for this line
    // Grid resolution (16 slots) is kept separately for onset placement (future anchor work)
    const capacityPerBar = syllableCapacityPerBar(bpm, densityProfile, beatsPerBar);
    const capacity = capacityPerBar * barsForThis;
    const syllables = Math.round(lineWeight(lyricOnly)); // count syllables on lyric-only text
    const delta = syllables - capacity;
    const { band, label } = severityBand(delta);
    const prescription = prescriptionFor(delta);

    lines.push({
      idx,
      n,
      raw: rawLine,
      text: lyricOnly,
      syllables,
      capacity,
      barsForThis,
      delta,
      band,
      flag: label,
      prescription,
      intentional: false,
      isHeader: false,
      isEmpty: false,
    });
  });

  // Summary stats
  const contentLines = lines.filter(l => !l.isHeader && !l.isEmpty);
  const locked    = contentLines.filter(l => l.band === 'green').length;
  const amber     = contentLines.filter(l => l.band === 'amber').length;
  const spillover = contentLines.filter(l => l.flag === 'SPILLOVER').length;
  const deadZone  = contentLines.filter(l => l.flag === 'DEAD ZONE').length;
  const worstLine = contentLines.reduce((worst, l) =>
    Math.abs(l.delta) > Math.abs(worst?.delta ?? 0) ? l : worst, null);

  const summary = { locked, amber, spillover, deadZone, worst_line: worstLine?.n ?? null, total: contentLines.length };

  return { lines, summary };
}

// ─── END TIMING AUDIT ────────────────────────────────────────────────────────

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