// Preserve-First Remix Prompt Protocol v1.0
// GrowthpAInz Standard | Validated 2026-07-09 (Riding Barrs remaster, delta 0)
//
// ORIGIN: Remix prompts that omit lock_map elements cause those elements to be
// DELETED or RECAST on re-render. Incident: Riding Barrs remix omitted harmonica,
// tambourine, woody snare — harmonica was deleted, tambourine recast as brushes.
// Omitted elements are not preserved; they are deleted or recast by the model's
// nearest-neighbor defaults.
//
// FORMAT: [PRESERVE BLOCK] // [REMIX BLOCK]
//   PRESERVE: Every lock_map element NOT being changed, slash-separated, "present
//             throughout" suffix for drifted elements. Terminated with //.
//   REMIX:    Elements being adjusted with fix directive + mix/texture/rhythm tags.

import { detectPersistentIssues } from '@/utils/convergenceTracker';

// ─── Element extraction ────────────────────────────────────────────────────

// Extract element names from declared_intent.lock_map or top-level lock_map.
export function getLockMapElements(analysisData) {
  const lockMap = analysisData?.declared_intent?.lock_map || analysisData?.lock_map;
  if (!Array.isArray(lockMap)) return [];
  return lockMap.map(e => e.element).filter(Boolean);
}

// Extract searchable keyword phrases from an element name for prompt matching.
// "vocal_chop_staccato" → ["vocal chop staccato", "vocal chop", "chop staccato",
// "vocal", "chop", "staccato"]
function extractElementKeywords(elementName) {
  if (!elementName) return [];
  const name = elementName.toLowerCase();
  const parts = name.split(/[_\s\-]+/).filter(Boolean);
  if (parts.length === 0) return [];
  const keywords = new Set();
  if (parts.length > 1) keywords.add(parts.join(' '));
  for (let i = 0; i < parts.length - 1; i++) {
    keywords.add(`${parts[i]} ${parts[i + 1]}`);
  }
  parts.forEach(p => keywords.add(p));
  return [...keywords];
}

// ─── Drift history (R3 / R5) ────────────────────────────────────────────────

// Fetch drift history via the convergence tracker. Returns elements that have
// been flagged (buried / out-of-lock) across multiple renders — these are the
// "previously drifted / late-entering / recast" elements that need R3 tagging
// and R5 recast exclusion.
export async function fetchDriftHistory(analysisData) {
  if (!analysisData?.spectral_analysis?.elements?.length) {
    return { driftedElements: [], issues: [] };
  }
  try {
    const result = await detectPersistentIssues(analysisData);
    const drifted = (result.issues || [])
      .filter(i => i.trend !== 'RESOLVED')
      .map(i => i.element);
    return { driftedElements: drifted, issues: result.issues || [] };
  } catch (_) {
    return { driftedElements: [], issues: [] };
  }
}

// ─── R1: Full coverage validation ──────────────────────────────────────────

// Validate every lock_map element appears in the remix_prompt (preserve or remix
// block). HARD FAIL: if any missing, append to preserve block and log correction.
// Returns { missing, complete, correctedPrompt }
export function validateFullCoverage(remixPrompt, lockMapElements) {
  if (!remixPrompt || !Array.isArray(lockMapElements) || lockMapElements.length === 0) {
    return { missing: [], complete: true, correctedPrompt: remixPrompt || '' };
  }

  const promptLower = remixPrompt.toLowerCase();
  const missing = [];

  for (const el of lockMapElements) {
    const keywords = extractElementKeywords(el);
    const found = keywords.some(kw => promptLower.includes(kw.toLowerCase()));
    if (!found) missing.push(el);
  }

  let correctedPrompt = remixPrompt;
  if (missing.length > 0) {
    const sepIdx = remixPrompt.indexOf('//');
    const preserveAddition = missing.map(el => `${el} present throughout`).join(' / ');
    if (sepIdx !== -1) {
      correctedPrompt =
        remixPrompt.slice(0, sepIdx).trimEnd() +
        ' / ' + preserveAddition +
        ' // ' + remixPrompt.slice(sepIdx + 2).trimStart();
    } else {
      correctedPrompt = `${preserveAddition} // ${remixPrompt}`;
    }
  }

  return { missing, complete: missing.length === 0, correctedPrompt };
}

// ─── R4: Precision cluster guard ───────────────────────────────────────────

const PRECISION_TOKENS = ['surgical', 'clinical', 'precise', 'exact'];
const NEUTRAL_REPLACEMENTS = ['tight', 'punchy', 'driving'];
const GRIT_TEXTURES = ['grit', 'gritty', 'lo-fi', 'lofi', 'raw', 'lo-fi americana'];

// Cap precision-family descriptors to max 2 when grit/lo-fi/raw textures are
// declared. Excess precision tokens steer percussion toward brushed-kit/polished
// defaults and sand down declared grit. Returns { prompt, substitutions }
export function capPrecisionDescriptors(remixPrompt, textureTags) {
  if (!remixPrompt) return { prompt: remixPrompt, substitutions: [] };

  const hasGrit = (textureTags || []).some(t =>
    GRIT_TEXTURES.includes(t.toLowerCase().trim())
  );
  if (!hasGrit) return { prompt: remixPrompt, substitutions: [] };

  // Split keeping delimiters so we can reconstruct.
  const tokens = remixPrompt.split(/(\s+)/);
  let precisionCount = 0;
  const substitutions = [];

  for (let i = 0; i < tokens.length; i++) {
    const clean = tokens[i].toLowerCase().replace(/[^a-z]/g, '');
    if (PRECISION_TOKENS.includes(clean)) {
      precisionCount++;
      if (precisionCount > 2) {
        const replacement =
          NEUTRAL_REPLACEMENTS[(precisionCount - 3) % NEUTRAL_REPLACEMENTS.length];
        substitutions.push({ from: tokens[i], to: replacement });
        tokens[i] = tokens[i].replace(new RegExp(clean, 'i'), replacement);
      }
    }
  }

  return { prompt: tokens.join(''), substitutions };
}

// ─── R5: Recast exclusion ──────────────────────────────────────────────────

// Common recast textures per element family. When an element previously drifted
// (recast by the model), add the recast texture to the exclude list so the model
// doesn't fall back to it again.
const RECAST_DEFAULTS = {
  tambourine: ['brushed percussion', 'brushes', 'brush kit'],
  snare: ['brushed snare', 'brushes'],
  harmonica: ['synth harmonica', 'keyboard harmonica', 'melodica'],
  guitar: ['synth guitar', 'midi guitar'],
  violin: ['synth strings', 'midi violin'],
  brass: ['synth brass', 'midi brass'],
  trumpet: ['synth trumpet', 'midi brass'],
};

// Extract recast exclusions from drifted elements. Returns string[] to append
// to remix_exclude.
export function extractRecastExclusions(driftedElements) {
  if (!Array.isArray(driftedElements)) return [];
  const exclusions = [];
  for (const el of driftedElements) {
    const elLower = el.toLowerCase();
    for (const [key, recasts] of Object.entries(RECAST_DEFAULTS)) {
      if (elLower.includes(key)) {
        recasts.forEach(r => exclusions.push(r));
      }
    }
  }
  return [...new Set(exclusions)];
}

// ─── LLM directive construction ────────────────────────────────────────────

// Build the preserve-first directive block for injection into the LLM prompt.
// Returns null when no lock_map elements are available (protocol does not activate).
export function buildPreserveFirstDirective(analysisData, driftedElements) {
  const lockMapElements = getLockMapElements(analysisData);
  if (lockMapElements.length === 0) return null;

  const driftSet = new Set(driftedElements || []);

  const elementList = lockMapElements.map(el => {
    const drifted = driftSet.has(el);
    return drifted
      ? `- ${el} (PREVIOUSLY DRIFTED — must get "present throughout" suffix)`
      : `- ${el}`;
  }).join('\n');

  const driftedList = driftSet.size > 0
    ? [...driftSet].join(', ')
    : '— none detected —';

  return `PRESERVE-FIRST REMIX PROMPT PROTOCOL v1.0 (ACTIVE — VALIDATED)
CRITICAL: Omitted lock_map elements are DELETED or RECAST on re-render. Every element MUST appear in the prompt.

PROMPT FORMAT: [PRESERVE BLOCK] // [REMIX BLOCK]

PRESERVE BLOCK (FIRST — always leads the prompt):
- Every lock_map element NOT being changed, slash-separated ( / ), block terminated with //
- Elements that previously drifted, entered late, or were recast get the suffix "present throughout"
- Example: harmonica_bends present throughout / tambourine texture present throughout / woody_acoustic_snare //

REMIX BLOCK (after the // separator):
- Elements being adjusted with their fix directive, plus mix/texture/rhythm tags
- Example: stomp_kick punchy front, punchy_mid_bass driving, bone-dry mix, close room ambience...

ALL LOCK_MAP ELEMENTS (every one MUST appear — in preserve block OR remix block, no omissions):
${elementList}

PREVIOUSLY DRIFTED ELEMENTS (must get "present throughout" in preserve block):
${driftedList}

RULES:
R1: Every element above MUST appear in the prompt — no omissions. A post-generation diff will verify and auto-append any missing.
R2: Preserve block always precedes remix block. Assembly order is fixed.
R3: Drifted elements get "present throughout" suffix in preserve block.
R4: Max 2 precision-family descriptors (surgical/clinical/precise/exact) when grit/lo-fi/raw texture_tags are declared. Excess steers percussion toward brushed-kit defaults.
R5: If an element was previously recast (e.g. tambourine → brushes), the recast texture goes in remix_exclude.

You MUST return remix_prompt in the two-block format: [PRESERVE BLOCK] // [REMIX BLOCK]`;
}