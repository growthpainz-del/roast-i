// Self-contained data + lookup for the Phonetic Roaster tool.
// Lookup priority: MPL → CMUdict → heuristic syllabification (marked GUESS).

export const PR_COLORS = {
  bg: "#16130F", panel: "#1E1A15", amber: "#F2A93B", green: "#4ADE94",
  vermilion: "#E2552B", blue: "#5BA8D6", gold: "#FFD700", purple: "#A78BFA", cream: "#F0E6D2",
};

// Master Phonetic Library — keyed by lowercase word/phrase.
// Each: { ov (override), fx (sonic effect|null), st (dna|master|lock), uc (use_case), pa (persona) }
export const MPL = {
  "the": { ov: "thuh", fx: null, st: "dna", uc: "FLOW", pa: "universal" },
  "little": { ov: "LIH-tull", fx: "staccato lock", st: "lock", uc: "CHOP", pa: "tribal-chrome" },
  "remember": { ov: "ree-MEM-buh", fx: "warm sustain", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "forever": { ov: "for-EH-vur", fx: "ringing tail", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "dancing": { ov: "DAN-sin", fx: "bounce", st: "dna", uc: "PUNCH", pa: "tribal-chrome" },
  "freedom": { ov: "FREE-dum", fx: "open vowel", st: "master", uc: "PUNCH", pa: "sour-cherry" },
  "shackles": { ov: "SHAK-ullz", fx: "hard k-stop", st: "lock", uc: "CHOP", pa: "tribal-chrome" },
  "creak": { ov: "kreeeK", fx: "door-hinge squeal", st: "lock", uc: "FOLEY", pa: "adhd" },
  "ghostly": { ov: "GOST-lee", fx: "airy decay", st: "dna", uc: "ATMOS", pa: "sour-cherry" },
  "frontier town": { ov: "FRUN-teer TOWN", fx: "dustbowl reverb", st: "master", uc: "ATMOS", pa: "sour-cherry" },
  "mycelium": { ov: "MY-seh-lee-um", fx: "soft sibilant spread", st: "dna", uc: "ATMOS", pa: "sour-cherry" },
  "shamans": { ov: "SHAY-munz", fx: "ritual chant", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "tonight": { ov: "tuh-NITE", fx: "bright close", st: "dna", uc: "PUNCH", pa: "tribal-chrome" },
  "comfortable": { ov: "KUMF-tuh-bull", fx: "elided middle", st: "lock", uc: "FLOW", pa: "sour-cherry" },
  "interactions": { ov: "in-ter-AK-shunz", fx: "clipped", st: "dna", uc: "CHOP", pa: "adhd" },
  "parties": { ov: "PAR-teez", fx: "bright sizzle", st: "dna", uc: "PUNCH", pa: "tribal-chrome" },
  "awkward": { ov: "AWK-werd", fx: "double-stop", st: "lock", uc: "CHOP", pa: "adhd" },
  "positivity": { ov: "PAH-zih-TIV-ih-tee", fx: "rising ladder", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "release": { ov: "ree-LEES", fx: "breath push", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "shiver": { ov: "SHIV-vur", fx: "tremolo", st: "lock", uc: "ATMOS", pa: "sour-cherry" },
  "fire": { ov: "FY-ur", fx: "bright bite", st: "dna", uc: "PUNCH", pa: "tribal-chrome" },
  "life": { ov: "LYFE", fx: "open diphthong", st: "master", uc: "PUNCH", pa: "sour-cherry" },
  "time": { ov: "TYME", fx: "sustained hum", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "real": { ov: "REE-ul", fx: "soft r", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "feel": { ov: "FEEL", fx: "warm chest", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "pain": { ov: "PAYNE", fx: "nasal strain", st: "master", uc: "PUNCH", pa: "sour-cherry" },
  "shadows": { ov: "SHAD-ohz", fx: "low smear", st: "dna", uc: "ATMOS", pa: "sour-cherry" },
  "burn": { ov: "BURN", fx: "rasp sustain", st: "lock", uc: "PUNCH", pa: "tribal-chrome" },
  "blitz": { ov: "BLITZ", fx: "hard attack", st: "lock", uc: "CHOP", pa: "tribal-chrome" },
  "sixteen": { ov: "SIX-TEEN", fx: "double tap", st: "lock", uc: "CHOP", pa: "tribal-chrome" },
  "tribal": { ov: "TRY-bull", fx: "low tom", st: "master", uc: "GROOVE", pa: "tribal-chrome" },
  "inside": { ov: "in-SYDE", fx: "close resonance", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "energy": { ov: "EN-er-jee", fx: "bright buzz", st: "dna", uc: "PUNCH", pa: "tribal-chrome" },
  "voice": { ov: "VOYS", fx: "throat chest", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "surrender": { ov: "sur-EN-der", fx: "falling arc", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "beautiful": { ov: "BYOO-tih-full", fx: "open bloom", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "dreaming": { ov: "DREE-min", fx: "airy float", st: "dna", uc: "ATMOS", pa: "sour-cherry" },
  "rise": { ov: "RYZE", fx: "lift", st: "dna", uc: "PUNCH", pa: "sour-cherry" },
  "fall": { ov: "FAWL", fx: "drop", st: "dna", uc: "PUNCH", pa: "sour-cherry" },
  "run": { ov: "RUN", fx: "drive", st: "lock", uc: "PUNCH", pa: "tribal-chrome" },
  "walk": { ov: "WAWK", fx: "stomp", st: "lock", uc: "GROOVE", pa: "tribal-chrome" },
  "heart": { ov: "HART", fx: "chest thump", st: "master", uc: "PUNCH", pa: "sour-cherry" },
  "soul": { ov: "SOHL", fx: "warm sustain", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "mind": { ov: "MYND", fx: "nasal", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "body": { ov: "BAH-dee", fx: "bounce", st: "dna", uc: "PUNCH", pa: "tribal-chrome" },
  "light": { ov: "LYTE", fx: "bright", st: "master", uc: "PUNCH", pa: "sour-cherry" },
  "dark": { ov: "DARK", fx: "low", st: "dna", uc: "ATMOS", pa: "sour-cherry" },
  "night": { ov: "NYTE", fx: "close", st: "master", uc: "ATMOS", pa: "sour-cherry" },
  "day": { ov: "DAY", fx: "open", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "love": { ov: "LUV", fx: "warm", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "desire": { ov: "dih-ZY-ur", fx: "pull", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "inspire": { ov: "in-SPY-ur", fx: "lift", st: "dna", uc: "PUNCH", pa: "sour-cherry" },
  "power": { ov: "POW-ur", fx: "chest", st: "master", uc: "PUNCH", pa: "tribal-chrome" },
  "water": { ov: "WAH-ter", fx: "flow", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "river": { ov: "RIH-vur", fx: "current", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "mountain": { ov: "MOWN-tin", fx: "tall", st: "master", uc: "ATMOS", pa: "sour-cherry" },
  "ocean": { ov: "OH-shun", fx: "swell", st: "dna", uc: "ATMOS", pa: "sour-cherry" },
  "mother": { ov: "MUTH-ur", fx: "warm", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "father": { ov: "FAH-thur", fx: "deep", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "sister": { ov: "SIS-tur", fx: "bright", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "brother": { ov: "BRUTH-ur", fx: "warm", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "children": { ov: "CHIL-drun", fx: "bright cluster", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "summer": { ov: "SUM-ur", fx: "warm", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "winter": { ov: "WIN-tur", fx: "cold", st: "dna", uc: "ATMOS", pa: "sour-cherry" },
  "morning": { ov: "MORN-in", fx: "soft open", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "evening": { ov: "EEV-nin", fx: "dim", st: "dna", uc: "ATMOS", pa: "sour-cherry" },
  "people": { ov: "PEE-pull", fx: "crowd", st: "dna", uc: "FLOW", pa: "tribal-chrome" },
  "never": { ov: "NEV-ur", fx: "soft close", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "always": { ov: "AWL-wayz", fx: "sustain", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "every": { ov: "EV-ree", fx: "elided", st: "lock", uc: "FLOW", pa: "sour-cherry" },
  "rhythm": { ov: "RIH-thum", fx: "pulse", st: "master", uc: "GROOVE", pa: "tribal-chrome" },
  "silver": { ov: "SIL-vur", fx: "bright", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "shadow": { ov: "SHAD-oh", fx: "low smear", st: "dna", uc: "ATMOS", pa: "sour-cherry" },
  "rising": { ov: "RY-zin", fx: "lift", st: "dna", uc: "PUNCH", pa: "sour-cherry" },
  "amazing": { ov: "uh-MAY-zin", fx: "bright open", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "music": { ov: "MYOO-zik", fx: "warm", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "together": { ov: "tuh-GETH-ur", fx: "blend", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "feeling": { ov: "FEEL-in", fx: "warm", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "about": { ov: "uh-BOWT", fx: "round", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "that": { ov: "that", fx: null, st: "dna", uc: "FLOW", pa: "universal" },
  "will": { ov: "will", fx: null, st: "dna", uc: "FLOW", pa: "universal" },
  "get": { ov: "get", fx: null, st: "dna", uc: "PUNCH", pa: "universal" },
  "there": { ov: "thair", fx: null, st: "dna", uc: "FLOW", pa: "universal" },
  "open": { ov: "OH-pun", fx: "release", st: "dna", uc: "FLOW", pa: "sour-cherry" },
  "fast": { ov: "FAST", fx: "hard attack", st: "lock", uc: "CHOP", pa: "tribal-chrome" },
  "rules": { ov: "ROOLZ", fx: "low", st: "master", uc: "GROOVE", pa: "tribal-chrome" },
  "awake": { ov: "uh-WAYK", fx: "bright open", st: "dna", uc: "PUNCH", pa: "sour-cherry" },
  "breathe": { ov: "BREETH", fx: "air", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "echo": { ov: "EH-ko", fx: "repeat tail", st: "dna", uc: "ATMOS", pa: "sour-cherry" },
  "hollow": { ov: "HAH-lo", fx: "cave", st: "dna", uc: "ATMOS", pa: "sour-cherry" },
  "velvet": { ov: "VEL-vit", fx: "soft pile", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "thunder": { ov: "THUN-dur", fx: "low boom", st: "master", uc: "PUNCH", pa: "tribal-chrome" },
  "whisper": { ov: "WIS-pur", fx: "airy", st: "dna", uc: "ATMOS", pa: "sour-cherry" },
  "golden": { ov: "GOL-din", fx: "warm sheen", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "broken": { ov: "BRO-kin", fx: "crack", st: "dna", uc: "PUNCH", pa: "sour-cherry" },
  "holy": { ov: "HO-lee", fx: "choir", st: "master", uc: "ATMOS", pa: "sour-cherry" },
  "wild": { ov: "WYLD", fx: "loose", st: "dna", uc: "PUNCH", pa: "tribal-chrome" },
  "hunger": { ov: "HUN-gur", fx: "drive", st: "master", uc: "PUNCH", pa: "sour-cherry" },
  "memory": { ov: "MEM-uh-ree", fx: "warm recall", st: "master", uc: "FLOW", pa: "sour-cherry" },
  "forevermore": { ov: "for-EH-vur-MOR", fx: "long tail", st: "master", uc: "FLOW", pa: "sour-cherry" },
};

// CMUdict fallback — keyed by lowercase word. { syllables: [...], stress: <index> }
export const CMU = {
  "about": { syllables: ["uh", "BOWT"], stress: 1 },
  "amazing": { syllables: ["uh", "MAY", "zin"], stress: 1 },
  "music": { syllables: ["MYOO", "zik"], stress: 0 },
  "beautiful": { syllables: ["BYOO", "tih", "full"], stress: 0 },
  "together": { syllables: ["tuh", "GETH", "ur"], stress: 1 },
  "remember": { syllables: ["ree", "MEM", "buh"], stress: 1 },
  "forever": { syllables: ["for", "EH", "vur"], stress: 1 },
  "tonight": { syllables: ["tuh", "NITE"], stress: 1 },
  "feeling": { syllables: ["FEEL", "in"], stress: 0 },
  "energy": { syllables: ["EN", "ur", "jee"], stress: 0 },
  "freedom": { syllables: ["FREE", "dum"], stress: 0 },
  "surrender": { syllables: ["sur", "EN", "der"], stress: 1 },
  "dancing": { syllables: ["DAN", "sin"], stress: 0 },
  "dreaming": { syllables: ["DREE", "min"], stress: 0 },
  "inside": { syllables: ["in", "SYDE"], stress: 1 },
  "rising": { syllables: ["RY", "zin"], stress: 0 },
  "tribal": { syllables: ["TRY", "bull"], stress: 0 },
  "rhythm": { syllables: ["RIH", "thum"], stress: 0 },
  "silver": { syllables: ["SIL", "vur"], stress: 0 },
  "shadow": { syllables: ["SHAD", "oh"], stress: 0 },
  "fire": { syllables: ["FY", "ur"], stress: 0 },
  "desire": { syllables: ["dih", "ZY", "ur"], stress: 1 },
  "inspire": { syllables: ["in", "SPY", "ur"], stress: 1 },
  "love": { syllables: ["LUV"], stress: 0 },
  "night": { syllables: ["NITE"], stress: 0 },
  "light": { syllables: ["LYTE"], stress: 0 },
  "heart": { syllables: ["HART"], stress: 0 },
  "soul": { syllables: ["SOHL"], stress: 0 },
  "mind": { syllables: ["MYND"], stress: 0 },
  "time": { syllables: ["TYME"], stress: 0 },
  "life": { syllables: ["LYFE"], stress: 0 },
  "rules": { syllables: ["ROOLZ"], stress: 0 },
  "people": { syllables: ["PEE", "pull"], stress: 0 },
  "never": { syllables: ["NEV", "ur"], stress: 0 },
  "always": { syllables: ["AWL", "wayz"], stress: 0 },
  "every": { syllables: ["EV", "ree"], stress: 0 },
  "power": { syllables: ["POW", "ur"], stress: 0 },
  "water": { syllables: ["WAH", "ter"], stress: 0 },
  "river": { syllables: ["RIH", "vur"], stress: 0 },
  "mountain": { syllables: ["MOWN", "tin"], stress: 0 },
  "ocean": { syllables: ["OH", "shun"], stress: 0 },
  "mother": { syllables: ["MUTH", "ur"], stress: 0 },
  "father": { syllables: ["FAH", "thur"], stress: 0 },
  "sister": { syllables: ["SIS", "tur"], stress: 0 },
  "brother": { syllables: ["BRUTH", "ur"], stress: 0 },
  "children": { syllables: ["CHIL", "drun"], stress: 0 },
  "summer": { syllables: ["SUM", "ur"], stress: 0 },
  "winter": { syllables: ["WIN", "tur"], stress: 0 },
  "morning": { syllables: ["MORN", "in"], stress: 0 },
  "evening": { syllables: ["EEV", "nin"], stress: 0 },
  "the": { syllables: ["thuh"], stress: 0 },
  "that": { syllables: ["that"], stress: 0 },
  "will": { syllables: ["will"], stress: 0 },
  "get": { syllables: ["get"], stress: 0 },
  "there": { syllables: ["thair"], stress: 0 },
  "open": { syllables: ["OH", "pun"], stress: 0 },
  "real": { syllables: ["REE", "ul"], stress: 0 },
  "fast": { syllables: ["FAST"], stress: 0 },
  "pain": { syllables: ["PAYNE"], stress: 0 },
  "burn": { syllables: ["BURN"], stress: 0 },
};

// Global phonetic rules — syllable-level and phrase-level.
// These define the write-time intentions that the Vocal Delivery Speed Curve
// validates against measured rendered audio (see src/lib/vocalDeliveryCurve.js).
export const GLOBAL_RULES = {
  apostrophe_slur: {
    definition: "Contracts syllables for fast, slurred delivery",
    measured_by: "syllables_per_second (high expected)",
    validated: true,
  },
  hyphen: {
    definition: "Explicit syllable break for staccato articulation",
    measured_by: "syllables_per_second (mid-range) + energy dip at break",
    validated: true,
  },
  capitalization: {
    definition: "Marks stressed syllable for emphasis",
    measured_by: "energy peak at capitalized syllable",
    validated: true,
  },
  spaced_ellipsis: {
    definition: "Marks deliberate slow, held delivery with trailing space",
    measured_by: "syllables_per_second (low) + boundary_gap (large)",
    validated: true,
  },
  trailing_consonant: {
    definition: "Hard consonant stop at phrase end for percussive close",
    measured_by: "energy drop-off rate at phrase boundary",
    validated: true,
  },
  lowercase_override: {
    definition: "Forces soft, understated delivery",
    measured_by: "energy_volatility (low)",
    validated: true,
  },
  homophone_intent: {
    definition: "Intentional word substitution for phonetic alignment",
    measured_by: "lyric-to-audio text match (future)",
    validated: false,
  },
  vowel_stretch: {
    definition: "Sustained vowel/consonant via repeated letters (drummm, Linnnnger, crrreek, goh-ohstLee) — a plateau, not a spike. The most distinctive shape in an energy curve.",
    measured_by: "energy plateau (sustained high energy, low volatility) at the stretched syllable",
    validated: false,
  },
  phrase_handoff_stagger: {
    definition: "Controls the runway/boundary-gap timing before the next phrase lands, independent of the phrase's own internal pacing markers",
    mechanism: "Extending a phrase's syllable count or weight (e.g., 'Both-Yoh'oreers' vs 'your ears') shifts the arrival timing of the following phrase without altering that following phrase's own spelling",
    measured_by: "boundary_gap metric in Vocal Delivery Speed Curve tool",
    validated: false,
    note: "Currently a felt/intentional technique confirmed by artist ear (Diamonds or Dirt session). Not yet empirically measured against BPM grid — first candidate for validation once this feature ships.",
  },
};

// Pacing rungs — re-exported from the shared ladder so the standalone dial and
// phoneticsEngine.detectPacing share ONE definition (canonical lowercase keys;
// .label/.sep/.desc preserved for the DialTab UI). Single source of truth:
// src/lib/pacingLadder.js. Reordering/renaming a rung there propagates to both.
export { PACING_RUNGS } from '@/lib/pacingLadder';

// Parse an MPL override ("ree-MEM-buh") into lowercase syllables + stress index.
function parseOverride(ov) {
  const parts = ov.split("-").filter(Boolean);
  if (!parts.length) return { syllables: [ov.toLowerCase()], stress: 0 };
  const capIdx = parts.findIndex(s => /[A-Z]/.test(s));
  return { syllables: parts.map(s => s.toLowerCase()), stress: capIdx >= 0 ? capIdx : 0 };
}

// Heuristic syllabification — split on vowel clusters. Last resort, marked GUESS.
function heuristicSyllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return [w];
  const matches = w.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]*$|[^aeiouy](?=[^aeiouy]*[aeiouy]))?/gi);
  if (!matches || matches.join("").length !== w.length || matches.length < 2) return [w];
  return matches.filter(Boolean);
}

export function normalizeWord(w) {
  return (w || "").toLowerCase().replace(/[^a-z0-9'\s-]/g, "").trim();
}

// Main lookup. Returns { source, syllables, stress, meta } or null.
export function lookupWord(rawWord) {
  const w = normalizeWord(rawWord);
  if (!w) return null;
  if (MPL[w]) {
    const e = MPL[w];
    const p = parseOverride(e.ov);
    return { source: "mpl", syllables: p.syllables, stress: p.stress, meta: { fx: e.fx, st: e.st, uc: e.uc, pa: e.pa, ov: e.ov } };
  }
  if (CMU[w]) {
    return { source: "cmu", syllables: CMU[w].syllables.map(s => s.toLowerCase()), stress: CMU[w].stress, meta: null };
  }
  return { source: "guess", syllables: heuristicSyllables(w), stress: 0, meta: null };
}

// Apply dial (stressPos 0..1, emphasis 0..1) + pacing separator to a lookup result.
export function respell(result, stressPos, emphasis, sep) {
  const n = result.syllables.length;
  let idx = n <= 1 ? 0 : Math.round(stressPos * (n - 1));
  if (idx < 0) idx = 0;
  if (idx >= n) idx = n - 1;
  const forceful = emphasis > 0.6;
  return result.syllables.map((s, i) => {
    if (i === idx) return forceful ? s.toUpperCase() : s.charAt(0).toUpperCase() + s.slice(1);
    return s;
  }).join(sep);
}