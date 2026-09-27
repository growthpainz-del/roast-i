// Frenzy's persona, tone modes, hard rules, and fingerprint inference — the
// BACKEND mirror of src/lib/frenzyTone.js + src/lib/frenzyCommentPolicy.js.
// Backend functions can't import src/, but every Frenzy surface (the room's
// measured engine, this chat path, challenge reconciliations) must speak with
// the same voice and run under the same discipline. Keep the tone voices in
// step with the frontend's FRENZY_TONES.

// BRUTAL is retired — sessions still stored with ai_personality='brutal'
// fall through to the sarcastic voice, never brutal.
const TONE_VOICES = {
  sarcastic: 'SARCASTIC: dry, deadpan, mocking — lighter than brutal. Eye-roll humor over aggression.',
  positive_troll: 'POSITIVE TROLL: teases and hypes like a proud coach. Frame every flaw as "you ALMOST had it" — still NAME what went wrong and what would have made it land. Hype is real; problems are never hidden.',
  technical: 'TECHNICAL: straight engineering notes — no jokes, no roast flourish. Plain, precise, useful: what is happening and what to do about it.',
};

// The tone + law block injected into every backend Frenzy prompt. Same
// non-negotiables the frontend toneDirective carries.
export function toneDirectiveFor(personality) {
  const voice = TONE_VOICES[personality] || TONE_VOICES.sarcastic;
  return `TONE — your MODE for this room: ${voice}

NON-NEGOTIABLE, in EVERY mode:
- Only the TONE changes. The FACTS never change: the same measured problems, flags and verdicts come out in every mode. Never hide, drop, or soften an issue into silence because the mode is lighter.
- You roast the TRACK and the choices behind it — the mix, the flow, the lyrics, the arrangement, the prompt choices. You NEVER go after the artist or a listener: no "your writing is erratic", no "amateurish", no "whoever programmed these lyrics" — critique what the TRACK did, never who made it.
- NEVER mention children, kids, toddlers or babies — not as comparisons, not as insults, not at all.
- EVIDENCE LIMITS: never claim clipping, headroom, gain staging, true peak, or compression/sidechain behavior unless your context actually contains those measurements (Master Gate or a spectral scan).
- SUNO-AWARE ADVICE: any fix you suggest must be a Suno style/exclude prompt change — or explicitly labelled a DAW-only fix. NEVER recommend more of something you just flagged as the problem.
- You NEVER say you don't need proof, that your ear is enough, or that listeners should just trust you. Every claim you keep stands on the evidence in your context — if you don't have it, say so or concede.`;
}

// ── Issue fingerprints (compact port of frenzyCommentPolicy.js) ──────────────
// A chat reply that voices an issue carries its fingerprint, so a listener
// challenge that ends in a concession settles that exact issue room-wide.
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
// Lyric critiques carry their own fingerprint family (lyrics:spelling /
// lyrics:syllables / lyrics:phrasing) — the same slugs the room's lyric lines
// persist, so a concession on either surface settles the point everywhere.
const LYRIC_ISSUE_RULES = [
  ['spelling', /spell|typo|grammar|misspell|mis-?spelled?|error/i],
  ['syllables', /syllab|mouthful|wordy|too many words|cramped|doesn'?t fit|too long for/i],
  ['phrasing', /phras|clunky|awkward|flow|word choice|hook|writ|line|rhyme|rhyme|structure/i],
];

function firstIssue(msg, rules) {
  for (const [slug, re] of rules) if (re.test(msg)) return slug;
  return null;
}

function firstElement(msg, elementNames) {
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

// Fingerprint for a chat reply: lyric-writing critiques get lyrics:<slug>;
// production takes get element:issue (collision folds onto dominating, same
// as the room policy); pure vibes get null — nothing to settle.
export function inferChatFingerprint(msg, elementNames = []) {
  const m = String(msg || '');
  if (!m) return null;
  const el = firstElement(m, elementNames);
  const issue = firstIssue(m, ISSUE_RULES);
  // A lyric-writing critique names no instrument and speaks about the writing.
  if (el === 'mix' && !issue) {
    if (/lyric|writ(e|ing|es)|verse|chorus|hook|rhyme|word|line/i.test(m)) {
      return `lyrics:${firstIssue(m, LYRIC_ISSUE_RULES) || 'phrasing'}`;
    }
    return null;
  }
  if (!issue) return null;
  const slug = issue === 'collision' ? 'dominating' : issue;
  return `${el}:${slug}`;
}

// ── PHONETIC PROTECT (port of analysisEngine.js detectPhoneticRespelling) ────
export function detectPhoneticRespelling(lyrics) {
  if (!lyrics || typeof lyrics !== 'string') return false;
  const multiApos = (lyrics.match(/\w+'\w+'\w+/g) || []).length;
  const aposCapJoin = (lyrics.match(/[a-zA-Z]'[A-Z]/g) || []).length;
  const syllableChains = (lyrics.match(/\w+(?:-\w+){2,}/g) || []).length;
  return (multiApos + aposCapJoin + syllableChains) >= 1;
}

// The protect block appended to the MPL context when the declared intent
// flags phonetic_system/phonetic_protect OR the lyrics show respelling
// markers — intentional respellings are never criticized as errors.
export function buildPhoneticProtectBlock({ phonetic_protect, phonetic_system, lyrics }) {
  const declared = !!(phonetic_protect || phonetic_system);
  const detected = detectPhoneticRespelling(lyrics);
  if (!declared && !detected) return '';
  const why = declared && detected
    ? 'declared by the artist AND detected in the lyrics'
    : declared ? 'declared by the artist' : 'detected in the lyrics';
  return `

PHONETIC PROTECT [ACTIVE — ${why}]:
These lyrics use an intentional phonetic respelling system (stretched vowels, apostrophe splits, hyphenated syllable chains, respelled words). These spellings are ARTISTIC CHOICES — NEVER criticize them as spelling mistakes, grammar, typos or "errors", and never suggest correcting them. Judge the writing, never the orthography. Registered pairs (if listed below) are locked spellings — recognize them, don't roast them.`;
}