import { base44 } from '@/api/base44Client';
import { FREQ_ZONES, PROMPT_WORDS } from '@/components/freq/freqData';

// Parse a frequency range string like "20–80Hz" or "800Hz–2kHz" into [low, high].
// Handles: "20-80Hz" (unit on 2nd only), "800Hz-2kHz" (mixed units), "2kHz-5kHz".
export function parseHzRange(str) {
  if (!str || typeof str !== 'string') return null;
  const normalized = str.replace(/[–—]/g, '-');
  const m = normalized.match(/(\d+)\s*(khz|hz)?\s*-\s*(\d+)\s*(khz|hz)/i);
  if (!m) return null;
  const lo = parseInt(m[1], 10);
  const hi = parseInt(m[3], 10);
  const unit1 = (m[2] || '').toLowerCase();
  const unit2 = (m[4] || '').toLowerCase();
  const loHz = unit1 ? (unit1 === 'khz' ? lo * 1000 : lo) : (unit2 === 'khz' ? lo * 1000 : lo);
  const hiHz = unit2 === 'khz' ? hi * 1000 : hi;
  return [Math.min(loHz, hiHz), Math.max(loHz, hiHz)];
}

function tokenize(str) {
  return (str || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(t => t.length > 1);
}

function overlapScore(inputTokens, targetTokens) {
  if (inputTokens.length === 0 || targetTokens.length === 0) return 0;
  const targetSet = new Set(targetTokens);
  const matches = inputTokens.filter(t => targetSet.has(t)).length;
  return matches / Math.max(inputTokens.length, targetTokens.length);
}

const MIN_MATCH_SCORE = 0.25;

// Fuzzy match input against PROMPT_WORDS and FREQ_ZONES.
// Returns { range: [low, high], source, label } or null.
export function suggestFromStatic(input) {
  if (!input || !input.trim()) return null;
  const inputLower = input.toLowerCase().trim();
  const inputTokens = tokenize(inputLower);
  if (inputTokens.length === 0) return null;

  let bestMatch = null;
  let bestScore = 0;

  for (const entry of PROMPT_WORDS) {
    const wordLower = entry.word.toLowerCase();
    const wordTokens = tokenize(wordLower);
    const score = overlapScore(inputTokens, wordTokens);
    // Asymmetric: user typed the full phrase (+0.3) vs table contains a fragment of input (+0.15).
    // The fragment direction is weak — "shimmer" is in "shimmering" but could also mean reverb shimmer.
    const inputHasPhrase = inputLower.includes(wordLower);
    const phraseHasInput = wordLower.includes(inputLower) && inputLower.length >= 3;
    const total = score + (inputHasPhrase ? 0.3 : (phraseHasInput ? 0.15 : 0));
    if (total > bestScore && total >= MIN_MATCH_SCORE) {
      const range = parseHzRange(entry.target);
      if (range) {
        bestScore = total;
        bestMatch = { range, source: 'prompt_words', label: entry.word };
      }
    }
  }

  for (const zone of FREQ_ZONES) {
    const zoneTokens = tokenize((zone.elements + ' ' + zone.prompt + ' ' + zone.name).toLowerCase());
    const score = overlapScore(inputTokens, zoneTokens);
    const inputHasZoneName = inputLower.includes(zone.name.toLowerCase());
    const total = score + (inputHasZoneName ? 0.2 : 0);
    if (total > bestScore && total >= MIN_MATCH_SCORE) {
      const range = parseHzRange(zone.range);
      if (range) {
        bestScore = total;
        bestMatch = { range, source: 'freq_zones', label: zone.name };
      }
    }
  }

  return bestMatch;
}

// LLM fallback for unmatched element names. Genre + BPM provide context so
// "bass" in trap (808 sub 30-80Hz) vs folk (upright 80-250Hz) resolve differently.
export async function suggestFromLLM(input, genre, bpm) {
  if (!input || !input.trim()) return null;
  const ctxParts = [];
  if (genre) ctxParts.push(`Genre: ${genre}`);
  if (bpm) ctxParts.push(`BPM: ${bpm}`);
  const ctx = ctxParts.join(', ');

  const result = await base44.integrations.Core.InvokeLLM({
    prompt: `You are a mix engineer helping a user declare a spectral lock map element called "${input}".${ctx ? ` Track context: ${ctx}.` : ''}

Suggest a typical Hz frequency range for this element. Be specific and grounded in standard audio engineering practice. Consider the genre context — e.g. "bass" in trap often means 808 sub at 30-80Hz, while "bass" in folk might mean upright bass at 80-250Hz.

Return the range as a JSON object with low_hz and high_hz (both integers in Hz), plus a brief one-sentence reasoning.`,
    response_json_schema: {
      type: "object",
      properties: {
        low_hz: { type: "number", description: "Lower bound of typical Hz range" },
        high_hz: { type: "number", description: "Upper bound of typical Hz range" },
        reasoning: { type: "string", description: "One-sentence explanation" }
      },
      required: ["low_hz", "high_hz"]
    },
  });

  if (result && typeof result.low_hz === 'number' && typeof result.high_hz === 'number') {
    const low = Math.min(result.low_hz, result.high_hz);
    const high = Math.max(result.low_hz, result.high_hz);
    if (low > 0 && high > low && high <= 24000) {
      return { range: [low, high], source: 'llm', label: result.reasoning || 'LLM' };
    }
  }
  return null;
}