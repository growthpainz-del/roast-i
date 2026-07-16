// ETP-v1.0 — Element-Targeted Prompt Protocol
// GrowthpAInz Standard | Frequency-Aware Prompt Engineering
//
// Origin: "Ghost of Good Intentions" case study (2026-07-09) — 7 render attempts
// on a persistently buried vocal_chop_staccato element (17%→32.7% relative energy).
// Three repeatable patterns identified and formalized into a prompting discipline.
//
// CORE FINDING: General descriptive language produces general (mediocre) results.
// Element-targeted language produces element-specific improvement.
//
// STATUS: PARTIALLY CONFIRMED — directional support in the trustworthy-measurement
// era (n=12). Keyword density alone insufficient; the operative mechanism is
// element-specific targeting + zero texture contradiction.

// ─── MODULE 1: FIX_TRANSLATION_TABLE v1.0 ───────────────────────────────────
// Deterministic spec→Suno translation layer. Every technical fix passes through
// this table BEFORE prompt assembly. Raw Hz/dB/engineering terms are never emitted
// into the render-tier Suno prompt — they are preserved verbatim in a parallel
// spec_tier field for next-roast validation.
//
// {element} slots resolve from the lock_map element name.
// Unmatched patterns fall back to LLM translation (current behavior) but are
// tagged [UNVERIFIED_TRANSLATION] so ETP can surface them.
// After translation, output passes through TEXTURE_CONTRADICTIONS guard.

const FIX_TRANSLATION_RULES = [
  // High-pass filters
  { test: (s) => /high.pass/i.test(s) && /\b([0-9]+)\s*hz/i.test(s) && parseInt(s.match(/([0-9]+)\s*hz/i)?.[1]) <= 120,
    render: (s, el) => 'clean uncluttered low end' },
  { test: (s) => /high.pass/i.test(s) && /\b([0-9]+)\s*hz/i.test(s) && parseInt(s.match(/([0-9]+)\s*hz/i)?.[1]) > 120,
    render: (s, el) => el ? `bright tight ${el}, no low-end mud` : 'bright tight mix, no low-end mud' },
  // Low-pass / sub recentering
  { test: (s) => /low.pass|re.?center.*(sub|bass)/i.test(s),
    render: () => 'deep pure sub-bass, contained and controlled' },
  // Cut/scoop by band
  { test: (s) => /(cut|scoop|notch|attenuat)/i.test(s) && /\b([0-9]+)\s*hz/i.test(s) && (() => { const n = parseInt(s.match(/([0-9]+)\s*hz/i)?.[1]); return n >= 200 && n <= 600; })(),
    render: () => 'clear open mix, no boxy buildup' },
  { test: (s) => /(cut|scoop|notch|attenuat)/i.test(s) && /\b([0-9]+)\s*hz/i.test(s) && (() => { const n = parseInt(s.match(/([0-9]+)\s*hz/i)?.[1]); return n > 600 && n <= 2000; })(),
    render: () => 'smooth uncrowded mids' },
  // Narrow-Q / tuck
  { test: (s) => /narrow.?q|tuck/i.test(s),
    render: (s, el, priorityEl) => el ? `${el} tucked neatly under the ${priorityEl || 'mix'}` : 'elements cleanly separated in the mix' },
  // Presence / air boost
  { test: (s) => /boost.*(presence|2.?k|3.?k|4.?k|5.?k)/i.test(s) || /presence.*(boost|add|raise)/i.test(s),
    render: (s, el) => el ? `crisp ${el} with sharp presence` : 'crisp sharp presence' },
  { test: (s) => /boost.*(air|8.?k|9.?k|10.?k|12.?k|hi.?freq)/i.test(s),
    render: () => 'airy sparkling top end' },
  // Gain adjustments
  { test: (s) => /gain\s*\+|boost\s*(gain|level)|raise\s*(gain|level|volume)/i.test(s),
    render: (s, el) => {
      const isDrum = el && /(kick|snare|drum|clap|hat|perc)/i.test(el);
      return el ? `punchy dominant ${el}${isDrum ? ', chest-thumping' : ''}` : 'punchy dominant element';
    }},
  { test: (s) => /gain\s*-|reduce\s*(gain|level)|pull\s*(back|down)/i.test(s),
    render: (s, el) => el ? `${el} pulled back, sitting behind the mix` : 'element pulled back, sitting behind the mix' },
  // Sidechain
  { test: (s) => /sidechain/i.test(s),
    render: (s, el) => {
      const match = s.match(/sidechain\s+(\S+)\s+to\s+(\S+)/i);
      if (match) return `pumping ${match[1]} that breathes with the ${match[2]}`;
      return el ? `pumping ${el} that breathes with the groove` : 'pumping sidechain groove';
    }},
  // Release / recovery
  { test: (s) => /tighten.*(release|recovery)|fast.*release|short.*release/i.test(s),
    render: () => 'tight controlled groove, quick recovery between hits' },
  // Stereo
  { test: (s) => /widen.*(range|stereo)|stereo.*(widen|wide|expand)/i.test(s),
    render: (s, el) => el ? `full-bodied ${el}` : 'wide immersive stereo field' },
  { test: (s) => /mono|narrow.*(image|stereo)/i.test(s),
    render: () => 'focused centered mix' },
  // Transient emphasis
  { test: (s) => /transient.*empha|transient.*boost|attack.*empha/i.test(s),
    render: (s, el) => el ? `sharp snappy ${el} attack` : 'sharp snappy transient attack' },
  // Burial / raise buried
  { test: (s) => /raise.*buried|bring.*up|above.*threshold|increase.*presence/i.test(s),
    render: (s, el) => el ? `${el} clearly audible, riding confidently in the mix` : 'buried element raised, riding confidently in the mix' },
  // De-mud / mud clear
  { test: (s) => /de.?mud|clear.*mud|remove.*mud|mud.*clean/i.test(s),
    render: () => 'clean separated mix, every instrument in its own space' },
];

// Translate a single technical fix string to render-ready descriptive language.
// Returns { render_language, matched, spec_original }.
// el = element name from lock_map (optional); priorityEl = highest-energy neighbor (optional).
export function translateFix(fixString, el = null, priorityEl = null) {
  const spec_original = fixString;
  for (const rule of FIX_TRANSLATION_RULES) {
    if (rule.test(fixString)) {
      const rendered = rule.render(fixString, el, priorityEl);
      return { render_language: rendered, matched: true, spec_original };
    }
  }
  // Unmatched — LLM will handle, but tag so ETP can surface it
  return { render_language: `${fixString} [UNVERIFIED_TRANSLATION]`, matched: false, spec_original };
}

// Translate the TONE_FIXES tag string (which may contain multiple semicolon/comma-separated
// engineering instructions) into render-ready descriptive language.
// Returns { render_tier: string, spec_tier: string, unverified: string[] }
export function translateToneFixTag(toneFixTag, el = null, priorityEl = null) {
  if (!toneFixTag) return { render_tier: '', spec_tier: '', unverified: [] };

  // Strip outer bracket labels like [MIX_FIX: ...] / [EQ: ...]
  const inner = toneFixTag.replace(/^\[[\w_]+:\s*/i, '').replace(/\]$/, '').trim();

  // Split on comma or semicolon for multi-part fixes
  const parts = inner.split(/[,;]/).map(s => s.trim()).filter(Boolean);
  const renderParts = [];
  const unverified = [];

  for (const part of parts) {
    const result = translateFix(part, el, priorityEl);
    if (!result.matched) unverified.push(part);
    // Strip [UNVERIFIED_TRANSLATION] tag from render_tier — LLM will handle raw
    renderParts.push(result.matched ? result.render_language : part);
  }

  return {
    render_tier: renderParts.join(', '),
    spec_tier: toneFixTag, // verbatim original preserved
    unverified,
  };
}

// ─── Constants ─────────────────────────────────────────────────────────────

// Elements below this fraction of the max-energy element are "buried" and become
// ETP targeting candidates. From the case study: winning attempts targeted
// elements in the 28-33% range; losing attempts left them at 17-25%.
const RELATIVE_ENERGY_THRESHOLD = 0.30;

// Rule 2 — Positional language tells the model WHERE in the mix something
// should sit. These outperform texture-only descriptors for clearing thresholds.
const POSITIONAL_LANGUAGE = {
  high_transient: ['forward', 'upfront', 'surgical', 'precise', 'cutting', 'present'],
  atmospheric: ['controlled', 'tucked', 'recessed', 'tight'],
  lead_vocal: ['forward', 'upfront', 'present', 'on top', 'centered'],
  bass: ['punchy', 'driving', 'in the pocket', 'foundational'],
  mid_melodic: ['forward in the pocket', 'defined', 'separated'],
  groove: ['relentless', 'tenacious', 'driving', 'building'],
};

// Texture language describes HOW something should sound. Necessary but
// insufficient on its own (Rule 2).
const TEXTURE_LANGUAGE = {
  high_transient: ['crisp', 'sharp', 'tight', 'razor-edged'],
  atmospheric: ['controlled tail', 'tight decay'],
  lead_vocal: ['bone-dry', 'cold', 'razor-edged'],
  bass: ['punchy', 'clean sub'],
  mid_melodic: ['clear', 'defined'],
  groove: ['tenacious', 'relentless'],
};

// Rule 3 — Texture tag → semantic opposites. Any prompt language that conflicts
// with declared texture_tags will produce unpredictable, often regressive results.
// This map powers the contradiction checker (checkTextureContradictions).
const TEXTURE_CONTRADICTIONS = {
  'bone-dry': ['reverb', 'lush', 'airy', 'shimmer', 'wet', 'hall', 'room', 'ambient', 'tail', 'echo', 'cathedral', 'cavernous', 'spring'],
  'bone dry': ['reverb', 'lush', 'airy', 'shimmer', 'wet', 'hall', 'room', 'ambient', 'tail', 'echo', 'cathedral', 'cavernous', 'spring'],
  'dry': ['reverb', 'lush', 'wet', 'hall', 'cathedral', 'cavernous', 'echo', 'shimmer'],
  'no reverb': ['reverb', 'echo', 'hall', 'room', 'ambience', 'shimmer', 'lush', 'tail'],
  'gated': ['sustained', 'legato', 'lush', 'pad', 'wash', 'flowing', 'ambient'],
  'cold': ['warm', 'analog', 'tape', 'lush', 'organic', 'vintage', 'velvet'],
  'upfront': ['buried', 'distant', 'washed', 'background', 'submerged', 'recessed'],
  'raw': ['polished', 'smooth', 'pristine', 'clean', 'glossy'],
  'stripped': ['layered', 'lush', 'full', 'dense', 'orchestral', 'wall-of-sound'],
  'staccato': ['sustained', 'legato', 'flowing', 'smooth', 'held'],
  'lo-fi': ['pristine', 'hi-fi', 'clean', 'polished', 'crystal', 'high-fidelity'],
  'harsh': ['smooth', 'mellow', 'warm', 'soft', 'velvet', 'lush'],
  'industrial': ['organic', 'acoustic', 'natural', 'warm', 'lush'],
  'minimal': ['lush', 'dense', 'layered', 'full', 'orchestral', 'wall-of-sound'],
  'gritty': ['smooth', 'clean', 'pristine', 'polished'],
  'dark': ['bright', 'airy', 'shimmer', 'sparkling', 'brilliant'],
  'bright': ['dark', 'muddy', 'dull', 'muffled'],
  'cold vocal': ['warm', 'lush', 'tape', 'analog'],
};

// Element name → keyword extraction map for prompt gap detection.
// Maps lock_map element name parts to noun phrases that should appear in the prompt.
const ELEMENT_KEYWORD_MAP = {
  vocal: ['vocal', 'vox', 'voice', 'topline', 'lead vocal', 'singing'],
  chop: ['chop', 'chopped', 'stutter', 'vocal chop', 'staccato vocal'],
  stab: ['stab', 'stabs', 'synth stab', 'chord stab'],
  synth: ['synth', 'synthesizer', 'oscillator'],
  bass: ['bass', 'sub', 'low-end', 'low end'],
  kick: ['kick', 'drum', 'percussion', 'beat'],
  snare: ['snare', 'clap', 'backbeat'],
  hat: ['hat', 'hihat', 'cymbal', 'shaker'],
  pad: ['pad', 'atmosphere', 'ambient', 'wash'],
  guitar: ['guitar', 'string', 'pluck', 'riff'],
  piano: ['piano', 'keys', 'keyboard'],
  organ: ['organ', 'hammond'],
  '808': ['808', 'sub-bass', 'bass drop', 'low boom'],
  perc: ['percussion', 'perc', 'shaker', 'tambourine'],
  brass: ['brass', 'trumpet', 'horn', 'trombone'],
  string: ['string', 'violin', 'cello', 'orchestral'],
};

// Legacy classification categories (kept for backward compat with buildETPTargets).
const PRIORITY_LANGUAGE = [
  { id: 'high_transient', keywords: ['pluck', 'snare', 'shaker', 'click', 'cowbell', 'cow_bell', 'hihat', 'hat', 'rim', 'snap', 'clap', 'presence', 'cymbal', 'stab', 'chop'], language: ['crisp', 'sharp', 'surgical', 'cutting', 'tight'], effect: 'Raises relative energy' },
  { id: 'atmospheric', keywords: ['reverb', 'tail', 'room', 'spring', 'ambience', 'atmosphere', 'pad', 'wash', 'air'], language: ['controlled tail', 'tight decay', 'short reverb'], effect: 'Prevents mud + low energy' },
  { id: 'lead_vocal', keywords: ['vocal', 'vox', 'lead', 'voice', 'topline', 'adlib'], language: ['forward', 'upfront', 'dry and present', 'razor-edged'], effect: 'Beats masking' },
  { id: 'bass', keywords: ['bass', 'kick', 'sub', '808', 'low', 'floor'], language: ['punchy', 'driving', 'pocket', 'clean sub'], effect: 'Strengthens foundation' },
  { id: 'mid_melodic', keywords: ['guitar', 'banjo', 'organ', 'keys', 'piano', 'synth', 'mid', 'resonator'], language: ['clear', 'defined', 'forward in the pocket'], effect: 'Improves separation' },
  { id: 'groove', keywords: ['groove', 'energy', 'drive', 'rhythm', 'pulse'], language: ['tenacious', 'relentless', 'building to euphoric'], effect: 'Supports emotional arc' },
];

function classifyElement(elementName) {
  const name = (elementName || '').toLowerCase();
  for (const cat of PRIORITY_LANGUAGE) {
    if (cat.keywords.some(kw => name.includes(kw))) return cat;
  }
  return null;
}

// ─── Relative Energy & Spectral Flags (30% threshold) ──────────────────────

// Convert absolute measured_energy values to relative fractions (0-1) of the
// maximum element energy. The case study tracked relative energy as percentages
// (17%, 28%, 32.7%) — this normalizes the raw RMS values into that scale.
export function computeRelativeEnergy(elements) {
  if (!Array.isArray(elements) || elements.length === 0) return [];

  const withEnergy = elements.filter(e =>
    typeof e.measured_energy === 'number' && isFinite(e.measured_energy) && e.measured_energy > 0
  );
  if (withEnergy.length === 0) return [];

  const maxEnergy = Math.max(...withEnergy.map(e => e.measured_energy));
  if (maxEnergy === 0) return [];

  return withEnergy.map(e => ({
    element: e.element,
    measured_energy: e.measured_energy,
    measured_peak_hz: e.measured_peak_hz,
    declared_range: e.declared_range,
    within_lock: e.within_lock,
    shared_peak_warning: e.shared_peak_warning || null,
    relative_energy: e.measured_energy / maxEnergy,
    relative_energy_pct: parseFloat(((e.measured_energy / maxEnergy) * 100).toFixed(1)),
  }));
}

// Identify spectral flags: elements below the 30% relative energy threshold.
// These are the exact elements ETP should target on the next prompt iteration.
// A flagged element with no corresponding named noun phrase in the prompt is
// a prompt gap, not just a mix gap.
export function detectSpectralFlags(spectralAnalysis, threshold = RELATIVE_ENERGY_THRESHOLD) {
  const elements = spectralAnalysis?.elements;
  if (!Array.isArray(elements) || elements.length === 0) return [];

  const ranked = computeRelativeEnergy(elements);
  if (ranked.length === 0) return [];

  return ranked
    .filter(e => e.relative_energy < threshold)
    .sort((a, b) => a.relative_energy - b.relative_energy);
}

// ─── Rule 3: Texture Contradiction Detection ───────────────────────────────

// Check generated or hand-written prompt language against declared texture_tags.
// Returns an array of contradiction warnings: { texture_tag, contradicting_word, position }
export function checkTextureContradictions(promptText, textureTags) {
  if (!promptText || !Array.isArray(textureTags) || textureTags.length === 0) return [];

  const promptLower = promptText.toLowerCase();
  const contradictions = [];

  for (const tag of textureTags) {
    const tagLower = tag.toLowerCase().trim();
    const opposites = TEXTURE_CONTRADICTIONS[tagLower];
    if (!opposites) continue;

    for (const opp of opposites) {
      const idx = promptLower.indexOf(opp.toLowerCase());
      if (idx !== -1) {
        contradictions.push({ texture_tag: tag, contradicting_word: opp, position: idx });
      }
    }
  }

  return contradictions;
}

// ─── Prompt Gap Detection ───────────────────────────────────────────────────

// Extract searchable keyword phrases from a lock_map element name.
// "vocal_chop_staccato" → ["vocal chop", "chop", "vocal", "staccato", "vocal chop staccato"]
function extractElementKeywords(elementName) {
  if (!elementName) return [];
  const name = elementName.toLowerCase();
  const parts = name.split(/[_\s\-]+/).filter(Boolean);
  const keywords = new Set();

  // Full element name (normalized)
  if (parts.length > 1) keywords.add(parts.join(' '));

  // Adjacent pair combinations (e.g., "vocal chop" from "vocal_chop_staccato")
  for (let i = 0; i < parts.length - 1; i++) {
    keywords.add(`${parts[i]} ${parts[i + 1]}`);
  }

  // Individual parts
  parts.forEach(p => keywords.add(p));

  // Map through ELEMENT_KEYWORD_MAP for known element types
  for (const part of parts) {
    const mapped = ELEMENT_KEYWORD_MAP[part];
    if (mapped) mapped.forEach(k => keywords.add(k));
  }

  return [...keywords];
}

// Detect prompt gaps: flagged elements that have NO corresponding noun phrase
// in the prompt text. Per the spec: "A flagged element with no corresponding
// named noun phrase in the prompt is a prompt gap, not just a mix gap."
export function detectPromptGaps(promptText, flaggedElements) {
  if (!promptText || !Array.isArray(flaggedElements) || flaggedElements.length === 0) return [];

  const promptLower = promptText.toLowerCase();
  const gaps = [];

  for (const el of flaggedElements) {
    const keywords = extractElementKeywords(el.element);
    const found = keywords.some(kw => promptLower.includes(kw.toLowerCase()));
    if (!found) {
      gaps.push({
        element: el.element,
        relative_energy: el.relative_energy,
        relative_energy_pct: el.relative_energy_pct,
        keywords_checked: keywords,
      });
    }
  }

  return gaps;
}

// ─── ETP Directive Construction (for LLM prompt injection) ──────────────────

// Build ETP targeting objects for the flagged (buried) elements.
// Returns null when no usable spectral data is present.
// Atmospheric / texture elements are SUPPOSED to be low-energy. Flagging them
// as "buried" ETP targets and prescribing "forward" language contradicts the
// artist's intent — a hiss at 0.07 energy is correct, not a mix failure.
const ATMOSPHERIC_KEYWORDS = ['hiss', 'air', 'room_tone', 'tape_air', 'noise_floor', 'noise', 'texture', 'ambient', 'atmosphere', 'wash', 'room'];

function isAtmosphericElement(elementName) {
  const n = (elementName || '').toLowerCase();
  return ATMOSPHERIC_KEYWORDS.some(kw => n.includes(kw));
}

// Check if an element appears in any sanctioned_collisions entry — the artist
// has explicitly ruled it intentional, so ETP must NOT target it for correction.
// Uses the same token-based elementMatches as the Part 5/6 collision layer so a
// sanction on "analog_hiss_texture" gates ETP the same way it gates corrective
// phrases. Substring matching ("bass" matches "embassy") is NOT acceptable.
import { elementMatches } from '@/utils/spectralCollisionAnalysis';
function isElementSanctioned(sanctionedCollisions, elementName) {
  if (!Array.isArray(sanctionedCollisions) || sanctionedCollisions.length === 0) return false;
  return sanctionedCollisions.some(s => {
    if (!s.element) return false;
    return elementMatches(s.element, elementName);
  });
}

export function buildETPTargets(spectralAnalysis, maxElements = 3, declaredIntent = null) {
  const elements = spectralAnalysis?.elements;
  if (!Array.isArray(elements) || elements.length === 0) return null;

  const ranked = computeRelativeEnergy(elements);
  if (ranked.length === 0) return null;

  const sanctioned = declaredIntent?.sanctioned_collisions || [];

  // Target elements below 30% relative energy first; fall back to weakest
  // remaining if nothing is below threshold (protocol still provides guidance).
  // EXCLUDE sanctioned elements (artist ruled intentional) and atmospheric
  // elements (hiss/air/room_tone — low energy is their correct state, not a
  // mix failure). Without this gate, ETP prescribes "forward" for a hiss the
  // artist deliberately kept quiet — directly contradicting the sanction.
  // Also exclude elements flagged by DUPLICATE_PEAK_GUARD (untrustworthy energy readings).
  // specno-sourced data does NOT trigger exclusion (canary mode).
  const isSpecno = spectralAnalysis?.source === 'spectrogram_trainer';
  const isExcluded = (e) =>
    isAtmosphericElement(e.element) ||
    isElementSanctioned(sanctioned, e.element) ||
    (!isSpecno && !!e.shared_peak_warning);
  const flagged = ranked.filter(e => e.relative_energy < RELATIVE_ENERGY_THRESHOLD && !isExcluded(e));
  const fallback = ranked.filter(e => !isExcluded(e));
  const targets = (flagged.length > 0 ? flagged : fallback).slice(0, maxElements);

  const mapped = targets.map(el => {
    const cat = classifyElement(el.element);
    return {
      element: el.element,
      measured_energy: el.measured_energy,
      measured_peak_hz: el.measured_peak_hz,
      relative_energy: el.relative_energy,
      relative_energy_pct: el.relative_energy_pct,
      within_lock: el.within_lock,
      category: cat?.id || 'unknown',
      positional_language: cat ? (POSITIONAL_LANGUAGE[cat.id] || ['forward', 'present']) : ['forward', 'present'],
      texture_language: cat ? (TEXTURE_LANGUAGE[cat.id] || ['defined']) : ['defined'],
      effect: cat?.effect || 'Improves presence',
    };
  });

  return {
    flagged_elements: mapped,
    all_ranked: ranked.map(e => ({
      element: e.element,
      relative_energy: e.relative_energy,
      relative_energy_pct: e.relative_energy_pct,
    })),
  };
}

// Build the ETP-v1.0 directive block for injection into the LLM prompt.
// Uses the three-part template: [ELEMENT NOUN] + [POSITIONAL] + [TEXTURE matching texture_tags]
// Returns null when spectral data is not available (protocol does not activate).
export function buildETPDirective(analysisData) {
  const spectral = analysisData?.spectral_analysis || analysisData?.delta?.spectral_analysis;
  const hasSpectral = analysisData?.has_spectral_data || (spectral?.elements?.length > 0);
  if (!hasSpectral) return null;

  const etp = buildETPTargets(spectral, 3, analysisData?.declared_intent);
  if (!etp) return null;

  const textureTags = Array.isArray(analysisData?.declared_intent?.texture_tags)
    ? analysisData.declared_intent.texture_tags
    : [];

  // Three-part template lines: [ELEMENT NOUN] + [POSITIONAL] + [TEXTURE matching texture_tags]
  const lines = etp.flagged_elements.map(t => {
    const positional = t.positional_language.slice(0, 2).join(', ');
    const texture = textureTags.length > 0
      ? textureTags.slice(0, 3).join(', ')
      : t.texture_language.slice(0, 2).join(', ');
    return `- ${t.element} (relative_energy: ${t.relative_energy_pct}%, peak: ${t.measured_peak_hz}Hz) → [${t.element}] + [${positional}] + [${texture}]`;
  });

  const emotionalArc = analysisData?.declared_intent?.emotional_arc;
  const arcLine = Array.isArray(emotionalArc) && emotionalArc.length > 0
    ? `\n- Emotional arc: ${emotionalArc.join(' → ')}. Include language that supports this progression.`
    : '';

  // Rule 3 enforcement: list contradicting terms the LLM must avoid
  const contradictionTerms = textureTags.length > 0
    ? [...new Set(textureTags.flatMap(t => TEXTURE_CONTRADICTIONS[t.toLowerCase().trim()] || []))].slice(0, 15)
    : [];
  const contradictionWarning = contradictionTerms.length > 0
    ? `\n- TEXTURE CONTRADICTION GUARD: Do NOT use these terms in remix_prompt (they contradict declared texture_tags): ${contradictionTerms.join(', ')}`
    : '';

  return `ETP-v1.0 ACTIVE — Element-Targeted Prompt Protocol (spectral data present)
CORE FINDING: General descriptive language produces general results. Element-targeted language produces element-specific improvement.

THREE RULES (MANDATORY):
1. NAME THE ELEMENT, NOT THE CATEGORY — prompt for the specific struggling lock_map element, not a broad category term (e.g. "vocal chops" not "vocal").
2. USE POSITIONAL/PROMINENCE LANGUAGE — "forward," "upfront," "surgical," "precise" tell the model WHERE to place it. Texture-only words ("dry," "cold") are necessary but insufficient. Both are needed.
3. NO CONTRADICTION — never use language that conflicts with declared texture_tags. Contradictions silently destroy results.

CONSTRUCTION TEMPLATE: [ELEMENT NOUN, specifically named] + [POSITIONAL instruction] + [TEXTURE, matching declared texture_tags]

FLAGGED ELEMENTS (below 30% relative energy — lead with these):
${lines.join('\n')}${arcLine}${contradictionWarning}

PRECISION TARGETING NOTE: Keyword density is NOT the mechanism. The operative variable is naming the SPECIFIC currently-flagged element + zero texture contradiction. Quality over volume.`;
}

// ─── ETP Status (for UI display) ────────────────────────────────────────────

// Compute the full ETP status for UI: flagged elements, texture contradictions,
// and prompt gaps. Returns null when spectral data is not present or no elements
// are flagged.
export function buildETPStatus(analysisData, promptText) {
  const spectral = analysisData?.spectral_analysis || analysisData?.delta?.spectral_analysis;
  const hasSpectral = analysisData?.has_spectral_data || (spectral?.elements?.length > 0);
  if (!hasSpectral) return null;

  const flagged = detectSpectralFlags(spectral);
  if (flagged.length === 0) return null;

  const textureTags = Array.isArray(analysisData?.declared_intent?.texture_tags)
    ? analysisData.declared_intent.texture_tags
    : [];

  const contradictions = promptText ? checkTextureContradictions(promptText, textureTags) : [];
  const gaps = promptText ? detectPromptGaps(promptText, flagged) : [];

  return {
    flagged_elements: flagged,
    contradictions,
    gaps,
    texture_tags: textureTags,
  };
}