import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import UploadZone from '../components/upload/UploadZone';
import LyricsInput from '../components/upload/LyricsInput';
import SunoLinkInput from '../components/upload/SunoLinkInput';
import RoastDisplay from '../components/roast/RoastDisplay';
import LoadingState from '../components/roast/LoadingState';
import CRTEffect from '../components/crt/CRTEffect';
import AudioPlayer from '../components/audio/AudioPlayer';
import AnnotatedListenPanel from '../components/roast/AnnotatedListenPanel';
import RemixPrompt from '../components/roast/RemixPrompt';
import ComparisonView from '../components/roast/ComparisonView';
import RevisionComparisonTable from '../components/roast/RevisionComparisonTable';
import TribalChromeAudit from '../components/roast/TribalChromeAudit';
import ExportButton from '../components/export/ExportButton';
import DataVault from '../components/export/DataVault';
import ShareButtons from '../components/roast/ShareButtons';
import MasteryBreakdown from '../components/roast/MasteryBreakdown';
import BibleLog from '../components/roast/BibleLog';
import HelpDrawer from '../components/roast/HelpDrawer';
import MasteryCertificate from '../components/roast/MasteryCertificate';
import CorrectionOverlay from '../components/roast/CorrectionOverlay';
import SuggestionEngine from '../components/roast/SuggestionEngine';
import LyricEditor from '../components/roast/LyricEditor';
import LyricArchitect from '../components/roast/LyricArchitect';
import SongStructureVisualizer from '../components/roast/SongStructureVisualizer';
import BetaFeedbackModal from '../components/beta/BetaFeedbackModal';
import EEEMMPanel from '../components/roast/EEEMMPanel';
import MudToMasterPanel from '../components/roast/MudToMasterPanel';
import EvolutionAuditPanel from '../components/roast/EvolutionAuditPanel';
import MarketextureHarvestPanel from '../components/roast/MarketextureHarvestPanel';
import ArchiBetaGuide from '../components/beta/ArchiBetaGuide';
import LEDBarGraph from '../components/ui/LEDBarGraph';
import ImportArchitectureButton from '../components/home/ImportArchitectureButton';
import LiveSessionsWidget from '../components/home/LiveSessionsWidget';
import DeclaredIntentForm from '../components/roast/DeclaredIntentForm';
import DeltaScorePanel from '../components/roast/DeltaScorePanel';
import VerdictRatingPanel from '../components/roast/VerdictRatingPanel';
import AGTLTestQueuePanel from '../components/agtl/AGTLTestQueuePanel';
import AGTLPatternReport from '../components/agtl/AGTLPatternReport';
import AGTLProtocolLog from '../components/agtl/AGTLProtocolLog';
import RemixIntakePanel from '../components/remix/RemixIntakePanel';
import SideEffectReport from '../components/remix/SideEffectReport';
import VersionHistoryPanel from '../components/roast/VersionHistoryPanel';
import TimingAuditPanel from '../components/roast/TimingAuditPanel';
import IntensityHeatmap from '../components/roast/IntensityHeatmap';
import BeatTimelineView from '../components/roast/BeatTimelineView';
import { normalizeResult, buildSpectralGroundTruthContext } from '@/utils/analysisEngine';
import { resolveRemixOrigin } from '@/utils/remixChain';
import SpectralBadge from '@/components/spectral/SpectralBadge';


// Normalize a value to 0-1 range regardless of whether LLM returned 0-1 or 0-10
function norm01(v) {
  if (v == null) return 0.5;
  return v > 1 ? Math.min(v / 10, 1) : v;
}

function parseSuggestionsForLyrics(commentary = [], lyrics = '') {
  const suggestions = [];
  const seen = new Set();
  commentary.forEach(item => {
    const msg = item.message?.toLowerCase() || '';
    if ((msg.includes('vocal') || msg.includes('syllable') || msg.includes('lyric') || msg.includes('word') || msg.includes('verse')) && !seen.has('VOCAL_FIX')) {
      seen.add('VOCAL_FIX');
      suggestions.push({
        id: 'VOCAL_FIX',
        type: 'LYRIC_FIX',
        label: 'SYLLABLE AUDIT',
        action: 'Trim excess syllables to fit 143 BPM pocket',
        tag: '[POCKET_TRIM]',
        original: lyrics,
        replacement: lyrics
      });
    }
  });
  return suggestions;
}

function loadSession(key, fallback = null) {
  try {
    const v = sessionStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch { return fallback; }
}

function saveSession(key, value) {
  try {
    if (value === null || value === undefined) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export default function Home() {
  const [roastData, setRoastDataRaw] = useState(() => loadSession('home_roastData'));
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [uploadedFile, setUploadedFileRaw] = useState(() => loadSession('home_uploadedFile'));
  const [currentTime, setCurrentTime] = useState(0);
  const [originalData, setOriginalDataRaw] = useState(() => loadSession('home_originalData'));
  const [isRemix, setIsRemixRaw] = useState(() => loadSession('home_isRemix', false));
  const [seekFunction, setSeekFunction] = useState(null);
  const [analyses, setAnalyses] = useState([]);
  const [showCertificate, setShowCertificate] = useState(false);
  const [compareData, setCompareData] = useState(null);
  const [revisionComparison, setRevisionComparison] = useState(null);
  const [autoAuditChecks, setAutoAuditChecks] = useState({});
  const [tribalChromeSpec, setTribalChromeSpec] = useState(null);
  const [pendingLyrics, setPendingLyricsRaw] = useState(() => loadSession('home_pendingLyrics'));
  const pendingLyricsRef = React.useRef(pendingLyrics);
  React.useEffect(() => { pendingLyricsRef.current = pendingLyrics; }, [pendingLyrics]);
  const [suggestions, setSuggestions] = useState([]);
  const [activeArchDna, setActiveArchDna] = useState(null);
  const [betaSessionId, setBetaSessionIdRaw] = useState(() => loadSession('home_betaSessionId'));
  const [showBetaModal, setShowBetaModal] = useState(false);
  const [declaredIntent, setDeclaredIntentRaw] = useState(() => loadSession('home_declaredIntent'));
  const [intentLocked, setIntentLocked] = useState(!!loadSession('home_declaredIntent'));
  const [freshScanMsg, setFreshScanMsg] = useState(null);
  const [remixConfig, setRemixConfigRaw] = useState(() => loadSession('home_remixConfig'));
  const setRemixConfig = (v) => { saveSession('home_remixConfig', v); setRemixConfigRaw(v); };
  const [sideEffectReport, setSideEffectReport] = useState(null);
  const [coldStopFailures, setColdStopFailuresRaw] = useState(() => { try { return parseInt(sessionStorage.getItem('rkz_coldstop_failures') || '0'); } catch { return 0; } });
  const setColdStopFailures = (n) => { sessionStorage.setItem('rkz_coldstop_failures', String(n)); setColdStopFailuresRaw(n); };

  // Persisted setters
  const setRoastData = (v) => { const val = typeof v === 'function' ? v(roastData) : v; saveSession('home_roastData', val); setRoastDataRaw(val); };
  const setUploadedFile = (v) => { saveSession('home_uploadedFile', v); setUploadedFileRaw(v); };
  const setOriginalData = (v) => { saveSession('home_originalData', v); setOriginalDataRaw(v); };
  const setIsRemix = (v) => { saveSession('home_isRemix', v); setIsRemixRaw(v); };
  const setPendingLyrics = (v) => { saveSession('home_pendingLyrics', v); setPendingLyricsRaw(v); };
  const setBetaSessionId = (v) => { saveSession('home_betaSessionId', v); setBetaSessionIdRaw(v); };
  const setDeclaredIntent = (v) => { saveSession('home_declaredIntent', v); setDeclaredIntentRaw(v); };

  // Refresh roastData from DB on mount if spectral analysis was ingested after the last analysis
  useEffect(() => {
    const currentId = sessionStorage.getItem('currentAnalysisId');
    if (!currentId || !roastData) return;
    let cancelled = false;
    (async () => {
      try {
        const dbAnalysis = await base44.entities.Analysis.get(currentId);
        if (cancelled || !dbAnalysis) return;
        if (dbAnalysis.spectral_analysis && !roastData.spectral_analysis) {
          setRoastData(dbAnalysis);
        }
      } catch (_) {}
    })();
    return () => { cancelled = true; };
  }, []);

  const buildIntentContext = (intent, trackName) => {
    if (!intent) return '';
    const hasMuddyAnchor = intent.style_spec?.includes('💩') || intent.arrangement_intent?.toLowerCase().includes('muddy shimmer') || intent.arrangement_intent?.toLowerCase().includes('analog grit');
    const stage = intent.emotional_stage;
    const hasStage = stage !== null && stage !== undefined;
    const isLowStage = hasStage && stage <= 1;
    const isHighStage = hasStage && stage >= 3;
    const manicOverride = isLowStage && intent.phonetic_system;
    const coldStopBoost = coldStopFailures >= 3;

    const stageScoring = hasStage ? `
STAGE-WEIGHTED SCORING (Stage ${stage}):
${isLowStage ? `- Stage ${stage} track: SUPPRESS euphoric energy curve expectations. Low energy = intentional architecture, NOT a production failure.
- Score against survival/tension/dread baselines.
- Do NOT flag absence of euphoria. Flag only if structural breakdown contradicts declared emotional target.` : ''}
${isHighStage ? `- Stage ${stage} track: Score against DOMINANCE and PRECISION baselines.
- Flag anything that breaks cold authority or kinetic mastery intention.
- Energy expectations: HIGH. Execution must be surgical.` : ''}
${stage === 2 ? `- Stage 2 track: Score against ENDURANCE and RESOLVE baselines. Quiet intensity is intentional.` : ''}
- Any mismatch between detected energy profile and declared stage = flag_type: delta_mismatch, NOT production_issue.` : '';

    const manicCtx = manicOverride ? `
MANIC_OVERRIDE ACTIVE (Stage ${stage} + PHONETIC_PROTECT):
- Suspend automatic Machete Rule triggers on dense lyric lines.
- DO NOT auto-flag syllable overload. Flag dense lines for HUMAN_REVIEW instead.
- Tag such commentary items as flag_type: intentional, with note [MANIC_OVERRIDE].` : '';

    const dynamicsBiasOverride = intent.anti_dynamics_bias_override ? `
ANTI_DYNAMICS_BIAS_OVERRIDE ACTIVE:
- DO NOT generate commentary about "dynamics", "dynamic range", "lack of variation", or "monotone energy."
- DO NOT flag flat energy curves, sustained loudness, or absence of build/drop structures as production issues.
- These are INTENTIONAL architectural choices. Any detection of "low dynamics" = flag_type: intentional, NOT production_issue.
- [ANTI_DYNAMICS_BIAS] tag must be appended to remix_prompt output.` : '';

    return `
DECLARED INTENT (v2.0 — score against this FIRST):
- Track: ${intent.track_name || trackName}
- Genre: ${intent.genre}${intent.subgenre ? ' / ' + intent.subgenre : ''}
- BPM: ${intent.bpm || 'not declared'}
- Feel: ${intent.feel}
- Emotional Target: ${intent.emotional_target || 'not declared'}${hasStage ? ` [STAGE ${stage}]` : ''}
- Energy Type: ${intent.energy_type}
- Vocal Style: ${intent.vocal_style || 'not declared'}
- Phonetic System: ${intent.phonetic_system ? 'YES — [PHONETIC_PROTECT] active. DO NOT flag apostrophe slurring, intentional misspellings, or mid-word capitalization.' : 'NO'}
- Arrangement Intent: ${intent.arrangement_intent || 'not declared'}
- Ending Type: ${intent.ending_type}${intent.ending_type === 'cold_stop' ? ' — COLD STOP DOCTRINE: verify hard cut, flag if graceful fade detected instead. NEVER praise graceful resolution.' : ''}
- Deviation Intentional: ${intent.deviation_is_intentional ? 'YES — [INTENTIONAL_ARCH]' : 'NO'}
${hasMuddyAnchor ? '- SPECTRAL_ANCHOR ACTIVE (💩): DO NOT suggest mix cleanup or polish. Flag type: intentional.' : ''}
- Style Spec: ${intent.style_spec || 'not provided'}
${stageScoring}
${manicCtx}
${dynamicsBiasOverride}
PERSONA VOICE — R'kZ Protocol:
Speak in stage-aware language throughout all commentary. Do NOT use generic scoring phrases.
INSTEAD use architecture-aware language. Examples:
- NOT "energy level low" → "Architecture is operating at Stage ${stage ?? '?'} threshold — ${isLowStage ? 'kinetic dread active, euphoric energy suppressed by design' : isHighStage ? 'dominance baseline active, precision is the metric' : 'endurance mode, resolve is the texture'}"
- NOT "verse is unclear" → "Lyrical grid locks into the pocket — phonetic chain holds under pressure"
- NOT "the track sounds unfinished" → "The void hasn't resolved — Stage ${stage ?? '?'} architecture holds the tension intentionally"
Keep commentary voice: technical precision + street-level clarity. No academic language. No soft disclaimers.

SCORING RULES:
1. Score ALL flags as against_declared_intent: true only when they contradict the declared intent above
2. Detection divergence from declared intent = flag_type: delta_mismatch, NOT a production failure
3. Remix prompt MUST be derived from the declared style_spec above, NOT from detected genre baseline
${intent.phonetic_system ? '4. Append [PHONETIC_PROTECT] to remix_prompt output' : ''}
${intent.deviation_is_intentional ? '5. Append [INTENTIONAL_ARCH] to remix_prompt output' : ''}
${intent.ending_type === 'cold_stop' ? `6. Append [end] to remix_prompt output${coldStopBoost ? ' — COLD STOP ENFORCEMENT ACTIVE: triple-strength [end] signal. Hard cut doctrine enforced, 3 consecutive prior failures logged.' : ''}` : ''}
${hasMuddyAnchor ? '7. Append [SPECTRAL_ANCHOR] to remix_prompt output' : ''}
${manicOverride ? '8. Append [MANIC_OVERRIDE] to remix_prompt output' : ''}
${intent.anti_dynamics_bias_override ? '9. Append [ANTI_DYNAMICS_BIAS] to remix_prompt output' : ''}

CATALYST INTERCEPTOR — REMIX PROMPT CLEANSE:
Before outputting remix_prompt, run a mental cleanse pass:
- If no banned word list available: append [CATALYST_CHECK_REQUIRED] to remix_prompt.
- If all terms clear: append [CATALYST_CLEARED] to remix_prompt.

SUNO PROMPT BUILDER RULES — MANDATORY for remix_prompt and remix_exclude output:

1. GENRE LEADS, ALWAYS. The remix_prompt MUST start with genre/subgenre tags from declared_intent (e.g. "trap, night trap, rnb"). Suno weights the front of the style field most heavily. NEVER lead with mood, texture, or atmosphere words — those come AFTER the genre anchor.

2. SEPARATE POSITIVE AND NEGATIVE. The remix_prompt contains ONLY positive descriptors. Negative terms (what to avoid) go EXCLUSIVELY in the remix_exclude field as a comma-separated list. NEVER write "avoid X", "no X", or "without X" inside remix_prompt. Inline negation leaks the very token it's trying to exclude.

3. MUD-RISK TERMS — downgrade or drop from positive prompt and move to remix_exclude:
   - "granular" / "glitchy granular" → downgrade to "subtle granular texture" OR drop entirely
   - Stacked reverb cues (e.g. "lush reverb tails" + "airy vocal space" together) → keep AT MOST ONE reverb/space cue
   - "muddy", "washed-out", "cluttered", "lo-fi" → move to remix_exclude, NEVER in remix_prompt

4. NO NO-OP MIX DESCRIPTORS. Drop from remix_prompt: "sleek modern mix", "professional master", "polished production", "glossy finish". These waste token weight without changing Suno output.

5. HONOR DECLARED VOCAL INTENT. Check declared_intent.vocal_style. If it says "dry" or "forward", DO NOT add "airy", "ethereal", "lush reverb" vocal cues that contradict it. Cross-check and resolve toward declared intent. If there is a genuine unresolvable conflict, append [VOCAL_CONFLICT_FLAGGED] to remix_prompt.

6. TIGHT TAG COUNT. After the genre anchor, include ONLY: groove/rhythm character, kick/bass character, vocal character (matching declared vocal_style), and at most ONE atmosphere cue. 5–9 tags total beats a long prose sentence.

REMIX_PROMPT TARGET SHAPE: "<genre>, <subgenre>, <groove/rhythm>, <kick/bass>, <vocal matching intent>, <one atmosphere cue>, [tags]"
REMIX_EXCLUDE TARGET SHAPE: "<negative term 1>, <negative term 2>, ..." (comma-separated, no "avoid" prefix)
`;
  };

  const buildV2Schema = () => ({
    type: "object",
    properties: {
      commentary: {
        type: "array",
        items: {
          type: "object",
          properties: {
            timestamp: { type: "number" },
            message: { type: "string" },
            type: { type: "string", enum: ["analysis","roast","praise","technical","vibe_check"] },
            against_declared_intent: { type: "boolean" },
            flag_type: { type: "string", enum: ["production_issue","delta_mismatch","intentional","praise"] }
          },
          required: ["timestamp","message","type","against_declared_intent","flag_type"]
        }
      },
      metrics: {
        type: "object",
        properties: {
          declared_bpm: { type: "number" },
          detected_bpm: { type: "number" },
          energy_type: { type: "string" },
          energy_level: { type: "number" },
          danceability: { type: "number" },
          valence: { type: "number" },
          loudness: { type: "number" },
          delta_score: { type: "number" },
          phonetic_integrity: { type: "string" },
          intentional_deviation_score: { type: "number" }
        },
        required: ["detected_bpm","energy_level","danceability","valence","loudness","delta_score"]
      },
      detection: {
        type: "object",
        properties: {
          detection_confidence: { type: "string", enum: ["high","medium","low","unconventional_architecture"] },
          detection_note: { type: "string" }
        },
        required: ["detection_confidence"]
      },
      delta: {
        type: "object",
        properties: {
          bpm_delta: { type: "string" },
          genre_delta: { type: "string" },
          energy_delta: { type: "string" },
          deviation_classification: { type: "string", enum: ["INTENTIONAL","UNINTENTIONAL","UNCLEAR"] },
          delta_score: { type: "number" },
          delta_note: { type: "string" },
          SPECTRAL_ANCHOR_ACTIVE: { type: "boolean" },
          phonetic_protect: { type: "boolean" }
        },
        required: ["delta_score","deviation_classification","delta_note"]
      },
      overall_verdict: { type: "string" },
      remix_prompt: { type: "string" },
      remix_exclude: { type: "string" }
    },
    required: ["commentary","metrics","detection","delta","overall_verdict","remix_prompt","remix_exclude"]
  });

  const handleSunoTrack = async ({ audioUrl, trackName }) => {
    setIsLoading(true);
    setError(null);
    setRoastData(null);
    const resolvedName = declaredIntent?.track_name || trackName;
    setUploadedFile({ name: resolvedName, url: audioUrl });

    try {
      let activeIntent = declaredIntent;
      let remixMeta = {};
      if (isRemix) {
        const parentId = remixConfig?.parentAnalysisId || originalData?.id;
        const origin = await resolveRemixOrigin(parentId, declaredIntent);
        activeIntent = origin.anchoredIntent;
        remixMeta = {
          is_remix: true,
          original_analysis_id: origin.originReference?.original_analysis_id || null,
          remix_chain_depth: origin.chainDepth,
          origin_reference: origin.originReference,
        };
      }
      const intentCtx = buildIntentContext(activeIntent, resolvedName);
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a legendary music producer and savage critic running a v2.0 DELTA-AWARE analysis on a Suno track called "${resolvedName}".
${intentCtx}
Generate DETAILED, TIMESTAMP-BASED live commentary (8-12 moments). For each commentary item, set against_declared_intent and flag_type per the scoring rules above.

Generate a v2.0 verdict that separates real production flags (against_declared_intent: true) from delta mismatches. Format:
"[X] production flags against declared intent. [Y] detection mismatches against genre baseline — intentional by design. Delta score: [Z] — [deviation label]."

For the remix_prompt: use the declared style_spec as PRIMARY source. Append architecture tags as instructed.
If no banned word list available, append [CATALYST_CHECK_REQUIRED] to the remix_prompt.

Generate detection confidence. Trigger unconventional_architecture if BPM diverges >10, genre diverges, or conflicting classifiers detected.`,
        response_json_schema: buildV2Schema()
      });

      // Lyrics: explicit pendingLyrics → declared intent _lyrics (never null if either source exists)
      const resolvedLyrics = pendingLyricsRef.current || declaredIntent?._lyrics || null;
      const analysisData = { ...normalizeResult(result, activeIntent, resolvedName, resolvedLyrics), ...remixMeta };
      const analysis = await base44.entities.Analysis.create(analysisData);
      let user = null;
      try { user = await base44.auth.me(); } catch (_) {}
      await base44.entities.SessionLibrary.create({ session_type: 'analysis', track_name: resolvedName, session_date: new Date().toISOString(), user_name: user?.full_name || 'Anonymous', analysis_id: analysis.id, report_data: analysisData });
      // Cold stop behavioral tracking
      if (declaredIntent?.ending_type === 'cold_stop') {
        const coldStopFlagged = result.commentary?.some(c => c.message?.toLowerCase().includes('fade') || c.message?.toLowerCase().includes('graceful'));
        if (coldStopFlagged) {
          const newCount = coldStopFailures + 1;
          setColdStopFailures(newCount);
          await base44.entities.SessionLibrary.create({ session_type: 'analysis', track_name: `[COLD_STOP_FAIL #${newCount}] ${resolvedName}`, session_date: new Date().toISOString(), user_name: 'SYSTEM', report_data: { flag: 'cold_stop_failure', count: newCount, track: resolvedName } });
        } else {
          setColdStopFailures(0); // reset on success
        }
      }
      setRoastData(analysisData);
      setAnalyses(prev => [{ ...analysisData, id: analysis.id, created_date: new Date().toISOString() }, ...prev]);
      setSuggestions(parseSuggestionsForLyrics(analysisData?.commentary || [], ''));
      sessionStorage.setItem('currentAnalysisId', analysis.id);
      const betaSession = await base44.entities.BetaSession.create({
        tester_email: user?.email || '',
        tester_name: user?.full_name || 'Anonymous',
        track_name: resolvedName,
        verdict: result.overall_verdict,
        metrics: result.metrics
      });
      setBetaSessionId(betaSession.id);
    } catch (err) {
      setError(err.message || 'Failed to load Suno track.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpload = async (file, lyricsArg = null) => {
    // Resolve lyrics from: explicit arg → pendingLyrics ref → declared intent _lyrics
    const lyrics = lyricsArg || pendingLyricsRef.current || declaredIntent?._lyrics || null;
    setIsLoading(true);
    setError(null);
    setRoastData(null);
    const resolvedName = declaredIntent?.track_name || file.name;
    setUploadedFile({ name: resolvedName, url: null });

    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setUploadedFile({ name: resolvedName, url: file_url });

      let activeIntent = declaredIntent;
      let remixMeta = {};
      if (isRemix) {
        const parentId = remixConfig?.parentAnalysisId || originalData?.id;
        const origin = await resolveRemixOrigin(parentId, declaredIntent);
        activeIntent = origin.anchoredIntent;
        remixMeta = {
          is_remix: true,
          original_analysis_id: origin.originReference?.original_analysis_id || null,
          remix_chain_depth: origin.chainDepth,
          origin_reference: origin.originReference,
        };
      }
      const intentCtx = buildIntentContext(activeIntent, resolvedName);
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a legendary music producer and savage critic running a v2.0 DELTA-AWARE analysis on a track called "${resolvedName}".
${intentCtx}
Generate DETAILED, TIMESTAMP-BASED live commentary (8-12 moments at 0s, 15s, 30s, 45s, 60s, 75s, 90s, 105s, etc.). For each commentary item, set against_declared_intent and flag_type per the scoring rules above.

Mix types: technical analysis, savage roasts, occasional genuine praise, vibe checks. Be EXTREMELY SPECIFIC: frequencies, stereo width, compression, reverb, melodic patterns, drum programming.

Generate a v2.0 verdict that separates real production flags (against_declared_intent: true) from delta mismatches. Format:
"[X] production flags against declared intent. [Y] detection mismatches against genre baseline — intentional by design. Delta score: [Z] — [deviation label]."

For the remix_prompt: use the declared style_spec as PRIMARY source. Append architecture tags as instructed.
If no banned word list available, append [CATALYST_CHECK_REQUIRED] to the remix_prompt.

Generate detection confidence. Trigger unconventional_architecture if BPM diverges >10, genre diverges, or conflicting classifiers detected.`,
        response_json_schema: buildV2Schema()
      });

      // Lyrics: explicit arg → pendingLyrics → declared intent _lyrics
      const resolvedLyrics = lyrics || pendingLyricsRef.current || declaredIntent?._lyrics || null;
      const analysisData = { ...normalizeResult(result, activeIntent, resolvedName, resolvedLyrics), ...remixMeta };

      const analysis = await base44.entities.Analysis.create(analysisData);
      let user = null;
      try { user = await base44.auth.me(); } catch (_) {}
      await base44.entities.SessionLibrary.create({
        session_type: 'analysis',
        track_name: resolvedName,
        session_date: new Date().toISOString(),
        user_name: user?.full_name || 'Anonymous',
        analysis_id: analysis.id,
        report_data: analysisData
      });

      // Cold stop behavioral tracking (upload path)
      if (declaredIntent?.ending_type === 'cold_stop') {
        const coldStopFlagged = result.commentary?.some(c => c.message?.toLowerCase().includes('fade') || c.message?.toLowerCase().includes('graceful'));
        if (coldStopFlagged) {
          const newCount = coldStopFailures + 1;
          setColdStopFailures(newCount);
          await base44.entities.SessionLibrary.create({ session_type: 'analysis', track_name: `[COLD_STOP_FAIL #${newCount}] ${resolvedName}`, session_date: new Date().toISOString(), user_name: 'SYSTEM', report_data: { flag: 'cold_stop_failure', count: newCount, track: resolvedName } });
        } else {
          setColdStopFailures(0);
        }
      }
      setRoastData(analysisData);
      setAnalyses(prev => [{ ...analysisData, id: analysis.id, created_date: new Date().toISOString() }, ...prev]);
      setSuggestions(parseSuggestionsForLyrics(analysisData?.commentary || [], analysisData?.lyrics));
      sessionStorage.setItem('currentAnalysisId', analysis.id);
      const betaSession = await base44.entities.BetaSession.create({
        tester_email: user?.email || '',
        tester_name: user?.full_name || 'Anonymous',
        track_name: resolvedName,
        verdict: result.overall_verdict,
        metrics: result.metrics
      });
      setBetaSessionId(betaSession.id);

      // If this is a remix, trigger revision comparison + AGTL side effect scoring
      if (isRemix && originalData) {
        const [comparisonResult, sideEffectResult] = await Promise.all([
          base44.functions.invoke('analyzeRevisionSuccess', { oldData: originalData, newData: analysisData }),
          remixConfig?.parentAnalysisId
            ? base44.functions.invoke('agtlEngine', {
                action: 'score_remix',
                parent_analysis_id: remixConfig.parentAnalysisId,
                remix_analysis_data: analysisData,
                remix_config: remixConfig,
                session_id: analysis.id
              })
            : Promise.resolve(null)
        ]);
        if (comparisonResult.data) {
          setRevisionComparison(comparisonResult.data);
          setAutoAuditChecks(comparisonResult.data.auto_audit_checks || {});
        }
        if (sideEffectResult?.data) {
          setSideEffectReport(sideEffectResult.data);
        }
      }
    } catch (err) {
      console.error('Upload/Analysis failed:', err);
      setError(err.message || 'The roast machine broke. Try uploading again, coward.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReanalyzeWithSpectral = async () => {
    const spectral = roastData?.spectral_analysis;
    if (!spectral?.elements?.length) return;
    const intent = roastData?.declared_intent || declaredIntent;
    const resolvedName = roastData?.track_name || intent?.track_name || 'Unknown';
    const resolvedLyrics = roastData?.lyrics || null;
    setIsLoading(true);
    setError(null);
    try {
      const intentCtx = buildIntentContext(intent, resolvedName);
      const spectralCtx = buildSpectralGroundTruthContext(spectral);
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a legendary music producer and savage critic running a v2.0 DELTA-AWARE RE-ANALYSIS on a track called "${resolvedName}". A new DSP-measured spectral sheet has been attached — use it as ground truth and defer to it wherever it contradicts your earlier frequency estimates.
${intentCtx}
${spectralCtx}
Generate DETAILED, TIMESTAMP-BASED live commentary (8-12 moments at 0s, 15s, 30s, 45s, 60s, 75s, 90s, 105s, etc.). For each commentary item, set against_declared_intent and flag_type per the scoring rules above.

Mix types: technical analysis, savage roasts, occasional genuine praise, vibe checks. Be EXTREMELY SPECIFIC: frequencies, stereo width, compression, reverb, melodic patterns, drum programming.

Generate a v2.0 verdict that separates real production flags (against_declared_intent: true) from delta mismatches. Format:
"[X] production flags against declared intent. [Y] detection mismatches against genre baseline — intentional by design. Delta score: [Z] — [deviation label]."

For the remix_prompt: use the declared style_spec as PRIMARY source. Append architecture tags as instructed.
If no banned word list available, append [CATALYST_CHECK_REQUIRED] to the remix_prompt.

Generate detection confidence. Trigger unconventional_architecture if BPM diverges >10, genre diverges, or conflicting classifiers detected.`,
        response_json_schema: buildV2Schema()
      });

      // Preserve remix chain metadata from the current roast so the chain stays intact
      const remixMeta = roastData?.is_remix ? {
        is_remix: true,
        original_analysis_id: roastData?.original_analysis_id || null,
        remix_chain_depth: roastData?.remix_chain_depth || 0,
        origin_reference: roastData?.origin_reference || null,
      } : {};
      const analysisData = { ...normalizeResult(result, intent, resolvedName, resolvedLyrics, spectral), ...remixMeta };
      const analysis = await base44.entities.Analysis.create(analysisData);
      let user = null;
      try { user = await base44.auth.me(); } catch (_) {}
      await base44.entities.SessionLibrary.create({ session_type: 'analysis', track_name: resolvedName, session_date: new Date().toISOString(), user_name: user?.full_name || 'Anonymous', analysis_id: analysis.id, report_data: analysisData });
      setRoastData(analysisData);
      setAnalyses(prev => [{ ...analysisData, id: analysis.id, created_date: new Date().toISOString() }, ...prev]);
      setSuggestions(parseSuggestionsForLyrics(analysisData?.commentary || [], analysisData?.lyrics));
      sessionStorage.setItem('currentAnalysisId', analysis.id);
      const betaSession = await base44.entities.BetaSession.create({ tester_email: user?.email || '', tester_name: user?.full_name || 'Anonymous', track_name: resolvedName, verdict: result.overall_verdict, metrics: result.metrics });
      setBetaSessionId(betaSession.id);
    } catch (err) {
      setError(err.message || 'Spectral re-analysis failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setRoastData(null);
    setError(null);
    setUploadedFile(null);
    setOriginalData(null);
    setIsRemix(false);
    setPendingLyrics(null);
    setBetaSessionId(null);
    setDeclaredIntent(null);
    setIntentLocked(false);
  };

  // New render against the SAME locked intent. Pull the full declared_intent block
  // from the current roast record BEFORE clearing so the intent survives the roast
  // reset — prefer the in-memory roast's declared_intent, fall back to the DB record
  // by currentAnalysisId. Carries vaulted lyrics forward as pendingLyrics.
  const handleNewRender = async () => {
    let preservedIntent = roastData?.declared_intent || declaredIntent || null;
    const currentId = sessionStorage.getItem('currentAnalysisId');
    if (!preservedIntent && currentId) {
      try {
        const dbRec = await base44.entities.Analysis.get(currentId);
        preservedIntent = dbRec?.declared_intent || null;
      } catch (_) {}
    }
    // Old records created before the schema fix never persisted declared_intent on the
    // Analysis entity — recover it from the SessionLibrary report_data snapshot.
    if (!preservedIntent && currentId) {
      try {
        const sl = await base44.entities.SessionLibrary.filter({ analysis_id: currentId });
        preservedIntent = sl?.[0]?.report_data?.declared_intent || null;
      } catch (_) {}
    }
    if (preservedIntent) {
      setDeclaredIntent(preservedIntent);
      setIntentLocked(true);
    }
    if (roastData?.lyrics && !pendingLyricsRef.current) {
      setPendingLyrics(roastData.lyrics);
    }
    setRoastData(null);
    setUploadedFile(null);
    setError(null);
    setCurrentTime(0);
    setSuggestions([]);
    setRevisionComparison(null);
    setAutoAuditChecks({});
    setCompareData(null);
    setSideEffectReport(null);
    setShowCertificate(false);
    setShowBetaModal(false);
    setBetaSessionId(null);
    setOriginalData(null);
    setIsRemix(false);
    setRemixConfig(null);
    sessionStorage.removeItem('currentAnalysisId');
  };

  const handleFreshScan = () => {
    // Hard clear — null out everything, no carryover
    setRoastDataRaw(null); saveSession('home_roastData', null);
    setUploadedFileRaw(null); saveSession('home_uploadedFile', null);
    setOriginalDataRaw(null); saveSession('home_originalData', null);
    setIsRemixRaw(false); saveSession('home_isRemix', false);
    setPendingLyricsRaw(null); saveSession('home_pendingLyrics', null);
    setBetaSessionIdRaw(null); saveSession('home_betaSessionId', null);
    setDeclaredIntentRaw(null); saveSession('home_declaredIntent', null);
    setIntentLocked(false);
    setError(null);
    setCurrentTime(0);
    setSuggestions([]);
    setActiveArchDna(null);
    setRevisionComparison(null);
    setAutoAuditChecks({});
    setCompareData(null);
    setRemixConfig(null);
    setSideEffectReport(null);
    setShowCertificate(false);
    setShowBetaModal(false);
    sessionStorage.removeItem('currentAnalysisId');
    setFreshScanMsg('State cleared. Ready for fresh analysis.');
    setTimeout(() => setFreshScanMsg(null), 3000);
  };

  const handleIntentSubmit = (intent) => {
    setDeclaredIntent(intent);
    setIntentLocked(true);
    // If the intent came from TheWash, it carries _lyrics — pipe them into pendingLyrics
    if (intent._lyrics) {
      setPendingLyrics(intent._lyrics);
    }
  };

  const handleRemixUpload = () => {
    setOriginalData(roastData);
    setIsRemix(true);
    setRoastData(null);
    setUploadedFile(null);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white overflow-x-hidden">
      {/* Background grid effect */}
      <div 
        className="fixed inset-0 opacity-5 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(rgba(0, 255, 0, 0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0, 255, 0, 0.1) 1px, transparent 1px)
          `,
          backgroundSize: '50px 50px',
        }}
      />

      <div className="relative z-10 container mx-auto px-4 py-8 md:py-12">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12 relative pt-12 md:pt-0"
        >
          <div className="absolute right-0 top-0 flex items-center gap-2">
            <HelpDrawer />
            <BibleLog
              analyses={analyses}
              onCompare={(a, b) => setCompareData({ a, b })}
            />
          </div>

          <div className="absolute left-0 top-0 flex gap-2 flex-wrap">
              <button
                onClick={handleFreshScan}
                className="px-4 py-2 bg-red-500/10 border border-red-500/50 text-red-400 
                         font-mono text-xs rounded hover:bg-red-500/20 transition-all"
              >
                [ NEW SCAN ]
              </button>
              {(roastData || isLoading) && (
                <>
                  <button
                    onClick={handleReset}
                    className="px-4 py-2 bg-transparent border border-[#00ff00]/50 text-[#00ff00] 
                             font-mono text-xs rounded hover:bg-[#00ff00]/10 transition-all"
                  >
                    [ MAIN MENU ]
                  </button>
                  {roastData && !originalData && (
                    <button
                      onClick={handleRemixUpload}
                      className="px-4 py-2 bg-purple-500/20 border border-purple-500/50 text-purple-400 
                               font-mono text-xs rounded hover:bg-purple-500/30 transition-all"
                    >
                      [ UPLOAD REMIX ]
                    </button>
                  )}
                  {roastData && (
                    <button
                      onClick={() => {
                        setIntentLocked(false);
                        setRoastData(null);
                        setUploadedFile(null);
                        setError(null);
                      }}
                      className="px-4 py-2 bg-yellow-500/20 border border-yellow-500/50 text-yellow-400 
                               font-mono text-xs rounded hover:bg-yellow-500/30 transition-all"
                    >
                      [ ADJUST + RESCAN ]
                    </button>
                  )}
                  {roastData && (
                    <button
                      onClick={handleNewRender}
                      className="px-4 py-2 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00]
                               font-mono text-xs rounded hover:bg-[#00ff00]/30 transition-all"
                    >
                      [ NEW RENDER — SAME INTENT ]
                    </button>
                  )}
                  {roastData?.spectral_analysis?.elements?.length > 0 && (
                    <button
                      onClick={handleReanalyzeWithSpectral}
                      disabled={isLoading}
                      className="px-4 py-2 bg-cyan-500/20 border border-cyan-500/50 text-cyan-400 
                               font-mono text-xs rounded hover:bg-cyan-500/30 transition-all disabled:opacity-50"
                    >
                      [ REANALYZE W/ SPECTRAL ]
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Fresh scan confirmation message */}
            <AnimatePresence>
              {freshScanMsg && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="absolute left-0 top-10 font-mono text-[10px] text-red-400/80 bg-red-500/10 border border-red-500/30 rounded px-3 py-1 whitespace-nowrap"
                >
                  ✓ {freshScanMsg}
                </motion.div>
              )}
            </AnimatePresence>
          <div className="flex justify-center mb-4 relative">
            {/* LED animation stays centered */}
            <LEDBarGraph width={192} height={192} />
            {/* Robot floats in left corner */}
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              className="absolute left-0 top-0 z-20"
            >
              <Link to={createPageUrl('Architect')}>
                <img 
                  src="https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/6982f546fc359e9b5f79911f/ad86a1a6a_B02EB5A8-7AF2-486C-B40B-2ED123EF9E8B.png" 
                  alt="Archi Chat" 
                  className="w-20 h-20 md:w-24 md:h-24 cursor-pointer hover:scale-105 transition-transform"
                />
              </Link>
            </motion.div>
          </div>

          <h1 className="text-4xl md:text-6xl font-mono font-bold mb-3 tracking-wider">
            <span className="text-[#00ff00]">AI</span>{' '}
            <span className="text-white">ROASTER</span>
          </h1>
          
          <p className="text-[#00ff00]/60 font-mono text-sm md:text-base max-w-lg mx-auto">
            Harvesting the emotional gap between human delivery and AI vocal output — glitch by glitch.
          </p>

          {/* Decorative line */}
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="h-px bg-gradient-to-r from-transparent via-[#00ff00]/50 to-transparent max-w-md mx-auto mt-6"
          />
        </motion.header>

        {/* Main content */}
        <div className="max-w-5xl mx-auto space-y-8">
          <AnimatePresence mode="wait">
            {!roastData && !isLoading && (
              <motion.div
                key="upload"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4"
              >
                {/* Layer 1: Declared Intent */}
                {!intentLocked ? (
                  <DeclaredIntentForm onSubmit={handleIntentSubmit} isLoading={isLoading} initialIntent={declaredIntent || undefined} trackName={declaredIntent?.track_name || undefined} />
                ) : (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex items-center justify-between px-4 py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded font-mono text-xs"
                  >
                    <span className="text-[#00ff00]">
                      ✓ INTENT LOCKED — {declaredIntent?.track_name} · {declaredIntent?.genre} · {declaredIntent?.bpm || '?'} BPM
                    </span>
                    <button
                      onClick={() => setIntentLocked(false)}
                      className="text-[#00ff00]/40 hover:text-[#00ff00] transition-colors ml-4"
                    >
                      [EDIT]
                    </button>
                  </motion.div>
                )}

                {/* Layer 2: Upload / Suno — only after intent locked */}
                {intentLocked && (
                 <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                   <RemixIntakePanel
                     declaredIntent={declaredIntent}
                     onRemixConfigured={(cfg) => { setRemixConfig(cfg); setOriginalData(null); setIsRemix(true); }}
                     onClear={() => { setRemixConfig(null); setIsRemix(false); }}
                   />
                   <UploadZone onUpload={(file) => handleUpload(file, pendingLyricsRef.current)} isLoading={isLoading} />
                    <SunoLinkInput onSunoTrack={handleSunoTrack} />
                    <Link
                      to={createPageUrl('Architect')}
                      className="flex items-center justify-center gap-2 w-full py-2.5 bg-transparent border border-[#00ff00]/20 text-[#00ff00]/50 font-mono text-xs rounded hover:bg-[#00ff00]/10 hover:text-[#00ff00] transition-all"
                    >
                      ⚡ OPEN ARCHI — COMMAND CENTER
                    </Link>
                    <Link
                      to={createPageUrl('BulkAnalysis')}
                      className="flex items-center justify-center gap-2 w-full py-2.5 bg-transparent border border-[#ccff00]/20 text-[#ccff00]/50 font-mono text-xs rounded hover:bg-[#ccff00]/10 hover:text-[#ccff00] transition-all"
                    >
                      ⬡ BULK ANALYSIS — BATCH INTENT ROAST
                    </Link>
                    <ImportArchitectureButton />
                    <LyricsInput onSubmit={setPendingLyrics} isLoading={isLoading} />
                    {pendingLyrics && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="px-3 py-2 bg-[#00ff00]/10 border border-[#00ff00]/30 rounded font-mono text-xs text-[#00ff00]/70"
                      >
                        ✓ Lyrics ready for analysis
                      </motion.div>
                    )}
                    <DataVault analysisData={null} />
                    <LiveSessionsWidget />
                    </motion.div>
                )}

                {/* Show upload zone even without intent if not locked yet (skip-able) */}
                {!intentLocked && (
                  <div className="text-center space-y-2">
                    <button
                      onClick={() => setIntentLocked(true)}
                      className="font-mono text-[10px] text-[#00ff00]/30 hover:text-[#00ff00]/60 transition-colors underline decoration-dotted"
                    >
                      skip declared intent → go straight to upload (v1 mode)
                    </button>
                    <div>
                      <Link
                        to={createPageUrl('BulkAnalysis')}
                        className="font-mono text-[10px] text-[#ccff00]/40 hover:text-[#ccff00] transition-colors underline decoration-dotted"
                      >
                        ⬡ or run a bulk intent batch analysis →
                      </Link>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {isLoading && (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <LoadingState />
              </motion.div>
            )}

            {roastData && !isLoading && (
              <motion.div
                key="result"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-6"
              >
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 w-full">
                  <div className="col-span-1 lg:col-span-2 space-y-6 min-w-0">
                    {uploadedFile?.url && (
                      <AudioPlayer 
                        fileUrl={uploadedFile.url} 
                        fileName={uploadedFile.name}
                        onTimeUpdate={setCurrentTime}
                        onSeekReady={(seekFn) => setSeekFunction(() => seekFn)}
                      />
                    )}
                    
                    <div className="flex items-center gap-2">
                      <SpectralBadge analysisData={roastData} size="md" />
                    </div>
                    <RoastDisplay data={roastData} currentTime={currentTime} />

                    {(roastData?.delta || roastData?.detection) && (
                      <DeltaScorePanel delta={roastData.delta} detection={roastData.detection} />
                    )}

                    <VerdictRatingPanel roastData={roastData} />

                    <VersionHistoryPanel currentData={roastData} />

                    <MudToMasterPanel />
                    <EvolutionAuditPanel />
                    <MarketextureHarvestPanel />
                    <EEEMMPanel analysisData={roastData} />

                    <CorrectionOverlay 
                      data={roastData} 
                      onCorrectionApplied={(prompt) => setRoastData(prev => ({ ...prev, remix_prompt: prompt }))}
                    />

                    <SuggestionEngine
                      commentary={roastData?.commentary || []}
                      remixPrompt={roastData?.remix_prompt}
                      activeArchDna={activeArchDna}
                      onApplyAll={(tags) => {
                        setRoastData(prev => ({ ...prev, remix_prompt: `${prev.remix_prompt || ''} ${tags}`.trim() }));
                        setSuggestions(parseSuggestionsForLyrics(roastData?.commentary || [], roastData?.lyrics));
                      }}
                      onLyricsChanged={(updatedLyrics) => setRoastData(prev => ({ ...prev, lyrics: updatedLyrics }))}
                    />

                    <LyricEditor 
                      commentary={roastData?.commentary || []} 
                      lyrics={roastData?.lyrics || ''}
                      suggestions={suggestions}
                      onLyricsSaved={(lyrics) => setRoastData(prev => ({ ...prev, lyrics }))}
                    />

                    <IntensityHeatmap
                      lyrics={roastData?.lyrics || ''}
                      bpm={roastData?.metrics?.declared_bpm || roastData?.declared_intent?.bpm || roastData?.metrics?.detected_bpm || 0}
                      densityProfile={roastData?.declared_intent?.genre?.toLowerCase().includes('rap') ? 'rap' : 'standard'}
                    />

                    <BeatTimelineView
                      lyrics={roastData?.lyrics || ''}
                      bpm={roastData?.metrics?.declared_bpm || roastData?.declared_intent?.bpm || roastData?.metrics?.detected_bpm || 0}
                      densityProfile={roastData?.declared_intent?.genre?.toLowerCase().includes('rap') ? 'rap' : 'standard'}
                    />

                    <TimingAuditPanel
                      lyrics={roastData?.lyrics || ''}
                      bpm={roastData?.metrics?.declared_bpm || roastData?.declared_intent?.bpm || roastData?.metrics?.detected_bpm || 0}
                      feel={roastData?.declared_intent?.feel}
                      onLyricsChange={(updatedLyrics) => setRoastData(prev => ({ ...prev, lyrics: updatedLyrics }))}
                    />

                    <MasteryBreakdown
                      scores={compareData ? compareData.a?.metrics && {
                        vocal: Math.min(100, Math.round(norm01(compareData.a.metrics.energy) * 100)),
                        pocket: Math.min(100, Math.round(norm01(compareData.a.metrics.danceability) * 100)),
                        health: Math.min(100, Math.round(norm01(compareData.a.metrics.valence) * 100)),
                        grit: Math.round((1 - (compareData.a.metrics.cringe_level ?? 50) / 100) * 100),
                      } : roastData?.metrics && {
                        vocal: Math.min(100, Math.round(norm01(roastData.metrics.energy) * 100)),
                        pocket: Math.min(100, Math.round(norm01(roastData.metrics.danceability) * 100)),
                        health: Math.min(100, Math.round(norm01(roastData.metrics.valence) * 100)),
                        grit: Math.round((1 - (roastData.metrics.cringe_level ?? 50) / 100) * 100),
                      }}
                      compareScores={compareData ? {
                        vocal: Math.min(100, Math.round(norm01(compareData.b?.metrics?.energy ?? 0.98) * 100)),
                        pocket: Math.min(100, Math.round(norm01(compareData.b?.metrics?.danceability ?? 0.92) * 100)),
                        health: Math.min(100, Math.round(norm01(compareData.b?.metrics?.valence ?? 0.85) * 100)),
                        grit: Math.round((1 - (compareData.b?.metrics?.cringe_level ?? 0) / 100) * 100),
                      } : null}
                      label={compareData?.a?.track_name}
                      compareLabel={compareData?.b?.track_name}
                    />
                    
                    {roastData?.remix_prompt && !originalData && (
                                      <RemixPrompt 
                                        prompt={roastData.remix_prompt} 
                                        analysisData={roastData}
                                        onArchChange={(arch) => setActiveArchDna(arch?.dna || null)}
                                      />
                                    )}

                    {sideEffectReport && (
                      <SideEffectReport report={sideEffectReport} />
                    )}

                    {originalData && isRemix && roastData && (
                      <>
                        {revisionComparison && (
                          <RevisionComparisonTable 
                            comparison={revisionComparison.comparison}
                            autoCheckBoxes={autoAuditChecks}
                          />
                        )}
                        <ComparisonView original={originalData} remix={roastData} />
                      </>
                    )}
                  </div>

                  <div className="col-span-1 lg:col-span-1 space-y-4 min-w-0">
                    <LyricArchitect 
                      roasterData={roastData}
                      analysisId={sessionStorage.getItem('currentAnalysisId')}
                      onLyricsVaulted={(lyrics) => setRoastData(prev => ({ ...prev, lyrics }))}
                      autoAuditChecks={autoAuditChecks}
                    />

                    <SongStructureVisualizer roastData={roastData} />

                    <AnnotatedListenPanel
                      commentary={roastData?.commentary || []}
                      currentTime={Math.floor(currentTime)}
                      onSeek={seekFunction}
                      onAmendPrompt={(amendment) => setRoastData(prev => ({
                        ...prev,
                        remix_prompt: prev.remix_prompt
                          ? `${prev.remix_prompt}\n\n${amendment}`
                          : amendment
                      }))}
                    />
                    
                  </div>

                  <div className="col-span-1 lg:col-span-1 space-y-4 min-w-0">
                    <ExportButton 
                      data={roastData} 
                      filename={`${roastData.track_name}_analysis.json`}
                      label="EXPORT ANALYSIS"
                    />

                    <DataVault analysisData={roastData} />

                    <AGTLTestQueuePanel
                      currentAnalysisId={sessionStorage.getItem('currentAnalysisId')}
                      declaredIntent={declaredIntent}
                      metrics={roastData?.metrics}
                      commentary={roastData?.commentary}
                      onGapsDetected={(gaps) => {
                        if (gaps.length > 0) console.log(`[AGTL] ${gaps.length} gap(s) detected`);
                      }}
                    />

                    <AGTLPatternReport />
                    <AGTLProtocolLog />

                    <button
                      onClick={() => setShowCertificate(true)}
                      className="w-full flex items-center justify-center gap-2 py-2 
                                 bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 
                                 font-mono text-xs rounded hover:bg-cyan-500/20 transition-all"
                    >
                      🏆 MASTERY CERTIFICATE
                    </button>

                    <ShareButtons
                      trackName={roastData.track_name}
                      verdict={roastData.verdict}
                    />

                    {betaSessionId && (
                      <button
                        onClick={() => setShowBetaModal(true)}
                        className="w-full flex items-center justify-center gap-2 py-2 
                                   bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 
                                   font-mono text-xs rounded hover:bg-yellow-500/20 transition-all"
                      >
                        📋 SUBMIT BETA REPORT
                      </button>
                    )}
                  </div>
                </div>
                

              </motion.div>
            )}
          </AnimatePresence>

          {/* Error display */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <CRTEffect className="rounded-lg overflow-hidden">
                  <div className="bg-black border-2 border-red-500/50 rounded-lg p-6 text-center">
                    <p className="text-red-500 font-mono">⚠ ERROR: {error}</p>
                    <button
                      onClick={handleReset}
                      className="mt-4 px-6 py-2 text-red-500 border border-red-500/50 rounded font-mono text-sm
                               hover:bg-red-500/10 transition-all"
                    >
                      [ TRY AGAIN ]
                    </button>
                  </div>
                </CRTEffect>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {showCertificate && (
          <MasteryCertificate data={roastData} onClose={() => setShowCertificate(false)} />
        )}

        <AnimatePresence>
          {showBetaModal && (
            <BetaFeedbackModal
              sessionId={betaSessionId}
              trackName={roastData?.track_name}
              onClose={() => setShowBetaModal(false)}
            />
          )}
        </AnimatePresence>

        {betaSessionId && (
          <ArchiBetaGuide
            sessionContext={{
              trackName: roastData?.track_name,
              verdict: roastData?.verdict,
              metrics: roastData?.metrics,
              betaSessionId,
            }}
            onOpenFeedback={() => setShowBetaModal(true)}
          />
        )}

        {/* Footer */}
        <motion.footer
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="mt-16 text-center"
        >
          <p className="text-[#00ff00]/30 font-mono text-xs">
            [ NO FEELINGS WERE SPARED IN THE MAKING OF THIS ROAST ]
          </p>
        </motion.footer>
      </div>
    </div>
  );
}