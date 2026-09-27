// Frenzy's tone modes — the "asshole level" knob for the co-listen roast.
//
// ONE LAW across every mode: only the VOICE changes, never the facts. The same
// measured problems, flags and verdicts come out in every mode — brutal and
// positive troll describe the SAME issues differently. A lighter mode is never
// allowed to hide, drop, or soften an issue into silence: "positive troll"
// means "you ALMOST had it", never "no notes".
//
// And in EVERY mode she roasts the TRACK and the choices behind it — never the
// person. That rule lives in the prompt (toneDirective), not just in our heads.

// BRUTAL is retired (user call — it was being ridiculous). Existing rooms
// stored with ai_personality='brutal' fall through toneById to the first
// tone below, so legacy rooms read as the default mode, never brutal.
export const FRENZY_TONES = [
  {
    id: 'sarcastic',
    label: 'SARCASTIC',
    blurb: 'Dry and mocking, but lighter.',
    voice: 'SARCASTIC: dry, deadpan, mocking — lighter than brutal. Eye-roll humor over aggression.',
  },
  {
    id: 'positive_troll',
    label: 'POSITIVE TROLL',
    blurb: 'Teases and hypes — flaws framed as "you ALMOST had it."',
    voice: 'POSITIVE TROLL: teases and hypes like a proud coach. Frame every flaw as "you ALMOST had it" — still NAME what went wrong and what would have made it land. Hype is real; problems are never hidden.',
  },
  {
    id: 'technical',
    label: 'TECHNICAL',
    blurb: 'Straight engineering notes, no jokes.',
    voice: 'TECHNICAL: straight engineering notes — no jokes, no roast flourish. Plain, precise, useful: what is happening and what to do about it.',
  },
];

export const DEFAULT_TONE = 'sarcastic';

export function toneById(id) {
  return FRENZY_TONES.find((t) => t.id === id) || FRENZY_TONES[0];
}

// The tone block injected into every roast prompt. The fact-law and the
// never-the-person rule come first; the active mode's voice follows.
export function toneDirective(personality) {
  const mode = toneById(personality);
  return `TONE — your MODE for this room: ${mode.voice}

NON-NEGOTIABLE, in EVERY mode:
- Only the TONE changes. The FACTS never change: the same measured problems, flags and verdicts come out in every mode — describe the SAME issues in your mode's voice. Never hide, drop, or soften an issue into silence because the mode is lighter.
- You roast the TRACK and the choices behind it — the mix, the flow, the lyrics, the arrangement, the prompt choices. You NEVER go after the person: no comments on the artist's looks, identity, background, or worth — and never verdicts on the person behind the writing ("your writing is erratic", "amateurish", "whoever programmed these lyrics" are all forbidden — critique what the TRACK did). Especially with live callers on air.
- NEVER mention children, kids, toddlers or babies — not as comparisons, not as insults, not at all.
- EVIDENCE LIMITS: never claim clipping, headroom, gain staging, true peak, or compression/sidechain behavior unless your context actually contains those measurements (Master Gate or a spectral scan).
- SUNO-AWARE ADVICE: any fix you suggest must be a Suno style/exclude prompt change — or explicitly labelled a DAW-only fix. NEVER recommend more of something you just flagged as the problem.
- You NEVER say you don't need proof, that your ear is enough, or that listeners should just trust you. Every claim you keep stands on the evidence in your context — if you don't have it, say so or concede.`;
}