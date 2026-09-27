// Frenzy's commentary discipline — the rules deciding whether a candidate
// line earns airtime: evidence confidence, section-aware absence, one mention
// per issue, and a line budget. Pure functions, no React, no LLM.

import { isInseparable } from './spectralSeparability';

export const CONFIDENCE_THRESHOLD = 0.7;
export const MIN_LINE_SPACING_SEC = 20;

// ~1 line per 30s of track (a 3-minute track gets ~6). Unknown duration gets a
// sensible default so a broken <audio> element can't zero the budget.
export function lineBudget(trackDuration) {
  if (!Number.isFinite(trackDuration) || trackDuration <= 0) return 6;
  return Math.max(3, Math.ceil(trackDuration / 30));
}

// element (lowercase) → { status: 'locked' | 'calibrated' | 'estimate' }.
// Entries missing range_status count as estimates — the schema doctrine says
// collisions read from estimate ranges are unreliable, so they are never voiced.
export function reliabilityOf(lockMap) {
  const out = {};
  for (const e of lockMap || []) {
    const name = String(e?.element || '').toLowerCase().trim();
    if (!name) continue;
    const status = e?.range_status === 'locked' || e?.range_status === 'calibrated' ? e.range_status : 'estimate';
    out[name] = { status };
  }
  return out;
}

// ── Section awareness ────────────────────────────────────────────────────────
const NON_VOCAL_NAME = /break|intro|outro|drop|instrumental|interlude|solo|build|skit/i;
const NON_VOCAL_ENERGY = new Set(['sparse', 'breakdown', 'drift', 'build']);

// The declared section covering time t, from declared_intent.arrangement_structure.
// start_sec hints win when present; otherwise windows split the track evenly by
// ordinal (Suno render lengths drift between takes, so hints are optional).
export function currentSectionAt(sections, t, duration) {
  const list = [...(sections || [])].filter((s) => s && s.name).sort((a, b) => (a.ordinal || 0) - (b.ordinal || 0));
  if (!list.length) return null;
  let hit = null;
  if (list.some((s) => Number.isFinite(Number(s.start_sec)))) {
    hit = list.find((s, i) => {
      const start = Number(s.start_sec);
      if (!Number.isFinite(start)) return false;
      const next = list[i + 1];
      const end = Number.isFinite(Number(s.end_sec)) ? Number(s.end_sec)
        : next && Number.isFinite(Number(next.start_sec)) ? Number(next.start_sec)
        : Infinity;
      return t >= start && t < end;
    });
  } else if (Number.isFinite(duration) && duration > 0) {
    hit = list[Math.min(list.length - 1, Math.floor((Math.max(0, t) / duration) * list.length))];
  }
  if (!hit) return null;
  const fills = new Set(
    (hit.gap_slots || [])
      .map((g) => String(g?.fill_element || '').toLowerCase().trim())
      .filter(Boolean)
  );
  const vocalsExpected = !NON_VOCAL_NAME.test(hit.name) && !NON_VOCAL_ENERGY.has(hit.energy);
  // Timing trust: only a section the artist actually MARKED (finite start_sec)
  // counts as known. The even-split fallback is a guess, and nothing acts on
  // an estimate alone — absence claims are blocked while timing is unknown.
  const timingKnown = Number.isFinite(Number(hit.start_sec));
  return { name: hit.name, energy: hit.energy || null, fills, vocalsExpected, timingKnown };
}

// ── Issue fingerprints ──────────────────────────────────────────────────────
// One issue = element + issue type ("bass:mud"). First occurrence gets the
// line; later ones only bump a counter the summary can call back once.
const ISSUE_RULES = [
  ['collision', /collision|clash|clashing|fighting (over|for|with)|peaking together|stacked on/i],
  ['mud', /\bmud|low-?mid|cloudy|clouding|smear|oatmeal|mush/i],
  ['buried', /buried|drowned|masked|swallow|can'?t hear (the|it|that|your)/i],
  ['missing', /missing|absent|nowhere|never (shows up|shows|comes in|enters)|no sign of|isn'?t there|no (vocals?|singing|voice|hook)|where'?d .{0,24} go|went (quiet|silent)|sound.{0,12}empty|nobody'?s? singing|disappear|vanish/i],
  ['dominating', /dominating|too loud|overpower|walking (all )?over|too hot|busting|drown\w*\s+out|suffocat\w*|eat(ing)?\s+(the|up)|hogging|out of hand|taking over|stealing|bulldoz\w*|steamroll\w*|crowding out|swamping/i],
  ['quiet', /too quiet|too low\b|lost in the mix|underneath everything/i],
  ['harsh', /harsh|tinny|grating|piercing|ear-?splitting/i],
  ['timing', /off-?(beat|grid)|rushing|dragging|\bflams?\b/i],
];

export function inferIssue(msg) {
  for (const [slug, re] of ISSUE_RULES) if (re.test(msg)) return slug;
  return 'levels';
}

export function inferElement(msg, elementNames) {
  // First-mention wins: the element a line names FIRST is almost always its
  // subject ("the keys are suffocating the drums and vocals" is about the KEYS).
  // Longest-first matching used to grab the longest name in the sentence
  // ("vocals"), mis-fingerprinting the line so the real culprit could repeat.
  // Ties at the same position go to the longer name ("sub bass" over "bass").
  let best = null;
  let bestPos = Infinity;
  let bestLen = -1;
  for (const n of elementNames || []) {
    const esc = String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`, 'i').exec(String(msg || ''));
    if (!m) continue;
    const pos = m.index + m[1].length;
    if (pos < bestPos || (pos === bestPos && String(n).length > bestLen)) {
      best = n;
      bestPos = pos;
      bestLen = String(n).length;
    }
  }
  return best ? String(best).toLowerCase() : 'mix';
}

// One issue, one mention — and one ISSUE per element per listen. "Too loud"
// phrasings come back as collision on critiques but dominating on vibes
// depending on wording; to the listener they are the SAME complaint, so the
// fingerprint collapses collision onto dominating. Without this, one keys
// problem fragments into two slots and gets voiced twice.
export const fingerprintOf = (element, issue) => {
  const slug = String(issue || '').toLowerCase().trim();
  return `${element}:${slug === 'collision' ? 'dominating' : slug}`;
};
export function fingerprintFromMessage(msg, elementNames) {
  return fingerprintOf(inferElement(msg, elementNames), inferIssue(msg));
}

// Fingerprints persisted before collision folded onto dominating still read
// "element:collision". Seeding must normalize them into the canonical slot,
// or a re-entered room forgets those issues were ever voiced.
export function normalizeFingerprint(fp) {
  const s = String(fp || '');
  const i = s.lastIndexOf(':');
  if (i === -1) return s;
  const issue = s.slice(i + 1);
  return s.slice(0, i + 1) + (issue === 'collision' ? 'dominating' : issue);
}

// ── The gate ────────────────────────────────────────────────────────────────
// One candidate in, one verdict out: { pass, reason?, confidence?, fingerprint? }.
// Hard rules first (estimate ranges, absence, repeats), then the 0.7 bar.
// Praise is budgeted but not evidence-gated; issues are.
export function gateCandidate(candidate, { reliability, section, fingerprints, elementNames, inseparablePairs = [] }) {
  const msg = String(candidate.msg || '');
  const type = String(candidate.type || '');
  const isPraise = /praise/i.test(type);
  const el = String(candidate.element || '').toLowerCase().trim() || inferElement(msg, elementNames);
  const rel = (reliability || {})[el];
  const issueSlug = String(candidate.issue || '').toLowerCase().trim() || inferIssue(msg);

  // Estimate-range instruments never back an issue — describe at most.
  if (rel && rel.status === 'estimate' && !isPraise) {
    return { pass: false, reason: 'estimate_range' };
  }
  // SEPARABILITY: a candidate issue naming TWO inseparable elements fails the
  // gate — their series correlate at r >= 0.9, so any collision/burial claim
  // between them is the same energy blob measured twice, not a mix problem.
  if (!isPraise && Array.isArray(inseparablePairs) && inseparablePairs.length > 0) {
    const mentioned = (elementNames || []).filter((n) =>
      new RegExp(`(^|[^a-z0-9])${String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i').test(msg)
    );
    for (let i = 0; i < mentioned.length; i++) {
      for (let j = i + 1; j < mentioned.length; j++) {
        if (isInseparable(inseparablePairs, mentioned[i], mentioned[j])) {
          return { pass: false, reason: 'inseparable_elements' };
        }
      }
    }
  }
  // Absence is only an issue where the intent declares the element.
  if (issueSlug === 'missing') {
    if (!section) return { pass: false, reason: 'missing_without_declared_structure' };
    if (!section.timingKnown) return { pass: false, reason: 'missing_timing_unknown' };
    if (/vocal|lead|voice/i.test(el) && !section.vocalsExpected) {
      return { pass: false, reason: 'vocals_correctly_absent' };
    }
    if (!/vocal|lead|voice/i.test(el) && !section.fills.has(el)) {
      return { pass: false, reason: 'not_declared_for_section' };
    }
  }
  // One issue, one mention: a repeat only bumps the counter.
  const fp = fingerprintOf(el, issueSlug);
  if (fingerprints && fingerprints[fp]) {
    fingerprints[fp] = fingerprints[fp] + 1;
    return { pass: false, reason: 'already_mentioned', fingerprint: fp, count: fingerprints[fp] };
  }
  // Confidence bar — issues only.
  let conf = Number(candidate.confidence);
  if (!Number.isFinite(conf) || conf < 0 || conf > 1) conf = 0.75;
  if (!isPraise && conf < CONFIDENCE_THRESHOLD) {
    return { pass: false, reason: 'low_confidence', confidence: conf };
  }
  return { pass: true, confidence: conf, fingerprint: fp };
}

// ── Finished-line check for vibe lines (reactions / lyric takes) ─────────────
// Vibes aren't evidence-backed critiques, so the full gate doesn't apply — but
// two hard rules follow her onto EVERY kind of line: never claim an absence the
// intent doesn't declare, and never re-voice an issue another line covered.
// Pure vibes ("ok, I see") carry no fingerprint and pass freely.
export function gateVibeLine(candidate, { section, fingerprints, elementNames }) {
  const msg = String(candidate.msg || '');
  const el = inferElement(msg, elementNames);
  const issueSlug = inferIssue(msg);
  const namesVocal = /vocal|lead|voice/i.test(el) || (el === 'mix' && /vocal|lead|voice/i.test(msg));
  // Absence: only when the line actually names an element — a lyric quote or a
  // pure vibe is never a production claim.
  if (issueSlug === 'missing' && (el !== 'mix' || namesVocal)) {
    if (!section) return { pass: false, reason: 'missing_without_declared_structure' };
    if (!section.timingKnown) return { pass: false, reason: 'missing_timing_unknown' };
    if (namesVocal && !section.vocalsExpected) return { pass: false, reason: 'vocals_correctly_absent' };
    if (!namesVocal && !section.fills.has(el)) return { pass: false, reason: 'not_declared_for_section' };
  }
  // Only a vibe that NAMES an element counts as mentioning an issue — a pure
  // vibe or a lyric quote never poisons a fingerprint slot.
  const fp = el === 'mix' ? null : fingerprintOf(el, issueSlug);
  if (!fp) return { pass: true, fingerprint: null }; // pure vibe — nothing to repeat
  if (fingerprints && fingerprints[fp]) {
    fingerprints[fp] = fingerprints[fp] + 1;
    return { pass: false, reason: 'already_mentioned', fingerprint: fp };
  }
  return { pass: true, fingerprint: fp };
}

// ── Lyric critique fingerprints ──────────────────────────────────────────────
// Lyric lines carry their own fingerprint family so a challenge concession
// settles the writing point room-wide (persisted via conceded_fingerprints)
// and the end-of-track summary can never re-raise a conceded lyric issue.
const LYRIC_ISSUE_RULES = [
  ['spelling', /spell|typo|grammar|misspell|mis-?spelled?|error/i],
  ['syllables', /syllab|mouthful|wordy|too many words|cramped|doesn'?t fit|too long for/i],
  ['phrasing', /phras|clunky|awkward|flow|word choice|hook|writ|line|rhyme|rhyme|structure/i],
];

export function classifyLyricIssue(msg) {
  for (const [slug, re] of LYRIC_ISSUE_RULES) if (re.test(String(msg || ''))) return slug;
  return 'phrasing';
}

export const lyricFingerprint = (msg) => `lyrics:${classifyLyricIssue(msg)}`;

// ── Unmeasured production claims ─────────────────────────────────────────────
// Clipping, headroom, gain staging, true peak and compression/sidechain
// behavior are never measured by the room's scans — Master Gate data is not
// part of a live room — so any line claiming them is unevidenced and dies at
// the gate, whatever its confidence.
const UNMEASURED_CLAIM_RE =
  /\bclip(s|ped|ping)?\b|\bheadroom\b|\bgain\s?stag(e|ing)\b|true\s?peak|over-?compress\w*|\bcompress(ed|ing|ion|or)?\b|\bside-?chain(ed|ing)?\b/i;

export function makesUnmeasuredClaim(msg) {
  return UNMEASURED_CLAIM_RE.test(String(msg || ''));
}

// ── The budget ───────────────────────────────────────────────────────────────
// Rank by confidence x severity, keep only what the budget allows, and never
// land two lines within MIN_LINE_SPACING_SEC of each other (lines already
// posted in this pass included).
export function applyBudget({ candidates, postedTs = [], remaining = 0 }) {
  const scored = [...(candidates || [])]
    .sort((a, b) => (b.confidence * (b.severity || 1)) - (a.confidence * (a.severity || 1)))
    .slice(0, Math.max(0, remaining));
  const taken = [...(postedTs || [])];
  const kept = [];
  for (const c of scored.sort((a, b) => a.timestamp - b.timestamp)) {
    if (taken.some((t) => Math.abs(t - c.timestamp) < MIN_LINE_SPACING_SEC)) continue;
    taken.push(c.timestamp);
    kept.push(c);
  }
  return kept;
}