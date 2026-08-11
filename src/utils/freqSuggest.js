import { base44 } from '@/api/base44Client';
import { FREQ_ZONES, PROMPT_WORDS, VALIDATED_POCKETS, ELEMENT_BEHAVIOR_RULES } from '@/components/freq/freqData';

// Parse a frequency range string like "20–80Hz" or "800Hz–2kHz" into [low, high].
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

// Deterministic canonical zone-name → range map. The fuzzy overlap matcher below
// collapses distinct zone names onto the same range: "low_mid" contains "mid" so
// it matches the Mid zone (800-2000) instead of Low-Mid (250-800); "sub_bass"
// contains "bass" so it matches Bass (60-250) instead of Sub-Bass (20-60). That
// collapse is what produces 3 elements sharing one declared range and therefore
// byte-identical bandpass renders. This lookup runs FIRST so canonical zone names
// resolve to their correct, distinct ranges; fuzzy matching only handles custom
// element names (e.g. "trap hats", "808 sub tail").
const ZONE_KEY_TO_RANGE = {
  sub_bass: [20, 60],
  bass: [60, 250],
  low_mid: [250, 800],
  lowmid: [250, 800],
  mid: [800, 2000],
  hi_mid: [2000, 5000],
  highmid: [2000, 5000],
  high_mid: [2000, 5000],
  presence: [5000, 10000],
  air: [10000, 20000],
};

function canonicalZoneKey(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    // strip suffix qualifiers like "_intimacy_zone", "_edge", "_zone"
    .replace(/_(intimacy|edge|zone).*$/, '');
}

function overlapScore(inputTokens, targetTokens) {
  if (inputTokens.length === 0 || targetTokens.length === 0) return 0;
  const targetSet = new Set(targetTokens);
  const matches = inputTokens.filter(t => targetSet.has(t)).length;
  return matches / Math.max(inputTokens.length, targetTokens.length);
}

const MIN_MATCH_SCORE = 0.25;

// Part 2 — Lookup order: VALIDATED_POCKETS → PROMPT_WORDS → FREQ_ZONES → LLM
// Returns { range, source, label, validated_on?, verdict? } or null
export function suggestFromStatic(input) {
  if (!input || !input.trim()) return null;
  const inputLower = input.toLowerCase().trim();
  const inputTokens = tokenize(inputLower);
  if (inputTokens.length === 0) return null;

  // 0. Canonical zone-name lookup — deterministic, correct for the 7 standard zones.
  // Runs before fuzzy matching so "low_mid"/"mid"/"hi_mid" don't all collapse to Mid.
  const zoneKey = canonicalZoneKey(inputLower);
  if (ZONE_KEY_TO_RANGE[zoneKey]) {
    return { range: ZONE_KEY_TO_RANGE[zoneKey], source: 'zone_default', label: zoneKey };
  }

  // 1. VALIDATED_POCKETS — highest priority (evidence-backed)
  for (const pocket of VALIDATED_POCKETS) {
    const elementTokens = tokenize(pocket.element);
    const score = overlapScore(inputTokens, elementTokens);
    const exactish = inputLower.includes(pocket.element.replace(/_/g, ' '))
      || pocket.element.replace(/_/g, ' ').includes(inputLower)
      || pocket.element.toLowerCase() === inputLower.replace(/\s+/g, '_');
    const total = score + (exactish ? 0.5 : 0);
    if (total >= MIN_MATCH_SCORE) {
      return {
        range: pocket.hz_range,
        source: 'validated',
        label: pocket.element,
        validated_on: pocket.validated_on,
        verdict: pocket.verdict,
      };
    }
  }

  // 2. PROMPT_WORDS
  let bestMatch = null;
  let bestScore = 0;

  for (const entry of PROMPT_WORDS) {
    const wordLower = entry.word.toLowerCase();
    const wordTokens = tokenize(wordLower);
    const score = overlapScore(inputTokens, wordTokens);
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

  if (bestMatch) return bestMatch;

  // 3. FREQ_ZONES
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

// Submit-time auto-fill: for any lock_map entry with hz_range [0, 0], try to
// resolve the range from suggestFromStatic (VALIDATED_POCKETS → PROMPT_WORDS →
// FREQ_ZONES). Catches entries where the user typed a recognized element name
// but the onBlur suggestion never fired (mobile tap-to-submit skips blur).
// Entries that can't be resolved stay [0, 0] — the DSP boundary filter in
// getRawLockMapForIntent catches those before they produce silent scans.
export function normalizeLockMapForSubmit(lockMap) {
  if (!Array.isArray(lockMap)) return lockMap;
  return lockMap.map(e => {
    if (!e || !Array.isArray(e.hz_range)) return e;
    const isZero = e.hz_range[0] === 0 && e.hz_range[1] === 0;
    if (!isZero) return e;
    const match = suggestFromStatic(e.element);
    if (match) return { ...e, hz_range: match.range };
    return e;
  });
}

// LLM fallback — Part 2 step 4 (unchanged from v1)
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
        low_hz: { type: "number" },
        high_hz: { type: "number" },
        reasoning: { type: "string" }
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

// 2026-08-11: confirmed lock_map accumulation bug. Dedup here was NAME-ONLY —
// existingNames was a set of exact lowercase element names, with no check
// against existingElements' actual hz_range values. LockMapBuilder calls this
// on EVERY mount (its own remount-scoped useRef guard resets every time the
// wizard step is left and re-entered), so any element whose stored name
// didn't exactly match what this function would generate (a manual rename, a
// prior edit, a synonym) got re-suggested and re-appended indefinitely — the
// same frequency range piling up under near-duplicate names every time the
// artist revisited the lock map step. getRawLockMapForIntent dedups by name
// at READ time, which is why the spectral scan stayed clean and masked the
// growth — but the STORED lock_map on the intent kept climbing.
//
// Real fix: dedup here by RANGE overlap against existingElements too, not
// just by name. This makes the merge idempotent — re-running it against an
// unchanged style_spec now converges to zero new suggestions regardless of
// how many times the component remounts, which eliminates the need for
// LockMapBuilder's fragile remount-scoped guard to be perfectly reliable.
function rangesOverlapSignificantly(a, b, thresholdFraction = 0.5) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== 2 || b.length !== 2) return false;
  const overlapLo = Math.max(a[0], b[0]);
  const overlapHi = Math.min(a[1], b[1]);
  const overlap = Math.max(0, overlapHi - overlapLo);
  if (overlap <= 0) return false;
  const shorterSpan = Math.min(a[1] - a[0], b[1] - b[0]);
  if (shorterSpan <= 0) return false;
  return (overlap / shorterSpan) >= thresholdFraction;
}

// Part 2b — Auto-suggest lock map elements from a style_spec string.
// Scans the style text for known instruments/elements in VALIDATED_POCKETS and PROMPT_WORDS.
// Returns [{ element, hz_range, source, label }] for matched phrases not already in existingElements.
export function autoSuggestLockMap(styleSpec, existingElements = []) {
  if (!styleSpec || !styleSpec.trim()) return [];
  const text = styleSpec.toLowerCase();
  const existingNames = new Set(existingElements.map(e => (e.element || '').toLowerCase().trim()));
  const existingRanges = (existingElements || [])
    .map(e => e.hz_range)
    .filter(r => Array.isArray(r) && r.length === 2 && r[1] > r[0]);
  const suggestions = [];
  const seenRanges = new Set();

  const alreadyCovered = (range) => {
    const key = range.join('-');
    if (seenRanges.has(key)) return true;
    return existingRanges.some(er => rangesOverlapSignificantly(range, er));
  };

  // 1. VALIDATED_POCKETS — highest priority
  for (const pocket of VALIDATED_POCKETS) {
    const phrase = pocket.element.replace(/_/g, ' ');
    if (text.includes(phrase) && !existingNames.has(phrase) && !existingNames.has(pocket.element)) {
      if (!alreadyCovered(pocket.hz_range)) {
        suggestions.push({ element: phrase, hz_range: [...pocket.hz_range], source: 'validated', label: pocket.validated_on });
        seenRanges.add(pocket.hz_range.join('-'));
      }
    }
  }

  // 2. PROMPT_WORDS — match on the word phrase appearing in the style text
  for (const entry of PROMPT_WORDS) {
    const wordLower = entry.word.toLowerCase();
    // Try the full phrase and each "/" variant
    const variants = wordLower.split('/').map(v => v.trim()).filter(Boolean);
    const matched = variants.some(v => text.includes(v));
    if (!matched) continue;
    const range = parseHzRange(entry.target);
    if (!range) continue;
    // Use the shortest variant as the element name (usually the primary instrument name)
    const elementName = variants.sort((a, b) => a.length - b.length)[0];
    if (existingNames.has(elementName)) continue;
    if (alreadyCovered(range)) continue;
    suggestions.push({ element: elementName, hz_range: range, source: 'prompt_words', label: entry.word });
    seenRanges.add(range.join('-'));
  }

  return suggestions;
}

// Part 3 — "Brief the guest": auto-append behavior phrases for lock_map elements.
// Returns a deduplicated string of prompt phrases, or '' if none apply.
export function briefTheGuest(lock_map) {
  if (!Array.isArray(lock_map) || lock_map.length === 0) return '';
  const phrases = new Set();
  for (const item of lock_map) {
    const name = (item.element || '').toLowerCase().replace(/\s+/g, '_');
    for (const rule of ELEMENT_BEHAVIOR_RULES) {
      const hit = rule.match.some(m => name.includes(m) || m.includes(name.replace(/_/g, ' ')));
      if (hit) phrases.add(rule.prompt_phrase);
    }
  }
  return [...phrases].join(', ');
}

// Part 4 — Collision counter: pure interval-overlap math on declared lock_map.
// Returns array of warning objects { zone, count, type, message }
export function detectCollisions(lock_map) {
  if (!Array.isArray(lock_map) || lock_map.length === 0) return [];
  const hasMudPreserve = lock_map.some(e =>
    (e.element || '').toLowerCase().replace(/\s+/g, '_').includes('mud_zone_preserve') ||
    (e.element || '').toLowerCase().includes('mud')
  );

  const warnings = [];

  for (const zone of FREQ_ZONES) {
    const zoneRange = parseHzRange(zone.range);
    if (!zoneRange) continue;
    const [zLo, zHi] = zoneRange;

    // Suppress 150-500Hz mud zone warning if mud_zone_preserve is declared
    const isMudZone = zLo <= 500 && zHi >= 150;
    if (isMudZone && hasMudPreserve) continue;

    const overlapping = lock_map.filter(e => {
      const [eLo, eHi] = e.hz_range || [0, 0];
      return eLo < zHi && eHi > zLo; // interval overlap
    });

    const isVocalZone = zone.name.toLowerCase().includes('intimacy') || zone.name.toLowerCase().includes('mid');
    const vocalElements = overlapping.filter(e => {
      const n = (e.element || '').toLowerCase();
      return n.includes('vocal') || n.includes('voice') || n.includes('singer');
    });

    if (vocalElements.length > 0 && overlapping.length >= 4) {
      warnings.push({
        zone: zone.name,
        count: overlapping.length,
        type: 'vocal_burial',
        message: `lead vocal shares its core zone (${zone.range}) with ${overlapping.length - 1} other element${overlapping.length - 1 !== 1 ? 's' : ''} — vocal burial risk`,
      });
    } else if (overlapping.length >= 5) {
      warnings.push({
        zone: zone.name,
        count: overlapping.length,
        type: 'mud',
        message: `${overlapping.length}+ elements share ${zone.name} (${zone.range}) — mud risk. Consider carving, alternating, or cutting.`,
      });
    } else if (overlapping.length === 4) {
      warnings.push({
        zone: zone.name,
        count: overlapping.length,
        type: 'crowded',
        message: `4 elements share ${zone.name} (${zone.range}) — getting crowded`,
      });
    }
  }

  return warnings;
}