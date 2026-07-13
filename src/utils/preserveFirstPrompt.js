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
import { briefTheGuest } from '@/utils/freqSuggest';
import { elementMatches, elementTokens } from '@/utils/spectralCollisionAnalysis';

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

// ─── R6: Glued-tag separation (post-processing safety net) ─────────────────

// Mix-wide / global texture tags that should NEVER be glued onto an element
// directive. If the LLM attaches one to an element ("stomp_kick clinical silence"),
// it reads as "silence the kick." These must be broken out into their own
// comma-separated entries.
const GLOBAL_MIX_TAGS = [
  'bone-dry mix', 'bone dry mix', 'close room ambience', 'clinical silence',
  'brooding restraint', 'sparse arrangement', 'lo-fi americana grit',
  'call-and-response', 'triplet rhythm', 'vocal-bass air trading',
  'cold silence', 'dry mix', 'raw mix', 'wet mix',
  'tight arrangement', 'dense arrangement', 'open arrangement',
];

// Detect and split glued global mix tags off element directives in the remix block.
// Returns { prompt: string, corrections: string[] }
export function separateGluedMixTags(remixPrompt) {
  if (!remixPrompt) return { prompt: remixPrompt, corrections: [] };

  const sepIdx = remixPrompt.indexOf('//');
  if (sepIdx === -1) return { prompt: remixPrompt, corrections: [] };

  const preservePart = remixPrompt.slice(0, sepIdx);
  const remixPart = remixPrompt.slice(sepIdx + 2);

  const entries = remixPart.split(',').map(s => s.trim()).filter(Boolean);
  const corrections = [];
  const separated = [];
  const extractedGlobals = [];

  for (const entry of entries) {
    let matched = false;
    for (const tag of GLOBAL_MIX_TAGS) {
      // Skip if the entry IS the tag (already standalone — correct)
      if (entry.toLowerCase() === tag.toLowerCase()) {
        matched = false;
        break;
      }
      // Check if the tag is glued onto an element directive (entry is longer than the tag
      // AND contains the tag as a suffix or mid-string after a space, not a comma)
      const entryLower = entry.toLowerCase();
      const tagIdx = entryLower.indexOf(tag.toLowerCase());
      if (tagIdx !== -1 && tagIdx > 0) {
        // Extract the element directive (everything before the tag)
        let elementPart = entry.slice(0, tagIdx).trim();
        // Clean trailing connector words
        elementPart = elementPart.replace(/^(with|and)\s+/i, '').trim();
        const remainder = entry.slice(tagIdx + tag.length).trim();

        if (elementPart && !GLOBAL_MIX_TAGS.includes(elementPart.toLowerCase())) {
          separated.push(elementPart);
          extractedGlobals.push(tag);
          if (remainder) separated.push(remainder);
          corrections.push(`Split glued tag "${tag}" off element directive "${elementPart}"`);
          matched = true;
          break;
        }
      }
    }
    if (!matched) separated.push(entry);
  }

  // Reassemble: element directives first, then extracted globals
  separated.push(...extractedGlobals);

  const correctedPrompt = `${preservePart}// ${separated.join(', ')}`;
  return { prompt: correctedPrompt, corrections };
}

// ─── R7: Deduplicate element directives by instrument identity ─────────────

// Action verbs that signal a corrective directive (vs. a preserve/texture entry).
// Used to split the element name portion from the action portion of an entry.
const ACTION_VERBS = ['given', 'forward', 'upfront', 'defined', 'present', 'pulled',
  'tucked', 'clear', 'carved', 'separated', 'controlled', 'recessed', 'kept', 'thin',
  'sparse', 'room', 'breathe', 'punchy', 'driving'];

// Extract the element name portion from a remix-block entry: everything before
// the first action verb. "808_trap_low_end given room to breathe" → "808_trap_low_end"
function extractElementPortion(entry) {
  const tokens = elementTokens(entry);
  const actionIdx = tokens.findIndex(t => ACTION_VERBS.includes(t));
  if (actionIdx <= 0) return null;
  return tokens.slice(0, actionIdx).join('_');
}

// Check if two entries share a corrective action verb
function sharesCorrectiveAction(entry1, entry2) {
  const tokens1 = elementTokens(entry1);
  const tokens2 = elementTokens(entry2);
  return tokens1.some(t => tokens2.includes(t) && ACTION_VERBS.includes(t));
}

// Detect and collapse duplicate corrective directives that reference the same
// instrument under different names, using token-based elementMatches for identity.
// "808_trap_low_end given room to breathe" and "808 given room to breathe" share
// the "808" token + "room"/"breathe" action → duplicate, second collapsed.
export function deduplicateElementDirectives(remixPrompt) {
  if (!remixPrompt) return { prompt: remixPrompt, corrections: [] };

  const sepIdx = remixPrompt.indexOf('//');
  if (sepIdx === -1) return { prompt: remixPrompt, corrections: [] };

  const preservePart = remixPrompt.slice(0, sepIdx);
  const remixPart = remixPrompt.slice(sepIdx + 2);
  const entries = remixPart.split(',').map(s => s.trim()).filter(Boolean);

  const seenEntries = [];
  const deduped = [];
  const corrections = [];

  for (const entry of entries) {
    const elementPortion = extractElementPortion(entry);

    if (elementPortion) {
      const isDup = seenEntries.some(prev =>
        elementMatches(prev.elementPortion, elementPortion)
      );
      if (isDup) {
        corrections.push(`R7: Collapsed duplicate directive "${entry}" — same instrument as earlier entry`);
        continue;
      }
      seenEntries.push({ elementPortion, fullEntry: entry });
    }
    deduped.push(entry);
  }

  const correctedPrompt = `${preservePart}// ${deduped.join(', ')}`;
  return { prompt: correctedPrompt, corrections };
}

// ─── P6: Output gate — strip unevidenced corrective phrases ─────────────────
//
// ORIGIN: Input gating (filterSanctionedCommentary, ETP sanction exemption,
// deterministic Part 6) prevents sanctioned/measured evidence from reaching
// the LLM context. But the LLM can still INVENT corrective phrases from its
// training-data instincts about what remix prompts "should" look like —
// e.g. "bass given room in low-end pulled back from vocal mid-range" on a
// track that measured zero burial, or "punchy driving" adjectives on elements
// that should be preserved neutrally.
//
// This gate runs AFTER the LLM produces its output (same post-generation
// pattern as R1/R4/R5/R6/R7) and strips any corrective-family phrase that
// lacks a matching measured collision. The acceptance bar: preserve block
// with neutral element names + "present throughout", floor line, nothing else.

const CORRECTIVE_INDICATORS = [
  'given room', 'pulled back', 'kept clear', 'high-passed', 'tucked clear',
  'room to breathe', 'vocal mid-range', 'vocal mid range', 'vocal presence',
  'vocal core', 'carved to separate', 'sparse intro', 'thin the',
  'in the pocket', 'bleeding into', 'bleed into',
];

// Corrective-family tokens (word-boundary match) that signal an invented fix.
// These catch element-less phrases like "nothing bleeding into the bass pocket"
// that bypass the element-keyed evidence check. Substring indicators alone miss
// these because the phrase names no element — the token match fires on the
// corrective verb itself regardless of whether an element is named.
const CORRECTIVE_TOKENS = [
  'bleeding', 'bleed', 'masking', 'masked', 'buried', 'burying',
  'clashing', 'muddy', 'crowding', 'crowded',
];

function extractEvidencedElements(verificationResult) {
  if (!verificationResult) return [];
  const { crowdReports, chairEscapes, vocalBurial } = verificationResult;
  const elements = [];
  if (vocalBurial?.confirmed) {
    if (vocalBurial.dominant_masker) elements.push(vocalBurial.dominant_masker);
    if (vocalBurial.vocal_element) elements.push(vocalBurial.vocal_element);
  }
  for (const escape of (chairEscapes || [])) {
    if (escape.element) elements.push(escape.element);
    if (escape.victim_element) elements.push(escape.victim_element);
  }
  for (const report of (crowdReports || [])) {
    for (const window of (report.crowdWindows || [])) {
      for (const el of (window.elements || [])) elements.push(el);
    }
  }
  return [...new Set(elements)];
}

function findMatchingElement(entry, lockMapElements) {
  if (!entry || !lockMapElements?.length) return null;
  const entryLower = entry.toLowerCase();
  for (const el of lockMapElements) {
    const keywords = extractElementKeywords(el);
    if (keywords.some(kw => entryLower.includes(kw.toLowerCase()))) {
      return el;
    }
  }
  return null;
}

export function stripUnevidencedCorrections(
  remixPrompt,
  spectralVerification,
  lockMapElements,
  driftedElements
) {
  if (!remixPrompt) return { prompt: remixPrompt, corrections: [], bailedReason: 'empty prompt' };
  const sepIdx = remixPrompt.indexOf('//');
  if (sepIdx === -1) return { prompt: remixPrompt, corrections: [], bailedReason: 'no // separator — LLM did not output preserve-first format' };

  const preservePart = remixPrompt.slice(0, sepIdx);
  const remixPart = remixPrompt.slice(sepIdx + 2);

  const evidenced = extractEvidencedElements(spectralVerification);
  const driftSet = new Set(driftedElements || []);
  const corrections = [];

  const hasEvidence = (elName) =>
    evidenced.length > 0 && evidenced.some(e =>
      elementMatches(elName, e) || elementMatches(e, elName)
    );

  // --- Preserve block: neutralize unevidenced adjectives ---
  // Contract: preserve entries are "[element]" or "[element] present throughout".
  // The LLM may attach editorial adjectives ("808 punchy driving") — strip them
  // for any element without a measured collision.
  // Split on both '/' and ',' — the LLM may comma-join preserve entries
  // ("808, pad, vocals") instead of using the '/' separator the contract
  // implies. Without this, a comma-joined block reads as a single entry,
  // only the first element gets neutralized, and R1 has to rescue the rest.
  const preserveEntries = preservePart
    .split(/[/,]/)
    .map(s => s.trim())
    .filter(Boolean);

  const cleanedPreserve = [];
  for (const entry of preserveEntries) {
    const matchedEl = findMatchingElement(entry, lockMapElements);
    // PRESERVE BLOCK IS ALWAYS NEUTRAL — the contract is "[element]" or
    // "[element] present throughout". Evidence of a collision means the
    // element gets a corrective in the REMIX block, not adjectives in the
    // preserve block. The previous !hasEvidence check let LLM-invented
    // adjectives ("deep and sub-heavy") survive when the element had a
    // marginal chair escape — the exact regression that reappeared after
    // trainer-priority peaks went live.
    if (matchedEl) {
      const elTokens = elementTokens(matchedEl);
      const entryTokens = elementTokens(entry);
      const extra = entryTokens.filter(
        t => !elTokens.includes(t) &&
             t !== 'present' && t !== 'throughout' &&
             t.length > 2
      );
      if (extra.length > 0) {
        const suffix = driftSet.has(matchedEl) ? ' present throughout' : '';
        const neutral = `${matchedEl}${suffix}`;
        cleanedPreserve.push(neutral);
        corrections.push(
          `P6: Neutralized preserve entry "${entry}" → "${neutral}" (preserve block is always neutral)`
        );
        continue;
      }
    } else {
      // No lock_map element matched this preserve entry. If it contains action
      // verbs, it's an orphan adjective that lost its element during neutralization
      // — strip it entirely, never emit a stray adjective with a suffix.
      const entryTokens = elementTokens(entry);
      const hasOrphanAction = entryTokens.some(t => ACTION_VERBS.includes(t));
      if (hasOrphanAction) {
        corrections.push(
          `P6: Stripped orphan adjective "${entry}" from preserve block — no matching lock_map element`
        );
        continue;
      }
    }
    cleanedPreserve.push(entry);
  }

  // --- Remix block: neutralize element-matched correctives, strip element-less ones ---
  // An entry is "corrective" if it contains an ACTION_VERB, a CORRECTIVE_INDICATOR
  // substring, or a CORRECTIVE_TOKEN (word-boundary). Corrective entries that match
  // a lock_map element are NEUTRALIZED to the bare element name and moved to the
  // preserve block — never removed, because removing causes coverage violations
  // (R1 certified the element present, then P6 deleted it). Corrective entries
  // that match NO element are element-less inventions ("nothing bleeding into the
  // bass pocket") and are stripped entirely. Floor lines and global mix tags
  // (no corrective vocabulary) pass through untouched.
  const remixEntries = remixPart
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  const cleanedRemix = [];
  const movedToPreserve = [];
  for (const entry of remixEntries) {
    const tokens = elementTokens(entry);
    const hasActionVerb = tokens.some(t => ACTION_VERBS.includes(t));
    const entryLower = entry.toLowerCase();
    const hasIndicator = CORRECTIVE_INDICATORS.some(p =>
      entryLower.includes(p)
    );
    const hasCorrectiveToken = tokens.some(t => CORRECTIVE_TOKENS.includes(t));
    const isCorrective = hasActionVerb || hasIndicator || hasCorrectiveToken;

    if (isCorrective) {
      const matchedEl = findMatchingElement(entry, lockMapElements);
      if (matchedEl) {
        if (!hasEvidence(matchedEl)) {
          // NEUTRALIZE: move to preserve block as bare element name (never remove)
          const suffix = driftSet.has(matchedEl) ? ' present throughout' : '';
          const neutral = `${matchedEl}${suffix}`;
          movedToPreserve.push(neutral);
          corrections.push(
            `P6: Neutralized corrective "${entry}" → "${neutral}" moved to preserve block (no measured collision for ${matchedEl})`
          );
          continue;
        }
      } else if (hasIndicator || hasCorrectiveToken || hasActionVerb) {
        // Element-less corrective phrase (or orphan adjective) — strip entirely
        corrections.push(
          `P6: Stripped element-less corrective phrase "${entry}" — no measured collision`
        );
        continue;
      }
    }
    cleanedRemix.push(entry);
  }

  // Merge neutralized entries into preserve block, deduping by ELEMENT IDENTITY
  // (not exact string). The previous exact-match dedup let "808 present throughout"
  // and "808" both survive — the element appeared twice because the suffix differed.
  // Now: extract the lock_map element from each entry; if two entries match the same
  // element, keep the first (which carries the drift suffix if applicable) and drop
  // the second. Also dedups within cleanedPreserve itself.
  const finalPreserve = [];
  const seenElementPortions = [];
  const addPreserveIfNew = (entry) => {
    const elPortion = extractElementPortion(entry);
    if (elPortion) {
      if (seenElementPortions.some(prev => elementMatches(prev, elPortion))) {
        corrections.push(`P6: Collapsed duplicate preserve entry "${entry}" — same element as earlier entry`);
        return;
      }
      seenElementPortions.push(elPortion);
    }
    finalPreserve.push(entry);
  };
  cleanedPreserve.forEach(addPreserveIfNew);
  movedToPreserve.forEach(addPreserveIfNew);

  if (cleanedRemix.length === 0) {
    return { prompt: finalPreserve.join(' / '), corrections, bailedReason: corrections.length === 0 ? 'no corrective phrases found in LLM output' : null };
  }

  const cleanedPrompt = `${finalPreserve.join(' / ')} // ${cleanedRemix.join(', ')}`;
  return { prompt: cleanedPrompt, corrections, bailedReason: corrections.length === 0 ? 'no corrective phrases found in LLM output' : null };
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

  // Part 3 — "Brief the guest": auto-append element behavior constraints
  const lockMap = analysisData?.declared_intent?.lock_map || analysisData?.lock_map;
  const guestBriefing = briefTheGuest(lockMap);

  return `PRESERVE-FIRST REMIX PROMPT PROTOCOL v1.0 (ACTIVE — VALIDATED)
CRITICAL: Omitted lock_map elements are DELETED or RECAST on re-render. Every element MUST appear in the prompt.

PROMPT FORMAT: [PRESERVE BLOCK] // [REMIX BLOCK]

PRESERVE BLOCK (FIRST — always leads the prompt):
- Every lock_map element NOT being changed, slash-separated ( / ), block terminated with //
- Elements that previously drifted, entered late, or were recast get the suffix "present throughout"
- Example: harmonica_bends present throughout / tambourine texture present throughout / woody_acoustic_snare //

REMIX BLOCK (after the // separator):
- ASSEMBLY ORDER IS FIXED: element directives first, then global texture/mix/rhythm tags as their own comma-separated tail.
- Each element directive is ONE comma entry: [element_name] [fix descriptors]. NEVER glue a mix-wide tag onto an element directive — it will be read as an instruction to silence or suppress that element.
- Global texture/mix tags (bone-dry mix, close room ambience, clinical silence, brooding restraint, sparse arrangement, etc.) are SEPARATE comma entries AFTER all element directives.
- CORRECT: stomp_kick punchy upfront, punchy_mid_bass driving, acoustic_kick_chug_guitar precise rhythmic separation, clinical silence, close room ambience, brooding restraint, bone-dry mix
- WRONG (glued — do NOT do this): stomp_kick punchy upfront clinical silence, punchy_mid_bass driving close room ambience

ALL LOCK_MAP ELEMENTS (every one MUST appear — in preserve block OR remix block, no omissions):
${elementList}

PREVIOUSLY DRIFTED ELEMENTS (must get "present throughout" in preserve block):
${driftedList}

RULES:
R1: Every element above MUST appear in the prompt — no omissions. A post-generation diff will verify and auto-append any missing.
R2: Preserve block always precedes remix block. Assembly order is fixed. Within the remix block: element directives first, global texture/mix tags last, all comma-separated.
R3: Drifted elements get "present throughout" suffix in preserve block.
R4: Max 2 precision-family descriptors (surgical/clinical/precise/exact) when grit/lo-fi/raw texture_tags are declared. Excess steers percussion toward brushed-kit defaults.
R5: If an element was previously recast (e.g. tambourine → brushes), the recast texture goes in remix_exclude.
${guestBriefing ? `R6 (ELEMENT BEHAVIOR — BRIEF THE GUEST): Append these phrases exactly once each, deduplicated: ${guestBriefing}` : ''}
You MUST return remix_prompt in the two-block format: [PRESERVE BLOCK] // [REMIX BLOCK]`;
}