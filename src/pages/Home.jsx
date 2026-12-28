import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import UploadZone from '../components/upload/UploadZone';
import LyricsInput from '../components/upload/LyricsInput';
import SunoLinkInput from '../components/upload/SunoLinkInput';
import AutoPullSunoBanner from '../components/upload/AutoPullSunoBanner';
import SunoPromptGenerator from '../components/upload/SunoPromptGenerator';
import RoastDisplay from '../components/roast/RoastDisplay';
import LoadingState from '../components/roast/LoadingState';
import CRTEffect from '../components/crt/CRTEffect';
import AudioPlayer from '../components/audio/AudioPlayer';
import AnnotatedListenPanel from '../components/roast/AnnotatedListenPanel';
import DawgiSrtPanel from '../components/roast/DawgiSrtPanel';
import LiveDawgiTimeline from '../components/roast/LiveDawgiTimeline';
import SpecNoCollisionReport from '../components/roast/SpecNoCollisionReport';
import VocalDawgiGraph from '@/components/trainer/VocalDawgiGraph';
import CaptionBar from '@/components/trainer/CaptionBar';
import RemixPrompt from '../components/roast/RemixPrompt';
import ComparisonView from '../components/roast/ComparisonView';
import RevisionComparisonTable from '../components/roast/RevisionComparisonTable';
import TribalChromeAudit from '../components/roast/TribalChromeAudit';
import ExportButton from '../components/export/ExportButton';
import DataVault from '../components/export/DataVault';
import ShareButtons from '../components/roast/ShareButtons';
import RoastFeedbackForm from '../components/roast/RoastFeedbackForm';
import MasteryBreakdown from '../components/roast/MasteryBreakdown';
import BibleLog from '../components/roast/BibleLog';
import HelpDrawer from '../components/roast/HelpDrawer';
import StaleAnchorsBanner from '../components/roast/StaleAnchorsBanner';
import { buildDeliveryPrediction } from '@/lib/deliveryPrediction';
import { buildTimingAudit } from '@/lib/timingAudit';
import { buildCaptions, toSRT } from '@/lib/captionsExport';
import MasteryCertificate from '../components/roast/MasteryCertificate';
import CorrectionOverlay from '../components/roast/CorrectionOverlay';
import SuggestionEngine from '../components/roast/SuggestionEngine';
import ConvergenceBanner from '../components/roast/ConvergenceBanner';
import MasterGatePanel from '../components/roast/MasterGatePanel';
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
import DownloadManualButton from '../components/home/DownloadManualButton';
import DeclareWizard from '../components/intent/DeclareWizard';
import TheWash from '../components/intent/TheWash';
import IntentGate from '../components/intent/IntentGate';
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
import { normalizeResult, buildSpectralGroundTruthContext, buildRoleBoundaryAddendum, detectVariance, resolvePreviousNames, patchVerdictString, refreshSanctionsFromDB } from '@/utils/analysisEngine';
import { resolveRemixOrigin } from '@/utils/remixChain';
import { getLockMapForIntent, getRawLockMapForIntent, buildLockMapPrompt } from '@/utils/freqLockMap';
import { normalizeLockMapForSubmit } from '@/utils/freqSuggest';
import { decodeAudioFromUrl, autoSample, createScanAudioContext } from '@/lib/spectralAnalysis';
import { buildTimingAuditForRoast, buildTimingAuditContextBlock } from '@/lib/timingAudit';
import { detectBpm } from '@/lib/bpmDetect';
import { detectKickBpm, crossCheckBpm, findKickElement } from '@/lib/kickBpmCrossCheck';
import { buildArrangementTable, renderArrangementVerdict } from '@/lib/arrangementVerifier';
import { mergeSpecnoPeaks } from '@/lib/specnoMerge';
import SpectralIngestInput from '@/components/spectral/SpectralIngestInput';
import SpectralBadge from '@/components/spectral/SpectralBadge';
import SpectralBarGraph from '@/components/spectral/SpectralBarGraph';
import BpmConfirmBar from '@/components/roast/BpmConfirmBar';
import CollisionVerdicts from '@/components/roast/CollisionVerdicts';
import CollisionSanctionPanel from '@/components/roast/CollisionSanctionPanel';
import PendingRulingCard from '@/components/roast/PendingRulingCard';
import PhoneticsTab from '@/components/analyze/PhoneticsTab';
import LyricsTab from '@/components/analyze/LyricsTab';
import DeltaTab from '@/components/analyze/DeltaTab';
import DriveSyncPanel from '@/components/drive/DriveSyncPanel';
import SheetsExportButton from '@/components/drive/SheetsExportButton';
import DriveExportButton from '@/components/drive/DriveExportButton';
import RecentUploadsList from '@/components/upload/RecentUploadsList';
import { addRecentUpload } from '@/lib/uploadHistory';
import { fetchPhoneticContextPairs, buildPhoneticContextBlock } from '@/lib/phoneticContext';
import { fetchActiveRoasterCorrections, buildRoasterCorrectionsBlock } from '@/lib/roasterCorrections';
import { resolveProperTrackName } from '@/lib/trackNameResolver';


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
  const [declaredIntent, setDeclaredIntentRaw] = useState(() => loadSession('home_importIntent') || loadSession('home_declaredIntent'));
  const [intentLocked, setIntentLocked] = useState(!!loadSession('home_declaredIntent'));
  // IMPORT INTENT: when an imported intent is staged, the wizard opens straight to review.
  const [wizardSkipToReview, setWizardSkipToReview] = useState(() => !!loadSession('home_importIntent'));
  const [freshScanMsg, setFreshScanMsg] = useState(null);
  const [lockMapWarning, setLockMapWarning] = useState(null);
  // RE-ROAST READY: set when arriving from a library/track RE-ROAST tap. The
  // analyze view shows the freshly-updated spectral data populated + a ROAST
  // AGAIN button so the user confirms the data before running the roast,
  // rather than auto-firing on mount (which hid the auto-populate step).
  const [reRoastReady, setReRoastReady] = useState(() => sessionStorage.getItem('home_autoRoast') === '1');
  // 3-stage pipeline state — persists across navigation so intent is never lost.
  const [stage, setStageRaw] = useState(() => {
    const hasRoast = !!loadSession('home_roastData');
    const hasIntent = !!loadSession('home_declaredIntent');
    const s = loadSession('home_stage');
    if (s === 'act' && !hasRoast) return 'analyze';
    return s || (hasRoast || hasIntent ? 'analyze' : 'declare');
  });
  const [analyzeTab, setAnalyzeTab] = useState('roast');
  const [declareMode, setDeclareModeRaw] = useState(() => loadSession('home_declareMode') || 'gate'); // 'gate' | 'wizard' | 'wash'
  const setDeclareMode = (v) => { saveSession('home_declareMode', v); setDeclareModeRaw(v); };
  const [canonicalLocked, setCanonicalLocked] = useState(false);
  const [canonicalLocking, setCanonicalLocking] = useState(false);
  const setStage = (v) => { saveSession('home_stage', v); setStageRaw(v); };
  const [remixConfig, setRemixConfigRaw] = useState(() => loadSession('home_remixConfig'));
  const setRemixConfig = (v) => { saveSession('home_remixConfig', v); setRemixConfigRaw(v); };
  const [sideEffectReport, setSideEffectReport] = useState(null);
  const [coldStopFailures, setColdStopFailuresRaw] = useState(() => { try { return parseInt(sessionStorage.getItem('rkz_coldstop_failures') || '0'); } catch { return 0; } });
  const setColdStopFailures = (n) => { sessionStorage.setItem('rkz_coldstop_failures', String(n)); setColdStopFailuresRaw(n); };

  // AGTL visibility — surface the Auto Guided Training Loop panel only when this
  // render has pending gap items, so the roast view stays clean when there's
  // nothing to act on. The panel was imported but never rendered, so gaps (old
  // and new) were invisible until this gate. onGapsDetected re-counts after a
  // RUN GAP SCAN so the gate stays in sync with newly created queue items.
  const [pendingGaps, setPendingGaps] = useState(0);
  const [showAgtlPanel, setShowAgtlPanel] = useState(false);
  const refreshPendingGaps = async () => {
    const id = sessionStorage.getItem('currentAnalysisId');
    if (!id) { setPendingGaps(0); return; }
    try {
      const items = await base44.entities.AGTLTestQueue.filter({ session_id: id });
      setPendingGaps((items || []).filter(i => i.status === 'pending').length);
    } catch { setPendingGaps(0); }
  };
  useEffect(() => { refreshPendingGaps(); }, [roastData?.id]);

  // SPECTRAL SCAN: holds the local DSP scan result between the scan and the roast handlers.
  const spectralForRoastRef = React.useRef(null);
  const [spectralScanning, setSpectralScanning] = useState(null);
  // UPLOADING: true while a dropped/picked file is being uploaded to storage +
  // probed for readiness, before the spectral scan overlay takes over. Kept
  // separate from isLoading (which covers the LLM roast) so both can show.
  const [isUploading, setIsUploading] = useState(false);
  const [uploadFileName, setUploadFileName] = useState('');
  const [collisionCommentary, setCollisionCommentary] = useState(null);
  const [collisionError, setCollisionError] = useState(null);
  const [specnoData, setSpecnoData] = useState(null);
  // True when the browser couldn't load the track's audio (CORS/network) and
  // the server proxy couldn't rescue it either — hides the dead AudioPlayer
  // (which would otherwise sit stuck at 0:00 looking broken).
  const [audioLoadFailed, setAudioLoadFailed] = useState(false);
  // When the browser can't play the source URL (Brave Shields / CORS) but the
  // server proxy fetched the bytes, we hold a same-origin blob URL here so the
  // AudioPlayer can actually play instead of defaulting to a broken 0:00 state.
  const [proxyAudioUrl, setProxyAudioUrl] = useState(null);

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

  // LYRIC BACKFILL — historical Analysis records created before the lyrics-
  // persistence fix show null lyrics, which blocks the Vocal DAWgI graph (it
  // rebuilds the delivery prediction from intentMeta.lyrics). When a roast is
  // loaded with empty lyrics, pull the vaulted lyrics from the DeclaredIntent
  // DB record (by intent id, currentIntentId, or track-name match) and persist
  // them onto the Analysis record so the text field is populated going forward.
  useEffect(() => {
    if (!roastData) return;
    if (roastData.lyrics && String(roastData.lyrics).trim()) return;
    const intentId =
      roastData?.declared_intent?._intent_id ||
      declaredIntent?._intent_id ||
      sessionStorage.getItem('currentIntentId');
    const trackName = roastData?.track_name || declaredIntent?.track_name;
    if (!intentId && !trackName) return;
    let cancelled = false;
    (async () => {
      try {
        let rec = null;
        if (intentId) {
          try { rec = await base44.entities.DeclaredIntent.get(intentId); } catch (_) {}
        }
        if (!rec && trackName) {
          const list = await base44.entities.DeclaredIntent.filter({ track_name: trackName }, '-updated_date', 5);
          rec = list?.find(r => r.lyrics && String(r.lyrics).trim()) || null;
        }
        if (cancelled || !rec) return;
        const lyrics = rec.lyrics || '';
        if (!lyrics.trim()) return;
        setRoastData(prev => prev ? {
          ...prev,
          lyrics,
          declared_intent: { ...(prev.declared_intent || {}), lyrics },
        } : prev);
        const analysisId = sessionStorage.getItem('currentAnalysisId');
        if (analysisId) {
          base44.entities.Analysis.update(analysisId, { lyrics }).catch(e =>
            console.warn('[lyric-backfill] persist failed:', e.message)
          );
        }
      } catch (_) {}
    })();
    return () => { cancelled = true; };
  }, [roastData?.track_name, declaredIntent?._intent_id]);

  // Consume the home_autoRoast flag set by TrackList/SessionLibrary RE-ROAST.
  // reRoastReady (initialized from the flag) renders a ROAST AGAIN button in the
  // analyze view so the user sees the freshly-populated spectral data and
  // explicitly runs the roast — auto-firing on mount hid the auto-populate step
  // and made the library→roast→output flow unverifiable.
  useEffect(() => {
    if (sessionStorage.getItem('home_autoRoast') === '1') {
      sessionStorage.removeItem('home_autoRoast');
    }
  }, []);

  // SYNC LOCK MAP + DELIVERY ANCHORS FROM DB — the in-memory declaredIntent is
  // cached in sessionStorage and only re-read on mount when absent. DB-side
  // edits made on OTHER pages (lock_map additions on TrackList, delivery_anchors
  // set via Vocal DAWgI graph-tap) never reach the in-memory copy otherwise, so
  // a re-roast run right after leaving Vocal DAWgI would still score against the
  // stale pre-alignment snapshot even though the DB record is current.
  //
  // 2026-08-10: delivery_anchors was NOT covered here — this effect only synced
  // lock_map, and only fired once per intent id (dependency was just
  // `_intent_id`, which doesn't change when you leave for Vocal DAWgI and come
  // back). Aligning 25+ anchors, returning to Home with the SAME cached intent
  // still active, and re-roasting would silently score against zero anchors —
  // the exact failure mode this session hit. Now also syncs delivery_anchors
  // (+ anchor_history/timed_lyrics/arrangement_structure/emotional_stage) by
  // comparing anchor count, and re-checks on every return to the analyze stage,
  // not just once per intent id.
  useEffect(() => {
    const intentId = declaredIntent?._intent_id || sessionStorage.getItem('currentIntentId');
    if (!intentId || !declaredIntent) return;
    if (stage !== 'analyze') return;
    let cancelled = false;
    (async () => {
      try {
        const rec = await base44.entities.DeclaredIntent.get(intentId);
        if (cancelled || !rec) return;
        const dbMap = Array.isArray(rec.lock_map) ? rec.lock_map : [];
        const memMap = Array.isArray(declaredIntent.lock_map) ? declaredIntent.lock_map : [];
        const dbAnchors = Array.isArray(rec.delivery_anchors) ? rec.delivery_anchors : [];
        const memAnchors = Array.isArray(declaredIntent.delivery_anchors) ? declaredIntent.delivery_anchors : [];
        const lockMapStale = dbMap.length > memMap.length;
        const anchorsStale = dbAnchors.length !== memAnchors.length;
        if (lockMapStale || anchorsStale) {
          setDeclaredIntent(prev => prev ? {
            ...prev,
            lock_map: lockMapStale ? dbMap : prev.lock_map,
            // Provenance travels with the lock map: a map re-derived on another
            // page carries a fresh stamp, and an intent missing its stamp adopts
            // the DB one so the roast-time check never reports a phantom
            // 'no_provenance_stamp' on a stamped record.
            lock_map_provenance: lockMapStale
              ? (rec.lock_map_provenance || prev.lock_map_provenance || null)
              : (prev.lock_map_provenance?.spec_fingerprint ? prev.lock_map_provenance : (rec.lock_map_provenance || prev.lock_map_provenance || null)),
            spectral_anchor: lockMapStale ? dbMap.length >= 2 : prev.spectral_anchor,
            delivery_anchors: anchorsStale ? dbAnchors : prev.delivery_anchors,
            anchor_history: anchorsStale ? (Array.isArray(rec.anchor_history) ? rec.anchor_history : []) : prev.anchor_history,
            candidate_anchors: anchorsStale ? (Array.isArray(rec.candidate_anchors) ? rec.candidate_anchors : []) : prev.candidate_anchors,
            timed_lyrics: anchorsStale ? (Array.isArray(rec.timed_lyrics) ? rec.timed_lyrics : []) : prev.timed_lyrics,
            arrangement_structure: anchorsStale ? (Array.isArray(rec.arrangement_structure) ? rec.arrangement_structure : []) : prev.arrangement_structure,
            emotional_stage: anchorsStale ? (rec.emotional_stage ?? null) : prev.emotional_stage,
          } : prev);
        }
      } catch (_) {}
    })();
    return () => { cancelled = true; };
  }, [declaredIntent?._intent_id, stage]);

  // Restore the last locked intent from the DB on mount. Two paths:
  //  (a) nothing cached in sessionStorage → load the latest is_current DeclaredIntent;
  //  (b) a cached intent exists → verify it's still the newest. If the DB has a
  //      newer intent (different id + newer updated_date, or the cached one is no
  //      longer is_current while a newer is_current exists), swap to the DB version
  //      and clear the stale song/roast that belonged to the old intent. This fixes
  //      "it loaded the last song and intent even though I updated it with a new
  //      one" — a new intent locked on another page (IntentHistory edit/version
  //      bump) left sessionStorage holding the old intent, and this effect never
  //      re-checked. Suppressed when TrackList forced a fresh scan.
  const buildIntentFromDb = (rec) => ({
    arch_id: rec.arch_id || null, track_name: rec.track_name, genre: rec.genre, subgenre: rec.subgenre || '',
    bpm: rec.bpm ?? null, feel: rec.feel || '',
    emotional_target: (rec.emotional_arc || []).join(' → '),
    emotional_arc: rec.emotional_arc || [],
    flavor_tags: rec.flavor_tags || [], flavor_free_text: rec.flavor_free_text || '',
    vocal_style: (rec.vocal_style || []).join(', '),
    phonetic_system: !!rec.phonetic_system, phonetic_protect: !!rec.phonetic_system,
    arrangement_intent: rec.arrangement_intent || '', ending_type: rec.ending_type || '',
    style_spec: rec.style_spec || '', suno_link: rec.suno_link || null, deviation_is_intentional: !!rec.deviation_is_intentional,
    sanctioned_collisions: Array.isArray(rec.sanctioned_collisions) ? rec.sanctioned_collisions : [],
    status: rec.status || null, audit_summary: rec.audit_summary || null,
    lock_map: Array.isArray(rec.lock_map) ? rec.lock_map : [],
    lock_map_provenance: rec.lock_map_provenance || null,
    spectral_anchor: Array.isArray(rec.lock_map) && rec.lock_map.length >= 2,
    lyrics: rec.lyrics || '', _lyrics: rec.lyrics || '', energy_type: '',
    _intent_id: rec.id,
    updated_date: rec.updated_date || null,
    delivery_anchors: Array.isArray(rec.delivery_anchors) ? rec.delivery_anchors : [],
    anchor_history: Array.isArray(rec.anchor_history) ? rec.anchor_history : [],
    candidate_anchors: Array.isArray(rec.candidate_anchors) ? rec.candidate_anchors : [],
    timed_lyrics: Array.isArray(rec.timed_lyrics) ? rec.timed_lyrics : [],
    arrangement_structure: Array.isArray(rec.arrangement_structure) ? rec.arrangement_structure : [],
    emotional_stage: rec.emotional_stage ?? null,
  });

  useEffect(() => {
    if (sessionStorage.getItem('home_forceFresh') === '1') {
      sessionStorage.removeItem('home_forceFresh');
      return;
    }
    // Arriving from the Analysis Dashboard with an explicitly opened record: that
    // roast is the authority. Syncing "the latest intent" here treated the clicked
    // roast as the previous song and cleared it, so the dashboard always landed on
    // an empty analyze view instead of the validation results.
    if (sessionStorage.getItem('home_openAnalysis') === '1') {
      sessionStorage.removeItem('home_openAnalysis');
      return;
    }
    // Don't override stage when arriving from "Generate Remix" — the act stage
    // with roastData should be preserved, not bounced back to analyze.
    if (loadSession('home_stage') === 'act' && loadSession('home_roastData')) return;
    let cancelled = false;
    (async () => {
      try {
        const latest = await base44.entities.DeclaredIntent.list('-created_date', 1);
        const rec = latest?.[0];
        // Don't bail on `cancelled` — React StrictMode (dev) double-invokes effects,
        // and the first run's cleanup sets cancelled=true before the fetch resolves.
        // Bailing the WHOLE flow on `cancelled` meant the intent never loaded in dev
        // and the page fell back to "Start a new roast". Only bail when there's no
        // record; letting setState proceed after unmount is a harmless no-op in React 18.
        if (!rec) return;
        // PATH (b): cached intent exists — only swap if the DB has a genuinely
        // newer one. Compare id + updated_date so a same-record refresh (lock_map
        // edit on another page) also re-syncs. Skip if the cached copy is a draft
        // the user is actively editing in the wizard (don't clobber in-progress work).
        if (declaredIntent) {
          const cachedId = declaredIntent._intent_id;
          const cachedUpdated = declaredIntent.updated_date || declaredIntent._updated_date;
          // Same record, but a field was edited after we cached it (e.g. a lyric
          // correction vaulted on the DeclaredIntent) — re-sync the live DB copy
          // WITHOUT clearing the current song/roast, so the resumed view shows
          // corrected lyrics while keeping the loaded render intact.
          const sameRecordUpdated =
            rec.id === cachedId &&
            !!cachedUpdated &&
            new Date(rec.updated_date || 0) > new Date(cachedUpdated);
          const dbIsNewer =
            rec.id !== cachedId &&
            (!cachedUpdated || new Date(rec.updated_date || 0) > new Date(cachedUpdated));
          if (!dbIsNewer && !sameRecordUpdated) return;
          const intent = buildIntentFromDb(rec);
          setDeclaredIntent(intent);
          sessionStorage.setItem('currentIntentId', rec.id);
          if (sameRecordUpdated && !dbIsNewer) {
            // Same intent, just refreshed — keep the current song/roast in place.
            return;
          }
          // The old song/roast belong to the previous intent — clear them so the
          // analyze view opens on fresh upload inputs, not the previous render.
          setRoastData(null);
          setUploadedFile(null);
          setOriginalData(null);
          setBetaSessionId(null);
          setSuggestions([]);
          sessionStorage.removeItem('currentAnalysisId');
          return;
        }

        // PATH (a): nothing cached — load the latest intent fresh.
        const intent = buildIntentFromDb(rec);
        setDeclaredIntent(intent);
        sessionStorage.setItem('currentIntentId', rec.id);
        setIntentLocked(true);
        setStage('analyze');
      } catch (e) { console.error('[Home intent-load] failed:', e?.message || e); }
    })();
    return () => { cancelled = true; };
  }, []);

  const buildIntentContext = (intent, trackName, _cf = 0, _av = '', timingAudit = null) => {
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
- This is intentional architecture — noted in commentary, never as a bracket tag in remix_prompt.` : '';

  const flavorCtx = intent.flavor_tags?.length ? `
FLAVOR PROFILE (ground-truth check layer):
Declared flavors (in order): ${intent.flavor_tags.join(' · ')}${intent.flavor_free_text ? `\nFree text: ${intent.flavor_free_text}` : ''}
FLAVOR → FREQUENCY MAPPING:
- Sweet → hi_hat 8k-16k + vocals 1k-3k energy high
- Bitter → sub_bass 20-80 + minor harmonic content
- Salty → kick transient sharpness + snare crack
- Smoky → reverb_tail 500-8k energy + granular_echoes present
- Creamy → bass 80-250 energy high + vocal intimacy
- Sour → dissonance flags + unresolved tension
- Spicy → distortion indicators + energy_level 7+
- Dark → sub_bass dominant + hi_hat buried
ROASTER FLAVOR RULES:
- Cross-reference declared flavors against the spectral profile.
- Flag contradictions (e.g. SMOKY declared but reverb_tail energy low → "drier than declared").
- Confirm matches (e.g. CREAMY declared + bass 80Hz energy high → "Buttery floor confirmed").
- Include flavor language in roast commentary.
- Feed flavor language into the remix prompt automatically.
` : '';

 const lockMap = getLockMapForIntent(intent, trackName);
 const lockMapPrompt = buildLockMapPrompt(lockMap);
 // PHONETIC LIBRARY (Option 1 — context only): registered input_word→override
 // pairs for this track, fetched before the LLM call. Lyrics are never touched;
 // this only lets the roaster recognize locked respellings instead of flagging
 // them as noise.
 const phoneticLibCtx = buildPhoneticContextBlock(intent._phonetic_overrides);
 // ROASTER CORRECTIONS (generalization layer — see src/lib/roasterCorrections.js):
 // artist-ratified standing rules fetched fresh on every roast, not just this
 // track's own sanctioned_collisions. Attached onto intent._roaster_corrections
 // ahead of this call, same pattern as _phonetic_overrides above.
 const roasterCorrectionsCtx = buildRoasterCorrectionsBlock(intent._roaster_corrections);

 return `
${roasterCorrectionsCtx}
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
${flavorCtx}
${lockMapPrompt}
${phoneticLibCtx}
${timingAudit ? '\n' + buildTimingAuditContextBlock(timingAudit) + '\n' : ''}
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
${intent.ending_type === 'cold_stop' ? `4. Append [end] to remix_prompt output${coldStopBoost ? ' — COLD STOP ENFORCEMENT ACTIVE: triple-strength [end] signal. Hard cut doctrine enforced, 3 consecutive prior failures logged.' : ''}` : ''}
5. NEVER append internal process markers to remix_prompt — not [PHONETIC_PROTECT], [INTENTIONAL_ARCH], [SPECTRAL_ANCHOR], [MANIC_OVERRIDE], [ANTI_DYNAMICS_BIAS], [VOCAL_CONFLICT_FLAGGED], [CATALYST_*], [FREQ_CONFLICT], [TAGS_STABLE_INTENT], nor any invented [BRACKET_TAG]. Those live in their own dedicated fields. remix_prompt is PURE render content: genre tags, groove, kick/bass, vocal character, one atmosphere cue. Suno control tags like [end] are the ONLY bracket tags allowed.

SUNO PROMPT BUILDER RULES — MANDATORY for remix_prompt and remix_exclude output:

1. GENRE LEADS, ALWAYS. The remix_prompt MUST start with genre/subgenre tags from declared_intent (e.g. "trap, night trap, rnb"). Suno weights the front of the style field most heavily. NEVER lead with mood, texture, or atmosphere words — those come AFTER the genre anchor.

2. SEPARATE POSITIVE AND NEGATIVE. The remix_prompt contains ONLY positive descriptors. Negative terms (what to avoid) go EXCLUSIVELY in the remix_exclude field as a comma-separated list. NEVER write "avoid X", "no X", or "without X" inside remix_prompt. Inline negation leaks the very token it's trying to exclude.

3. MUD-RISK TERMS — downgrade or drop from positive prompt and move to remix_exclude:
   - "granular" / "glitchy granular" → downgrade to "subtle granular texture" OR drop entirely
   - Stacked reverb cues (e.g. "lush reverb tails" + "airy vocal space" together) → keep AT MOST ONE reverb/space cue
   - "muddy", "washed-out", "cluttered", "lo-fi" → move to remix_exclude, NEVER in remix_prompt

4. NO NO-OP MIX DESCRIPTORS. Drop from remix_prompt: "sleek modern mix", "professional master", "polished production", "glossy finish". These waste token weight without changing Suno output.

5. HONOR DECLARED VOCAL INTENT. Check declared_intent.vocal_style. If it says "dry" or "forward", DO NOT add "airy", "ethereal", "lush reverb" vocal cues that contradict it. Cross-check and resolve toward declared intent. If there is a genuine unresolvable conflict, note it in the verdict commentary — NEVER append a bracket tag to remix_prompt.

6. TIGHT TAG COUNT. After the genre anchor, include ONLY: groove/rhythm character, kick/bass character, vocal character (matching declared vocal_style), and at most ONE atmosphere cue. 5–9 tags total beats a long prose sentence.

REMIX_PROMPT TARGET SHAPE: "<genre>, <subgenre>, <groove/rhythm>, <kick/bass>, <vocal matching intent>, <one atmosphere cue>, [tags]"
REMIX_EXCLUDE TARGET SHAPE: "<negative term 1>, <negative term 2>, ..." (comma-separated, no "avoid" prefix)
${buildRoleBoundaryAddendum()}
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
            flag_type: { type: "string", enum: ["production_issue","delta_mismatch","intentional","praise"] },
            phonetic_handoff: { type: "boolean" }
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
          phonetic_protect: { type: "boolean" },
          spectral_flags: { type: "number" },
          moody: { type: "boolean" },
          variance_flag: { type: "string", enum: ["STABLE","MOODY","PENDING"] }
        },
        required: ["delta_score","deviation_classification","delta_note"]
      },
      overall_verdict: { type: "string" },
      remix_prompt: { type: "string" },
      remix_exclude: { type: "string" }
    },
    required: ["commentary","metrics","detection","delta","overall_verdict","remix_prompt","remix_exclude"]
  });

  // LOCAL DSP SCAN: run the in-browser spectral analyzer on the audio BEFORE the
  // roast so the LLM scores against measured Hz/energy values — no Drive pull needed.
  // Uses the declared lock map to know which elements to scan. If no lock map or
  // decode fails, proceeds without spectral data (graceful degradation).
  // publicAudioUrl: a publicly-accessible URL the SpecNo app can fetch (Suno CDN
  // link or Base44 file_url). Blob URLs are browser-only and NOT passed here.
  // SpecNo auto-call helper — asks the SpecNo app to analyze the audio directly
  // (server-side fetch, so it bypasses browser CORS). `sampledForMerge` is the
  // local DSP result when available; pass null when the browser decode itself
  // failed (CORS) so SpecNo does its own measurement. Returns the specno
  // spectral_analysis object or null. Caller owns the user-facing message.
  const attemptSpecnoAutoCall = async (publicAudioUrl, lockMap, sampledForMerge, resolvedName) => {
    if (!publicAudioUrl) return null;
    setSpectralScanning({ trackName: resolvedName, status: 'Fetching SpecNo analysis...' });
    try {
      // Race the SpecNo call against a 25s timeout. This MUST exceed the backend
      // fetchSpectralAnalysis fetch-abort of 20s — SpecNo's server-side WAV decode
      // + autoSample takes ~18s on a full scan, and the CORS-fallback path has NO
      // local DSP to fall back on, so a race shorter than the backend timeout
      // guarantees a false "scan skipped" banner even when SpecNo would succeed.
      //
      // UNHANDLED-REJECTION GUARD: a bare Promise.race leaves the LOSING promise
      // dangling — when its setTimeout eventually rejects (or the still-pending
      // SpecNo invoke rejects after the timeout won), nothing awaits it, so the
      // browser raises an unhandled promise rejection. On the upload path this
      // lands exactly while the overlay reads "Fetching SpecNo analysis…" and can
      // trip an error overlay / crash. Attach a no-op .catch to both racers and
      // clear the timer on settle so neither can reject unobserved.
      let timer;
      const specnoPromise = base44.functions.invoke('fetchSpectralAnalysis', {
        track_id: resolvedName,
        audio_source: publicAudioUrl,
        auto_sample_results: sampledForMerge || null,
        lock_map: lockMap,
        declared_bpm: declaredIntent?.bpm || null,
      }).catch(e => { throw e; });
      const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('SpecNo timeout (25s) — server-side decode exceeded window')), 25000);
      });
      try {
        const res = await Promise.race([
          specnoPromise.then(v => v, e => { throw e; }),
          timeoutPromise,
        ]);
        if (res.data?.success && res.data?.spectral_analysis?.elements?.length > 0) {
          return res.data.spectral_analysis;
        }
        if (res.data?.error) {
          console.warn('[runLocalSpectralScan] SpecNo auto-call failed:', res.data.error);
        }
        return null;
      } finally {
        clearTimeout(timer);
        // Swallow the losing racer's eventual rejection so it can never surface
        // as an unhandled promise rejection after this function has returned.
        specnoPromise.catch(() => {});
        timeoutPromise.catch(() => {});
      }
    } catch (specnoErr) {
      console.warn('[runLocalSpectralScan] SpecNo auto-call error:', specnoErr.message);
      return null;
    }
  };

  const coerceRange = (r) => Array.isArray(r) ? `${r[0]}–${r[1]}Hz` : r;

  // Shared scan completion: given a decoded AudioBuffer, run autoSample, merge
  // SpecNo peaks (uploaded → auto-call → DB prior), and set spectralForRoastRef.
  // Used by both the direct-browser-decode path and the CORS-proxy-rescue path
  // so the SpecNo merge + provenance manifest logic isn't duplicated.
  const completeScanFromBuffer = async (audioBuffer, lockMap, resolvedName, publicAudioUrl) => {
    setSpectralScanning({ trackName: resolvedName, status: `Scanning ${lockMap.length} elements...` });
    let sampled = await autoSample(audioBuffer, lockMap);
    let specnoSource = null;
    if (specnoData?.elements?.length > 0) {
      specnoSource = { elements: specnoData.elements, collision_report: specnoData.collision_report || null };
      sampled = mergeSpecnoPeaks(sampled, specnoData.elements);
      console.log('[runLocalSpectralScan] SpecNo (uploaded) peaks applied to', sampled.filter(e => e.specno_override).length, 'elements');
    } else if (publicAudioUrl) {
      specnoSource = await attemptSpecnoAutoCall(publicAudioUrl, lockMap, sampled, resolvedName);
      if (specnoSource) {
        sampled = mergeSpecnoPeaks(sampled, specnoSource.elements);
        const appliedCount = sampled.filter(e => e.specno_override).length;
        console.log('[runLocalSpectralScan] SpecNo (auto) peaks applied to', appliedCount, 'elements');
        setFreshScanMsg(`SpecNo measured data applied — ${appliedCount} element${appliedCount === 1 ? '' : 's'} updated with real peaks.`);
      } else {
        setFreshScanMsg('SpecNo auto-call unavailable — using local DSP only.');
      }
    }
    if (!specnoSource) {
      try {
        const prior = await base44.entities.Analysis.filter({ track_name: resolvedName }, '-created_date', 5);
        const specnoRec = prior?.find(a => a.spectral_analysis?.source === 'specno');
        if (specnoRec?.spectral_analysis?.elements) {
          specnoSource = specnoRec.spectral_analysis;
          sampled = mergeSpecnoPeaks(sampled, specnoSource.elements);
          console.log('[runLocalSpectralScan] SpecNo (DB) peaks applied to', sampled.filter(e => e.specno_override).length, 'elements');
        }
      } catch (specnoErr) {
        console.warn('[runLocalSpectralScan] SpecNo load check failed:', specnoErr.message);
      }
    }
    spectralForRoastRef.current = {
      source: specnoSource ? 'specno' : 'local_dsp',
      track_id: resolvedName,
      raw_results: sampled,
      lock_map: lockMap,
      collision_report: specnoSource?.collision_report || null,
      elements: sampled.map(e => ({ ...e, declared_range: coerceRange(e.declared_range) })),
      lock_map_manifest: {
        source: 'custom_declared',
        element_count: lockMap.length,
        elements: lockMap.map(e => e.element),
      },
    };
    // Deterministic Arrangement Verifier — runs against the live 250ms
    // time-series (autoSample output) and attaches a compact verdict string so
    // it travels with the spectral snapshot into the roast prompt AND survives
    // to re-roast (applySpectralOverrides persists the whole spectral object).
    // Verifier failure must never block the roast — wrap defensively.
    try {
      const sections = declaredIntent?.arrangement_structure;
      if (Array.isArray(sections) && sections.length > 0 && sampled.length > 0) {
        // Build the delivery prediction here so the arrangement verifier can
        // pin section windows to real per-line onsets from the synced transcript
        // (delivery_anchors → anchored/interpolated lines) instead of the
        // declared start_sec, which drifts across the track when the render
        // length doesn't match the declared structure.
        let transcript = null;
        try {
          transcript = buildDeliveryPrediction({
            lyrics: declaredIntent?.lyrics || declaredIntent?._lyrics || '',
            bpm: Number(declaredIntent?.bpm) || 0,
            arrangementStructure: sections,
            trackName: resolvedName,
            anchors: Array.isArray(declaredIntent?.delivery_anchors) ? declaredIntent.delivery_anchors : undefined,
            sectionBoundaries: Array.isArray(declaredIntent?.section_boundaries) ? declaredIntent.section_boundaries : undefined,
          });
        } catch (_) { /* transcript is advisory — fall back to declared/estimated windows */ }
        const verdictStr = renderArrangementVerdict(buildArrangementTable(sections, sampled, transcript));
        if (verdictStr) spectralForRoastRef.current.arrangement_verdict = verdictStr;
      }
    } catch (_) { /* arrangement verifier is advisory — never fatal */ }

    // Essentia.js measured BPM — accurate tempo from the decoded audio. Stored
    // on the spectral snapshot so the roast overrides the LLM's guessed
    // detected_bpm with a real measurement (and the Vocal DAWgI graph uses it
    // for delivery timing when the artist skipped declaring a BPM).
    // BPM CROSS-CHECK — always persisted. Essentia.js is best-effort (its WASM
    // can fail to load under Vite's bundler); the kick periodicity cross-check
    // runs independently and is the reliable measured source when Essentia is
    // unavailable. The whole block is guarded so a measurement failure can
    // NEVER escape and crash the scan — the spectral snapshot still lands with
    // measured_bpm null and the roast proceeds against the rest of the scan.
    try {
      let essentiaBpm = null, essentiaConfidence = null, essentiaError = null;
      try {
        ({ bpm: essentiaBpm, confidence: essentiaConfidence, error: essentiaError } = await detectBpm(audioBuffer));
      } catch (e) {
        essentiaError = { phase: 'detection_failed', message: e?.message || String(e) };
      }
      // KICK PERIODICITY CROSS-CHECK: the kick/808/sub_bass element's time_series
      // is a bandpass-isolated transient train — the interval between its peaks
      // IS the beat period, a cleaner tempo signal than Essentia's whole-mix
      // onset detection. sub_bass is a non-transient proxy (harmonic rhythm, not
      // beat rate) → flagged low-confidence, never auto-filled.
      const kickSel = findKickElement(sampled);
      let kickResult = null;
      try {
        if (kickSel?.ref?.time_series?.length) {
          kickResult = detectKickBpm(kickSel.ref.time_series);
        }
      } catch (kickErr) {
        console.warn('[completeScanFromBuffer] kick periodicity failed:', kickErr?.message || kickErr);
      }
      const crossCheck = crossCheckBpm(essentiaBpm, kickResult, {
        lowConfidenceProxy: kickSel?.isProxy || false,
        kickElement: kickSel?.element || null,
        declaredBpm: declaredIntent?.bpm ?? null,
      }) || {};
      crossCheck.essentiaConfidence = essentiaConfidence ?? null;
      crossCheck.kickElement = kickSel?.element || null;
      if (essentiaBpm == null && essentiaError) {
        crossCheck.essentia_error = essentiaError;
        crossCheck.note = `${crossCheck.note || ''} Essentia ${essentiaError.phase}: ${essentiaError.message}`;
      }
      spectralForRoastRef.current.measured_bpm = crossCheck.primaryBpm ?? null;
      spectralForRoastRef.current.measured_bpm_confidence = essentiaConfidence ?? null;
      spectralForRoastRef.current.bpm_cross_check = crossCheck;
      console.log('[completeScanFromBuffer] BPM cross-check:', crossCheck.status,
        '| essentia', essentiaBpm, '| kick', kickResult?.bpm ?? null,
        '→ primary', crossCheck.primaryBpm);
    } catch (bpmErr) {
      // Last-resort guard: even if crossCheckBpm or a property access throws,
      // the roast continues with no measured BPM. Better a BPM-less roast than
      // a crashed load — this is the "crashing when I load the Suno link" root.
      console.warn('[completeScanFromBuffer] BPM cross-check block failed (non-blocking):', bpmErr?.message || bpmErr);
    }
  };

  // LOCAL DSP SCAN: run the in-browser spectral analyzer on the audio BEFORE the
  // roast so the LLM scores against measured Hz/energy values — no Drive pull needed.
  // Uses the declared lock map to know which elements to scan. If no lock map or
  // decode fails, proceeds without spectral data (graceful degradation).
  // publicAudioUrl: a publicly-accessible URL the SpecNo app can fetch (Suno CDN
  // link or Base44 file_url). Blob URLs are browser-only and NOT passed here.
  // CORS FALLBACK: when the browser can't fetch a Suno CDN link cross-origin,
  // the decode throws before the old SpecNo auto-call could run. We now retry
  // SpecNo server-side (no local DSP) in the catch block so a CORS-blocked Suno
  // link still gets real measured peaks instead of a silent no-spectral roast.
  const runLocalSpectralScan = async (audioSource, resolvedName, runHandler, publicAudioUrl = null) => {
    setAudioLoadFailed(false);
    if (proxyAudioUrl) { try { URL.revokeObjectURL(proxyAudioUrl); } catch (_) {} }
    setProxyAudioUrl(null);
    const lockMap = getRawLockMapForIntent(declaredIntent, resolvedName);
    if (!lockMap || lockMap.length === 0) {
      spectralForRoastRef.current = null;
      runHandler();
      return;
    }
    setSpectralScanning({ trackName: resolvedName, status: 'Decoding audio...' });
    try {
      const audioBuffer = await decodeAudioFromUrl(audioSource);
      await completeScanFromBuffer(audioBuffer, lockMap, resolvedName, publicAudioUrl);
    } catch (e) {
      const code = e?.code || (e?.message?.startsWith('AUDIO_FETCH_') ? 'NETWORK/CORS' : 'UNKNOWN');
      const reason = e?.message || String(e);
      console.error(`[runLocalSpectralScan] DSP scan failed [${code}]:`, reason);
      const fetchFailed = code === 'NETWORK/CORS' || code.startsWith('HTTP_');
      // CORS RESCUE: when the browser can't fetch a Suno link directly (CORS or
      // network), fetch it server-side via proxySunoAudio — server-to-server
      // fetches aren't CORS-restricted. Decode the returned bytes in the browser
      // and run the same autoSample pipeline. Only attempt for http(s) public
      // URLs (blob URLs are browser-only and can't be proxied).
      if (fetchFailed && publicAudioUrl && /^https?:\/\//i.test(publicAudioUrl)) {
        setSpectralScanning({ trackName: resolvedName, status: 'Browser fetch blocked — retrying via server proxy...' });
        try {
          const proxyRes = await base44.functions.invoke('proxySunoAudio', { suno_url: publicAudioUrl });
          if (proxyRes?.data?.success && proxyRes.data.audio_base64) {
            const binStr = atob(proxyRes.data.audio_base64);
            const bytes = new Uint8Array(binStr.length);
            for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
            const ctx = createScanAudioContext();
            try {
              const audioBuffer = await ctx.decodeAudioData(bytes.buffer);
              console.log('[runLocalSpectralScan] Proxy rescue: decoded', proxyRes.data.byte_length, 'bytes via server proxy');
              // Build a same-origin blob URL from the proxied bytes so the
              // AudioPlayer can actually play the track (the original Suno URL
              // is browser-blocked by Brave Shields / CORS). Without this the
              // player would default to a broken 0:00 display even though the
              // scan succeeded via proxy.
              try {
                const mime = proxyRes.data.content_type || 'audio/mpeg';
                const blob = new Blob([bytes], { type: mime });
                setProxyAudioUrl(URL.createObjectURL(blob));
              } catch (blobErr) {
                console.warn('[runLocalSpectralScan] Could not build proxy blob URL:', blobErr.message);
              }
              await completeScanFromBuffer(audioBuffer, lockMap, resolvedName, publicAudioUrl);
              return;
            } catch (decodeErr) {
              console.warn('[runLocalSpectralScan] Proxy bytes not decodable:', decodeErr.message);
            } finally {
              ctx.close();
            }
          }
          console.warn('[runLocalSpectralScan] Proxy rescue failed:', proxyRes?.data?.error || 'no audio returned');
        } catch (proxyErr) {
          console.warn('[runLocalSpectralScan] Proxy rescue error:', proxyErr.message);
        }
      }
      // Browser fetch AND proxy both failed (or not applicable) — honest fail.
      setAudioLoadFailed(true);
      setFreshScanMsg(
        fetchFailed
          ? `Couldn't load this track's audio (CORS or unreachable CDN) and the server proxy couldn't fetch it either. Download the audio and upload the file manually to get measured spectral peaks. Roast will proceed without DSP data.`
          : code === 'DECODE'
            ? `Audio fetched but not decodable — try uploading the file manually. Roast will proceed without DSP data.`
            : `Spectral scan error: ${reason}. Roast will proceed without measured spectral data.`
      );
      spectralForRoastRef.current = null;
    } finally {
      setSpectralScanning(null);
      runHandler();
    }
  };

  // Strip common audio extensions so the file name matches spectral sheets
  // named without the extension (e.g. "Shark.mp3" → "Shark").
  const stripAudioExt = (name) =>
    String(name || '').replace(/\.(mp3|wav|m4a|flac|ogg|webm|mp4|aac|wma|aif|aiff)$/i, '');

  // HARD GATE: a locked custom intent is a hard precondition to scan. The
  // 7-zone fallback is disabled — no scan ever runs against an automatically
  // substituted map. No intent locked = scan refused, full stop.
  const ensureIntentLoaded = () => {
    if (!intentLocked || !declaredIntent) {
      setError('INTENT REQUIRED — declare and lock a custom intent before scanning. The 7-zone fallback is disabled; the Roaster never runs without an intent.');
      return false;
    }
    return true;
  };

  const gateSunoRoast = async (payload) => {
    if (!ensureIntentLoaded()) return;
    const resolvedName = declaredIntent?.track_name || payload.trackName;
    let audioUrl = payload.audioUrl;
    let sunoId = payload.sunoId;
    let trackName = payload.trackName;
    // Auto-Pull passes the raw intent suno_link — a Suno page link (suno.com/s/
    // or suno.com/song/), NOT a direct audio URL. The spectral scan + proxy
    // expect a direct audio file; fetching a page link yields HTML that the
    // browser can't decode, producing the false "proxy couldn't fetch it
    // either" error. Resolve page links to the CDN audio URL first (same
    // resolveSunoLink call the LOAD button uses). Direct cdn*.suno.ai/.mp3
    // URLs pass through untouched.
    if (audioUrl && /suno\.com\/(s|song)\//i.test(audioUrl)) {
      try {
        const res = await base44.functions.invoke('resolveSunoLink', { url: audioUrl });
        if (res.data?.audioUrl) {
          audioUrl = res.data.audioUrl;
          sunoId = res.data.id || sunoId;
          if (res.data.title && !trackName) trackName = res.data.title;
        } else {
          setError(res.data?.error || 'Could not resolve Suno link.');
          return;
        }
      } catch (e) {
        setError('Failed to resolve Suno link: ' + (e?.message || 'unknown'));
        return;
      }
    }
    const updatedPayload = { ...payload, audioUrl, sunoId, trackName };
    // audioUrl is now a direct CDN URL → SpecNo can fetch it directly.
    runLocalSpectralScan(audioUrl, resolvedName, () => handleSunoTrack(updatedPayload), audioUrl);
  };

  const gateUploadRoast = async (file) => {
    if (!ensureIntentLoaded()) return;
    const resolvedName = stripAudioExt(file.name) || declaredIntent?.track_name;
    // Upload to Base44 storage first so the SpecNo app can fetch the audio
    // (blob URLs are browser-only and not accessible cross-app). If upload
    // fails, proceed with local DSP only — never block the scan.
    setIsUploading(true);
    setUploadFileName(file.name || resolvedName);
    let file_url = null;
    try {
      const uploadRes = await base44.integrations.Core.UploadFile({ file });
      file_url = uploadRes.file_url;
      setUploadedFile({ name: resolvedName, url: file_url });
      addRecentUpload(file_url, file.name);
    } catch (uploadErr) {
      console.error('[gateUploadRoast] Pre-upload failed, proceeding without SpecNo:', uploadErr.message);
    }
    // READINESS CHECK: Base44 storage has eventual consistency — the file_url
    // is returned by UploadFile immediately but may not be fetchable by an
    // external app (SpecNo) for a moment. Without this check, the SpecNo
    // auto-call can get a 404/empty body on re-uploads (the exact race that
    // caused "Run 2 fell back to local_dsp" — same track, back-to-back).
    if (file_url) {
      let ready = false;
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const probe = await fetch(file_url, { method: 'HEAD' });
          // 200 = ready; 405 = HEAD not supported but file exists; 404 = not propagated yet
          if (probe.status !== 404) { ready = true; break; }
        } catch {}
        await new Promise(r => setTimeout(r, 300 * (attempt + 1)));
      }
      if (!ready) {
        console.warn('[gateUploadRoast] File not fetchable after readiness check — SpecNo call may fail');
        setFreshScanMsg('Uploaded file not yet accessible to SpecNo — spectral scan may fall back to local DSP. Retry if peaks look suspicious.');
      }
    }
    const blobUrl = URL.createObjectURL(file);
    // Hand off to the spectral scan overlay — it shows its own status now.
    setIsUploading(false);
    setUploadFileName('');
    runLocalSpectralScan(blobUrl, resolvedName, () => handleUpload(file, pendingLyricsRef.current, file_url), file_url);
  };

  const handleSunoTrack = async ({ audioUrl, trackName, sunoId }) => {
    setIsLoading(true);
    setError(null);
    setRoastData(null);
    setCollisionCommentary(null);
    setCollisionError(null);
    // Resolve the proper song name from the intent file instead of the
    // 'suno_<id>' slug, so the Analysis record, sanction refresh, and phonetic
    // context all key off the real song name.
    const fallbackName = trackName || declaredIntent?.track_name || 'suno_track';
    const resolvedName = await resolveProperTrackName({ sunoId, declaredIntent, fallback: fallbackName });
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
          renders_since_last_keeper: origin.rendersSinceKeeper || 0,
          origin_reference: origin.originReference,
        };
      }
      // FRESH DB READ: merge sanctioned_collisions from the DB-side DeclaredIntent
      // so every downstream gate (buildIntentContext, embedded declared_intent,
      // roasterAnalysis intent_metadata, SuggestionEngine) has the ruling.
      activeIntent = await refreshSanctionsFromDB(activeIntent, resolvedName);
      // PHONETIC LIBRARY (context only): when a custom phonetic system is
      // declared, pull this track's registered input_word→override pairs so the
      // roaster recognizes them. Lyrics are never mutated.
      if (activeIntent.phonetic_system) {
        activeIntent._phonetic_overrides = await fetchPhoneticContextPairs(resolvedName);
      }
      activeIntent._roaster_corrections = await fetchActiveRoasterCorrections();
      // SPECTRAL: read the local DSP scan result (null if no lock map or scan failed).
      const spectralForRoast = spectralForRoastRef.current;
      spectralForRoastRef.current = null;
      if (spectralForRoast) console.log('[handleSunoTrack] Using local DSP scan:', spectralForRoast.elements?.length, 'elements');
      const spectralCtx = spectralForRoast ? buildSpectralGroundTruthContext(spectralForRoast) : '';
      const { timingAudit } = buildTimingAuditForRoast({
        intent: activeIntent,
        spectralAnalysis: spectralForRoast,
        trackName: resolvedName,
        densityProfile: /rap|hip.?hop|trap/i.test(activeIntent?.genre || '') ? 'rap' : 'standard',
      });
      const intentCtx = buildIntentContext(activeIntent, resolvedName, 0, spectralForRoast?.arrangement_verdict || '', timingAudit);
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a legendary music producer and savage critic running a v2.0 DELTA-AWARE analysis on a Suno track called "${resolvedName}".
${intentCtx}
${spectralCtx}
Generate COMPREHENSIVE, TIMESTAMP-BASED live commentary (18-25 moments — one every ~8-10 seconds: 0s, 8s, 16s, 24s, 32s, 40s, 48s, 56s, 64s, 72s, 80s, 88s, 96s, 104s, 112s, 120s, 128s, 136s, 144s, 152s, 160s, etc.). Cover EVERY section: intro, verses, pre-chorus, chorus drops, bridge, breakdown, build, outro. Each moment must be SPECIFIC: cite exact measured frequencies and energy levels from the spectral ground truth, stereo width, dynamic shifts, drum programming details, and how each observation relates to the declared intent. Do NOT repeat the same observation — each moment covers a new timestamp or aspect. For each commentary item, set against_declared_intent and flag_type per the scoring rules above. If a commentary item touches phonetic delivery (slurs, holds, terminal consonants, vowel stretches), set phonetic_handoff: true and prepend [PHONETIC_HANDOFF] to the message. When you flag a phonetic handoff, the message MUST name the exact word(s) it refers to — format as '[PHONETIC_HANDOFF] "<word>": <observation>' (e.g. '[PHONETIC_HANDOFF] "argue": terminal consonant integrity holds through the phrase transition'). Never emit a phonetic handoff without quoting the specific word(s). Your vibe commentary is free rein — but deviation_classification MUST pin to measured deltas only, never to editorial flavor.

Generate a v2.0 verdict that separates real production flags (against_declared_intent: true) from delta mismatches. Format:
"[X] production flags against declared intent. [Y] detection mismatches against genre baseline — intentional by design. Delta score: [Z] — [deviation label]."

For the remix_prompt: use the declared style_spec as PRIMARY source. Append architecture tags as instructed.

Generate detection confidence. Trigger unconventional_architecture if BPM diverges >10, genre diverges, or conflicting classifiers detected.`,
        response_json_schema: buildV2Schema()
      });

      // Lyrics: explicit pendingLyrics → declared intent _lyrics (never null if either source exists)
      const resolvedLyrics = pendingLyricsRef.current || declaredIntent?._lyrics || null;
      const analysisData = { ...normalizeResult(result, activeIntent, resolvedName, resolvedLyrics, spectralForRoast, timingAudit), ...remixMeta, track_url: audioUrl || null };
      // Measured BPM (Essentia + kick cross-check) overrides the LLM's guessed
      // detected_bpm. primaryBpm is null when the cross-check disagreed (artist
      // picks via BpmConfirmBar), so the LLM's guess is kept in that case. The
      // full cross-check is persisted on metrics so BpmConfirmBar renders the
      // Essentia/kick verdict after the roast.
      if (spectralForRoast?.measured_bpm) {
        analysisData.metrics = { ...analysisData.metrics, detected_bpm: spectralForRoast.measured_bpm };
        analysisData.bpm = spectralForRoast.measured_bpm;
      }
      if (spectralForRoast?.bpm_cross_check) {
        analysisData.metrics = { ...analysisData.metrics, bpm_cross_check: spectralForRoast.bpm_cross_check };
      }
      const variance = await detectVariance(resolvedName, analysisData);
      if (analysisData.delta) { analysisData.delta.moody = variance.moody; analysisData.delta.variance_flag = variance.variance_flag; }
      if (variance.final_patch) {
        analysisData.has_spectral_data = variance.final_patch.has_spectral_data;
        analysisData.delta.phonetic_protect = variance.final_patch.delta.phonetic_protect;
        analysisData.delta.spectral_flags = variance.final_patch.delta.spectral_flags;
        analysisData.verdict = variance.final_patch.verdict;
        analysisData.moody_verdict_discarded = true;
        analysisData.pass_history = variance.final_patch.pass_history;
      }
      // Re-patch verdict string after variance override — the prior verdict carried
      // forward by the MOODY rule may have stale flag counts / delta scores.
      {
        const prodFlags = (analysisData.commentary || []).filter(c => c.flag_type === 'production_issue' && c.against_declared_intent).length;
        analysisData.verdict = patchVerdictString(analysisData.verdict || '', prodFlags, analysisData.delta?.delta_score ?? 0);
      }
      analysisData.previous_names = await resolvePreviousNames(resolvedName, { intent: activeIntent, remixMeta, spectral: spectralForRoast });
      const analysis = await base44.entities.Analysis.create(analysisData);
      // Fire collision analysis + Drive sync in the background (non-blocking).
      // Pass analysis_id so the function updates THIS record directly — no
      // fragile track_name-as-ID lookup. Errors are logged, not swallowed.
      if (spectralForRoast?.raw_results && spectralForRoast.lock_map) {
        base44.functions.invoke('roasterAnalysis', {
          track_name: resolvedName,
          analysis_id: analysis.id,
          suno_link: audioUrl || null,
          lock_map: spectralForRoast.lock_map,
          auto_sample_results: spectralForRoast.raw_results,
          intent_metadata: activeIntent,
          spectral_source: spectralForRoast.source,
          collision_report: spectralForRoast?.collision_report || null,
          save_to_analysis: true,
          save_to_drive: true,
        }).then(res => {
          if (res.data?.llm_commentary) setCollisionCommentary(res.data.llm_commentary);
          if (!res.data?.analysis_updated) {
            console.warn('[roasterAnalysis] Backend did not persist to Analysis entity:', res.data);
            setCollisionError('Collision analysis ran but did not persist — check console for details.');
          }
        }).catch(err => {
          console.error('[roasterAnalysis] Non-blocking collision analysis failed:', err);
          setCollisionError(`Collision analysis failed: ${err?.message || 'unknown error'}`);
        });
      }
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

  const handleUpload = async (file, lyricsArg = null, preUploadedUrl = null) => {
    // Resolve lyrics from: explicit arg → pendingLyrics ref → declared intent _lyrics
    const lyrics = lyricsArg || pendingLyricsRef.current || declaredIntent?._lyrics || null;
    setIsLoading(true);
    setError(null);
    setRoastData(null);
    setCollisionCommentary(null);
    setCollisionError(null);
    const resolvedName = stripAudioExt(file.name) || declaredIntent?.track_name;
    if (!preUploadedUrl) setUploadedFile({ name: resolvedName, url: null });

    try {
      let file_url = preUploadedUrl;
      if (!file_url) {
        const uploadRes = await base44.integrations.Core.UploadFile({ file });
        file_url = uploadRes.file_url;
        setUploadedFile({ name: resolvedName, url: file_url });
        addRecentUpload(file_url, file.name);
      }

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
          renders_since_last_keeper: origin.rendersSinceKeeper || 0,
          origin_reference: origin.originReference,
        };
      }
      // FRESH DB READ: merge sanctioned_collisions from the DB-side DeclaredIntent
      // so every downstream gate has the ruling (same as handleSunoTrack).
      activeIntent = await refreshSanctionsFromDB(activeIntent, resolvedName);
      if (activeIntent.phonetic_system) {
        activeIntent._phonetic_overrides = await fetchPhoneticContextPairs(resolvedName);
      }
      activeIntent._roaster_corrections = await fetchActiveRoasterCorrections();
      // SPECTRAL: read the local DSP scan result (null if no lock map or scan failed).
      const spectralForRoast = spectralForRoastRef.current;
      spectralForRoastRef.current = null;
      if (spectralForRoast) console.log('[handleUpload] Using local DSP scan:', spectralForRoast.elements?.length, 'elements');
      const spectralCtx = spectralForRoast ? buildSpectralGroundTruthContext(spectralForRoast) : '';
      const { timingAudit } = buildTimingAuditForRoast({
        intent: activeIntent,
        spectralAnalysis: spectralForRoast,
        trackName: resolvedName,
        densityProfile: /rap|hip.?hop|trap/i.test(activeIntent?.genre || '') ? 'rap' : 'standard',
      });
      const intentCtx = buildIntentContext(activeIntent, resolvedName, 0, spectralForRoast?.arrangement_verdict || '', timingAudit);
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a legendary music producer and savage critic running a v2.0 DELTA-AWARE analysis on a track called "${resolvedName}".
${intentCtx}
${spectralCtx}
Generate COMPREHENSIVE, TIMESTAMP-BASED live commentary (18-25 moments — one every ~8-10 seconds: 0s, 8s, 16s, 24s, 32s, 40s, 48s, 56s, 64s, 72s, 80s, 88s, 96s, 104s, 112s, 120s, 128s, 136s, 144s, 152s, 160s, etc.). Cover EVERY section: intro, verses, pre-chorus, chorus drops, bridge, breakdown, build, outro. Each moment must be SPECIFIC: cite exact measured frequencies and energy levels from the spectral ground truth, stereo width, dynamic shifts, drum programming details, and how each observation relates to the declared intent. Do NOT repeat the same observation — each moment covers a new timestamp or aspect. For each commentary item, set against_declared_intent and flag_type per the scoring rules above. If a commentary item touches phonetic delivery (slurs, holds, terminal consonants, vowel stretches), set phonetic_handoff: true and prepend [PHONETIC_HANDOFF] to the message. When you flag a phonetic handoff, the message MUST name the exact word(s) it refers to — format as '[PHONETIC_HANDOFF] "<word>": <observation>' (e.g. '[PHONETIC_HANDOFF] "argue": terminal consonant integrity holds through the phrase transition'). Never emit a phonetic handoff without quoting the specific word(s). Your vibe commentary is free rein — but deviation_classification MUST pin to measured deltas only, never to editorial flavor.

Mix types: technical analysis, savage roasts, occasional genuine praise, vibe checks. Be EXTREMELY SPECIFIC: frequencies, stereo width, compression, reverb, melodic patterns, drum programming.

Generate a v2.0 verdict that separates real production flags (against_declared_intent: true) from delta mismatches. Format:
"[X] production flags against declared intent. [Y] detection mismatches against genre baseline — intentional by design. Delta score: [Z] — [deviation label]."

For the remix_prompt: use the declared style_spec as PRIMARY source. Append architecture tags as instructed.

Generate detection confidence. Trigger unconventional_architecture if BPM diverges >10, genre diverges, or conflicting classifiers detected.`,
        response_json_schema: buildV2Schema()
      });

      // Lyrics: explicit arg → pendingLyrics → declared intent _lyrics
      const resolvedLyrics = lyrics || pendingLyricsRef.current || declaredIntent?._lyrics || null;
      const analysisData = { ...normalizeResult(result, activeIntent, resolvedName, resolvedLyrics, spectralForRoast, timingAudit), ...remixMeta, track_url: file_url || null };
      // Measured BPM (Essentia + kick cross-check) overrides the LLM's guessed
      // detected_bpm. primaryBpm is null on disagreement (artist picks via
      // BpmConfirmBar); the full cross-check persists on metrics for the bar.
      if (spectralForRoast?.measured_bpm) {
        analysisData.metrics = { ...analysisData.metrics, detected_bpm: spectralForRoast.measured_bpm };
        analysisData.bpm = spectralForRoast.measured_bpm;
      }
      if (spectralForRoast?.bpm_cross_check) {
        analysisData.metrics = { ...analysisData.metrics, bpm_cross_check: spectralForRoast.bpm_cross_check };
      }
      const variance = await detectVariance(resolvedName, analysisData);
      if (analysisData.delta) { analysisData.delta.moody = variance.moody; analysisData.delta.variance_flag = variance.variance_flag; }
      if (variance.final_patch) {
        analysisData.has_spectral_data = variance.final_patch.has_spectral_data;
        analysisData.delta.phonetic_protect = variance.final_patch.delta.phonetic_protect;
        analysisData.delta.spectral_flags = variance.final_patch.delta.spectral_flags;
        analysisData.verdict = variance.final_patch.verdict;
        analysisData.moody_verdict_discarded = true;
        analysisData.pass_history = variance.final_patch.pass_history;
      }
      // Re-patch verdict string after variance override — the prior verdict carried
      // forward by the MOODY rule may have stale flag counts / delta scores.
      {
        const prodFlags = (analysisData.commentary || []).filter(c => c.flag_type === 'production_issue' && c.against_declared_intent).length;
        analysisData.verdict = patchVerdictString(analysisData.verdict || '', prodFlags, analysisData.delta?.delta_score ?? 0);
      }
      analysisData.previous_names = await resolvePreviousNames(resolvedName, { intent: activeIntent, remixMeta, spectral: spectralForRoast });

      const analysis = await base44.entities.Analysis.create(analysisData);
      // Fire collision analysis + Drive sync in the background (non-blocking).
      // Pass analysis_id so the function updates THIS record directly.
      if (spectralForRoast?.raw_results && spectralForRoast.lock_map) {
        base44.functions.invoke('roasterAnalysis', {
          track_name: resolvedName,
          analysis_id: analysis.id,
          suno_link: file_url || null,
          lock_map: spectralForRoast.lock_map,
          auto_sample_results: spectralForRoast.raw_results,
          intent_metadata: activeIntent,
          spectral_source: spectralForRoast.source,
          collision_report: spectralForRoast?.collision_report || null,
          save_to_analysis: true,
          save_to_drive: true,
        }).then(res => {
          if (res.data?.llm_commentary) setCollisionCommentary(res.data.llm_commentary);
          if (!res.data?.analysis_updated) {
            console.warn('[roasterAnalysis] Backend did not persist to Analysis entity:', res.data);
            setCollisionError('Collision analysis ran but did not persist — check console for details.');
          }
        }).catch(err => {
          console.error('[roasterAnalysis] Non-blocking collision analysis failed:', err);
          setCollisionError(`Collision analysis failed: ${err?.message || 'unknown error'}`);
        });
      }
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
    const existing = roastData?.spectral_analysis;
    const intent = roastData?.declared_intent || declaredIntent;
    if (!intent) { setError('INTENT REQUIRED — cannot re-analyze without a locked custom intent.'); return; }
    const resolvedName = roastData?.track_name || intent?.track_name || 'Unknown';
    const resolvedLyrics = roastData?.lyrics || null;
    const audioUrl = roastData?.track_url || existing?.suno_link || null;
    setIsLoading(true);
    setError(null);

    // RE-ROAST RE-SCANS: a re-roast must decode the audio and run a fresh
    // spectral pass (autoSample + SpecNo merge + BPM cross-check) so the LLM
    // scores against current measured peaks — not the cached snapshot from the
    // prior roast. Falls back to the attached spectral only when no audio URL
    // is available to decode.
    const runReanalyzeLLM = async () => {
      const fresh = spectralForRoastRef.current;
      spectralForRoastRef.current = null;
      const spectral = fresh || existing;
      try {
        const intentFresh = await refreshSanctionsFromDB(intent, resolvedName);
        intentFresh._roaster_corrections = await fetchActiveRoasterCorrections();
        const { timingAudit } = buildTimingAuditForRoast({
          intent: intentFresh,
          spectralAnalysis: spectral,
          trackName: resolvedName,
          densityProfile: /rap|hip.?hop|trap/i.test(intentFresh?.genre || '') ? 'rap' : 'standard',
        });
        const intentCtx = buildIntentContext(intentFresh, resolvedName, 0, spectral?.arrangement_verdict || '', timingAudit);
        const spectralCtx = buildSpectralGroundTruthContext(spectral);
        const result = await base44.integrations.Core.InvokeLLM({
          prompt: `You are a legendary music producer and savage critic running a v2.0 DELTA-AWARE RE-ANALYSIS on a track called "${resolvedName}". A fresh DSP-measured spectral scan has just been run — use it as ground truth and defer to it wherever it contradicts your earlier frequency estimates.
${intentCtx}
${spectralCtx}
Generate COMPREHENSIVE, TIMESTAMP-BASED live commentary (18-25 moments — one every ~8-10 seconds: 0s, 8s, 16s, 24s, 32s, 40s, 48s, 56s, 64s, 72s, 80s, 88s, 96s, 104s, 112s, 120s, 128s, 136s, 144s, 152s, 160s, etc.). Cover EVERY section: intro, verses, pre-chorus, chorus drops, bridge, breakdown, build, outro. Each moment must be SPECIFIC: cite exact measured frequencies and energy levels from the spectral ground truth, stereo width, dynamic shifts, drum programming details, and how each observation relates to the declared intent. Do NOT repeat the same observation — each moment covers a new timestamp or aspect. For each commentary item, set against_declared_intent and flag_type per the scoring rules above. If a commentary item touches phonetic delivery (slurs, holds, terminal consonants, vowel stretches), set phonetic_handoff: true and prepend [PHONETIC_HANDOFF] to the message. When you flag a phonetic handoff, the message MUST name the exact word(s) it refers to — format as '[PHONETIC_HANDOFF] "<word>": <observation>' (e.g. '[PHONETIC_HANDOFF] "argue": terminal consonant integrity holds through the phrase transition'). Never emit a phonetic handoff without quoting the specific word(s). Your vibe commentary is free rein — but deviation_classification MUST pin to measured deltas only, never to editorial flavor.

Mix types: technical analysis, savage roasts, occasional genuine praise, vibe checks. Be EXTREMELY SPECIFIC: frequencies, stereo width, compression, reverb, melodic patterns, drum programming.

Generate a v2.0 verdict that separates real production flags (against_declared_intent: true) from delta mismatches. Format:
"[X] production flags against declared intent. [Y] detection mismatches against genre baseline — intentional by design. Delta score: [Z] — [deviation label]."

For the remix_prompt: use the declared style_spec as PRIMARY source. Append architecture tags as instructed.

Generate detection confidence. Trigger unconventional_architecture if BPM diverges >10, genre diverges, or conflicting classifiers detected.`,
          response_json_schema: buildV2Schema()
        });

        const remixMeta = roastData?.is_remix ? {
          is_remix: true,
          original_analysis_id: roastData?.original_analysis_id || null,
          remix_chain_depth: roastData?.remix_chain_depth || 0,
          origin_reference: roastData?.origin_reference || null,
        } : {};
        const analysisData = { ...normalizeResult(result, intentFresh, resolvedName, resolvedLyrics, spectral, timingAudit), ...remixMeta, track_url: roastData?.track_url || roastData?.spectral_analysis?.suno_link || null };
        if (fresh?.measured_bpm) {
          analysisData.metrics = { ...analysisData.metrics, detected_bpm: fresh.measured_bpm };
          analysisData.bpm = fresh.measured_bpm;
        }
        if (fresh?.bpm_cross_check) {
          analysisData.metrics = { ...analysisData.metrics, bpm_cross_check: fresh.bpm_cross_check };
        }
        analysisData.previous_names = await resolvePreviousNames(resolvedName, { intent: intentFresh, remixMeta, spectral });
        const analysis = await base44.entities.Analysis.create(analysisData);
        if (fresh?.raw_results && fresh?.lock_map) {
          base44.functions.invoke('roasterAnalysis', {
            track_name: resolvedName,
            analysis_id: analysis.id,
            suno_link: audioUrl || null,
            lock_map: fresh.lock_map,
            auto_sample_results: fresh.raw_results,
            intent_metadata: intentFresh,
            spectral_source: fresh.source,
            collision_report: fresh?.collision_report || null,
            save_to_analysis: true,
            save_to_drive: true,
          }).then(res => {
            if (res.data?.llm_commentary) setCollisionCommentary(res.data.llm_commentary);
            if (!res.data?.analysis_updated) {
              console.warn('[roasterAnalysis] Backend did not persist to Analysis entity:', res.data);
              setCollisionError('Collision analysis ran but did not persist — check console for details.');
            }
          }).catch(err => {
            console.error('[roasterAnalysis] Non-blocking collision analysis failed:', err);
            setCollisionError(`Collision analysis failed: ${err?.message || 'unknown error'}`);
          });
        }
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

    if (audioUrl) {
      runLocalSpectralScan(audioUrl, resolvedName, runReanalyzeLLM, audioUrl);
    } else {
      runReanalyzeLLM();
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
    saveSession('home_importIntent', null);
    localStorage.removeItem('wizard_step');
    localStorage.removeItem('wizard_draft');
    setWizardSkipToReview(false);
    setIntentLocked(false);
    setDeclareMode('gate');
    setStage('declare');
    setLockMapWarning(null);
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
    // Carry the LIVE intent's lyrics forward (not the stale roast snapshot).
    // roastData.lyrics is an immutable snapshot from roast time — a mid-session
    // lyric correction on the DeclaredIntent must survive a NEW RENDER against
    // the same intent, otherwise the re-roast silently scores the old lyrics.
    const liveLyrics = preservedIntent?._lyrics || preservedIntent?.lyrics || '';
    if (liveLyrics && !pendingLyricsRef.current) {
      setPendingLyrics(liveLyrics);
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
    setStage('analyze');
  };

  const handleFreshScan = () => {
    // Hard clear — null out everything, no carryover
    saveSession('home_importIntent', null);
    localStorage.removeItem('wizard_step');
    localStorage.removeItem('wizard_draft');
    setDeclareModeRaw('gate'); saveSession('home_declareMode', 'gate');
    setRoastDataRaw(null); saveSession('home_roastData', null);
    setUploadedFileRaw(null); saveSession('home_uploadedFile', null);
    setOriginalDataRaw(null); saveSession('home_originalData', null);
    setIsRemixRaw(false); saveSession('home_isRemix', false);
    setPendingLyricsRaw(null); saveSession('home_pendingLyrics', null);
    setBetaSessionIdRaw(null); saveSession('home_betaSessionId', null);
    setDeclaredIntentRaw(null); saveSession('home_declaredIntent', null);
    saveSession('home_importIntent', null);
    setWizardSkipToReview(false);
    setIntentLocked(false);
    setLockMapWarning(null);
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
    setStage('declare');
  };

  // Directive: sync declared_intent.lock_map → top-level before Roaster evaluation.
  // Fires at intent lock (wizard Step 13). Copies the declared lock_map onto the
  // intent object that the roast will score against, auto-activates the spectral
  // anchor when coverage is sufficient (>= 2 elements), and surfaces a
  // LOCK_MAP_INCOMPLETE warning otherwise (warn, never block).
  const handleIntentSubmit = (intent) => {
    // Import flow complete — drop the staged import intent and exit skip-to-review mode.
    saveSession('home_importIntent', null);
    setWizardSkipToReview(false);
    const declaredLockMap = Array.isArray(intent?.lock_map)
      ? normalizeLockMapForSubmit(intent.lock_map)
      : null;
    const lockMapValid = declaredLockMap && declaredLockMap.length >= 2;
    const syncedIntent = {
      ...intent,
      lock_map: declaredLockMap || intent.lock_map,
      // Auto-activate the spectral anchor so buildIntentContext emits the
      // SPECTRAL_ANCHOR CONFIRMED context during the LLM evaluation.
      spectral_anchor: lockMapValid ? true : (intent.spectral_anchor ?? false),
    };
    setDeclaredIntent(syncedIntent);
    setIntentLocked(true);
    setDeclareMode('gate');
    setStage('analyze');
    setLockMapWarning(lockMapValid ? null : 'LOCK_MAP_INCOMPLETE — spectral anchor coverage insufficient');
    if (!lockMapValid) {
      console.warn('[LOCK_MAP_INCOMPLETE] declared lock_map missing or < 2 elements — evaluation proceeds against style_spec-derived map only.');
    }
    if (intent._lyrics) {
      setPendingLyrics(intent._lyrics);
    }
    // 2026-08-10: a newly-locked intent must NOT inherit the previous intent's
    // roast/upload state. home_roastData + home_uploadedFile persisted in
    // sessionStorage from the last song would otherwise render the OLD roast
    // in the analyze view (roastData truthy hides the fresh upload inputs),
    // so "update with a new intent" still showed "the last song." Clear them
    // so the analyze tab opens on the fresh upload inputs for the new intent.
    setRoastData(null);
    setUploadedFile(null);
    setOriginalData(null);
    setIsRemix(false);
    setRemixConfig(null);
    setCollisionCommentary(null);
    setCollisionError(null);
    setBetaSessionId(null);
    setSuggestions([]);
    setRevisionComparison(null);
    setAutoAuditChecks({});
    setSideEffectReport(null);
    setCompareData(null);
    setShowCertificate(false);
    setProxyAudioUrl(null);
    setAudioLoadFailed(false);
    spectralForRoastRef.current = null;
    sessionStorage.removeItem('currentAnalysisId');
  };

  // EDIT INTENT: open the wizard on the TRACK step (step 0) so every field —
  // including the Suno render link input — is visible and editable. skipToReview
  // is the IMPORT flow's flag (lands on the summary step); a stale home_importIntent
  // in sessionStorage would otherwise open the edit on summary and hide the Suno
  // input on the track step. Clear it so edit never inherits import mode.
  const openEditWizard = () => {
    // If the intent was loaded from an uploaded JSON file, keep the import-review
    // mode so EDIT opens on the summary screen with the inline JSON editor —
    // not the full 13-step wizard. The JSON upload is the source of truth; the
    // artist adjusts in JSON, not by stepping through prompts.
    const fromImport = !!loadSession('home_importIntent');
    saveSession('home_importIntent', null);
    setWizardSkipToReview(fromImport);
    setIntentLocked(false);
    setDeclareMode('wizard');
    setStage('declare');
  };

  // IntentGate: load a prior intent (copies it, allows edit before scan)
  const handleLoadPriorIntent = (intent) => {
    setDeclaredIntent(intent);
    saveSession('home_importIntent', null); // clear stale import flag so Suno field shows
    setWizardSkipToReview(false);
    setIntentLocked(false); // allow edit before scanning — open the wizard pre-filled
    setDeclareMode('wizard');
  };

  // TheWash: proposed intent after blind scan — open wizard pre-filled so user confirms
  const handleWashComplete = (proposedIntent) => {
    setDeclaredIntent(proposedIntent);
    saveSession('home_importIntent', null); // clear stale import flag so Suno field shows
    setWizardSkipToReview(false);
    setIntentLocked(false);
    setDeclareMode('wizard');
  };

  const handleRemixUpload = () => {
    setOriginalData(roastData);
    setIsRemix(true);
    setRoastData(null);
    setUploadedFile(null);
  };

  // 2026-08-11: recompute-timing quick action. Full re-roasts are the only way
  // to consume fresh Vocal DAWgI anchors into delivery_prediction/timing_audit/
  // dawgi_srt — but the part that actually reads the anchors is pure local
  // computation (buildDeliveryPrediction → buildTimingAudit → buildCaptions/toSRT),
  // no LLM call involved. Bundling that with a full roast meant every anchor tap
  // session required a full LLM call just to see the anchors reflected anywhere,
  // when the actual timing math costs nothing. This recomputes just that slice
  // client-side, using the CURRENT declaredIntent (so freshly-saved anchors are
  // picked up) and the current roastData's already-resolved BPM/lyrics, then
  // writes delivery_prediction/timing_audit/dawgi_srt back onto both local state
  // and the Analysis record — without touching commentary, metrics, or verdict,
  // and without spending an LLM call.
  const [recomputingTiming, setRecomputingTiming] = useState(false);
  const handleRecomputeTiming = async () => {
    if (!roastData) return;
    const analysisId = sessionStorage.getItem('currentAnalysisId');
    const intent = declaredIntent || roastData.declared_intent || {};
    const lyrics = roastData.lyrics || intent.lyrics || '';
    if (!lyrics.trim()) { setError('Cannot recompute timing: no lyrics on this record'); return; }

    setRecomputingTiming(true);
    try {
      const crossCheck = roastData?.metrics?.bpm_cross_check || roastData?.spectral_analysis?.bpm_cross_check || null;
      let predBpm = 0, bpmSource = null;
      if (intent?.bpm != null && Number(intent.bpm) > 0) {
        predBpm = Number(intent.bpm);
        bpmSource = crossCheck?.source === 'artist_confirmed' ? 'artist_confirmed' : 'declared';
      } else if (crossCheck?.primaryBpm != null) {
        predBpm = crossCheck.primaryBpm;
        bpmSource = crossCheck.source;
      } else if (roastData?.metrics?.detected_bpm) {
        predBpm = roastData.metrics.detected_bpm;
        bpmSource = 'llm_guess';
      }

      const deliveryPrediction = buildDeliveryPrediction({
        lyrics,
        bpm: predBpm || 0,
        bpmSource,
        crossCheck,
        arrangementStructure: intent?.arrangement_structure,
        trackName: roastData.track_name || intent.track_name,
        anchors: Array.isArray(intent?.delivery_anchors) ? intent.delivery_anchors : undefined,
        sectionBoundaries: Array.isArray(intent?.section_boundaries) ? intent.section_boundaries : undefined,
      });

      let dawgi_srt = '';
      if (deliveryPrediction) {
        try { dawgi_srt = toSRT(buildCaptions(deliveryPrediction)); }
        catch (e) { console.warn('[handleRecomputeTiming] dawgi_srt render failed:', e?.message || e); }
      }

      const densityProfile = /rap|hip.?hop|trap/i.test(intent?.genre || '') ? 'rap' : 'standard';
      let timingAudit = null;
      try {
        timingAudit = buildTimingAudit({
          intent,
          deliveryPrediction,
          spectralAnalysis: roastData?.spectral_analysis || null,
          bpm: predBpm || 0,
          densityProfile,
        });
      } catch (e) { console.warn('[handleRecomputeTiming] timing audit build failed:', e?.message || e); }

      setRoastData(prev => prev ? { ...prev, delivery_prediction: deliveryPrediction, timing_audit: timingAudit, dawgi_srt } : prev);

      if (analysisId) {
        try {
          await base44.entities.Analysis.update(analysisId, { delivery_prediction: deliveryPrediction, timing_audit: timingAudit, dawgi_srt });
        } catch (e) { console.error('[handleRecomputeTiming] Failed to persist recomputed timing:', e?.message || e); }
      }
    } catch (e) {
      setError(`Recompute timing failed: ${e.message}`);
    } finally {
      setRecomputingTiming(false);
    }
  };

  // Freeze the current render as the canonical reference standard for this intent.
  // Versioned snapshot: retires prior is_current intents for this track, creates a
  // new DeclaredIntent record with the render's actual data (style_spec, texture_tags,
  // lyrics, lock_map) so buildIntentContext() reads it on future renders.
  const handleCanonicalLock = async () => {
    if (!roastData) return;
    const analysisId = sessionStorage.getItem('currentAnalysisId');
    const trackName = roastData.track_name || roastData.declared_intent?.track_name;
    if (!trackName) { setError('Cannot canonical-lock: no track name on current render'); return; }

    setCanonicalLocking(true);
    try {
      const di = roastData.declared_intent || {};
      // Source from the render's declared_intent snapshot, overriding with the
      // render's actual lyrics and lock_map (may have been refined during spectral
      // analysis). For style_spec: prefer the declared value, fall back to
      // remix_prompt (the generated prompt the user likely pasted into Suno) —
      // closes the empty-style_spec gap identified this session.
      const snapshot = {
        ...di,
        track_name: trackName,
        style_spec: di.style_spec || roastData.remix_prompt || '',
        suno_link: roastData.track_url || roastData.spectral_analysis?.suno_link || di.suno_link || null,
        texture_tags: Array.isArray(di.texture_tags) ? di.texture_tags : (di.texture_tags ? String(di.texture_tags).split(',').map(s => s.trim()).filter(Boolean) : []),
        vocal_style: Array.isArray(di.vocal_style) ? di.vocal_style : (di.vocal_style ? String(di.vocal_style).split(',').map(s => s.trim()).filter(Boolean) : []),
        lyrics: roastData.lyrics || di.lyrics || '',
        lock_map: roastData.lock_map || di.lock_map || [],
        is_current: true,
        is_draft: false,
      };

      // MIGRATE-AT-WRITE: fetch the prior is_current record's sanctions and merge
      // them into the new snapshot before retiring. Without this, every canonical
      // lock spawns a sanction-less is_current record and the N-copies problem
      // recurs — the artist's rulings are stranded on retired records forever.
      // The read-time union in refreshSanctionsFromDB is a safety net; this is
      // the durable fix.
      try {
        const priorCurrent = await base44.entities.DeclaredIntent.filter(
          { track_name: trackName, is_current: true }, '-updated_date', 1
        );
        const priorRec = priorCurrent?.[0];
        if (priorRec && Array.isArray(priorRec.sanctioned_collisions) && priorRec.sanctioned_collisions.length > 0) {
          // Dedup by collision_type + element + zone — preserves provenance on
          // each migrated entry (ruled_by, ruled_at, ruled_on_render, rationale).
          const seen = new Set();
          const merged = [];
          for (const s of [...snapshot.sanctioned_collisions || [], ...priorRec.sanctioned_collisions]) {
            const sig = `${s.collision_type}|${s.element || ''}|${s.zone || ''}`;
            if (!seen.has(sig)) { seen.add(sig); merged.push(s); }
          }
          snapshot.sanctioned_collisions = merged;
          snapshot.status = snapshot.status || priorRec.status || null;
          snapshot.audit_summary = (snapshot.audit_summary || priorRec.audit_summary || null);
          console.log(`[handleCanonicalLock] Migrated ${priorRec.sanctioned_collisions.length} sanctions from prior record ${priorRec.id}`);
        }
      } catch (migrateErr) {
        console.error('[handleCanonicalLock] Sanction migration failed (non-blocking):', migrateErr.message);
      }

      // Version: retire existing current intents for this track (preserves history)
      await base44.entities.DeclaredIntent.updateMany(
        { track_name: trackName, is_current: true },
        { $set: { is_current: false } }
      );

      // Persist the canonical snapshot
      await base44.entities.DeclaredIntent.create(snapshot);

      // Mark this render as a KEEPER on the Analysis record — the anchor for
      // renders_since_last_keeper (the shift-model drift metric that replaces
      // chain_depth > 2). Canonical lock IS the act of keeping.
      if (analysisId) {
        try {
          await base44.entities.Analysis.update(analysisId, { is_keeper: true });
        } catch (_) { /* non-blocking */ }
      }

      // Update local state + roastData so NEW RENDER — SAME INTENT picks up the
      // canonical version instead of reverting to the pre-lock snapshot.
      setDeclaredIntent(snapshot);
      setRoastData(prev => prev ? { ...prev, declared_intent: snapshot } : prev);

      setCanonicalLocked(true);
      if (analysisId) sessionStorage.setItem('canonicalAnalysisId', analysisId);
    } catch (err) {
      setError(`Canonical lock failed: ${err.message}`);
    } finally {
      setCanonicalLocking(false);
    }
  };

  // Merge auto-pulled spectral data (from Drive Spectral/ folder) into the roast.
  const handleSpectralMerged = (spectralData) => {
    setRoastData(prev => prev ? { ...prev, spectral_analysis: spectralData, has_spectral_data: true } : prev);
  };

  // BpmConfirmBar confirmation — the propose-never-auto-write boundary. The
  // measured tempo (Essentia + kick cross-check) is a PROPOSAL; tapping a
  // candidate writes declaredIntent.bpm + bpm_skipped:false and persists to the
  // DB record so future roasts score against the artist-confirmed tempo. Never
  // auto-fires — same boundary as proposed_range on hz_range.
  const handleConfirmBpm = (bpm) => {
    const confirmed = Math.round(bpm);
    if (!confirmed || confirmed < 30 || confirmed > 300) return;
    setDeclaredIntent(prev => ({ ...(prev || {}), bpm: confirmed, bpm_skipped: false }));
    // Mark the cross-check provenance 'artist_confirmed' so the record shows the
    // artist ruled on the tempo (same provenance discipline as range_status).
    setRoastData(prev => {
      if (!prev) return prev;
      const cc = prev.metrics?.bpm_cross_check;
      return {
        ...prev,
        declared_intent: { ...(prev.declared_intent || {}), bpm: confirmed, bpm_skipped: false },
        metrics: cc ? { ...prev.metrics, bpm_cross_check: { ...cc, source: 'artist_confirmed' } } : prev.metrics,
      };
    });
    const intentId = declaredIntent?._intent_id || sessionStorage.getItem('currentIntentId');
    if (intentId) {
      base44.entities.DeclaredIntent.update(intentId, { bpm: confirmed, bpm_skipped: false }).catch(err =>
        console.warn('[bpm-confirm] DB persist failed:', err.message)
      );
    }
  };

  // Lyrics → DeclaredIntent sync (2026-08-30). Previously VAULT LYRICS only ever
  // called setRoastData, which persists to Analysis.lyrics on the next Analysis
  // save — it never touched DeclaredIntent.lyrics, the actual source of truth
  // read by future roasts and Suno prompt generation. That meant every lyric
  // edit made mid-roast silently diverged from the intent file, discoverable
  // only by manually diffing the two. Same propose→persist immediacy as
  // handleConfirmBpm (DeclaredIntent is updated directly — lyrics vaulted
  // mid-roast are treated as confirmed, matching how BPM confirmation already
  // works elsewhere in this file), but paired with an append-only
  // lyrics_version_history snapshot (mirrors anchor_history) so a version-label
  // bump (e.g. 1.0 → 1.4) can no longer silently erase the intermediate lyric
  // states the way it did before this field existed.
  const handleLyricsVaulted = (lyrics) => {
    setRoastData(prev => prev ? { ...prev, lyrics } : prev);
    const intentId = declaredIntent?._intent_id || sessionStorage.getItem('currentIntentId');
    if (!intentId) return;
    const nowIso = new Date().toISOString();
    base44.entities.DeclaredIntent.filter({ id: intentId }).then(recs => {
      const rec = recs?.[0];
      if (!rec) return;
      if (rec.lyrics === lyrics) return; // no change, nothing to snapshot
      const priorHistory = Array.isArray(rec.lyrics_version_history) ? rec.lyrics_version_history : [];
      const snapshot = {
        lyrics: rec.lyrics || '',
        version_label: rec.version || null,
        changed_at: nowIso,
        source: 'roast_vault_lyrics',
      };
      return base44.entities.DeclaredIntent.update(intentId, {
        lyrics,
        lyrics_version_history: [...priorHistory, snapshot],
      });
    }).catch(err => console.warn('[lyrics-sync] DeclaredIntent persist failed:', err.message));
  };

  // ETP-v1.0 prompt persistence — when the RemixPrompt panel generates a new
  // prompt, flow it into roastData (so ExportButton includes it) AND persist
  // to the DB so it survives outside the live session. Without this, the rich
  // ETP prompt only lives in the component's local state and is lost on export.
  const handleEtpPromptUpdate = (updates) => {
    setRoastData(prev => prev ? { ...prev, ...updates } : prev);
    const analysisId = sessionStorage.getItem('currentAnalysisId');
    if (analysisId) {
      base44.entities.Analysis.update(analysisId, updates).catch(err =>
        console.error('[etp_prompt] DB persist failed:', err)
      );
    }
  };

  // CollisionVerdicts explanation: the live `collisionCommentary` state is only
  // set during the roasterAnalysis call and is null on reload/resume — so a
  // resumed track shows the DAWgI Timeline's 73 collisions but no verdict cards.
  // The verdict data is ALSO persisted on roastData.spectral_analysis (as
  // collision_verdicts / skipped_clusters / overall_assessment / enforcement_log
  // — note the key-name difference vs the live envelope), so fall back to that.
  // DUPLICATE_PEAK_GUARD: shared_peak_warning lives per-element on
  // spectral_analysis.elements (persisted by roasterAnalysis). Surface it here
  // so "is this a leak or legitimate overlap" is read off the card, not
  // reconstructed by hand. Derived from roastData so it works on reload too.
  const sharedPeakWarnings = (roastData?.spectral_analysis?.elements || [])
    .filter(e => e?.shared_peak_warning)
    .map(e => ({ element: e.element, ...e.shared_peak_warning }));
  const collisionCommentaryForView = (() => {
    const base = collisionCommentary || (roastData?.spectral_analysis?.collision_verdicts ? {
      cluster_verdicts: roastData.spectral_analysis.collision_verdicts,
      skipped_clusters: roastData.spectral_analysis.skipped_clusters || [],
      overall_assessment: roastData.spectral_analysis.overall_assessment || '',
      enforcement_log: roastData.spectral_analysis.enforcement_log || null,
    } : null);
    if (!base && sharedPeakWarnings.length === 0) return null;
    return { ...(base || {}), shared_peak_warnings: sharedPeakWarnings };
  })();

  // Live closed-captioning — the lyric line whose predicted window contains the
  // playhead, synced to the AudioPlayer during the roast listen. Prefers the
  // persisted delivery_prediction (the prediction the roast scored against, kept
  // fresh by RECOMPUTE TIMING / re-roast); falls back to building live from the
  // intent's delivery_anchors so freshly-set Vocal DAWgI anchors show captions
  // even before a re-roast. CaptionBar renders null when there are no cues.
  const captions = useMemo(() => {
    // includeEstimated:true so the live eyeball tool surfaces bar-math-only lines
    // (dimmed via CaptionBar's estimated style) instead of rendering nothing when
    // no Vocal DAWgI anchors are set yet — the SRT export still excludes them.
    const persisted = roastData?.delivery_prediction;
    if (persisted && Array.isArray(persisted.lines) && persisted.lines.length > 0) {
      return buildCaptions(persisted, { includeEstimated: true });
    }
    const lyrics = declaredIntent?.lyrics || declaredIntent?._lyrics || roastData?.lyrics || '';
    if (!lyrics.trim()) return buildCaptions(null);
    const bpm = Number(declaredIntent?.bpm ?? roastData?.metrics?.detected_bpm ?? roastData?.bpm) || 0;
    let pred = null;
    try {
      pred = buildDeliveryPrediction({
        lyrics,
        bpm,
        arrangementStructure: declaredIntent?.arrangement_structure,
        trackName: roastData?.track_name || declaredIntent?.track_name,
        anchors: Array.isArray(declaredIntent?.delivery_anchors) ? declaredIntent.delivery_anchors : undefined,
        sectionBoundaries: Array.isArray(declaredIntent?.section_boundaries) ? declaredIntent.section_boundaries : undefined,
      });
    } catch (_) { pred = null; }
    return buildCaptions(pred, { includeEstimated: true });
  }, [roastData?.delivery_prediction, roastData?.lyrics, roastData?.track_name, roastData?.bpm, roastData?.metrics?.detected_bpm, declaredIntent]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white overflow-x-hidden">
      <div className="fixed inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: `linear-gradient(rgba(0,255,0,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,0,0.1) 1px, transparent 1px)`, backgroundSize: '50px 50px' }} />
      <div className="relative z-10 container mx-auto px-4 py-6 md:py-10 max-w-5xl">
        <div className="text-center mb-8 pt-4 md:pt-8">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <img src="https://media.base44.com/images/public/6982f546fc359e9b5f79911f/e49c6196a_IMG_3409.jpeg" alt="ROAST-I" className="w-40 md:w-56 mx-auto rounded-lg" />
            <p className="text-[#00ff00]/60 font-mono text-xs md:text-sm mt-2 tracking-widest">DECLARE → ANALYZE → ACT</p>
            <p className="text-white/50 font-mono text-xs md:text-sm mt-4 max-w-lg mx-auto leading-relaxed">
              Upload your track. Get a brutally honest, DSP-measured roast scored against your declared intent — not vibes, not guesses.
            </p>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.4 }} className="mt-6">
            <button
              onClick={() => { setStage('analyze'); document.getElementById('roast-entry')?.scrollIntoView({ behavior: 'smooth' }); }}
              className="px-8 py-3 bg-[#00ff00] text-black font-mono font-bold text-sm md:text-base rounded-lg hover:bg-white transition-colors"
            >
              ▶ ENTER THE ROAST
            </button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.4 }}
            className="mt-3"
          >
            <DownloadManualButton />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.4 }}
            className="mt-6 inline-block"
          >
            <a
              href="https://growthpainz.gumroad.com/l/sznxwe"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 px-5 py-2.5 border border-[#00ff00]/30 rounded-lg hover:border-[#00ff00] transition-colors group"
            >
              <span className="text-[#ff0040] animate-pulse text-[8px]">●</span>
              <span className="font-mono text-xs text-white/70 group-hover:text-white transition-colors">
                Founders Club · <span className="text-[#00ff00] font-bold">$20</span> · 5 spots left
              </span>
            </a>
          </motion.div>
        </div>

        <div id="roast-entry">
          <StageStepper stage={stage} setStage={setStage} intentLocked={intentLocked} hasRoast={!!roastData} />
        </div>

        {intentLocked && stage !== 'declare' && (
          <div className="flex items-center justify-between px-4 py-2 mb-4 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded font-mono text-xs">
            <span className="text-[#00ff00]">✓ INTENT LOCKED — {declaredIntent?.track_name} · {declaredIntent?.genre} · {declaredIntent?.bpm || '?'} BPM · LOCK MAP: {Array.isArray(declaredIntent?.lock_map) ? declaredIntent.lock_map.length : 0} elements [custom]</span>
            <button onClick={openEditWizard} className="text-[#00ff00]/40 hover:text-[#00ff00] ml-4">[EDIT]</button>
          </div>
        )}

        {intentLocked && lockMapWarning && stage !== 'declare' && (
          <div className="flex items-center gap-2 px-4 py-2 mb-4 bg-yellow-500/10 border border-yellow-500/40 rounded font-mono text-xs text-yellow-300">
            <span>⚠ {lockMapWarning} — spectral anchor will default to bass only. Edit the Lock Map for full coverage.</span>
            <button onClick={() => setLockMapWarning(null)} className="text-yellow-300/50 hover:text-yellow-300 ml-auto">×</button>
          </div>
        )}

        <AnimatePresence mode="wait">
        {stage === 'declare' && !isLoading && (!roastData || !intentLocked) && (
          <motion.div key="declare" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}>
            {declareMode === 'gate' && (
              <DeclareEntryGate
                onWizard={() => setDeclareMode('wizard')}
                onWash={() => setDeclareMode('wash')}
              />
            )}
            {declareMode === 'wizard' && (
              <DeclareWizard onSubmit={handleIntentSubmit} initialIntent={declaredIntent || undefined} skipToReview={wizardSkipToReview} />
            )}
            {declareMode === 'wash' && (
              <TheWash onWashComplete={handleWashComplete} onBack={() => setDeclareMode('gate')} />
            )}
          </motion.div>
        )}

        {stage === 'analyze' && (
          <motion.div key="analyze" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="space-y-4">
            {freshScanMsg && (
              <div className="flex items-start gap-2 px-4 py-2 bg-amber-500/10 border border-amber-500/40 rounded font-mono text-xs text-amber-300">
                <span className="flex-1">{freshScanMsg}</span>
                <button onClick={() => setFreshScanMsg(null)} className="text-amber-300/50 hover:text-amber-300">×</button>
              </div>
            )}
            {/* HARD GATE — a locked custom intent is a hard precondition to scan.
                No intent = no scan inputs, just the IntentGate + a blocking banner.
                The 7-zone fallback is disabled; the Roaster never runs without it. */}
            {!roastData && !isLoading && !intentLocked && (
              <div className="space-y-4">
                <div className="flex items-start gap-2 px-4 py-3 bg-red-500/10 border border-red-500/50 rounded font-mono text-xs text-red-400">
                  <span className="flex-1">⛔ INTENT REQUIRED — a locked custom intent is a hard precondition to scan. The 7-zone fallback is disabled. Declare or load an intent to continue.</span>
                </div>
                <IntentGate
                  intent={declaredIntent}
                  trackName={declaredIntent?.track_name}
                  onLoad={handleLoadPriorIntent}
                  onFresh={() => { setStage('declare'); setDeclareMode('wizard'); }}
                />
              </div>
            )}
            {!roastData && !isLoading && intentLocked && (
              <div className="space-y-4">
                {intentLocked && <StaleAnchorsBanner declaredIntent={declaredIntent} />}
                {intentLocked && (
                  <RemixIntakePanel declaredIntent={declaredIntent} onRemixConfigured={async (cfg) => {
                    setRemixConfig(cfg);
                    setIsRemix(true);
                    if (cfg.parentAnalysisId) {
                      try {
                        const parent = await base44.entities.Analysis.get(cfg.parentAnalysisId);
                        setOriginalData(parent);
                      } catch (e) {
                        console.error('[onRemixConfigured] Failed to fetch parent analysis:', e);
                        setOriginalData(null);
                      }
                    } else {
                      setOriginalData(null);
                    }
                  }} onClear={()=>{setRemixConfig(null); setIsRemix(false);}} />
                )}
                {intentLocked && <AutoPullSunoBanner trackName={declaredIntent?.track_name} declaredIntent={declaredIntent} onPull={gateSunoRoast} />}
                <SunoLinkInput onSunoTrack={gateSunoRoast} prefillLink={declaredIntent?.suno_link} />
                {intentLocked && <SunoPromptGenerator declaredIntent={declaredIntent} />}
                {isUploading && (
                  <div className="flex items-center gap-3 px-4 py-3 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded">
                    <div className="w-4 h-4 border-2 border-[#00ff00]/30 border-t-[#00ff00] rounded-full animate-spin shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[#00ff00] font-mono text-xs font-bold">UPLOADING FILE…</p>
                      <p className="text-[#00ff00]/60 font-mono text-[11px] truncate">{uploadFileName || 'audio'} · sending to storage</p>
                    </div>
                  </div>
                )}
                <UploadZone onUpload={gateUploadRoast} isLoading={isLoading || isUploading} />
                <RecentUploadsList onSelect={(url, name) => gateSunoRoast({ audioUrl: url, trackName: stripAudioExt(name) })} />
                {specnoData ? (
                  <div className="flex items-center gap-2 px-3 py-2 bg-emerald-500/10 border border-emerald-500/30 rounded">
                    <span className="text-emerald-300 text-xs font-mono font-bold">SPECNO LOADED</span>
                    <span className="text-white/50 text-xs font-mono truncate flex-1">
                      {specnoData.track_id} · {specnoData.elements?.length || 0} elements · peaks override local DSP
                    </span>
                    <button onClick={() => setSpecnoData(null)} className="text-white/30 hover:text-white/60 text-xs font-mono px-2 py-1 border border-white/10 rounded">REPLACE</button>
                  </div>
                ) : (
                  <SpectralIngestInput onIngest={(data) => setSpecnoData(data)} />
                )}
                <LyricsInput onSubmit={setPendingLyrics} isLoading={isLoading} />
                {pendingLyrics && <div className="px-3 py-2 bg-[#00ff00]/10 border border-[#00ff00]/30 rounded font-mono text-xs text-[#00ff00]/70">✓ Lyrics ready for analysis</div>}
              </div>
            )}
            {isLoading && <LoadingState />}
            {roastData && !isLoading && (
              <div className="space-y-4">
                <AnalyzeTabBar tab={analyzeTab} setTab={setAnalyzeTab} />
                {reRoastReady && roastData?.spectral_analysis?.elements?.length > 0 && !isLoading && (
                  <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#00ff00]/10 border border-[#00ff00]/50 rounded">
                    <div className="min-w-0">
                      <p className="text-[#00ff00] font-mono text-sm font-bold">✓ NEW SPECTRAL DATA LOADED</p>
                      <p className="text-[#00ff00]/60 font-mono text-xs">
                        {roastData.spectral_analysis.elements.length} elements · source {roastData.spectral_analysis.source || 'attached'} · Roast again to regenerate against measured peaks.
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={openEditWizard}
                        className="px-3 py-2 border border-[#00ff00]/50 text-[#00ff00] font-mono text-xs font-bold rounded hover:bg-[#00ff00]/10 transition-all"
                      >
                        EDIT INTENT
                      </button>
                      <button
                        onClick={() => { setReRoastReady(false); handleReanalyzeWithSpectral(); }}
                        className="px-4 py-2 bg-[#00ff00] text-black font-mono text-xs font-bold rounded hover:bg-white transition-all"
                      >
                        ROAST AGAIN
                      </button>
                    </div>
                  </div>
                )}
                {!audioLoadFailed && (proxyAudioUrl || uploadedFile?.url || roastData?.track_url || roastData?.spectral_analysis?.suno_link) && <AudioPlayer fileUrl={proxyAudioUrl || uploadedFile?.url || roastData?.track_url || roastData?.spectral_analysis?.suno_link} fileName={uploadedFile?.name || roastData?.track_name} onTimeUpdate={setCurrentTime} onSeekReady={(fn)=>setSeekFunction(()=>fn)} />}
                {roastData?.metrics?.bpm_cross_check && roastData.metrics.bpm_cross_check.status !== 'none' && (
                  <BpmConfirmBar crossCheck={roastData.metrics.bpm_cross_check} declaredBpm={declaredIntent?.bpm ?? roastData?.declared_intent?.bpm ?? null} onConfirm={handleConfirmBpm} />
                )}
                {analyzeTab === 'roast' && (
                  <div className="space-y-4">
                    <CaptionBar captions={captions} playhead={currentTime} />
                    {roastData?.spectral_analysis?.elements?.length > 0 && (
                      <>
                        <LiveDawgiTimeline spectralAnalysis={roastData.spectral_analysis} currentTime={currentTime} onSeek={seekFunction} />
                        <SpecNoCollisionReport collisionReport={roastData?.spectral_analysis?.collision_report} />
                        <VocalDawgiGraph
                          autoSampleResults={roastData.spectral_analysis.elements}
                          duration={Math.max(...roastData.spectral_analysis.elements.map(e => (e.time_series || []).length), 0) * 0.25}
                          playhead={currentTime}
                          onSeek={seekFunction}
                          intentMeta={{
                            id: declaredIntent?._intent_id || roastData?.declared_intent?.id || sessionStorage.getItem('currentIntentId') || null,
                            track_name: roastData?.track_name,
                            lyrics: declaredIntent?._lyrics || declaredIntent?.lyrics || roastData?.lyrics || roastData?.declared_intent?.lyrics || '',
                            line_ids: declaredIntent?.line_ids || [],
                            bpm: declaredIntent?.bpm ?? roastData?.declared_intent?.bpm ?? roastData?.metrics?.detected_bpm ?? roastData?.bpm ?? null,
                            arrangement_structure: declaredIntent?.arrangement_structure || roastData?.declared_intent?.arrangement_structure || [],
                            delivery_anchors: declaredIntent?.delivery_anchors || roastData?.declared_intent?.delivery_anchors || [],
                          }}
                        />
                      </>
                    )}
                    <SpectralBadge analysisData={roastData} size="sm" />
                    <RoastDisplay data={roastData} currentTime={currentTime} />
                    <DawgiSrtPanel srt={roastData?.dawgi_srt} trackName={roastData?.track_name} />
                    {collisionError && (
                      <div className="flex items-start gap-2 px-3 py-2 bg-red-500/10 border border-red-500/40 rounded font-mono text-xs text-red-400">
                        <span className="flex-1">⚠ {collisionError}</span>
                        <button onClick={() => setCollisionError(null)} className="text-red-400/50 hover:text-red-400">×</button>
                      </div>
                    )}
                    <CollisionVerdicts commentary={collisionCommentaryForView} />
                    <AnnotatedListenPanel commentary={roastData?.commentary||[]} currentTime={Math.floor(currentTime)} onSeek={seekFunction} onCatalystCapture={async (capture) => { try { await base44.entities.PendingRuling.create({ analysis_id: sessionStorage.getItem('currentAnalysisId'), track_name: roastData?.track_name, flag_ref: capture.flag_ref, artist_text: capture.artist_text, captured_at: capture.captured_at, render_id: roastData?.spectral_analysis?.suno_link || roastData?.id, status: 'pending', origin: 'catalyst' }); } catch (err) { console.error('[catalyst] capture failed:', err); } }} />
                    <PendingRulingCard analysisData={roastData} onSanctionApplied={() => setRoastData(prev => prev ? { ...prev } : prev)} />
                    <ShareButtons trackName={roastData?.track_name} verdict={roastData?.verdict} analysisId={sessionStorage.getItem('currentAnalysisId')} />
                    <ConvergenceBanner roastData={roastData} />
                    <MasterGatePanel
                      analysisId={sessionStorage.getItem('currentAnalysisId')}
                      analysisData={roastData}
                      declaredIntent={declaredIntent || roastData?.declared_intent}
                      onSeek={seekFunction}
                      onUpdate={(mg, mgHistory) => setRoastData(prev => prev ? { ...prev, master_gate: mg, ...(mgHistory ? { master_gate_history: mgHistory } : {}) } : prev)}
                    />
                    {originalData && roastData && (
                      <ComparisonView original={originalData} remix={roastData} />
                    )}
                    {revisionComparison && (
                      <RevisionComparisonTable comparison={revisionComparison} autoCheckBoxes={autoAuditChecks} />
                    )}
                    {sideEffectReport && (
                      <SideEffectReport report={sideEffectReport} />
                    )}
                    <SuggestionEngine commentary={roastData?.commentary||[]} spectralAnalysis={roastData?.spectral_analysis} metrics={roastData?.metrics} declaredIntent={roastData?.declared_intent} activeArchDna={activeArchDna} onLyricsChanged={(lyrics) => setRoastData(prev => ({ ...prev, lyrics }))} />
                    {pendingGaps > 0 && (
                      <div className="space-y-2">
                        <button onClick={() => setShowAgtlPanel(v => !v)} className="w-full flex items-center justify-between px-3 py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded font-mono text-xs text-[#00ff00]">
                          <span>AGTL — {pendingGaps} gap{pendingGaps === 1 ? '' : 's'} pending review</span>
                          <span className="text-[#00ff00]/60">{showAgtlPanel ? 'hide' : 'show'}</span>
                        </button>
                        {showAgtlPanel && (
                          <AGTLTestQueuePanel currentAnalysisId={sessionStorage.getItem('currentAnalysisId')} declaredIntent={declaredIntent || roastData?.declared_intent} metrics={roastData?.metrics} commentary={roastData?.commentary} onGapsDetected={refreshPendingGaps} />
                        )}
                      </div>
                    )}
                  </div>
                )}
                {analyzeTab === 'metrics' && (
                  <div className="space-y-4">
                    <MetricsGrid metrics={roastData?.metrics} declaredIntent={roastData?.declared_intent} />
                    <BeatTimelineView lyrics={roastData?.lyrics||''} bpm={roastData?.metrics?.declared_bpm||roastData?.declared_intent?.bpm||roastData?.metrics?.detected_bpm||0} densityProfile={roastData?.declared_intent?.genre?.toLowerCase().includes('rap')?'rap':'standard'} />
                  </div>
                )}
                {analyzeTab === 'delta' && (
                  <DeltaTab roastData={roastData} />
                )}
                {analyzeTab === 'spectral' && (
                  <div className="space-y-4">
                    <button onClick={handleRecomputeTiming} disabled={recomputingTiming}
                      className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 font-mono text-xs rounded hover:bg-cyan-500/20 transition-all disabled:opacity-40"
                      title="Rebuilds delivery_prediction, timing_audit and dawgi_srt from your saved Vocal DAWgI anchors — free, instant, no LLM call. Does not update commentary, metrics, or verdict; run a full roast for that.">
                      {recomputingTiming ? 'RECOMPUTING…' : '↻ RECOMPUTE TIMING FROM SAVED ANCHORS'}
                    </button>
                    <SpectralBadge analysisData={roastData} size="md" />
                    <SpectralBarGraph spectral={roastData?.spectral_analysis} />
                    <SpectralChecklist spectral={roastData?.spectral_analysis} />
                    <PendingRulingCard analysisData={roastData} onSanctionApplied={() => setRoastData(prev => prev ? { ...prev } : prev)} />
                    <CollisionSanctionPanel analysisData={roastData} onSanctionApplied={() => setRoastData(prev => prev ? { ...prev } : prev)} />
                    <IntensityHeatmap lyrics={roastData?.lyrics||''} bpm={roastData?.metrics?.declared_bpm||roastData?.declared_intent?.bpm||roastData?.metrics?.detected_bpm||0} densityProfile={roastData?.declared_intent?.genre?.toLowerCase().includes('rap')?'rap':'standard'} realLines={roastData?.timing_audit?.lines || null} initialIntentionalLines={roastData?.heatmap_intentional_lines || []} onIntentionalChange={(lines) => { setRoastData(prev => prev ? { ...prev, heatmap_intentional_lines: lines } : prev); const analysisId = sessionStorage.getItem('currentAnalysisId'); if (analysisId) { base44.entities.Analysis.update(analysisId, { heatmap_intentional_lines: lines }).catch(err => console.error('[IntensityHeatmap] Failed to persist intentional marks:', err.message)); } }} />
                  </div>
                )}
                {analyzeTab === 'phonetics' && (
                  <PhoneticsTab
                    lyrics={roastData?.lyrics || roastData?._lyrics || ''}
                    bpm={roastData?.metrics?.declared_bpm||roastData?.declared_intent?.bpm||roastData?.metrics?.detected_bpm||90}
                  />
                )}
                {analyzeTab === 'lyrics' && (
                  <LyricsTab
                    roastData={roastData}
                    suggestions={suggestions}
                    onLyricsSaved={handleLyricsVaulted}
                  />
                )}
                <button onClick={()=>setStage('act')} className="w-full py-3 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00] font-mono text-sm rounded hover:bg-[#00ff00]/30 transition-all">PROCEED TO ACT →</button>
              </div>
            )}
          </motion.div>
        )}

        {stage === 'act' && roastData && !isLoading && (
          <motion.div key="act" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} className="space-y-4">
            {roastData?.remix_prompt && !originalData && (
              <RemixPrompt key={roastData.id || roastData.track_name} prompt={roastData.remix_prompt} analysisData={roastData} onArchChange={(arch)=>setActiveArchDna(arch?.dna||null)} onPromptUpdate={(p) => handleEtpPromptUpdate({ etp_remix_prompt: p })} onExcludeUpdate={(e) => handleEtpPromptUpdate({ etp_remix_exclude: e })} />
            )}
            {originalData && roastData && (
              <ComparisonView original={originalData} remix={roastData} />
            )}
            {revisionComparison && (
              <RevisionComparisonTable comparison={revisionComparison} autoCheckBoxes={autoAuditChecks} />
            )}
            {sideEffectReport && (
              <SideEffectReport report={sideEffectReport} />
            )}
            <DriveSyncPanel roastData={roastData} onSpectralMerged={handleSpectralMerged} />
            {canonicalLocked && (
              <div className="px-4 py-2 bg-cyan-500/10 border border-cyan-500/40 rounded font-mono text-xs text-cyan-400">
                🔒 CANONICAL LOCK ENGAGED — intent snapshot persisted to DB (style_spec, texture_tags, lyrics, lock_map). Prior versions archived. This render is now the reference standard for future scans.
              </div>
            )}
            <button onClick={openEditWizard} className="w-full py-3 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/30 transition-all">[ EDIT INTENT — modify + import SRT ]</button>
            <SheetsExportButton analysisId={sessionStorage.getItem('currentAnalysisId')} roastData={roastData} />
            <DriveExportButton analysisId={sessionStorage.getItem('currentAnalysisId')} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button onClick={handleNewRender} className="py-3 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/30 transition-all">[ NEW RENDER — SAME INTENT ]</button>
              <button onClick={handleCanonicalLock} disabled={canonicalLocking} className="py-3 bg-cyan-500/20 border border-cyan-500/50 text-cyan-400 font-mono text-xs rounded hover:bg-cyan-500/30 transition-all disabled:opacity-50 disabled:cursor-wait">{canonicalLocking ? '[ LOCKING... ]' : '[ CANONICAL LOCK ]'}</button>
              <ExportButton data={roastData} filename={`${roastData.track_name}_analysis.json`} label="EXPORT JSON" />
            </div>
            {roastData?.id && <RoastFeedbackForm analysisId={roastData.id} trackName={roastData.track_name} />}
            <button onClick={()=>setStage('analyze')} className="w-full py-2 bg-transparent border border-[#00ff00]/30 text-[#00ff00]/60 font-mono text-xs rounded hover:bg-[#00ff00]/10 transition-all">← BACK TO ANALYZE</button>
          </motion.div>
        )}
        </AnimatePresence>

        <AnimatePresence>
          {error && (
            <motion.div initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-20}}>
              <CRTEffect className="rounded-lg overflow-hidden">
                <div className="bg-black border-2 border-red-500/50 rounded-lg p-6 text-center">
                  <p className="text-red-500 font-mono">⚠ ERROR: {error}</p>
                  <button onClick={handleReset} className="mt-4 px-6 py-2 text-red-500 border border-red-500/50 rounded font-mono text-sm hover:bg-red-500/10 transition-all">[ TRY AGAIN ]</button>
                </div>
              </CRTEffect>
            </motion.div>
          )}
        </AnimatePresence>

        <p className="mt-10 text-center text-[#00ff00]/30 font-mono text-[10px]">[ NO FEELINGS WERE SPARED IN THE MAKING OF THIS ROAST ]</p>
      </div>

      {spectralScanning && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-[#0a0a0a] border border-[#00ff00]/40 rounded-lg p-6 text-center">
            <div className="w-8 h-8 mx-auto mb-3 border-2 border-[#00ff00]/30 border-t-[#00ff00] rounded-full animate-spin" />
            <h3 className="font-mono text-sm font-bold text-[#00ff00] mb-1">LOCAL DSP SCAN</h3>
            <p className="font-mono text-xs text-white/60">{spectralScanning.trackName}</p>
            <p className="font-mono text-xs text-[#00ff00]/70 mt-2">{spectralScanning.status}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function StageStepper({ stage, setStage, intentLocked, hasRoast }) {
  const steps = [
    { key: 'declare', label: 'DECLARE', n: 1, enabled: true },
    { key: 'analyze', label: 'ANALYZE', n: 2, enabled: true },
    { key: 'act', label: 'ACT', n: 3, enabled: hasRoast },
  ];
  return (
    <div className="flex items-center justify-center gap-2 mb-6 flex-wrap">
      {steps.map((s, i) => (
        <div key={s.key} className="flex items-center gap-2">
          <button disabled={!s.enabled} onClick={() => s.enabled && setStage(s.key)} className={`px-3 py-1.5 rounded font-mono text-xs border transition-all ${stage === s.key ? 'bg-[#00ff00]/20 border-[#00ff00] text-[#00ff00]' : s.enabled ? 'border-[#00ff00]/30 text-[#00ff00]/60 hover:bg-[#00ff00]/10' : 'border-white/10 text-white/20 cursor-not-allowed'}`}>{s.n}. {s.label}</button>
          {i < steps.length - 1 && <span className="text-[#00ff00]/30 font-mono">→</span>}
        </div>
      ))}
    </div>
  );
}

function AnalyzeTabBar({ tab, setTab }) {
  const tabs = ['ROAST','METRICS','DELTA','SPECTRAL','PHONETICS','LYRICS'];
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-[#00ff00]/20 pb-px">
      {tabs.map(t => (
        <button key={t} onClick={()=>setTab(t.toLowerCase())} className={`px-3 py-2 font-mono text-xs whitespace-nowrap transition-all ${tab===t.toLowerCase() ? 'text-[#00ff00] border-b-2 border-[#00ff00]' : 'text-[#00ff00]/40 hover:text-[#00ff00]/70'}`}>{t}</button>
      ))}
    </div>
  );
}

function DeclareEntryGate({ onWizard, onWash }) {
  return (
    <div className="max-w-2xl mx-auto space-y-4 pt-4">
      <div className="text-center mb-6">
        <h2 className="font-mono text-xl font-bold text-white mb-1">DECLARE INTENT</h2>
        <p className="font-mono text-xs text-[#00ff00]/50">Choose your entry mode before scanning</p>
      </div>
      <button onClick={onWizard}
        className="w-full flex flex-col items-start px-6 py-5 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded hover:bg-[#00ff00]/20 transition-all text-left">
        <span className="font-mono text-sm font-bold text-[#00ff00] mb-1">DECLARE INTENT →</span>
        <span className="font-mono text-xs text-white/60">Guided 13-step wizard. One question per screen. Intent written to DB on confirm.</span>
      </button>
      <button onClick={onWash}
        className="w-full flex flex-col items-start px-6 py-5 bg-black/40 border border-[#00ff00]/20 rounded hover:border-[#00ff00]/50 transition-all text-left">
        <span className="font-mono text-sm font-bold text-white mb-1">RUN THE WASH →</span>
        <span className="font-mono text-xs text-white/50">Blind scan. Paste style spec + lyrics. Zero target bias. Intent auto-proposed after scan.</span>
      </button>
    </div>
  );
}

function MetricsGrid({ metrics, declaredIntent }) {
  if (!metrics) return <div className="text-[#00ff00]/40 font-mono text-xs">No metrics.</div>;
  const rows = [
    { label: 'BPM (declared)', value: declaredIntent?.bpm ?? metrics.declared_bpm ?? '—' },
    { label: 'BPM (detected)', value: metrics.detected_bpm ?? '—' },
    { label: 'Energy', value: `${Math.round(norm01(metrics.energy_level)*100)}%` },
    { label: 'Danceability', value: `${Math.round(norm01(metrics.danceability)*100)}%` },
    { label: 'Valence', value: `${Math.round(norm01(metrics.valence)*100)}%` },
    { label: 'Loudness', value: metrics.loudness != null ? `${metrics.loudness} dB` : '—' },
  ];
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {rows.map(r => (
        <div key={r.label} className="px-3 py-3 bg-black/40 border border-[#00ff00]/20 rounded">
          <div className="text-[#00ff00]/50 font-mono text-[10px] uppercase">{r.label}</div>
          <div className="text-white font-mono text-lg">{r.value}</div>
        </div>
      ))}
    </div>
  );
}

function fmtRange(range) {
  if (Array.isArray(range) && range.length >= 2) return `${range[0]}–${range[1]} Hz`;
  if (typeof range === 'string') {
    const nums = range.match(/\d+(?:\.\d+)?/g);
    if (nums && nums.length >= 2) return `${nums[0]}–${nums[1]} Hz`;
    return range;
  }
  return '—';
}

function SpectralChecklist({ spectral }) {
  if (!spectral?.elements?.length) {
    return (
      <div className="px-4 py-3 bg-black/40 border border-[#00ff00]/20 rounded font-mono text-xs text-[#00ff00]/50">
        No DSP spectral data yet. <Link to={createPageUrl('SpectralIngest')} className="text-[#00ff00] underline">Ingest a spectral sheet →</Link>
      </div>
    );
  }
  const spectralMaxEnergy = Math.max(...spectral.elements.map(e => typeof e.measured_energy === 'number' ? e.measured_energy : 0), 0.001);
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-5 gap-2 px-3 py-1 font-mono text-[10px] text-[#00ff00]/40 uppercase">
        <span>Element</span><span>Declared</span><span>Measured</span><span>Energy</span><span>Status</span>
      </div>
      {spectral.elements.map((el, i) => {
        const measured = el.measured_peak_hz != null;
        const energy = typeof el.measured_energy === 'number' ? el.measured_energy.toFixed(2) : '—';
        const relEnergy = typeof el.measured_energy === 'number' ? el.measured_energy / spectralMaxEnergy : 0;
        let status, statusColor;
        if (!measured) { status = 'PENDING'; statusColor = 'text-yellow-400/70'; }
        else if (el.within_lock === false) { status = 'OUT OF LOCK'; statusColor = 'text-red-400'; }
        else if (relEnergy < 0.30) { status = 'BURIED'; statusColor = 'text-orange-400'; }
        else { status = 'IN LOCK'; statusColor = 'text-[#00ff00]'; }
        return (
          <div key={i} className="grid grid-cols-5 gap-2 px-3 py-2 bg-black/40 border border-[#00ff00]/20 rounded font-mono text-xs">
            <span className="text-white">{el.element}</span>
            <span className="text-[#00ff00]/50">{fmtRange(el.declared_range)}</span>
            <span className="text-[#00ff00]/70">{measured ? `${el.measured_peak_hz} Hz` : '—'}</span>
            <span className="text-[#00ff00]/50">{energy}</span>
            <span className={statusColor}>{status}</span>
          </div>
        );
      })}
    </div>
  );
}