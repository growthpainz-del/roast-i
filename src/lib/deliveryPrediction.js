// Delivery Prediction — the prediction half of PSDS (Phonetic Style Delivery
// Signature). Pure logic, derived ONLY from lyric text + BPM + arrangement_structure
// sections. Assembles existing pieces that were previously computed-and-discarded:
//
//   - BPM → seconds  (phoneticsEngine.timingAuditV2 computed secondsPerLine then threw it away)
//   - per-word pacing (analyzeLinePhonetics computed wordAnalysis then collapsed to dominant)
//   - syllable counts (syllableMath.lineWeight)
//   - onset placement (explicitly marked future work at syllableMath.js:243)
//
// Mirrors the vocalDeliveryCurve / arrangementVerifier pattern: extract → compute →
// table → summary. Persisted alongside the analysis (attached in normalizeResult) so
// it survives to re-roast — same approach as the arrangement verdict.
//
// Time positions are PREDICTIONS, named predicted_* so nothing downstream mistakes
// them for ground truth. confidence: 'estimated' — onsets derive from even bar
// division, not measured anchors.
//
// Onsets are SECTION-ANCHORED: each section's lines are positioned relative to that
// section's anchor (declared start_sec hint if present, else cumulative from prior
// sections' declared bar-durations). A line whose actual duration differs from its
// prediction only shifts lines within its own section — error does not compound into
// the next section's anchor. (Open question resolved: section-anchored, not
// track-absolute.)
//
// PSDS telemetry: where this prediction and the measured vocal energy curve diverge,
// that divergence is the signal worth logging. The prediction is NEVER auto-corrected
// toward the measurement — same artist-sovereign principle as hz_range proposals:
// propose, never auto-write.

import { lineWeight, syllableCapacityPerBar, severityBand } from '@/utils/syllableMath';
import { detectPacing, detectStress } from '@/utils/phoneticsEngine';
import { pacingRank, hasVowelStretch } from '@/lib/pacingLadder';

const SCHEMA_VERSION = 'psds-v1';
const DEFAULT_BEATS_PER_BAR = 4;
const DEFAULT_BARS_PER_LINE = 1;

function secondsPerBar(bpm, beatsPerBar = DEFAULT_BEATS_PER_BAR) {
  return bpm > 0 ? (60 / bpm) * beatsPerBar : 0.5 * beatsPerBar;
}

function round2(n) { return Math.round(n * 100) / 100; }
function round3(n) { return Math.round(n * 1000) / 1000; }

// Split a word into syllable tokens using its pacing marker, when possible.
// "Brew'zens" (tight)   → ["Brew","zens"]
// "ah-may-zing" (hyphen) → ["ah","may","zing"]
// "ah … zing" (drawn_out)→ ["ah","zing"]
// Falls back to a single-token whole word when no separator is present.
function splitSyllables(word, rungKey) {
  if (!word) return [''];
  const stripped = String(word).replace(/[-!.,;:?]+$/, '');
  if (rungKey === 'hyphen') return stripped.split('-').filter(Boolean);
  if (rungKey === 'drawn_out') return stripped.split(/[….\s]{2,}|…/).map(s => s.trim()).filter(Boolean);
  if (rungKey === 'tight') return stripped.split("'").filter(Boolean);
  return [stripped];
}

// Standard English words ending in a doubled stop consonant — the only natural
// false positives to the doubled-stop regex. Excluded so terminal_landed stays an
// artist-only marker (stopp/hitt/clipp/dogg/kicc), never plain English.
const DOUBLED_STOP_STANDARD_WORDS = new Set(['add', 'egg', 'butt']);

function hasTrailingConsonant(word) {
  if (!word) return false;
  const stripped = String(word).replace(/[-!.,;:?]+$/, '').trim();
  // terminal_landed = a deliberately DOUBLED hard-STOP consonant at the word's end —
  // the artist weighted the landing (stopp, hitt, clipp, dogg, kicc). Natural English
  // almost never doubles a final stop consonant, so this is a distinctive artist
  // marker, not a phonotactic property. Liquid/nasal/fricative doubles that occur
  // throughout English (all/wish/miss/well/will/off) and single trailing consonants
  // do NOT count. 3+ repeats are already caught by hasVowelStretch → 'sustained'
  // (higher priority), so this only needs the exact-pair case.
  if (DOUBLED_STOP_STANDARD_WORDS.has(stripped.toLowerCase())) return false;
  return /([ptkbdgc])\1$/i.test(stripped);
}

// Predicted signature — what this spelling should LOOK LIKE in the energy curve.
// Priority: sustained (stretch plateau) > drawn_out (ellipsis gap) > broken (hyphen
// dip) > compressed_elided (apostrophe/tight, no inter-syllable dip) > stressed_peak
// (forceful cap) > terminal_landed (trailing consonant) > normal.
function deriveSignature({ rungKey, stretch, hasStress, trailing, emphasis }) {
  if (stretch) return 'sustained';
  if (rungKey === 'drawn_out') return 'drawn_out';
  if (rungKey === 'hyphen') return 'broken';
  if (rungKey === 'tight') return 'compressed_elided';
  if (hasStress && emphasis === 'forceful') return 'stressed_peak';
  if (trailing) return 'terminal_landed';
  return 'normal';
}

// Normalize a section name for matching: lowercase, strip non-alphanumerics.
// "Pre-Chorus 2" / "pre-chorus 2" / "[PRE-CHORUS 2]" all → "prechorus2".
function normSection(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Parse lyric text into ordered content lines, tracking the active [section header].
// When `knownSections` (a Set of normalized arrangement-structure section names)
// is provided, ONLY bracket lines that match a declared section name are treated
// as section headers. Other bracket lines — stage directions like
// "[Vocals: Intimate, breathy, R&B-infused]" or "[Atmospheric Pads + soft vinyl
// warmth]" — are ignored as section markers (they describe the vocal character
// at that point, not a new section). Without this, a stage-direction bracket
// clobbers the real structural header immediately above it, so every lyric line
// ends up tagged with a descriptive label that never matches the arrangement
// structure — breaking transcript-based section detection. Bracket-embedded
// inline tags (e.g. "word [adlib]") are still stripped from the lyric text.
// Map each parsed lyric line_index (from parseLines) back to its position in
// the RAW lyrics.split('\n') array — needed to edit one line in place without
// touching section headers, blank lines, or stage-direction-only lines around
// it. Mirrors parseLines' walk exactly so the indices always agree.
function mapLineIndexToRawIndex(lyricsText, knownSections = null) {
  const map = [];
  let section = null;
  const rawLines = (lyricsText || '').split('\n');
  for (let rawIdx = 0; rawIdx < rawLines.length; rawIdx++) {
    const trimmed = rawLines[rawIdx].trim();
    if (/^\[.+\]$/.test(trimmed)) {
      const candidate = trimmed.replace(/[\[\]]/g, '');
      if (!knownSections || knownSections.has(normSection(candidate))) section = candidate;
      continue;
    }
    if (!trimmed) continue;
    const lyricOnly = trimmed.replace(/\[[^\]]*\]/g, '').trim();
    if (!lyricOnly) continue;
    map.push(rawIdx);
  }
  return map;
}

// Rewrite ONE lyric line (by its parsed line_index, same numbering the Vocal
// DAWgI graph uses for anchoring) in place within the full raw lyrics string,
// leaving every other line — section headers, stage directions, blank lines,
// phonetic spelling on other lines — completely untouched. Replaces the whole
// raw line at that position rather than attempting to merge back any inline
// [stage direction] tags that were stripped for display, since an edit is
// the artist rewriting that line, not patching around it. Returns the new
// full lyrics string, or null if lineIndex is out of range (caller should
// treat that as "don't apply" rather than silently corrupting the string).
export function applyLyricLineEdit(lyricsText, lineIndex, newText, knownSections = null) {
  const rawMap = mapLineIndexToRawIndex(lyricsText, knownSections);
  const rawIdx = rawMap[lineIndex];
  if (rawIdx == null) return null;
  const rawLines = (lyricsText || '').split('\n');
  rawLines[rawIdx] = newText;
  return rawLines.join('\n');
}

// Batch version — apply several line edits (Map<line_index, newText>) in one
// pass so a multi-line sync only reconstructs the string once, not once per
// line (each single-line call re-walks from scratch; doing that N times for
// N pending edits is wasteful and, worse, edits after the first would be
// computed against a lyrics string that's already stale from the prior edit
// if the caller looped applyLyricLineEdit naively).
export function applyLyricLineEdits(lyricsText, editsByLineIndex, knownSections = null) {
  if (!editsByLineIndex || editsByLineIndex.size === 0) return lyricsText;
  const rawMap = mapLineIndexToRawIndex(lyricsText, knownSections);
  const rawLines = (lyricsText || '').split('\n');
  for (const [lineIndex, newText] of editsByLineIndex.entries()) {
    const rawIdx = rawMap[lineIndex];
    if (rawIdx != null) rawLines[rawIdx] = newText;
  }
  return rawLines.join('\n');
}

function parseLines(lyricsText, knownSections = null) {
  const out = [];
  let section = null;
  for (const raw of (lyricsText || '').split('\n')) {
    const trimmed = raw.trim();
    if (/^\[.+\]$/.test(trimmed)) {
      const candidate = trimmed.replace(/[\[\]]/g, '');
      if (!knownSections || knownSections.has(normSection(candidate))) {
        section = candidate;
      }
      // else: stage-direction bracket — leave `section` unchanged
      continue;
    }
    if (!trimmed) continue;
    const lyricOnly = trimmed.replace(/\[[^\]]*\]/g, '').trim();
    if (!lyricOnly) continue;
    out.push({ text: lyricOnly, section });
  }
  return out;
}

// Group consecutive lines sharing the same [header] into section groups.
function groupLinesBySection(lines) {
  const groups = [];
  let current = null;
  for (const line of lines) {
    if (!current || current.section !== line.section) {
      current = { section: line.section, lines: [] };
      groups.push(current);
    }
    current.lines.push(line);
  }
  return groups;
}

function buildLine({ line, lineIndex, ordinal, section, lineStart, lineEnd, bpm, barsPerLine }) {
  const text = line.text;
  const wordsRaw = text.split(/\s+/).filter(Boolean);

  const wordAnalysis = wordsRaw.map(w => {
    const pacing = detectPacing(w);
    const stress = detectStress(w);
    const stretch = hasVowelStretch(w);
    const trailing = hasTrailingConsonant(w);
    const cleaned = w.replace(/[-!.,;:?…]+$/, '');
    const emphasis = stress.hasStress && /[A-Z]{2,}/.test(cleaned) ? 'forceful' : 'normal';
    const sylls = splitSyllables(w, pacing.rung);
    return {
      word: w,
      syllables: sylls,
      pacing: pacing.rung,
      pacing_rung: pacingRank(pacing.rung),
      stress_syllable: stress.hasStress ? Math.max(0, (stress.syllable || 1) - 1) : null,
      emphasis,
      flags: [
        ...(pacing.flag === 'apostrophe_ambiguity' ? ['APOSTROPHE_AMB'] : []),
        ...(stretch ? ['VOWEL_STRETCH'] : []),
      ],
      predicted_signature: deriveSignature({
        rungKey: pacing.rung,
        stretch,
        hasStress: stress.hasStress,
        trailing,
        emphasis,
      }),
    };
  });

  const syllableCount = Math.round(lineWeight(text));
  const capacity = syllableCapacityPerBar(bpm) * barsPerLine;
  const delta = syllableCount - capacity;
  const state = severityBand(delta).label;

  const lineDuration = Math.max(0, lineEnd - lineStart);
  // Even syllable spacing within the line window — flagged 'estimated'.
  const totalWordSyllables = wordAnalysis.reduce((s, w) => s + Math.max(1, w.syllables.length), 0) || 1;
  let cursor = lineStart;
  const words = wordAnalysis.map(wa => {
    const wSyl = Math.max(1, wa.syllables.length);
    const dur = (wSyl / totalWordSyllables) * lineDuration;
    const onset = cursor;
    cursor += dur;
    return {
      ...wa,
      predicted_onset_sec: round3(onset),
      predicted_duration_sec: round3(dur),
    };
  });

  // Line-level dominant pacing rung (most restrictive). Per-word pacing is preserved
  // in `words` above — this is the summary, not a collapse that loses data.
  let dominant = 'normal';
  for (const w of wordAnalysis) {
    if (pacingRank(w.pacing) > pacingRank(dominant)) dominant = w.pacing;
  }

  return {
    line_index: lineIndex,
    ordinal,
    section: section || null,
    text,
    syllable_count: syllableCount,
    capacity,
    delta,
    state,
    dominant_pacing: dominant,
    predicted_start_sec: round3(lineStart),
    predicted_end_sec: round3(lineEnd),
    words,
  };
}

function buildSummary(lines) {
  if (!lines.length) {
    return { totalLines: 0, totalWords: 0, signatureDistribution: {}, stretchWords: 0, flaggedWords: 0 };
  }
  const sigCounts = {};
  let stretchWords = 0;
  let flaggedWords = 0;
  let totalWords = 0;
  for (const l of lines) {
    for (const w of l.words) {
      totalWords++;
      sigCounts[w.predicted_signature] = (sigCounts[w.predicted_signature] || 0) + 1;
      if (w.flags.includes('VOWEL_STRETCH')) stretchWords++;
      if (w.flags.length) flaggedWords++;
    }
  }
  let anchored = 0, interpolated = 0, extrapolated = 0, estimated = 0;
  for (const l of lines) {
    if (l.confidence_status === 'anchored') anchored++;
    else if (l.confidence_status === 'interpolated') interpolated++;
    else if (l.confidence_status === 'extrapolated') extrapolated++;
    else estimated++;
  }
  return {
    totalLines: lines.length,
    totalWords,
    signatureDistribution: sigCounts,
    stretchWords,
    flaggedWords,
    anchored,
    interpolated,
    extrapolated,
    estimated,
  };
}

// Normalize artist anchors so the wrong field name can't silently poison the
// prediction. The canonical schema field is `anchored_start_sec`; legacy or
// hand-edited files sometimes use `start_sec`. An anchor with only `start_sec`
// would be keyed by line_index (so it marks the line `anchored`) but leave
// predicted_start_sec as NaN — corrupting the roast's transcript timing. Map
// the legacy key onto the canonical one and warn once so the source file can
// be corrected. Same anti-silent-null policy as range parsing elsewhere.
let __startSecWarned = false;
function normalizeAnchors(anchors) {
  if (!Array.isArray(anchors)) return anchors;
  let sawLegacy = false;
  const out = anchors.map(a => {
    if (!a || typeof a !== 'object') return a;
    if (a.anchored_start_sec == null && a.start_sec != null) {
      sawLegacy = true;
      return { ...a, anchored_start_sec: a.start_sec };
    }
    return a;
  });
  if (sawLegacy && !__startSecWarned) {
    __startSecWarned = true;
    console.warn(
      '[deliveryPrediction] anchors used legacy `start_sec` field — normalized to `anchored_start_sec`. Update the source intent file to the canonical field name.'
    );
  }
  return out;
}

// Apply artist anchors to the bar-math line onsets. Mirrors the lock-map
// range_status progression (estimate → calibrated → locked):
//   anchored     — this exact line was pinned by the artist
//   interpolated  — sits between two artist anchors (derived from real endpoints)
//   estimated    — outside any anchor pair (bar-math extrapolation from nearest anchor)
// Interpolating linearly between two anchors kills accumulated drift — error
// can't propagate past an anchor. Before the first / after the last anchor,
// fall back to bar-math spacing anchored at the nearest anchor.
function applyAnchors(lines, anchors, barDuration) {
  if (!anchors || anchors.length === 0) {
    return lines.map(l => ({ ...l, confidence_status: 'estimated' }));
  }
  const sorted = [...anchors].sort((a, b) => a.line_index - b.line_index);
  const anchorByLine = new Map(sorted.map(a => [a.line_index, a]));
  const out = lines.map((l, i) => {
    const a = anchorByLine.get(i);
    if (a) {
      const dur = l.predicted_end_sec - l.predicted_start_sec;
      return {
        ...l,
        predicted_start_sec: round3(a.anchored_start_sec),
        predicted_end_sec: round3(a.anchored_start_sec + dur),
        confidence_status: 'anchored',
      };
    }
    return { ...l, confidence_status: 'estimated' };
  });
  // Interpolate between consecutive anchors — linear across the real span.
  for (let k = 0; k < sorted.length - 1; k++) {
    const a = sorted[k], b = sorted[k + 1];
    const la = a.line_index, lb = b.line_index;
    if (lb - la <= 1) continue;
    const span = b.anchored_start_sec - a.anchored_start_sec;
    const step = span / (lb - la);
    for (let i = la + 1; i < lb; i++) {
      if (i < 0 || i >= out.length) continue;
      const onset = a.anchored_start_sec + (i - la) * step;
      out[i] = { ...out[i], predicted_start_sec: round3(onset), predicted_end_sec: round3(onset + step), confidence_status: 'interpolated' };
    }
  }
  // Extrapolate before the first anchor (bar-math spacing backward from it).
  const first = sorted[0];
  for (let i = first.line_index - 1; i >= 0; i--) {
    const onset = out[i + 1].predicted_start_sec - barDuration;
    out[i] = { ...out[i], predicted_start_sec: round3(onset), predicted_end_sec: round3(onset + barDuration), confidence_status: 'extrapolated' };
  }
  // Extrapolate after the last anchor.
  const last = sorted[sorted.length - 1];
  for (let i = last.line_index + 1; i < out.length; i++) {
    const onset = out[i - 1].predicted_start_sec + barDuration;
    out[i] = { ...out[i], predicted_start_sec: round3(onset), predicted_end_sec: round3(onset + barDuration), confidence_status: 'extrapolated' };
  }
  return out;
}

function rollupConfidence(lines) {
  if (!lines.length) return 'estimated';
  let anchored = 0, interpolated = 0, extrapolated = 0, estimated = 0;
  for (const l of lines) {
    if (l.confidence_status === 'anchored') anchored++;
    else if (l.confidence_status === 'interpolated') interpolated++;
    else if (l.confidence_status === 'extrapolated') extrapolated++;
    else estimated++;
  }
  if (anchored === lines.length) return 'anchored';
  if (interpolated + anchored === lines.length) return 'interpolated';
  if (estimated === 0) return 'extrapolated';
  return 'estimated';
}

// Build the full delivery prediction object.
//   lyrics              — string
//   bpm                 — number (declared or detected)
//   arrangementStructure — DeclaredIntent.arrangement_structure (optional)
//   trackName           — string (optional, for identification)
//   barsPerLine         — default 1
export function buildDeliveryPrediction({ lyrics, bpm, arrangementStructure, trackName, barsPerLine = DEFAULT_BARS_PER_LINE, anchors, bpmSource = null, crossCheck = null }) {
  if (!lyrics || !String(lyrics).trim() || !bpm) return null;
  const spb = secondsPerBar(bpm);
  const barDuration = barsPerLine * spb;

  const sections = Array.isArray(arrangementStructure) ? arrangementStructure : [];
  const byName = new Map();
  sections.forEach(s => { if (s?.name) byName.set(String(s.name).toLowerCase(), s); });
  // Known section names (normalized) so parseLines can distinguish real
  // [SECTION] headers from descriptive stage-direction brackets.
  const knownSections = new Set(sections.map(s => normSection(s?.name)).filter(Boolean));

  const lines = parseLines(lyrics, knownSections);
  if (!lines.length) return null;

  const groups = groupLinesBySection(lines);
  let cumulativeSec = 0;
  const outLines = [];
  let lineIndex = 0;

  for (const group of groups) {
    const declared = group.section ? byName.get(group.section.toLowerCase()) : null;
    // Section anchor: declared start_sec hint wins; otherwise accumulate from prior
    // groups' declared bar-durations. This is the section-anchoring — a group's
    // internal line positions are relative to this anchor.
    const anchorSec = (declared && declared.start_sec != null) ? declared.start_sec : cumulativeSec;
    const groupDuration = group.lines.length * barsPerLine * spb;

    group.lines.forEach((line, j) => {
      const lineStart = anchorSec + j * barsPerLine * spb;
      const lineEnd = lineStart + barsPerLine * spb;
      outLines.push(buildLine({
        line, lineIndex, ordinal: lineIndex + 1, section: group.section,
        lineStart, lineEnd, bpm, barsPerLine,
      }));
      lineIndex++;
    });

    cumulativeSec = anchorSec + groupDuration;
  }

  const safeAnchors = anchors && Array.isArray(anchors) ? normalizeAnchors(anchors) : anchors;
  const anchored = safeAnchors && Array.isArray(safeAnchors)
    ? applyAnchors(outLines, safeAnchors, barDuration)
    : outLines.map(l => ({ ...l, confidence_status: 'estimated' }));

  return {
    schema_version: SCHEMA_VERSION,
    track_name: trackName || null,
    bpm,
    bpm_source: bpmSource,
    cross_check: crossCheck,
    bars_per_line: barsPerLine,
    seconds_per_bar: round3(spb),
    confidence: rollupConfidence(anchored),
    lines: anchored,
    summary: buildSummary(anchored),
  };
}