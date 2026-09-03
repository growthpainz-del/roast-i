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
export function normSection(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Tolerant section-header match against the declared arrangement sections.
// Lyric headers often carry a description after the canonical name —
// "[Hook - ad-libbed and half-spoken, beat drops sparser]" vs the declared
// "hook (ad-libbed, sparser)" — and an exact-only match treats those headers
// as stage directions, so their lines silently inherit the PREVIOUS section.
// That scrambles section grouping end-to-end: delivery placement (per-group
// cumulative anchoring), REFRESH ORDER boundaries, the timing audit, and the
// arrangement verifier's transcript map all key off the parsed section.
// Match when the header's full text OR its leading name (before a " - " dash
// or comma) is a declared section name, or a declared name extends the
// leading name ("hook" also matches declared "hook (ad-libbed, sparser)").
// Purely descriptive brackets ("[piano single note climb]", "[END]") with no
// declared counterpart still stay stage directions.
export function matchesKnownSection(candidate, knownSections) {
  if (!knownSections) return true; // no declared structure — legacy: every bracket is a header
  const full = normSection(candidate);
  if (knownSections.has(full)) return true;
  const head = String(candidate || '').split(/\s[-–]\s|,/)[0];
  const headNorm = normSection(head);
  if (!headNorm) return false;
  if (knownSections.has(headNorm)) return true;
  for (const k of knownSections) if (k.startsWith(headNorm)) return true;
  return false;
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
      if (matchesKnownSection(candidate, knownSections)) section = candidate;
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

// line_ids — the parallel stable-identity array (Option B). Sibling to the
// index-based helpers above: SYNC LYRICS only rewrites existing line text in
// place (applyLyricLineEdits, untouched by this migration) and never inserts
// or deletes, so it never mints or removes an id. Only insert-at-playhead
// (mint) and delete-line (remove) manage this array. Every write path that
// touches `lyrics` must update `line_ids` in the SAME call — never two
// separate writes — or the two fields desync (same bug class as piano
// lingering in style_spec after lock_map removal).
let __lineIdsLengthWarned = false;

// Load-time sanity check: line_ids and lyrics are two fields both representing
// "the lines of this song" — a length mismatch means a prior write desynced
// them. LOUD warning, never silent truncation. Mint stable ordinal ids
// ('L0','L1',…) for legacy records that have no persisted array yet; the
// Stage 2 backfill persists these onto the intent so they survive rebuilds.
export function reconcileLineIds(lineIds, lineCount) {
  if (!Array.isArray(lineIds) || lineIds.length === 0) {
    return Array.from({ length: lineCount }, (_, i) => `L${i}`);
  }
  if (lineIds.length !== lineCount) {
    if (!__lineIdsLengthWarned) {
      __lineIdsLengthWarned = true;
      console.warn(
        `[deliveryPrediction] line_ids.length (${lineIds.length}) !== parsed lyrics line count (${lineCount}) — the parallel array and lyrics have desynced. Falling back to ordinal ids; correct the source intent.`
      );
    }
    return Array.from({ length: lineCount }, (_, i) => lineIds[i] || `L${i}`);
  }
  return lineIds;
}

// Map a line_id to its raw lyrics.split('\n') index — the id-based sibling of
// mapLineIndexToRawIndex. lineIds is parallel to parsed line_index, so the
// parsed index for lineIds[i] is i, and rawMap[i] gives the raw line. Returns a
// Map<line_id, rawIndex>.
export function mapLineIdToRawIndex(lyricsText, lineIds, knownSections = null) {
  const rawMap = mapLineIndexToRawIndex(lyricsText, knownSections);
  const m = new Map();
  for (let i = 0; i < rawMap.length; i++) {
    const id = lineIds && lineIds[i] ? lineIds[i] : `L${i}`;
    m.set(id, rawMap[i]);
  }
  return m;
}

// id-based sibling of applyLyricLineEdit — rewrites ONE line by its stable
// line_id. Used by the (future) insert/delete paths; SYNC LYRICS keeps the
// index-based applyLyricLineEdits.
export function applyLyricLineEditById(lyricsText, lineId, newText, lineIds, knownSections = null) {
  const rawMap = mapLineIndexToRawIndex(lyricsText, knownSections);
  let idx = -1;
  for (let i = 0; i < rawMap.length; i++) {
    const id = lineIds && lineIds[i] ? lineIds[i] : `L${i}`;
    if (id === lineId) { idx = i; break; }
  }
  if (idx < 0) return null;
  const rawIdx = rawMap[idx];
  if (rawIdx == null) return null;
  const rawLines = (lyricsText || '').split('\n');
  rawLines[rawIdx] = newText;
  return rawLines.join('\n');
}

// ── line_id management (Stage 3) ──────────────────────────────────────────
// Insert-at-playhead mints a fresh line_id and writes lyrics + line_ids
// atomically. SYNC LYRICS (applyLyricLineEdits) never inserts/deletes, so it
// stays a pure consumer of the existing line_ids array and never touches it.
// A length mismatch between line_ids and parseLines(lyrics) is a corruption
// signal — insert REFUSES (never guesses) and surfaces a visible, actionable
// warning rather than papering over an upstream desync.

// Mint a line_id guaranteed unique against the existing array. Defaults to
// `L{count}` (next ordinal past the existing L0..L(n-1) range) and bumps past
// any collision so it stays unique across rebuilds and inserts.
export function mintFreshLineId(existingIds) {
  const arr = Array.isArray(existingIds) ? existingIds : [];
  const taken = new Set(arr.filter(Boolean));
  let n = arr.length;
  let candidate = `L${n}`;
  while (taken.has(candidate)) { n++; candidate = `L${n}`; }
  return candidate;
}

// Mint the full L0..L(n-1) array for a lyric string — used to backfill a
// legacy intent that has no persisted line_ids, and to REPAIR a desynced one
// (the call site re-keys anchors by ordinal alongside this).
export function mintLineIdsForLyrics(lyrics, knownSections = null) {
  const n = parseLines(lyrics, knownSections).length;
  return Array.from({ length: n }, (_, i) => `L${i}`);
}

// Load-time + pre-insert integrity check. Returns the shape the graph's
// refusal banner consumes: mismatch=true means a prior write desynced the
// two fields — the insert path refuses and surfaces the banner rather than
// minting ids against a broken array.
export function checkLineIdsIntegrity(lyrics, lineIds, knownSections = null) {
  const expected = parseLines(lyrics, knownSections).length;
  if (!Array.isArray(lineIds) || lineIds.length === 0) {
    return { ok: true, missing: true, mismatch: false, expected, actual: 0 };
  }
  if (lineIds.length !== expected) {
    return { ok: false, missing: false, mismatch: true, expected, actual: lineIds.length };
  }
  return { ok: true, missing: false, mismatch: false, expected, actual: expected };
}

// Insert a new lyric line immediately AFTER the line nearest the playhead
// (afterLineIndex = -1 / null inserts before the first content line). Mints a
// fresh line_id, splices both the raw lyrics string and the line_ids array in
// the SAME call (atomic at the data level; the persistence layer writes both
// fields in one update). newText must be non-empty and non-bracket-only so
// parseLines counts it (an empty or [bracket-only] line would be skipped and
// desync the array). Returns the new line_index (its position among parsed
// lines) so the caller can auto-select it for anchoring/editing.
export function insertLineAtPlayhead({ lyrics, lineIds, afterLineIndex, newText, knownSections = null }) {
  const parsed = parseLines(lyrics, knownSections);
  const n = parsed.length;
  const integrity = checkLineIdsIntegrity(lyrics, lineIds, knownSections);
  if (integrity.mismatch) {
    return { ok: false, error: 'mismatch', expected: integrity.expected, actual: integrity.actual };
  }
  // Absent line_ids → mint fresh for existing lines (no prior identity to
  // collide with); present+ok → keep. Never guess on a mismatch.
  const baseIds = (!Array.isArray(lineIds) || lineIds.length === 0)
    ? Array.from({ length: n }, (_, i) => `L${i}`)
    : lineIds.slice();
  const after = (afterLineIndex == null || afterLineIndex < 0) ? -1 : Math.min(afterLineIndex, n - 1);
  const newId = mintFreshLineId(baseIds);
  const insertAt = after + 1; // parsed-line position of the new line
  const nextIds = [...baseIds.slice(0, insertAt), newId, ...baseIds.slice(insertAt)];
  // Map to a raw split('\n') insertion point so the new line lands right after
  // the `after` content line (or before the first content line), leaving
  // section headers and stage-direction lines in place.
  const rawMap = mapLineIndexToRawIndex(lyrics, knownSections);
  const rawLines = (lyrics || '').split('\n');
  let rawInsertAt;
  if (after < 0) {
    rawInsertAt = rawMap.length ? rawMap[0] : 0;
  } else {
    const rawIdx = rawMap[after];
    rawInsertAt = rawIdx != null ? rawIdx + 1 : rawLines.length;
  }
  rawLines.splice(rawInsertAt, 0, newText || '(new line)');
  return { ok: true, lyrics: rawLines.join('\n'), lineIds: nextIds, newLineId: newId, newLineIndex: insertAt };
}

// REFRESH ORDER — re-sort ANCHORED lines chronologically WITHIN each section.
// The bounded fix for a bounded problem: lines tapped out of sequence (line 5
// pinned at 10s, line 2 at 20s) get put back into time order. Two hard rules,
// both consequences of the project's "system proposes, artist confirms;
// nothing acts on an estimate alone" doctrine:
//
//   1. UNANCHORED LINES NEVER MOVE. A line with no pin stays in its exact
//      original position — Refresh Order never repositions a line the artist
//      didn't anchor. Sorting unanchored lines by predicted_start_sec would
//      move them based on a bar-math ESTIMATE (confidence_status:'estimated',
//      the lowest tier), the same inference-for-fact category of bug the
//      line-id content-matching already rejected. Only the anchored slots
//      reorder; the anchored lines, sorted by pinned time, fill those same
//      slots in order.
//
//   2. SECTIONS NEVER REORDER. A chorus line pinned early stays in the chorus
//      — section identity is the thing arrangement_structure /
//      gap_authoring_map keys off, so a timestamp anomaly can't silently
//      reassign a line to the wrong section. Groups (consecutive same-section
//      lines) are reordered independently and stay in their original order.
//
// Returns the new lyrics + line_ids (parallel permutation) + re-keyed
// delivery_anchors (line_id unchanged, line_index → new position). Refuses on
// a line_ids/lyrics mismatch — same doctrine as insert: never act on a broken
// array. `changed:false` means the order was already correct (no write needed).
export function refreshOrderWithinSections({ lyrics, lineIds, anchors, knownSections = null }) {
  const integrity = checkLineIdsIntegrity(lyrics, lineIds, knownSections);
  if (integrity.mismatch) {
    return { ok: false, error: 'mismatch', expected: integrity.expected, actual: integrity.actual };
  }
  const parsed = parseLines(lyrics, knownSections);
  const N = parsed.length;
  if (N === 0) return { ok: true, changed: false, lyrics, lineIds: lineIds || [], anchors: anchors || [], newOrder: [] };
  const baseIds = (!Array.isArray(lineIds) || lineIds.length === 0)
    ? Array.from({ length: N }, (_, i) => `L${i}`)
    : lineIds.slice();

  // Resolve each anchor to its ORIGINAL parsed line_index (line_id first, the
  // same transition-tolerant resolution applyAnchors uses).
  const idToIndex = new Map();
  baseIds.forEach((id, i) => { if (id != null) idToIndex.set(id, i); });
  const anchorTime = new Map(); // origLineIndex -> anchored_start_sec
  const resolveOrig = (a) => {
    if (!a) return null;
    if (a.line_id != null && idToIndex.has(a.line_id)) return idToIndex.get(a.line_id);
    if (a.line_index != null && a.line_index >= 0 && a.line_index < N) return a.line_index;
    return null;
  };
  (anchors || []).forEach(a => {
    const idx = resolveOrig(a);
    if (idx != null) anchorTime.set(idx, a.anchored_start_sec);
  });

  // Per group (consecutive same-section lines): unanchored positions keep
  // their line; anchored lines sorted by pinned time fill the anchored slots.
  const groups = groupLinesBySection(parsed);
  const newOrder = new Array(N);
  let cursor = 0;
  for (const g of groups) {
    const len = g.lines.length;
    const indices = Array.from({ length: len }, (_, k) => cursor + k);
    const anchoredSorted = indices
      .filter(i => anchorTime.has(i))
      .sort((a, b) => (anchorTime.get(a) ?? 0) - (anchorTime.get(b) ?? 0));
    let ai = 0;
    for (let k = 0; k < len; k++) {
      const gi = indices[k];
      newOrder[cursor + k] = anchorTime.has(gi) ? anchoredSorted[ai++] : gi;
    }
    cursor += len;
  }

  const changed = newOrder.some((idx, k) => idx !== k);
  if (!changed) {
    return { ok: true, changed: false, lyrics, lineIds: baseIds, anchors: anchors || [], newOrder };
  }

  // Reassemble the raw lyrics: the k-th raw lyric slot (in original parsed
  // order) receives the text of the line now at position k. Section headers,
  // blanks, and stage-direction lines (the non-rawMap slots) are untouched.
  const rawMap = mapLineIndexToRawIndex(lyrics, knownSections);
  const rawLines = (lyrics || '').split('\n');
  for (let k = 0; k < N; k++) {
    const rawIdx = rawMap[k];
    if (rawIdx != null) rawLines[rawIdx] = parsed[newOrder[k]].text;
  }
  const newLyrics = rawLines.join('\n');
  const newLineIds = newOrder.map(idx => baseIds[idx]);

  // Re-key delivery_anchors: line_id is stable, line_index moves to the new
  // position of its line. Sort by new line_index (= time order within section).
  const newIndexOf = new Map();
  newOrder.forEach((idx, k) => newIndexOf.set(idx, k));
  const nextAnchors = (anchors || []).map(a => {
    if (!a) return a;
    const origIdx = resolveOrig(a);
    const newPos = (origIdx != null && newIndexOf.has(origIdx)) ? newIndexOf.get(origIdx) : a.line_index;
    return { ...a, line_index: newPos };
  }).sort((a, b) => (a.line_index ?? 0) - (b.line_index ?? 0));

  return { ok: true, changed: true, lyrics: newLyrics, lineIds: newLineIds, anchors: nextAnchors, newOrder };
}

// MANUAL REORDER (drag-and-drop) — the artist's hand explicitly moves ONE
// line to a new position within its OWN section group. Same two hard rules as
// refreshOrderWithinSections apply to the STRUCTURE: sections never reorder
// (cross-section drops refuse with error:'cross_section') and the write is
// atomic (lyrics + line_ids + re-keyed delivery_anchors in one result, same
// shape so the caller persists through the same path). Unlike refresh order,
// unanchored lines MAY move here — the drag is an artist action, not an
// estimate-based inference, so the "system never acts on an estimate alone"
// doctrine is satisfied by the gesture itself.
export function applyManualReorder({ lyrics, lineIds, anchors, fromIndex, toIndex, knownSections = null }) {
  const integrity = checkLineIdsIntegrity(lyrics, lineIds, knownSections);
  if (integrity.mismatch) {
    return { ok: false, error: 'mismatch', expected: integrity.expected, actual: integrity.actual };
  }
  const parsed = parseLines(lyrics, knownSections);
  const N = parsed.length;
  if (N === 0 || fromIndex == null || toIndex == null) return { ok: false, error: 'bad_index' };
  if (fromIndex < 0 || fromIndex >= N || toIndex < 0 || toIndex >= N) return { ok: false, error: 'bad_index' };
  if (fromIndex === toIndex) {
    return { ok: true, changed: false, lyrics, lineIds: lineIds || [], anchors: anchors || [] };
  }

  // Same-section guard: both indices must live in the same consecutive
  // same-section group (the "sections never reorder" rule).
  const groups = groupLinesBySection(parsed);
  let cursor = 0;
  let gFrom = -1, gTo = -1;
  for (let gi = 0; gi < groups.length; gi++) {
    const len = groups[gi].lines.length;
    if (fromIndex >= cursor && fromIndex < cursor + len) gFrom = gi;
    if (toIndex >= cursor && toIndex < cursor + len) gTo = gi;
    cursor += len;
  }
  if (gFrom !== gTo || gFrom < 0) return { ok: false, error: 'cross_section' };

  const baseIds = (!Array.isArray(lineIds) || lineIds.length === 0)
    ? Array.from({ length: N }, (_, i) => `L${i}`)
    : lineIds.slice();

  // Permutation: remove `fromIndex`, insert at `toIndex`. newOrder[k] =
  // ORIGINAL parsed index of the line now sitting at position k.
  const rest = [];
  for (let i = 0; i < N; i++) if (i !== fromIndex) rest.push(i);
  const newOrder = [...rest.slice(0, toIndex), fromIndex, ...rest.slice(toIndex)];

  // Reassemble the raw lyrics — raw lyric slot k receives the text of the line
  // now at position k; section headers, blanks, stage directions untouched.
  const rawMap = mapLineIndexToRawIndex(lyrics, knownSections);
  const rawLines = (lyrics || '').split('\n');
  for (let k = 0; k < N; k++) {
    const rawIdx = rawMap[k];
    if (rawIdx != null) rawLines[rawIdx] = parsed[newOrder[k]].text;
  }
  const newLyrics = rawLines.join('\n');
  const newLineIds = newOrder.map(idx => baseIds[idx]);

  // Re-key delivery_anchors by stable line_id (same transition-tolerant
  // resolution as refreshOrderWithinSections): line_id never changes, only
  // line_index moves to the line's new position.
  const idToIndex = new Map();
  baseIds.forEach((id, i) => { if (id != null) idToIndex.set(id, i); });
  const newIndexOf = new Map();
  newOrder.forEach((idx, k) => newIndexOf.set(idx, k));
  const nextAnchors = (anchors || []).map(a => {
    if (!a) return a;
    const origIdx = (a.line_id != null && idToIndex.has(a.line_id)) ? idToIndex.get(a.line_id) : a.line_index;
    const newPos = (origIdx != null && newIndexOf.has(origIdx)) ? newIndexOf.get(origIdx) : a.line_index;
    return { ...a, line_index: newPos };
  }).sort((a, b) => (a.line_index ?? 0) - (b.line_index ?? 0));

  return { ok: true, changed: true, lyrics: newLyrics, lineIds: newLineIds, anchors: nextAnchors, newOrder };
}

// Exported for consumers that need the PARSED content lines (headers, blanks,
// and stage-direction-only lines skipped) — e.g. ActiveAnchorGuide's text
// lookup, where indexing the raw split('\n') array by parsed line_index shows
// a section header instead of the pinned lyric.
export function parseLines(lyricsText, knownSections = null) {
  const out = [];
  let section = null;
  for (const raw of (lyricsText || '').split('\n')) {
    const trimmed = raw.trim();
    if (/^\[.+\]$/.test(trimmed)) {
      const candidate = trimmed.replace(/[\[\]]/g, '');
      if (matchesKnownSection(candidate, knownSections)) {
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

function buildLine({ line, lineId, lineIndex, ordinal, section, sectionKey, lineStart, lineEnd, bpm, barsPerLine }) {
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
    line_id: lineId,
    line_index: lineIndex,
    ordinal,
    section: section || null,
    section_key: sectionKey || null,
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
  // Resolve each anchor to a line index — line_id first (stable across
  // inserts/reorders/text edits), line_index fallback for legacy anchors
  // minted before the line_id migration. Same transition-tolerant rule as
  // the lock-map proposed_range sibling pattern.
  const idToIndex = new Map();
  lines.forEach((l, i) => { if (l.line_id) idToIndex.set(l.line_id, i); });
  const resolved = anchors.map(a => {
    if (!a) return null;
    if (a.line_id != null && idToIndex.has(a.line_id)) {
      return { ...a, _idx: idToIndex.get(a.line_id) };
    }
    if (a.line_index != null) {
      return { ...a, _idx: a.line_index };
    }
    return null;
  }).filter(Boolean);
  if (!resolved.length) {
    return lines.map(l => ({ ...l, confidence_status: 'estimated' }));
  }
  const sorted = resolved.sort((a, b) => a._idx - b._idx);
  const anchorByLine = new Map(sorted.map(a => [a._idx, a]));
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
  // OVERLAP / OUT-OF-ORDER GUARD: only interpolate across a strictly POSITIVE
  // span. When two anchors share a time (overlap) or cross (a later line pinned
  // earlier than an earlier line), the span is ≤ 0 and a naive linear interp
  // would re-stamp every line between them with DECREASING times — their ticks
  // sweep right-to-left on the timeline, which reads as the section "flipping"
  // the moment you tag it. Skip those segments: the in-between lines keep their
  // bar-math estimated onsets (already set above) and stay put. Only genuinely
  // ordered anchor pairs drag their neighbors, and only forward.
  for (let k = 0; k < sorted.length - 1; k++) {
    const a = sorted[k], b = sorted[k + 1];
    const la = a._idx, lb = b._idx;
    if (lb - la <= 1) continue;
    const span = b.anchored_start_sec - a.anchored_start_sec;
    if (span <= 0) continue;
    const step = span / (lb - la);
    for (let i = la + 1; i < lb; i++) {
      if (i < 0 || i >= out.length) continue;
      const onset = a.anchored_start_sec + (i - la) * step;
      out[i] = { ...out[i], predicted_start_sec: round3(onset), predicted_end_sec: round3(onset + step), confidence_status: 'interpolated' };
    }
  }
  // Extrapolate before the first anchor (bar-math spacing backward from it).
  // OVERLAP GUARD (symmetric to the interpolation skip): when the first anchor
  // shares/crosses the second (first.time >= second.time), it's part of an
  // overlap — extrapolating backward from it would yank every earlier line left
  // out of song position, the "outer lyrics rearrange when I overlap" symptom.
  // Skip and let those lines keep their bar-math onsets. Single anchor is never
  // an overlap, so it still seeds the beat grid outward.
  const first = sorted[0];
  const firstIsOverlap = sorted.length >= 2 && first.anchored_start_sec >= sorted[1].anchored_start_sec;
  if (!firstIsOverlap) {
    for (let i = first._idx - 1; i >= 0; i--) {
      const onset = out[i + 1].predicted_start_sec - barDuration;
      out[i] = { ...out[i], predicted_start_sec: round3(onset), predicted_end_sec: round3(onset + barDuration), confidence_status: 'extrapolated' };
    }
  }
  // Extrapolate after the last anchor — same overlap guard: when the last
  // anchor shares/crosses the prior one, extrapolating forward would pull
  // every later line left. Skip so they stay at bar-math.
  const last = sorted[sorted.length - 1];
  const lastIsOverlap = sorted.length >= 2 && last.anchored_start_sec <= sorted[sorted.length - 2].anchored_start_sec;
  if (!lastIsOverlap) {
    for (let i = last._idx + 1; i < out.length; i++) {
      const onset = out[i - 1].predicted_start_sec + barDuration;
      out[i] = { ...out[i], predicted_start_sec: round3(onset), predicted_end_sec: round3(onset + barDuration), confidence_status: 'extrapolated' };
    }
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
export function buildDeliveryPrediction({ lyrics, bpm, arrangementStructure, trackName, barsPerLine = DEFAULT_BARS_PER_LINE, anchors, bpmSource = null, crossCheck = null, lineIds = null, sectionBoundaries = null }) {
  if (!lyrics || !String(lyrics).trim() || !bpm) return null;
  const spb = secondsPerBar(bpm);
  const barDuration = barsPerLine * spb;

  const sections = Array.isArray(arrangementStructure) ? arrangementStructure : [];
  // OCCURRENCE-BASED declared-section resolution. Repeated headers are a
  // normal song shape — "build" and "hook" each appear twice in Fay'Zahh's
  // arrangement — but a name-keyed lookup (the old byName.get) resolved EVERY
  // occurrence to the SAME declared entry, so a repeated group re-anchored at
  // that section's start_sec and the back half of the lyrics folded back over
  // the front: the "starts over at verse 1 / lyrics never complete" symptom.
  // Instead each header text maps to the declared name it matched on FIRST
  // occurrence, and repeats consume that name's declared occurrences IN
  // ORDINAL ORDER (first "[build]" group → declared build #1, second →
  // declared build #2). Exhausted → declared=null → the group continues at
  // cumulativeSec (forward, never restart).
  const declaredByName = new Map(); // normName -> declared sections in ordinal order
  sections.forEach(s => {
    const n = normSection(s?.name);
    if (!n) return;
    if (!declaredByName.has(n)) declaredByName.set(n, []);
    declaredByName.get(n).push(s);
  });
  const consumedByName = new Map(); // normName -> occurrences consumed so far
  const headerDeclaredName = new Map(); // normFull(header) -> declared normName matched on first occurrence
  const resolveDeclared = (sectionText) => {
    if (!sectionText) return null;
    const full = normSection(sectionText);
    // Repeat of a header we've already resolved: consume the NEXT occurrence
    // of the same declared name; exhausted means continue forward, not restart.
    const prevName = headerDeclaredName.get(full);
    if (prevName) {
      const list = declaredByName.get(prevName);
      const i = consumedByName.get(prevName) || 0;
      if (list && i < list.length) {
        consumedByName.set(prevName, i + 1);
        return list[i];
      }
      return null;
    }
    const take = (n) => {
      const list = declaredByName.get(n);
      if (!list) return null;
      const i = consumedByName.get(n) || 0;
      if (i >= list.length) return null;
      consumedByName.set(n, i + 1);
      return list[i];
    };
    const headNorm = normSection(String(sectionText).split(/\s[-–]\s|,/)[0]);
    // Same tolerant match as matchesKnownSection: exact full, exact head,
    // then any declared name extending the head (ordinal order). Each match
    // is a one-time grant recorded per header text — repeats never re-anchor.
    let hit = take(full);
    let hitName = full;
    if (!hit && headNorm && headNorm !== full) { hit = take(headNorm); hitName = headNorm; }
    if (!hit && headNorm) {
      for (const [n] of declaredByName) {
        if (n.startsWith(headNorm)) { hit = take(n); hitName = n; if (hit) break; }
      }
    }
    if (hit) headerDeclaredName.set(full, hitName);
    return hit;
  };
  // Known section names (normalized) so parseLines can distinguish real
  // [SECTION] headers from descriptive stage-direction brackets.
  const knownSections = new Set(sections.map(s => normSection(s?.name)).filter(Boolean));

  const lines = parseLines(lyrics, knownSections);
  if (!lines.length) return null;

  // line_ids: parallel array to parsed lyric lines (Option B). Assigned once,
  // persisted on the intent, stable across rebuilds regardless of text edits.
  // Length mismatch = the parallel array and lyrics desynced — loud warning,
  // never silent truncation (reconcileLineIds).
  const safeLineIds = reconcileLineIds(lineIds, lines.length);

  // Artist-pinned section windows (Vocal DAWgI section lane) — the section-level
  // sibling of delivery_anchors. Keyed by OCCURRENCE: `<normName>#<n>` of the
  // n-th group carrying that section name in parsed lyric order ('hook#2' =
  // the second Hook group), so repeated headers pin independently. Pinned start
  // overrides BOTH the declared start_sec hint and cumulative bar-math; a pinned
  // end hands the next unpinned group a forward anchor instead of estimated
  // accumulation. Unpinned groups keep their estimates untouched — a pin never
  // moves a section the artist didn't pin.
  const boundaryBySection = new Map();
  if (Array.isArray(sectionBoundaries)) {
    for (const b of sectionBoundaries) {
      if (b && b.section_key != null) boundaryBySection.set(b.section_key, b);
    }
  }

  const groups = groupLinesBySection(lines);
  let cumulativeSec = 0;
  const outLines = [];
  let lineIndex = 0;
  const groupOccurrence = new Map(); // normName -> occurrences seen so far (for section_key)

  for (const group of groups) {
    const declared = resolveDeclared(group.section);
    // Occurrence key — the n-th group with this section name in parsed order.
    // Null-section groups (lyrics before the first header) get no key and are
    // never pinnable.
    const groupNorm = group.section ? normSection(group.section) : '';
    const occ = groupNorm ? (groupOccurrence.get(groupNorm) || 0) + 1 : 0;
    if (groupNorm) groupOccurrence.set(groupNorm, occ);
    const sectionKey = groupNorm ? `${groupNorm}#${occ}` : null;
    const pinned = sectionKey != null ? boundaryBySection.get(sectionKey) : null;
    // Section anchor: artist pin wins; then the declared start_sec hint;
    // otherwise accumulate from prior groups' durations.
    const anchorSec = (pinned && pinned.start_sec != null)
      ? pinned.start_sec
      : (declared && declared.start_sec != null) ? declared.start_sec : cumulativeSec;
    const groupDuration = group.lines.length * barsPerLine * spb;

    group.lines.forEach((line, j) => {
      const lineStart = anchorSec + j * barsPerLine * spb;
      const lineEnd = lineStart + barsPerLine * spb;
      outLines.push(buildLine({
        line, lineId: safeLineIds[lineIndex], lineIndex, ordinal: lineIndex + 1, section: group.section, sectionKey,
        lineStart, lineEnd, bpm, barsPerLine,
      }));
      lineIndex++;
    });

    // A pinned end anchors the NEXT unpinned group forward in time; without one,
    // cumulative bar-math continues as before. Per-line timing inside the pinned
    // window stays bar-math (the artist pins individual lines via
    // delivery_anchors for precision — the section pin fixes the boundary, not
    // every line).
    cumulativeSec = (pinned && pinned.end_sec != null) ? pinned.end_sec : anchorSec + groupDuration;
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