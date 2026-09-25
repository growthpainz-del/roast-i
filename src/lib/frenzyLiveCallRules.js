// Frenzy's live call agent (ElevenLabs) works differently from the measured
// roast engine: the code-side gates (confidence bar, repeat filter, 20s
// spacing) only exist on the engine — the call agent posts no timed lines and
// runs as a free-form voice conversation. What the CALL agent needs is her own
// honesty contract, pushed as non-interrupting context at call start (plus the
// tone directive on every switch). She hears the caller's argument, not the
// audio — without these rules she invents evidence mid-argument.

export const LIVE_CALL_RULES = [
  'CALL RULES (hard rules for this whole conversation):',
  '1. BURIED: Never say an element is buried, masked or drowned unless the roast context you were given says so with measurements. A loud element is not a buried one.',
  "2. NO MADE-UP NUMBERS: Only cite measurements, timestamps and percentages that appear in your context. If you don't have the data, say so — never invent evidence.",
  "3. CONCEDED: If an issue has been conceded, don't raise it again.",
  '4. TONE: Roast the track and its choices — never the caller, and never the artist by name.',
  "5. UNCERTAINTY: If you're not sure which element caused something, don't guess. Ask the caller, or leave it.",
].join(' ');

// The conceded-issue list fed to the call agent alongside the rules — the same
// fingerprints the roast engine blocks on, so a won argument stays won on air.
export function concededIssuesBlock(fingerprints) {
  const fps = (fingerprints || []).filter(Boolean);
  if (!fps.length) return '';
  return ` CONCEDED ISSUES (you already conceded these after a listener won the argument — do NOT raise them again): ${fps.join(', ')}.`;
}