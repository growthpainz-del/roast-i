import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Copy, Check, RefreshCw, Wand2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import ArchitectureSwitcher, { ARCHITECTURES } from './ArchitectureSwitcher';
import SyllableTrimsPanel from './SyllableTrimsPanel';
import PromptHistory, { saveToHistory } from './PromptHistory';
import TagSuggestionEngine from './TagSuggestionEngine';
import { CHAIN_BREAK_PREAMBLE, buildBpmLockTag } from '@/utils/remixChain';
import { detectPhoneticRespelling } from '@/utils/analysisEngine';
import { buildETPDirective, translateToneFixTag } from '@/utils/etpProtocol';
import ETPStatusPanel from './ETPStatusPanel';
import PreserveFirstDisplay from './PreserveFirstDisplay';
import {
  getLockMapElements,
  buildPreserveFirstDirective,
  validateFullCoverage,
  capPrecisionDescriptors,
  fetchDriftHistory,
  extractRecastExclusions,
  separateGluedMixTags,
  deduplicateElementDirectives,
  stripUnevidencedCorrections,
} from '@/utils/preserveFirstPrompt';
import RemixIntensitySelector, { getDeltaScore, defaultIntensityMode, getDeviationClassification } from '@/components/remix/RemixIntensitySelector';
import { runSpectralCollisionVerification, buildCorrectivePromptAddendum } from '@/utils/spectralCollisionAnalysis';
import { filterSanctionedCommentary } from '@/utils/sanctionFilter';
import CollisionSanctionPanel from './CollisionSanctionPanel';

const PLATFORMS = [
  { id: 'suno', label: 'Suno', color: 'text-orange-400 border-orange-500/40 bg-orange-500/10 hover:bg-orange-500/20' },
  { id: 'udio', label: 'Udio', color: 'text-blue-400 border-blue-500/40 bg-blue-500/10 hover:bg-blue-500/20' },
  { id: 'generic', label: 'Generic', color: 'text-green-400 border-green-500/40 bg-green-500/10 hover:bg-green-500/20' },
];

const PLATFORM_GUIDES = {
  suno: 'Optimized for Suno: short punchy tags, BPM, mood keywords',
  udio: 'Optimized for Udio: descriptive style prompts with instrumentation focus',
  generic: 'General purpose prompt for any AI music generator',
};

const TONE_FIXES = {
  none:    { label: 'No Fix', tag: '' },
  plastic: { label: 'Fix Plastic Bass', tag: '[MIX_FIX: Remove hollow transients, replace with Analog Tube Saturation, boost 60Hz fundamental]' },
  dead:    { label: 'Dead Bass Revival', tag: '[BASS_FIX: Add harmonic overtones, 808-distorted tail, increase sustain and sidechain pump]' },
  thin:    { label: 'Thicken Sub', tag: '[SUB_FIX: Layer deep sub-harmonics, thicken low-mids, add floor-tom resonance]' },
  mud:     { label: 'Mud Cleaner', tag: '[EQ: Surgical cut 200Hz-500Hz, remove boxy resonances from guitars/synths, boost 3kHz presence, sidechain low-mids to snare]' },
};

const NEGATIVE_PROMPTS = [
  'Plastic acoustic guitars',
  'Muddy reverb tail',
  'Hollow transients',
  'Over-compressed vocals',
  'Thin bass response',
  'Cookie-cutter loops',
  'Washed-out synth pads',
  'Clipped hi-hats',
  'Dragging tempo',
  'Boxy 200-300Hz mud',
];

const GHOST_KEY = 'prompt_ghosting_enabled';

export default function RemixPrompt({ prompt: initialPrompt, analysisData, onTribalChromeLyrics, onPromptUpdate, onExcludeUpdate, onArchChange }) {
  // Prefer a previously-generated ETP prompt if one was persisted — falls back
  // to the generic remix_prompt from the analysis.
  const [prompt, setPrompt] = React.useState(analysisData?.etp_remix_prompt || initialPrompt || '');
  const [copied, setCopied] = React.useState(false);
  const [ghostMode, setGhostMode] = React.useState(() => localStorage.getItem(GHOST_KEY) === 'true');
  const [showAdminToggle, setShowAdminToggle] = React.useState(false);
  const [adminClickCount, setAdminClickCount] = React.useState(0);
  const [platform, setPlatform] = React.useState('suno');
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [userNotes, setUserNotes] = React.useState('');
  const [showNotes, setShowNotes] = React.useState(false);
  const [toneFix, setToneFix] = React.useState('none');
  const [architecture, setArchitecture] = React.useState('none');
  const [archTag, setArchTag] = React.useState('');
  const [displayLyrics, setDisplayLyrics] = React.useState(null);
  const [editMode, setEditMode] = React.useState(false);
  const [editedLyrics, setEditedLyrics] = React.useState('');
  const [appliedTrims, setAppliedTrims] = React.useState([]);
  const [excludeCopied, setExcludeCopied] = React.useState(false);
  const [regeneratedExclude, setRegeneratedExclude] = React.useState(analysisData?.etp_remix_exclude || null);
  const [driftIssues, setDriftIssues] = React.useState([]);
  const [preserveCorrections, setPreserveCorrections] = React.useState([]);
  const [p6Status, setP6Status] = React.useState(null);
  const [specTier, setSpecTier] = React.useState(null); // spec_tier: untranslated engineering instructions
  const [showSpecTier, setShowSpecTier] = React.useState(false);

  // PRESERVE-FIRST PROTOCOL — fetch drift history (R3/R5) from convergence tracker
  React.useEffect(() => {
    if (!analysisData?.spectral_analysis?.elements?.length) return;
    let cancelled = false;
    fetchDriftHistory(analysisData).then(({ driftedElements }) => {
      if (!cancelled) setDriftIssues(driftedElements);
    });
    return () => { cancelled = true; };
  }, [analysisData?.id, analysisData?.track_name]);

  // REMIX INTENSITY MODE — SURGICAL vs FULL REBUILD, defaulted from delta_score.
  const _deltaScore = getDeltaScore(analysisData);
  const _defaultMode = defaultIntensityMode(_deltaScore);
  const [intensityMode, setIntensityMode] = React.useState(_defaultMode);

  // Force sync roasterData.lyrics to displayLyrics on mount
  React.useEffect(() => {
    if (!displayLyrics && analysisData?.lyrics) {
      setDisplayLyrics({
        track_name: analysisData.track_name,
        lyrics_fixed_export: analysisData.lyrics,
        syllable_audit: 'Synced from upload',
        project_status: 'analysis'
      });
    }
  }, [analysisData?.lyrics, displayLyrics]);

  // Save the initial prompt (from analysis) to history when it first arrives
  const savedInitialRef = React.useRef(false);
  React.useEffect(() => {
    if (initialPrompt && !savedInitialRef.current) {
      savedInitialRef.current = true;
      saveToHistory({
        prompt: initialPrompt,
        platform: 'suno',
        architecture: 'none',
        toneFix: 'none',
        userNotes: '',
        trackName: analysisData?.track_name || '',
      });
    }
  }, [initialPrompt]);

  const handleCopy = () => {
    navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAdminTap = () => {
    const next = adminClickCount + 1;
    setAdminClickCount(next);
    if (next >= 5) {
      setShowAdminToggle(true);
      setAdminClickCount(0);
    }
  };

  const toggleGhost = () => {
    const next = !ghostMode;
    setGhostMode(next);
    localStorage.setItem(GHOST_KEY, String(next));
  };

  const handleRestoreHistory = (entry) => {
    setPrompt(entry.prompt);
    setRegeneratedExclude(entry.remix_exclude || null);
    setPlatform(entry.platform || 'suno');
    setToneFix(entry.toneFix || 'none');
    setUserNotes(entry.userNotes || '');
    if (entry.architecture) {
      const arch = ARCHITECTURES.find(a => a.id === entry.architecture);
      setArchitecture(entry.architecture);
      setArchTag(arch?.contextTag || '');
      if (onArchChange) onArchChange(arch || null);
    }
    if (onPromptUpdate) onPromptUpdate(entry.prompt);
  };

  const fetchTribalChromeLyrics = async () => {
    try {
      const response = await base44.functions.invoke('roasterProtocolV3', {
        track_name: analysisData?.track_name || 'Unknown',
        commentary: analysisData?.commentary || [],
        metrics: analysisData?.metrics || {},
        verdict: analysisData?.verdict || ''
      });
      const lyricData = response.data || response;
      setDisplayLyrics(lyricData);
      if (onTribalChromeLyrics && lyricData.lyrics_fixed_export) {
        onTribalChromeLyrics(lyricData.lyrics_fixed_export);
      }
    } catch (err) {
      console.error('Failed to fetch Tribal Chrome lyrics:', err);
    }
  };

  const generatePrompt = async () => {
    setIsGenerating(true);
    setP6Status(null);
    setSpecTier(null);
    try {
      const metrics = analysisData?.metrics || {};
      const metricsInfo = `BPM ~${metrics.tempo || '?'}, Energy ${metrics.energy || '?'}/10, Danceability ${metrics.danceability || '?'}/10, Valence ${metrics.valence || '?'}/10, Loudness ${metrics.loudness || '?'} dB, Cringe Level ${metrics.cringe_level || '?'}/10`;

      // Pull the actual roast commentary — this is the gold.
      // PROTECTION BY OMISSION: sanctioned elements never enter the LLM's
      // context. A comment referencing a sanctioned element is filtered out
      // before assembly — the LLM never sees it, so it cannot act on it.
      // Same shared filter as CorrectionOverlay and SuggestionEngine — one
      // sanction gate, all three LLM paths.
      const filteredCommentary = filterSanctionedCommentary(
        analysisData?.commentary || [],
        analysisData?.declared_intent
      );
      const roastComments = (filteredCommentary)
        .filter(c => c.type === 'roast' || c.type === 'technical' || c.type === 'analysis')
        .map(c => `[${c.type.toUpperCase()} @ ${c.timestamp}s] ${c.message}`)
        .join('\n');

      const verdictInfo = analysisData?.verdict || '';
      const userContext = userNotes.trim() ? `\nUser wants: "${userNotes}"` : '';

      const platformInstructions = {
        suno: `Format as comma-separated style tags for Suno. Example: "lo-fi hip hop, 85 bpm, dusty drums, warm bass, chill vibes, vinyl crackle, jazz samples"`,
        udio: `Format as a flowing descriptive sentence for Udio. Example: "A downtempo lo-fi hip hop track at 85 BPM with dusty sampled drums, a warm walking bass line, muted jazz guitar chops, and a nostalgic melancholic mood."`,
        generic: `Format as a clear paragraph description usable in any AI music tool.`,
      };

      const isRemixTrack = !!analysisData?.is_remix;
      const bpmLockTag = isRemixTrack ? buildBpmLockTag(analysisData) : null;
      const remixChainDirective = isRemixTrack ? `\n\n${CHAIN_BREAK_PREAMBLE}${bpmLockTag ? `\nBPM LOCK: The prompt MUST include "${bpmLockTag}" immediately after the genre tags. This is the original source BPM — do not drift from it across remix generations.` : ''}` : '';

      // REMIX INTENSITY MODE — shape the prompt per SURGICAL vs FULL REBUILD directive.
      const declared = analysisData?.declared_intent || {};

      // ── FIELD 5: BPM ANCHOR — open every prompt with [<bpm> BPM] when declared ──
      // Enforcement: refuse to emit a style prompt without the BPM tag when
      // bpm_anchor_policy.declared_bpm or declared.bpm exists.
      // Evidence: 2026-07-16 — BPM-declared generations clean 2/2, undeclared clowned 2/2.
      const anchorBpm = declared.bpm_anchor_policy?.declared_bpm ?? declared.bpm ?? null;
      const bpmAnchorTag = anchorBpm ? `[${anchorBpm} BPM]` : null;
      const bpmAnchorBlock = bpmAnchorTag
        ? `\n\nBPM ANCHOR (FIELD 5 — STRUCTURAL, non-negotiable): The style prompt MUST open with "${bpmAnchorTag}". Do NOT omit or change the BPM. This is load-bearing — undeclared BPM generations have a 100% clown rate on this track.`
        : '';

      // ── FIELD 1: TRIGGER_WORD_BANS — screen output before emitting ──
      // Banned words cause render artifacts (island → yelps + steel drum takeover; validated 2026-07-16).
      // global list applies to all tracks; track list is this track only.
      const globalBans = declared.trigger_word_bans?.global || [];
      const trackBans = declared.trigger_word_bans?.track || [];
      const banNotes = declared.trigger_word_bans?.notes || {};
      const allBans = [...new Set([...globalBans, ...trackBans])];
      const triggerBanBlock = allBans.length > 0
        ? `\n\nTRIGGER_WORD_BANS (FIELD 1 — HARD GATE): The following words are BANNED from the final style prompt — they have empirically caused render artifacts on this or similar tracks. If any appear in your output, substitute with mood/instrument language instead.\nBanned: ${allBans.join(', ')}\nSubstitution guidance: ${allBans.map(w => banNotes[w] ? `${w} → ${banNotes[w]}` : w).join(' | ')}`
        : '';

      // ── FIELD 4: VOCAL ARMOR — include per-section solo/gang tags ──
      // Prevents hinge-collapse from voice-count drift across remix passes.
      // Evidence: hinge clowns eliminated after [solo vocal, single voice] tags added (render 3→4).
      const vocalArmor = declared.vocal_armor;
      const vocalArmorBlock = vocalArmor
        ? `\n\nVOCAL ARMOR (FIELD 4 — MANDATORY): Apply the following section-level voice declarations verbatim in the prompt.\nStyle level: ${vocalArmor.style_level || 'single lead vocal throughout'}\nSection tags: ${Object.entries(vocalArmor.sections || {}).map(([s, t]) => `${s}: ${t}`).join(' | ')}\nDo NOT add backing vocals, harmonies, or gang sections unless a section explicitly says "gang".`
        : '';

      // ── FIELD 6: VALIDATED_ELEMENT_PHRASES — prefer measured wins over LLM invention ──
      // Lookup order: validated_element_phrases (this block) → FIX_TRANSLATION_RULES → LLM invention.
      const validatedPhrases = Array.isArray(declared.validated_element_phrases) ? declared.validated_element_phrases : [];
      const validatedPhrasesBlock = validatedPhrases.length > 0
        ? `\n\nVALIDATED_ELEMENT_PHRASES (FIELD 6 — PREFER VERBATIM): The following element phrases have confirmed measured improvements. Use them VERBATIM — do not invent replacements.\n${validatedPhrases.map(p => `- ${p.element}: "${p.phrase}" (evidence: ${p.measured_win})`).join('\n')}`
        : '';

      // ── FIELD 2+3: GAP AUTHORING + ASIDE VOCABULARY — assign gap occupants by class ──
      const gapMap = declared.gap_authoring_map;
      const asideVocab = Array.isArray(declared.aside_vocabulary) ? declared.aside_vocabulary : [];
      const gapAuthoringBlock = (gapMap || asideVocab.length > 0)
        ? `\n\nGAP AUTHORING (FIELDS 2+3): When restructuring lyric gaps or phrase-ends:\n- Vocal-adjacent gaps: draw ONLY from aside_vocabulary [${asideVocab.join(', ')}] — never instrument fills, never invented ad-libs.\n- Instrumental gaps: use instrument fill tags [${(gapMap?.instrumental_gaps || []).join(', ')}].\n- Rule: ${gapMap?.placement_rule || 'Phrase-end adjacent to vocals → aside; pure instrumental gap → instrument fill.'}`
        : '';
      const textureTags = Array.isArray(declared.texture_tags) ? declared.texture_tags : (declared.texture_tags ? String(declared.texture_tags).split(',').map(s => s.trim()).filter(Boolean) : []);
      const phoneticProtect = declared.phonetic_protect ?? !!declared.phonetic_system ?? detectPhoneticRespelling(declared.lyrics);
      const deltaMismatchFlags = (analysisData?.commentary || [])
        .filter(c => c.flag_type === 'delta_mismatch')
        .map(c => `- ${c.message}`)
        .join('\n');
      const intensityBlock = intensityMode === 'full_rebuild'
        ? `REMIX INTENSITY: FULL REBUILD
- Rewrite the ENTIRE remix prompt from the declared intent below.
- You may adjust BPM, arrangement, layering, and vocal treatment.
- Significant unintentional deviation detected (delta_score ${_deltaScore}).
DECLARED INTENT:
- Genre: ${declared.genre || '—'}${declared.subgenre ? ' / ' + declared.subgenre : ''}
- BPM: ${declared.bpm ?? 'detect'}
- Feel: ${declared.feel || '—'}
- Arrangement: ${declared.arrangement_intent || '—'}
- Style Spec: ${declared.style_spec || '—'}
- Vocal Style: ${declared.vocal_style || '—'}
- Ending: ${declared.ending_type || '—'}
- Texture Tags: ${textureTags.length ? textureTags.join(', ') : 'none'}
- Phonetic Protect: ${phoneticProtect ? 'YES' : 'NO'}`
        : `REMIX INTENSITY: SURGICAL
- Target ONLY the flagged delta_mismatch elements below. Everything else stays untouched.
- Preserve the declared style_spec, feel, and arrangement intent VERBATIM.
- Concise: 3–5 targeted fixes maximum.
- BPM: NEVER change unless bpm_delta is flagged as UNINTENTIONAL.
FLAGGED DELTA MISMATCHES:
${deltaMismatchFlags || '— none —'}`;

      const textureDirective = textureTags.length || phoneticProtect
        ? `\n\nTEXTURE & PHONETIC DIRECTIVE (MANDATORY — do NOT contradict these in either field):
${textureTags.length ? `- Declared Textures: ${textureTags.join(', ')} — these are INTENTIONAL architecture. NEVER suggest their opposites in remix_prompt. If a texture implies absence (no reverb, bone-dry, gated), the conflicting term MUST go in remix_exclude.\n` : ''}${phoneticProtect ? `- PHONETIC_PROTECT active — do NOT suggest changing vocal treatment, spelling, or delivery style.\n` : ''}`
        : '';

      // ETP-v2.0 — Element-Targeted Prompting Protocol. Activates automatically
      // when spectral data is present. Identifies the weakest measured_energy
      // elements and forces the LLM to name them with positional treatment language.
      const etpDirective = buildETPDirective(analysisData);
      const etpBlock = etpDirective ? `\n\n${etpDirective}` : '';

      // PRESERVE-FIRST PROTOCOL v1.0 — inject lock_map element list + drift history
      const lockMapElements = getLockMapElements(analysisData);
      const preserveDirective = buildPreserveFirstDirective(analysisData, driftIssues);
      const preserveBlock = preserveDirective ? `\n\n${preserveDirective}` : '';

      // PART 5 — Spectrogram-measured collision verification
      // PART 6 — Evidence-based corrective prompt addendum (measured failures only)
      const spectralVerification = runSpectralCollisionVerification(analysisData);
      const { addendum: correctiveAddendum, excludeTerms: correctiveExcludes } =
        buildCorrectivePromptAddendum(spectralVerification, analysisData?.declared_intent || {});
      const correctiveBlock = correctiveAddendum ? `\n\n${correctiveAddendum}` : '';

      // MODULE 1: FIX_TRANSLATION — translate TONE_FIXES tag before LLM sees it.
      // render_tier is Suno-ready descriptive language; spec_tier is the original
      // verbatim engineering instruction preserved for next-roast validation.
      const rawToneTag = TONE_FIXES[toneFix]?.tag || '';
      const toneTranslation = rawToneTag ? translateToneFixTag(rawToneTag) : null;
      const toneRenderBlock = toneTranslation?.render_tier
        ? `\n\nTONE CORRECTION ACTIVE (render-ready): ${toneTranslation.render_tier}`
        : '';
      if (toneTranslation?.spec_tier) setSpecTier(toneTranslation.spec_tier);

      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a savage music producer who just finished roasting this track. Now write a HIGHLY SPECIFIC remix prompt AND a complementary exclude list that directly addresses every flaw you found.${toneRenderBlock}${archTag ? `\n\nARCHITECTURE PRESET: ${archTag}` : ''}${remixChainDirective}${bpmAnchorBlock}${triggerBanBlock}${vocalArmorBlock}${validatedPhrasesBlock}${gapAuthoringBlock}${textureDirective}${etpBlock}${preserveBlock}${correctiveBlock}

${intensityBlock}

TRACK: "${analysisData?.track_name || 'Unknown'}"
METRICS: ${metricsInfo}
VERDICT: ${verdictInfo}

ROAST COMMENTARY (these are the EXACT problems to fix):
${roastComments || 'No commentary available'}
${userContext}

PLATFORM: ${platform.toUpperCase()}
${platformInstructions[platform]}

Rules:
- Reference SPECIFIC issues from the commentary above (e.g. if the kick was weak, say "punchy 808 kick with sidechain compression")
- Name specific genres, instruments, production techniques that would FIX the problems
- Be surgical and detailed — not vague like "better production"
- remix_prompt: ONLY positive descriptors, comma-separated. Keep under 80 words.
- remix_exclude: comma-separated negative terms to avoid. MUST include any terms that contradict declared textures. No "avoid" prefix.
- BOTH fields must be texture-aware: never put a term in remix_prompt that contradicts a declared texture_tag — put it in remix_exclude instead.

Return a JSON object with "remix_prompt" and "remix_exclude" keys.`,
        response_json_schema: {
          type: "object",
          properties: {
            remix_prompt: { type: "string", description: "Positive style descriptors only — comma-separated tags" },
            remix_exclude: { type: "string", description: "Comma-separated negative terms to avoid, no 'avoid' prefix" }
          },
          required: ["remix_prompt", "remix_exclude"]
        },
      });

      let newPrompt = typeof result === 'string' ? result : (result?.remix_prompt || '');
      let newExclude = typeof result === 'string' ? '' : (result?.remix_exclude || '');
      const corrections = [];

      // ─── PRESERVE-FIRST ENFORCEMENT LOG ───────────────────────────────
      // Version marker + full gate trace. Logs to console on every generate so
      // "is the live build running the new code" and "which gate silenced P6"
      // are answered by a log line, not by guessing.
      const __PFP_VERSION__ = '2026-07-12-P6fix3';
      const enforcementLog = {
        v: __PFP_VERSION__,
        ts: new Date().toISOString(),
        track: analysisData?.track_name || 'Unknown',
        llm_output_raw: newPrompt,
        hasSeparator: newPrompt.indexOf('//') !== -1,
        lockMapElements,
        lockMapCount: lockMapElements.length,
        sv_hasSpectralData: spectralVerification?.hasSpectralData,
        sv_elements_count: spectralVerification?.crowdReports?.length + (spectralVerification?.chairEscapes?.length || 0),
        p6_guard_passed: lockMapElements.length > 0 && !!(spectralVerification?.hasSpectralData),
        p6_input: null,
        p6_output: null,
        p6_corrections: [],
        p6_skip_reason: null,
        finalPrompt: null,
        all_corrections: null,
      };

      // FIELD 5 OUTPUT GATE: Ensure prompt opens with BPM anchor tag
      if (bpmAnchorTag && !newPrompt.startsWith(bpmAnchorTag)) {
        newPrompt = `${bpmAnchorTag}, ${newPrompt}`;
        corrections.push(`F5: Prepended BPM anchor "${bpmAnchorTag}" — structural anchor enforcement`);
      }

      // FIELD 1 OUTPUT GATE: Strip banned trigger words from final output.
      // Substitution: use the artist-validated note from banNotes if present;
      // otherwise strip the word entirely and clean orphaned commas/whitespace.
      // NEVER emit bracket-syntax placeholders — Suno renders [brackets] as
      // structural tags, so "[mood vibe]" would pollute the render.
      if (allBans.length > 0) {
        for (const banned of allBans) {
          const re = new RegExp(`\\b${banned}\\b`, 'gi');
          if (re.test(newPrompt)) {
            const substitution = banNotes[banned] || null;
            if (substitution) {
              newPrompt = newPrompt.replace(re, substitution);
              corrections.push(`F1: Replaced banned trigger word "${banned}" → "${substitution}" (artist-validated substitution)`);
            } else {
              // Strip the word, then clean up orphaned commas/whitespace left behind
              newPrompt = newPrompt.replace(re, '');
              newPrompt = newPrompt.replace(/[ \t]*,[ \t]*,[ \t]*/g, ', ');
              newPrompt = newPrompt.replace(/^[ \t]*,[ \t]*/, '');
              newPrompt = newPrompt.replace(/[ \t]*,[ \t]*$/, '');
              newPrompt = newPrompt.replace(/[ \t]{2,}/g, ' ');
              corrections.push(`F1: Stripped banned trigger word "${banned}" from output (no artist substitution on record — word removed, surrounding syntax cleaned)`);
            }
          }
        }
      }

      // R1: Full coverage — every lock_map element MUST appear in the prompt
      if (lockMapElements.length > 0) {
        const coverage = validateFullCoverage(newPrompt, lockMapElements);
        if (!coverage.complete) {
          newPrompt = coverage.correctedPrompt;
          corrections.push(`R1: Appended ${coverage.missing.length} missing element(s) to preserve block: ${coverage.missing.join(', ')}`);
        }
      }

      // P6: OUTPUT GATE — strip corrective phrases the LLM invented without
      // measured collision evidence. Input gating prevents sanctioned content
      // from reaching the LLM context, but the model can still parrot corrective
      // vocabulary from its training data. This gate catches those inventions on
      // the output side — same post-generation pattern as R1/R4/R6/R7.
      enforcementLog.p6_input = newPrompt;
      if (lockMapElements.length > 0 && spectralVerification?.hasSpectralData) {
        const p6 = stripUnevidencedCorrections(
          newPrompt,
          spectralVerification,
          lockMapElements,
          driftIssues
        );
        enforcementLog.p6_output = p6.prompt;
        enforcementLog.p6_corrections = p6.corrections;
        if (p6.corrections.length > 0) {
          newPrompt = p6.prompt;
          p6.corrections.forEach(c => corrections.push(c));
        } else {
          enforcementLog.p6_skip_reason = p6.bailedReason || 'P6 ran but produced 0 corrections';
        }
      } else {
        enforcementLog.p6_skip_reason = `P6 guard FALSE — lockMapElements.length=${lockMapElements.length}, hasSpectralData=${spectralVerification?.hasSpectralData}`;
      }

      // R1-recheck: Re-verify coverage after P6 — P6 may have neutralized remix-block
      // entries by moving them to the preserve block. This ensures no element was
      // lost during the gate. Post-generation validators that modify content
      // invalidate upstream guarantees unless coverage is re-verified.
      if (lockMapElements.length > 0) {
        const coverageRecheck = validateFullCoverage(newPrompt, lockMapElements);
        if (!coverageRecheck.complete) {
          newPrompt = coverageRecheck.correctedPrompt;
          corrections.push(`R1: Re-appended ${coverageRecheck.missing.length} element(s) lost during P6 gate: ${coverageRecheck.missing.join(', ')}`);
        }
      }

      // R4: Precision cluster guard — cap precision tokens when grit textures declared
      const precResult = capPrecisionDescriptors(newPrompt, textureTags);
      if (precResult.substitutions.length > 0) {
        newPrompt = precResult.prompt;
        corrections.push(`R4: Capped ${precResult.substitutions.length} precision descriptor(s) to neutral qualifiers (grit texture guard)`);
      }

      // R5: Recast exclusion — add recast textures for drifted elements
      const recastExcludes = extractRecastExclusions(driftIssues);
      if (recastExcludes.length > 0) {
        newExclude = newExclude ? `${newExclude}, ${recastExcludes.join(', ')}` : recastExcludes.join(', ');
        corrections.push(`R5: Added ${recastExcludes.length} recast exclusion(s): ${recastExcludes.join(', ')}`);
      }

      // Part 6d: Evidence-based excludes — only append when collisions were measured
      if (correctiveExcludes.length > 0) {
        const deduped = [...new Set(correctiveExcludes.filter(t => !newExclude.includes(t)))];
        if (deduped.length > 0) {
          newExclude = newExclude ? `${newExclude}, ${deduped.join(', ')}` : deduped.join(', ');
          corrections.push(`P6: Added ${deduped.length} measured-collision exclude(s): ${deduped.join(', ')}`);
        }
      }

      // R6: Glued-tag separation — split mix-wide tags off element directives
      if (lockMapElements.length > 0) {
        const glueResult = separateGluedMixTags(newPrompt);
        if (glueResult.corrections.length > 0) {
          newPrompt = glueResult.prompt;
          glueResult.corrections.forEach(c => corrections.push(`R6: ${c}`));
        }
      }

      // R7: Deduplicate element directives by instrument identity — collapse
      // entries that prescribe the same corrective action for the same instrument
      // under different names (e.g. "808_trap_low_end given room" + "808 given room")
      const dedupResult = deduplicateElementDirectives(newPrompt);
      if (dedupResult.corrections.length > 0) {
        newPrompt = dedupResult.prompt;
        dedupResult.corrections.forEach(c => corrections.push(c));
      }

      enforcementLog.finalPrompt = newPrompt;
      enforcementLog.all_corrections = corrections;
      console.log('[PRESERVE-FIRST ENFORCEMENT]', enforcementLog);
      setPreserveCorrections(corrections);
      setP6Status({
        ran: !enforcementLog.p6_skip_reason || enforcementLog.p6_corrections.length > 0,
        corrections: enforcementLog.p6_corrections.length,
        reason: enforcementLog.p6_skip_reason || (enforcementLog.p6_corrections.length === 0 ? 'P6 ran but produced 0 corrections' : null),
      });
      setPrompt(newPrompt);
      setRegeneratedExclude(newExclude);
      if (onPromptUpdate) onPromptUpdate(newPrompt);
      if (onExcludeUpdate) onExcludeUpdate(newExclude);
      setShowNotes(false);

      // Save to history
      const arch = ARCHITECTURES.find(a => a.id === architecture);
      saveToHistory({
        prompt: newPrompt,
        remix_exclude: newExclude,
        platform,
        architecture,
        architectureLabel: arch?.label || architecture,
        toneFix,
        toneFixLabel: TONE_FIXES[toneFix]?.label,
        userNotes,
        trackName: analysisData?.track_name || '',
      });
    } catch (err) {
      console.error('Prompt generation failed:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  if (!prompt && !analysisData) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black rounded p-4 space-y-4 max-h-96 overflow-y-auto"
      style={{ border: '1px dashed #CCFF00', boxShadow: '0 0 20px rgba(204,255,0,0.08)' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#CCFF00]" onClick={handleAdminTap} className="w-5 h-5 text-[#CCFF00] cursor-pointer" />
          <h3 className="text-[#CCFF00] font-mono text-sm font-bold tracking-widest uppercase">AI Remix Prompt</h3>
        </div>
        <div className="flex items-center gap-2">
          {showAdminToggle && (
            <button
              onClick={toggleGhost}
              className="px-2 py-1 border rounded font-mono text-[10px] transition-all flex items-center gap-1"
              style={{
                background: ghostMode ? 'rgba(255,100,0,0.15)' : 'rgba(0,255,0,0.1)',
                borderColor: ghostMode ? '#ff6400' : '#44ff99',
                color: ghostMode ? '#ff6400' : '#44ff99',
              }}
            >
              {ghostMode ? '👻 GHOST ON' : '👁 GHOST OFF'}
            </button>
          )}
          <PromptHistory onRestore={handleRestoreHistory} />
          <button
            onClick={handleCopy}
            className="px-3 py-1 border rounded font-mono text-xs transition-all flex items-center gap-2"
            style={{ background: 'transparent', borderColor: '#CCFF00', color: '#CCFF00' }}
          >
            {copied ? <Check className="w-3 h-3 text-[#CCFF00]" /> : <Copy className="w-3 h-3" />}
            {copied ? 'COPIED' : 'COPY'}
          </button>
        </div>
      </div>

      {analysisData?.remix_chain_depth > 2 && (
        <div className="px-3 py-2 rounded flex items-center gap-2" style={{ background: 'rgba(255,180,0,0.08)', border: '1px solid rgba(255,180,0,0.4)' }}>
          <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: '#ffb400' }}>
            ⚠ CHAIN DEPTH {analysisData.remix_chain_depth} — consider returning to original source to avoid intent drift.
          </span>
        </div>
      )}

      {/* ETP-v1.0 Status Panel — real-time Rule 1/3 enforcement on the current prompt */}
      <ETPStatusPanel analysisData={analysisData} promptText={prompt} />

      {/* Remix Intensity Mode — SURGICAL vs FULL REBUILD */}
      <RemixIntensitySelector
        value={intensityMode}
        onChange={setIntensityMode}
        deltaScore={_deltaScore}
        defaultMode={_defaultMode}
        classification={getDeviationClassification(analysisData)}
      />

      {/* Platform selector */}
      <div className="flex gap-2">
        {PLATFORMS.map(p => (
          <button
            key={p.id}
            onClick={() => setPlatform(p.id)}
            className={`px-3 py-1 border rounded font-mono text-xs uppercase tracking-wider transition-all ${p.color} ${
              platform === p.id ? 'ring-1 ring-[#00ff41]/50 opacity-100' : 'opacity-40 hover:opacity-70'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Preserve-first corrections log (R1/R4/R5/P6 enforcement) */}
      {preserveCorrections.length > 0 && (
        <div className="px-3 py-2 rounded space-y-1" style={{ background: 'rgba(255,180,0,0.06)', border: '1px solid rgba(255,180,0,0.3)' }}>
          <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: '#ffb400' }}>
            ⚠ PRESERVE-FIRST ENFORCEMENT
          </span>
          {preserveCorrections.map((c, i) => (
            <p key={i} className="font-mono text-[10px] pl-2" style={{ color: 'rgba(255,180,0,0.7)' }}>• {c}</p>
          ))}
        </div>
      )}
      {/* P6 gate status — visible even when 0 corrections so "did P6 run?" is
          answerable without opening the console. Skip reason shows why P6
          didn't fire (or that it fired but matched nothing). */}
      {p6Status && (
        <div className="px-3 py-1.5 rounded" style={{ background: p6Status.ran ? 'rgba(0,255,0,0.04)' : 'rgba(255,0,0,0.06)', border: `1px solid ${p6Status.ran ? 'rgba(0,255,0,0.2)' : 'rgba(255,0,0,0.3)'}` }}>
          <span className="font-mono text-[9px] uppercase tracking-widest" style={{ color: p6Status.ran ? 'rgba(0,255,0,0.6)' : '#ff6464' }}>
            P6 GATE: {p6Status.ran ? 'RAN' : 'SKIPPED'}{p6Status.corrections != null ? ` · ${p6Status.corrections} correction(s)` : ''}
          </span>
          {p6Status.reason && (
            <p className="font-mono text-[9px] mt-0.5" style={{ color: 'rgba(255,255,255,0.4)' }}>{p6Status.reason}</p>
          )}
        </div>
      )}

      {/* SPEC TIER — collapsible panel showing untranslated engineering instructions */}
      {specTier && (
        <div className="rounded" style={{ background: 'rgba(100,100,255,0.05)', border: '1px solid rgba(100,100,255,0.25)' }}>
          <button
            onClick={() => setShowSpecTier(v => !v)}
            className="w-full flex items-center justify-between px-3 py-1.5"
          >
            <span className="font-mono text-[9px] uppercase tracking-widest" style={{ color: 'rgba(150,150,255,0.8)' }}>
              SPEC_TIER — engineering instructions (validation reference)
            </span>
            <span className="font-mono text-[9px]" style={{ color: 'rgba(150,150,255,0.5)' }}>{showSpecTier ? '▲' : '▼'}</span>
          </button>
          {showSpecTier && (
            <p className="px-3 pb-2 font-mono text-[10px] leading-relaxed" style={{ color: 'rgba(150,150,255,0.7)' }}>
              {specTier}
            </p>
          )}
        </div>
      )}

      {/* Spectral collisions — artist ruling interface */}
      <CollisionSanctionPanel analysisData={analysisData} onSanctionApplied={() => { if (!isGenerating) generatePrompt(); }} />

      {/* Prompt display — preserve-first two-block format with locked chips */}
      {!ghostMode ? (
        <PreserveFirstDisplay prompt={prompt} />
      ) : (
        <div className="min-h-[3rem] flex items-center gap-3 px-3 py-2 rounded"
          style={{ background: 'rgba(255,100,0,0.06)', border: '1px solid rgba(255,100,0,0.2)' }}>
          <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: 'rgba(255,100,0,0.6)' }}>
            👻 PROMPT GHOSTED — CLICK COPY TO USE
          </span>
        </div>
      )}

      {/* Optional notes */}
      {showNotes && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
          <textarea
            value={userNotes}
            onChange={e => setUserNotes(e.target.value)}
            placeholder="Describe your remix vision (e.g. 'make it more danceable', 'add lo-fi elements')..."
            className="w-full bg-black/60 border border-purple-500/30 rounded px-3 py-2 
                     text-purple-200 font-mono text-xs focus:border-purple-400 
                     focus:outline-none resize-none h-16 transition-colors"
          />
        </motion.div>
      )}

      {/* Tone Fixer */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-mono text-xs tracking-widest uppercase" style={{ color: 'rgba(204,255,0,0.6)' }}>MIX FIX:</span>
        {Object.entries(TONE_FIXES).map(([key, { label }]) => (
          <button
            key={key}
            onClick={() => setToneFix(key)}
            style={
              toneFix === key && key !== 'none'
                ? { border: '1px solid #CCFF00' }
                : toneFix === key
                ? { background: '#1a1a1a', border: '1px solid #444', color: '#888' }
                : { background: '#1a1a1a', border: '1px solid #333', color: '#555' }
            }
            className={`mix-macro-btn px-2 py-0.5 rounded font-mono text-xs uppercase tracking-wider transition-all cursor-crosshair ${toneFix === key && key !== 'none' ? 'active' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Architecture Switcher */}
      <div className="flex items-center gap-2">
        <span className="font-mono text-xs tracking-widest uppercase" style={{ color: 'rgba(204,255,0,0.6)' }}>ARCH:</span>
        <ArchitectureSwitcher
          value={architecture}
          onChange={(id, tag) => { 
            setArchitecture(id); 
            setArchTag(tag);
            const arch = ARCHITECTURES.find(a => a.id === id);
            if (onArchChange) onArchChange(arch || null);
            if (id === 'inappropriate') {
              fetchTribalChromeLyrics();
            }
          }}
        />
      </div>

      {/* Engine Status HUD + Tribal Chrome Export */}
      {architecture !== 'none' && (() => {
        const arch = ARCHITECTURES.find(a => a.id === architecture);
        if (!arch) return null;
        return (
          <>
            <div className="flex items-center gap-3 px-3 py-2 flex-wrap"
              style={{ background: 'rgba(204,255,0,0.04)', border: '1px solid rgba(204,255,0,0.15)' }}>
              <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: '#CCFF00' }}>
                ACTIVE_ENGINE: <strong>{arch.label.toUpperCase()}</strong>
              </span>
              <span className="font-mono text-[10px] uppercase tracking-widest animate-pulse" style={{ color: '#fff' }}>
                SWAGGER_LOCK: {arch.swaggerRating}/10
              </span>
              <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: '#444' }}>
                REV: 76+
              </span>
            </div>
            {arch.syllableTrims && (
              <div className="space-y-2">
                <SyllableTrimsPanel trims={arch.syllableTrims} />
                <button
                  onClick={() => {
                    if (!displayLyrics?.lyrics_fixed_export) return;
                    setAppliedTrims(arch.syllableTrims);
                    const updated = JSON.parse(JSON.stringify(displayLyrics));
                    arch.syllableTrims.forEach(trim => {
                      if (updated.lyrics_fixed_export) {
                        Object.keys(updated.lyrics_fixed_export).forEach(key => {
                          if (Array.isArray(updated.lyrics_fixed_export[key])) {
                            updated.lyrics_fixed_export[key] = updated.lyrics_fixed_export[key].map(line =>
                              line.replace(new RegExp(trim.original, 'g'), trim.trimmed)
                            );
                          } else if (typeof updated.lyrics_fixed_export[key] === 'string') {
                            updated.lyrics_fixed_export[key] = updated.lyrics_fixed_export[key].replace(new RegExp(trim.original, 'g'), trim.trimmed);
                          }
                        });
                      }
                    });
                    setDisplayLyrics(updated);
                  }}
                  className={`w-full px-3 py-1 rounded font-mono text-xs transition-all ${
                    appliedTrims.length > 0
                      ? 'bg-[#00ff00]/30 border border-[#00ff00]/60 text-[#00ff00] font-bold'
                      : 'bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] hover:bg-[#00ff00]/20'
                  }`}
                >
                  {appliedTrims.length > 0 ? '✓✓ TRIMS APPLIED' : '✓ APPLY SYLLABLE TRIMS'}
                </button>
                {appliedTrims.length > 0 && (
                  <div className="text-[10px] font-mono text-[#00ff00]/70 px-2 py-1 rounded bg-[#00ff00]/5 border border-[#00ff00]/20">
                    ✓ Applied {appliedTrims.length} trim{appliedTrims.length === 1 ? '' : 's'}
                  </div>
                )}
              </div>
            )}
            
            {architecture === 'inappropriate' && displayLyrics && (
              <div className="px-3 py-2 rounded" style={{ background: 'rgba(204,255,0,0.04)', border: '1px dashed rgba(204,255,0,0.3)' }}>
                <p className="font-mono text-[10px] uppercase tracking-widest mb-2" style={{ color: '#CCFF00' }}>
                  ROASTER_PROTOCOL_V3
                </p>
                <p className="font-mono text-xs mb-3" style={{ color: 'rgba(204,255,0,0.7)' }}>
                  {displayLyrics.syllable_audit}
                </p>
                <button
                  onClick={() => {
                    const json = JSON.stringify({
                      track_name: displayLyrics.track_name,
                      status: displayLyrics.project_status,
                      lyrics_fixed: displayLyrics.lyrics_fixed_export,
                      audio_directives: displayLyrics.audio_engine_directives,
                      syllable_audit: displayLyrics.syllable_audit
                    }, null, 2);
                    const blob = new Blob([json], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${displayLyrics.track_name}_tribal-chrome-export.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="w-full px-3 py-1 bg-[#CCFF00]/10 border border-[#CCFF00]/40 rounded font-mono text-xs 
                           text-[#CCFF00] hover:bg-[#CCFF00]/20 transition-all"
                >
                  📥 EXPORT FIXED_LYRICS.JSON
                </button>
              </div>
            )}
          </>
        );
      })()}

      {/* Auto Tag Engine */}
      <TagSuggestionEngine
        analysisData={analysisData}
        onTagsApplied={(newTags) => {
          const tagString = newTags.join(', ');
          const updated = prompt ? `${prompt}, ${tagString}` : tagString;
          setPrompt(updated);
          if (onPromptUpdate) onPromptUpdate(updated);
        }}
      />

      {/* Negative Prompt Section */}
      {(() => {
        const aiExclude = regeneratedExclude ?? analysisData?.remix_exclude;
        const isRegenerated = !!regeneratedExclude;
        const excludeTerms = aiExclude
          ? aiExclude.split(',').map(s => s.trim()).filter(Boolean)
          : NEGATIVE_PROMPTS;
        const isAiGenerated = !!aiExclude;
        return (
          <div className="space-y-2 px-3 py-2 rounded" style={{ background: 'rgba(255,100,100,0.05)', border: '1px solid rgba(255,100,100,0.2)' }}>
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs tracking-widest uppercase" style={{ color: 'rgba(255,100,100,0.8)' }}>
                EXCLUDE STYLES {isAiGenerated && <span style={{ color: 'rgba(255,100,100,0.5)', fontSize: 9 }}> — {isRegenerated ? 'REGENERATED' : 'AI GENERATED'}</span>}
              </span>
              {isAiGenerated && (
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(excludeTerms.join(', '));
                    setExcludeCopied(true);
                    setTimeout(() => setExcludeCopied(false), 2000);
                  }}
                  className="flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[9px] transition-all"
                  style={{ border: '1px solid rgba(255,100,100,0.3)', color: 'rgba(255,100,100,0.7)', background: 'transparent' }}
                >
                  {excludeCopied ? '✓ COPIED' : 'COPY'}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {excludeTerms.map((item, idx) => (
                <span
                  key={idx}
                  className="px-2 py-1 rounded text-[10px] font-mono"
                  style={{ background: 'rgba(255,100,100,0.1)', color: 'rgba(255,100,100,0.6)', border: '1px solid rgba(255,100,100,0.2)' }}
                >
                  ✗ {item}
                </span>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Action buttons */}
      <div className="flex gap-2">
        <button
          onClick={generatePrompt}
          disabled={isGenerating || !intensityMode}
          style={{
            background: '#CCFF00',
            color: '#000000',
            boxShadow: '0 0 10px rgba(204,255,0,0.3)',
            clipPath: 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)',
          }}
          className="flex-1 px-6 py-2 font-mono font-extrabold text-xs uppercase tracking-widest
                   transition-all flex items-center justify-center gap-2
                   active:scale-95 hover:brightness-110 disabled:opacity-50"
        >
          {isGenerating
            ? <><RefreshCw className="w-3 h-3 animate-spin" /> GENERATING...</>
            : <><Wand2 className="w-3 h-3" /> {prompt ? 'REGENERATE' : 'GENERATE'}{toneFix !== 'none' ? ' + FIX' : ''}</>
          }
        </button>
        <button
          onClick={() => setShowNotes(!showNotes)}
          className="px-3 py-2 bg-[#1a1a1a] hover:bg-[#222] border border-[#333] hover:border-[#555]
                   text-[#888] hover:text-[#aaa] font-mono text-xs rounded transition-all"
        >
          {showNotes ? 'HIDE' : '+ NOTES'}
        </button>
      </div>

      <p className="font-mono text-xs tracking-wide" style={{ color: 'rgba(204,255,0,0.3)' }}>{PLATFORM_GUIDES[platform]}</p>
    
    {architecture === 'inappropriate' && displayLyrics && editMode && (
      <motion.div
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: 'auto' }}
        className="space-y-2 px-3 py-2 rounded"
        style={{ background: 'rgba(204,255,0,0.05)', border: '1px dashed rgba(204,255,0,0.3)' }}
      >
        <p className="font-mono text-[10px] uppercase tracking-widest" style={{ color: '#CCFF00' }}>
          EDIT LYRICS
        </p>
        <textarea
          value={editedLyrics}
          onChange={e => setEditedLyrics(e.target.value)}
          className="w-full bg-black/60 border border-[#CCFF00]/30 rounded px-3 py-2 
                   text-[#CCFF00] font-mono text-xs focus:border-[#CCFF00] 
                   focus:outline-none resize-none h-24 transition-colors"
        />
        <div className="flex gap-2">
          <button
            onClick={() => {
              setDisplayLyrics({ ...displayLyrics, lyrics_fixed_export: JSON.parse(editedLyrics) });
              setEditMode(false);
            }}
            className="flex-1 px-3 py-1 bg-[#CCFF00]/20 border border-[#CCFF00]/60 rounded font-mono text-xs 
                     text-[#CCFF00] hover:bg-[#CCFF00]/30 transition-all"
          >
            SAVE
          </button>
          <button
            onClick={() => setEditMode(false)}
            className="px-3 py-1 bg-[#333]/40 border border-[#555]/40 rounded font-mono text-xs 
                     text-[#888] hover:text-[#aaa] transition-all"
          >
            CANCEL
          </button>
        </div>
      </motion.div>
    )}
    
    {architecture === 'inappropriate' && displayLyrics && !editMode && (
      <button
        onClick={() => {
          setEditedLyrics(JSON.stringify(displayLyrics.lyrics_fixed_export, null, 2));
          setEditMode(true);
        }}
        className="w-full px-3 py-1 bg-[#555]/20 border border-[#666]/40 rounded font-mono text-xs 
                 text-[#aaa] hover:bg-[#666]/30 transition-all"
      >
        ✏️ EDIT LYRICS
      </button>
    )}
    </motion.div>
  );
}