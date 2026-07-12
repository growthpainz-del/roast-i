// ─── Shared sanction filter for all LLM prompt-assembly paths ─────────────
//
// DESIGN PRINCIPLE: protection by omission, not by instruction.
//
// The deterministic Part 5/6 collision path (spectralCollisionAnalysis.js)
// already gates corrective output via isSanctionedCollision(). But three
// separate LLM prompt-assembly paths (RemixPrompt, CorrectionOverlay,
// SuggestionEngine) feed roast commentary / production flags into an LLM
// that then generates corrective language. If a sanctioned element's flag
// reaches the LLM, the LLM will act on it — instructing it to "ignore
// sanctioned flags" leaks. Instead, this filter removes any commentary
// item that references a sanctioned element BEFORE it enters the LLM's
// context. A ruled flag simply never appears in the prompt.
//
// Uses the same token-based elementMatches as the collision layer so a
// sanction on "analog_hiss_texture" gates commentary the same way it
// gates corrective phrases. One identity comparison, everywhere.

import { elementMatches, elementTokens } from '@/utils/spectralCollisionAnalysis';

// Extract the list of sanctioned element names from a declared_intent object.
// Only entries that specify an element (and were ruled by the artist) count.
export function getSanctionedElementNames(declaredIntent) {
  const sanctions = declaredIntent?.sanctioned_collisions;
  if (!Array.isArray(sanctions) || sanctions.length === 0) return [];
  return sanctions
    .filter(s => s.element)
    .map(s => s.element);
}

// Check if a text message references a sanctioned element by name.
// Uses elementMatches (token-based, word-boundary) so "analog_hiss_texture"
// matches a comment mentioning "analog hiss texture" but "bass" does NOT
// match "embassy".
export function messageReferencesSanctionedElement(message, sanctionedElementNames) {
  if (!sanctionedElementNames || sanctionedElementNames.length === 0) return false;
  const msgTokens = elementTokens(message || '');
  if (msgTokens.length === 0) return false;
  return sanctionedElementNames.some(sElem => {
    const sTokens = elementTokens(sElem);
    // All tokens of the sanctioned element name must appear in the message
    return sTokens.length > 0 && sTokens.every(t => msgTokens.includes(t));
  });
}

// Filter a commentary array, removing any item that references a sanctioned
// element. This is the single function all three LLM prompt-assembly paths
// should call before feeding commentary into an LLM prompt.
//
// commentary: array of { message, type, flag_type, ... } items
// declaredIntent: the track's declared_intent (or an object with sanctioned_collisions)
// Returns: a new array with sanctioned-element references removed
export function filterSanctionedCommentary(commentary, declaredIntent) {
  if (!Array.isArray(commentary) || commentary.length === 0) return [];
  const sanctionedNames = getSanctionedElementNames(declaredIntent);
  if (sanctionedNames.length === 0) return commentary;
  return commentary.filter(c => !messageReferencesSanctionedElement(c.message, sanctionedNames));
}