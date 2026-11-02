import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Users, ArrowLeft, Download, Crown, Brain, Volume2, VolumeX, Share2, FileText, Play, RotateCcw, GraduationCap } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import AudioPlayer from '../audio/AudioPlayer';
import LiveCommentFeed from './LiveCommentFeed';
import { useFrenzyVoice } from '@/hooks/useFrenzyVoice';
import CRTEffect from '../crt/CRTEffect';
import CommentaryMetricsDashboard from './CommentaryMetricsDashboard';
import { useLiveSpectralAnalysis } from '@/hooks/useLiveSpectralAnalysis';
import LiveSpectralOverlay from './LiveSpectralOverlay';
import SpectralFlagToasts from './SpectralFlagToasts';
import SpectralResultsPanel from './SpectralResultsPanel';
import RoomScanPanel from './RoomScanPanel';
import { describeUpcomingFromScan, describeFromSpecSight } from '@/lib/commentaryGrounding';
import { stepScanToastGate } from '@/lib/scanToastGate';
import { runSpecSightScan } from '@/lib/specSightScan';
import { SPOKEN_STYLE, quotedPhrases, quotesAreReal, leaksNumbers, postFrenzyComment } from '@/lib/frenzyVoiceLines';
import { FRENZY_TONES, DEFAULT_TONE, toneById, toneDirective } from '@/lib/frenzyTone';
import { LIVE_CALL_RULES, concededIssuesBlock } from '@/lib/frenzyLiveCallRules';
import { pushFrenzyCallMemory } from '@/lib/frenzyCallMemory';
import { fetchPhoneticContextPairs, buildPhoneticContextBlock, buildPhoneticProtectBlock } from '@/lib/phoneticContext';
import { lineBudget, reliabilityOf, currentSectionAt, gateCandidate, gateVibeLine, applyBudget, fingerprintFromMessage, normalizeFingerprint, lyricFingerprint, makesUnmeasuredClaim } from '@/lib/frenzyCommentPolicy';
import { heardLyricsUpTo } from '@/lib/lyricHeardWindow';
import { normalizeStorageUrl } from '@/lib/storageUrl';
import { effectiveInseparablePairs } from '@/lib/spectralSeparability';
import { useFrenzyLiveAgent } from '@/hooks/useFrenzyLiveAgent';
import FrenzyLiveChat from './FrenzyLiveChat';

const WINDOW_SEC = 25;
const normQuote = (q) => String(q || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/(\w)\1{2,}/g, '$1').replace(/\s+/g, ' ').trim();

// Rooms whose audio lives on app storage can be fetched for a full Spec-Sight
// scan (CORS-enabled). Suno CDN and other hosts can't — those fall back.
const canSpecSight = (url) => {
  try { return /(^|\.)base44\.(app|com)$/.test(new URL(url).hostname); } catch { return false; }
};

export default function CoListenRoom({ session, onLeave }) {
  const [currentSession, setCurrentSession] = useState(session);
  // Stored track URLs minted before the storage host change point at a dead
  // path (404) — normalized once here; player, scan, and exports all use it.
  const trackUrl = normalizeStorageUrl(session?.track_url || '');
  const [currentTime, setCurrentTime] = useState(0);
  const [listenerCount, setListenerCount] = useState(session.listener_count || 0);
  const [isHost, setIsHost] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [hostCodeInput, setHostCodeInput] = useState('');
  const [codeError, setCodeError] = useState(false);
  const isHostRef = useRef(false);
  // Last broadcast play-state the room showed — only real play/pause TRANSITIONS
  // from the host drive listener sync; listener-count and other unrelated session
  // updates must never pause a visitor or yank their playhead.
  const lastPlayingSyncRef = useRef(!!session.is_playing);
  const audioPlayerRef = useRef(null);
  const syncIntervalRef = useRef(null);
  const aiIntervalRef = useRef(null);
  const commentaryWaitRef = useRef(null);
  const lineFallbackRef = useRef(null);
  const resumeCheckRef = useRef(null);
  // Re-entry auto-resume can be refused by the browser's autoplay policy (the
  // player's play() swallows it silently), leaving the room looking live but
  // PAUSED — and the commentary loop only runs while the track plays, so
  // Frenzy goes silent with no explanation. One-tap resume fixes it: a real
  // user gesture is always allowed to start playback.
  const [showResumeTap, setShowResumeTap] = useState(false);
  const currentTimeRef = useRef(0);
  const [frenzyVoiceOn, setFrenzyVoiceOn] = useState(true);
  // Training mode: roaster-tuning sessions run text-only — no voice clips are
  // generated (saves ElevenLabs credits) and nothing is spoken in the room.
  const [trainingMode, setTrainingMode] = useState(false);
  const trainingModeRef = useRef(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  // Call-line gate: the live Frenzy call is a POST-ROAST segment — her measured
  // timestamped verdict (and the end-of-track wrap) speaks first, the call
  // opens after. Unlocked by the summary landing, the track ending (25s
  // fallback), or the host opening the line. Never re-locked once open.
  const [callLineOpen, setCallLineOpen] = useState(!!session.call_line_open);
  // Measured audio the commentary is grounded in (see commentaryGrounding.js):
  // the fan's full-track scan for rooms opened from the roast pan, plus the
  // room's own live analyser readings (one snapshot per second).
  const scanRef = useRef(null);          // fan's zone scan (fallback)
  const specRef = useRef(null);          // full Spec-Sight scan against the lock map (preferred)
  const [lockMap, setLockMap] = useState(null);
  const [lockMapReady, setLockMapReady] = useState(false);
  const [specStatus, setSpecStatus] = useState('idle'); // idle | scanning | ready | unavailable
  const [specScan, setSpecScan] = useState(null);
  // Which engine produced specScan: 'lab' (queue-time Spec-Sight Lab scan
  // loaded from the submission) or 'browser' (the room's in-browser scan).
  const [specSource, setSpecSource] = useState(null);
  // Lyrics: the room's own, else the fan's from the submission; host can edit live.
  const lyricsRef = useRef(session.lyrics || '');
  // Registered phonetic respellings + PHONETIC PROTECT context block (built
  // once per room) — injected into every Frenzy prompt that touches the
  // lyrics. Composed from two async sources: the MPL pair fetch and the
  // intent's declared protect flags + lyric marker scan.
  // Timed lyrics from the resolved intent (authored .lrc/.srt style entries)
  // — the precise source for the lyric heard-window. Absent → the window
  // falls back to an even-distribution estimate.
  const timedLyricsRef = useRef(null);
  const phoneticBlockRef = useRef('');
  const mplBlockRef = useRef('');
  const phoneticProtectRef = useRef('');
  const rebuildPhoneticBlock = () => {
    phoneticBlockRef.current = [mplBlockRef.current, phoneticProtectRef.current].filter(Boolean).join('');
  };
  const [lyricsDraft, setLyricsDraft] = useState(session.lyrics || '');
  const [lyricsSaved, setLyricsSaved] = useState(false);
  // The full written roast for this track — set when the room's submission has
  // one (Frenzy roasting it on stream). Prefer the fan's shareable roast_url
  // (opens without an account); fall back to the in-app roast page.
  const [roastLink, setRoastLink] = useState(null);
  // Reaction memory — no repeated interjections, and "AI gonna AI" stays rare.
  const usedReactionsRef = useRef([]);
  const aiGonnaAiCountRef = useRef(0);
  const batchCountRef = useRef(0);
  const summaryDoneRef = useRef(false);
  // Replay epochs: the no-stacking coverage counts only comments from the
  // CURRENT pass of the track. A rewind of more than 10s starts a fresh
  // pass — so a replayed room roasts again instead of going silent forever,
  // while restarts/double-hosts within the same pass still dedupe.
  const lastPlayheadRef = useRef(0);
  const passEpochStartRef = useRef(Date.now());
  // Commentary discipline state (frenzyCommentPolicy): the declared section
  // timeline for absence checks, plus room-wide issue fingerprints — one line
  // per issue; repeats only bump a counter for the summary's callback.
  const arrangementRef = useRef(null);
  const fingerprintsRef = useRef({});
  const policySeededRef = useRef(null);
  // Conceded issues: fingerprints Frenzy conceded after a listener won a
  // challenge (room chat or during a live call). Synced from the session
  // record so a concession from ANY device reaches this room — the roast
  // engine never re-raises them, and the live call agent is told they're
  // settled. Legacy 'element:collision' values normalize to the canonical slot.
  const concededRef = useRef(new Set());
  useEffect(() => {
    concededRef.current = new Set(
      (currentSession.conceded_fingerprints || []).map((fp) => normalizeFingerprint(fp)).filter(Boolean)
    );
  }, [currentSession.conceded_fingerprints]);

  // Apply a persisted Spec-Sight scan (the queue-time Lab scan saved on the
  // fan's submission, or an in-room scan saved on the record) as this room's
  // scan reference. Returns false when nothing usable is saved yet.
  const applyPersistedScan = (saved) => {
    if (!saved || !Array.isArray(saved.elements) || saved.elements.length === 0) return false;
    specRef.current = saved;
    setSpecScan(saved);
    setSpecStatus('ready');
    setSpecSource(
      saved.source === 'specno' || String(saved.engine_version || '').startsWith('specno') ? 'lab' : 'browser'
    );
    return true;
  };

  // Resolve the lock map + fan scan + lyrics fallback.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let map = null;
      let intentRecord = null;
      try {
        if (session.live_submission_id) {
          const sub = await base44.entities.LiveSubmission.get(session.live_submission_id);
          scanRef.current = sub?.auto_sample_results || null;
          setRoastLink(sub?.roast_url || (sub?.analysis_id ? `/roast/${sub.analysis_id}` : null));
          // Queue-time Spec-Sight Lab scan saved on the submission (or a
          // previous room's saved browser scan): load it as the room's scan
          // reference — the in-browser re-scan below is skipped, and the
          // host sees which source is active.
          applyPersistedScan(sub?.spec_sight_scan);
          if (!lyricsRef.current && sub?.lyrics) {
            lyricsRef.current = sub.lyrics;
            if (!cancelled) setLyricsDraft(sub.lyrics);
          }
          if (sub?.intent_id) {
            const intent = await base44.entities.DeclaredIntent.get(sub.intent_id).catch(() => null);
            if (intent) intentRecord = intent;
            if (intent?.lock_map?.length) map = intent.lock_map;
            if (intent?.arrangement_structure?.length) arrangementRef.current = intent.arrangement_structure;
          }
          if (!arrangementRef.current && sub?.intent_data?.arrangement_structure?.length) {
            arrangementRef.current = sub.intent_data.arrangement_structure;
          }
        } else if (session.spec_sight_scan?.elements?.length > 0) {
          // Own-track room: a previous visit's saved in-room scan loads as the
          // scan reference — same tier as the submission path above. Without
          // this, a re-entered own-track room ran blind (nothing reloaded the
          // saved scan, so her commentary fell to "no measurements available").
          applyPersistedScan(session.spec_sight_scan);
        }
        // Host's own-track room linked to an intent: use it directly (exact lock map + lyrics).
        if (!map && session.intent_id) {
          const intent = await base44.entities.DeclaredIntent.get(session.intent_id).catch(() => null);
          if (intent) intentRecord = intent;
          if (intent?.lock_map?.length) map = intent.lock_map;
          if (intent?.arrangement_structure?.length) arrangementRef.current = intent.arrangement_structure;
          if (!lyricsRef.current && intent?.lyrics) {
            lyricsRef.current = intent.lyrics;
            if (!cancelled) setLyricsDraft(intent.lyrics);
          }
        }
        // Last resort: match by track name — NEVER for fan-submission rooms.
        // A fan track can share its name with a studio track (or another
        // fan's), and this fallback would load THAT intent's lock map and
        // sections into the fan's room. Live rooms resolve exclusively
        // through their submission's intent_id above.
        if (!map && !session.live_submission_id) {
          const intents = await base44.entities.DeclaredIntent.filter({ track_name: session.track_name }, '-created_date', 1);
          if (intents?.[0]) intentRecord = intents[0];
          if (intents?.[0]?.lock_map?.length) map = intents[0].lock_map;
          if (intents?.[0]?.arrangement_structure?.length) arrangementRef.current = intents[0].arrangement_structure;
        }
      } catch (e) {
        console.error('Lock map resolution failed:', e);
      }
      if (!cancelled) {
        setLockMap(map);
        setLockMapReady(true);
        // PHONETIC PROTECT: the resolved intent's declared flags plus a marker
        // scan of the lyrics — when either signals a respelling system,
        // intentional spellings are never roasted as errors.
        timedLyricsRef.current = Array.isArray(intentRecord?.timed_lyrics) && intentRecord.timed_lyrics.length > 0
          ? intentRecord.timed_lyrics
          : null;
        phoneticProtectRef.current = buildPhoneticProtectBlock({
          phonetic_protect: intentRecord?.phonetic_protect,
          phonetic_system: intentRecord?.phonetic_system,
          lyrics: lyricsRef.current,
        });
        rebuildPhoneticBlock();
      }
    })();
    return () => { cancelled = true; };
  }, [session.id]);

  // Frenzy speaks the live AI commentary aloud — track ducks under her voice.
  const { isSpeaking: frenzySpeaking } = useFrenzyVoice({
    sessionId: session.id,
    audioPlayerRef,
    enabled: frenzyVoiceOn && !trainingMode,
  });

  // Live banter layer (hybrid): a real-time mic conversation with Frenzy that
  // receives non-interrupting song cues. The measured engine above stays the
  // source of scored, timestamped roasts — this call is the riff on top.
  const {
    status: frenzyCallStatus,
    agentSpeaking: frenzyCallSpeaking,
    micMuted: frenzyMicMuted,
    secondsLeft: frenzyCallSecondsLeft,
    errorMessage: frenzyCallError,
    start: startFrenzyCall,
    end: endFrenzyCall,
    sendContext: sendFrenzyContext,
    toggleMic: toggleFrenzyMic,
  } = useFrenzyLiveAgent({ audioPlayerRef });
  const lastCtxRef = useRef(0);
  // Context pushes are throttled (per ElevenLabs' guidance: concise, not a
  // flood) — a rapid fan-chat burst doesn't spam her conversation.
  const sendLiveCtx = (text) => {
    const now = Date.now();
    if (now - lastCtxRef.current < 10000) return;
    lastCtxRef.current = now;
    sendFrenzyContext(text);
  };
  // Host override + ended-fallback unlock: open the line and broadcast it so
  // every listener's call button unlocks (room sync carries call_line_open).
  const openCallLine = async () => {
    setCallLineOpen(true);
    try {
      await base44.entities.Session.update(session.id, { call_line_open: true });
    } catch (e) {
      console.error('Failed to broadcast the open call line:', e);
    }
  };

  const startLiveCall = async () => {
    if (!callLineOpen) return; // the call is a post-roast segment — never mid-verdict
    // {{frenzy_mode}}: her agent prompt keys its voice off this dynamic
    // variable — the room's current mode at call start.
    const modeLabel = toneById(currentSession.ai_personality || DEFAULT_TONE).label.toUpperCase();
    const elementNames = (lockMap || []).map((e) => String(e.element || '')).filter(Boolean);
    await startFrenzyCall({
      frenzyMode: modeLabel,
      // On-call concessions: when she gives up an argument her agent calls
      // record_concession; the handler persists the fingerprint to the room's
      // conceded list (so the roast engine never re-raises it on the next
      // play) and hands her back a line she can speak. A raw "element:issue"
      // value is normalized; free text is fingerprinted from its wording.
      clientTools: {
        record_concession: async ({ fingerprint } = {}) => {
          const raw = String(fingerprint || '').trim();
          if (!raw) return "No issue named — nothing to concede.";
          const fp = raw.includes(':') ? normalizeFingerprint(raw) : fingerprintFromMessage(raw, elementNames);
          try {
            await base44.functions.invoke('recordConcession', { session_id: session.id, fingerprint: fp });
            return `Logged: ${fp} is conceded and settled — don't raise it again.`;
          } catch (e) {
            console.error('On-call concession save failed:', e);
            return "Couldn't save that one — I'll keep it in mind anyway.";
          }
        },
      },
    });
    const audioEl = audioPlayerRef.current?.getAudioElement?.();
    const dur = Number.isFinite(audioEl?.duration) ? Math.floor(audioEl.duration) : null;
    const playing = !!(audioEl && !audioEl.paused);
    sendFrenzyContext(
      `You're live in a ROAST-I co-listen room for the AI-made track "${session.track_name}"` +
        `${session.artist_name ? ` by ${session.artist_name}` : ''}. ` +
        `${listenerCount} listeners. The playhead is at ${Math.floor(currentTimeRef.current)}s` +
        `${dur ? ` of ${dur}s` : ''} and the track is ${playing ? 'playing' : 'paused'}. ` +
        'A separate roast engine posts your measured, timestamped commentary to the room — ' +
        "I'll send you what it says and what listeners type. Riff on it; don't repeat lines word for word. " +
        `Your tone mode for this room is ${toneById(currentSession.ai_personality || DEFAULT_TONE).label.toUpperCase()}. ` +
        toneDirective(currentSession.ai_personality) + ' ' + LIVE_CALL_RULES +
        concededIssuesBlock([...concededRef.current]) +
        (phoneticBlockRef.current ? ' ' + phoneticBlockRef.current : '')
    );
    // Wall + roast memory (see lib/frenzyCallMemory.js): the call agent only
    // receives live pushes — this feeds her the feedback wall built up before
    // the call opened plus the written roast, so callers arguing with "what
    // the roast said" are answerable from real evidence. Never blocks the call.
    pushFrenzyCallMemory({
      sessionId: session.id,
      liveSubmissionId: session.live_submission_id || null,
      trackName: session.track_name,
      sendContext: sendFrenzyContext,
    });
  };

  const { zones, spectralActive, corsBlocked, lastSaved } = useLiveSpectralAnalysis({
    audioPlayerRef,
    sessionId: session.id,
    // Live snapshots attach by REAL id only — the submission for fan rooms,
    // the session record for own-track rooms. Never a track name (collision bug).
    liveSubmissionId: session.live_submission_id || null,
    getCurrentTime: () => currentTimeRef.current,
    lockMapOverride: lockMap,
    lockMapResolved: lockMapReady,
    // Separability pairs from the room's Spec-Sight scan — the buried-vocal
    // toast's share excludes elements inseparable from the vocal. A scan with
    // no readings over time falls back to declared-range overlap (see
    // spectralSeparability.effectiveInseparablePairs).
    inseparablePairs: effectiveInseparablePairs(specScan),
  });

  // Host runs one full Spec-Sight scan of the track against the lock map —
  // off-thread, so playback keeps going. Commentary uses the live readings until it lands.
  useEffect(() => {
    if (!isHost || !lockMapReady || specStatus !== 'idle') return;
    if (!canSpecSight(trackUrl)) { setSpecStatus('unavailable'); return; }
    setSpecStatus('scanning');
    runSpecSightScan({ audioUrl: trackUrl, lockMap: lockMap || [] })
      .then((scan) => {
        specRef.current = scan;
        setSpecScan(scan);
        setSpecStatus('ready');
        setSpecSource('browser');
        saveScanToRecord(scan); // survives the room — findable from the record afterwards
      })
      .catch((e) => { console.error('Spec-Sight scan failed:', e); setSpecStatus('unavailable'); });
  }, [isHost, lockMapReady]);

  // LATEST PERSISTED SCAN: the queue-time Lab scan lands on the record a few
  // seconds AFTER a room opens, and a host's in-room scan saves there too — so
  // re-read the room's record until a scan exists and adopt it immediately.
  // Without this, whoever joined first sat with an empty dashboard for the
  // whole track while the measurements were already saved.
  useEffect(() => {
    if (specScan?.elements?.length) return;
    let cancelled = false;
    let tries = 0;
    const readRecord = () => (session.live_submission_id
      ? base44.entities.LiveSubmission.get(session.live_submission_id)
      : base44.entities.Session.get(session.id));
    const tick = async () => {
      try {
        const rec = await readRecord();
        if (cancelled) return;
        if (applyPersistedScan(rec?.spec_sight_scan)) return;
        // A pending Lab scan is real progress — say so instead of showing nothing.
        if (!isHost && rec?.spec_scan_status === 'pending') setSpecStatus('scanning');
      } catch (e) {
        // keep polling — a transient read failure isn't a reason to go dark
      }
      tries += 1;
      if (!cancelled && tries < 30) setTimeout(tick, 4000);
    };
    tick();
    return () => { cancelled = true; };
  }, [session.id, session.live_submission_id, specScan, isHost]);

  // Keep lyrics in step with the room record (host edits from any device).
  useEffect(() => {
    if (currentSession.lyrics && currentSession.lyrics !== lyricsRef.current) {
      lyricsRef.current = currentSession.lyrics;
      setLyricsDraft(currentSession.lyrics);
    }
  }, [currentSession.lyrics]);

  // Registered phonetic respellings for this track — fetched once per room so
  // the live roaster recognizes locked spellings instead of roasting them as
  // misspellings. Same read-only context feed the studio roast uses.
  useEffect(() => {
    let cancelled = false;
    fetchPhoneticContextPairs(session.track_name)
      .then((pairs) => {
        if (cancelled) return;
        mplBlockRef.current = buildPhoneticContextBlock(pairs);
        rebuildPhoneticBlock();
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [session.track_name]);

  const saveLyrics = async () => {
    try {
      await base44.entities.Session.update(session.id, { lyrics: lyricsDraft });
      lyricsRef.current = lyricsDraft;
      setLyricsSaved(true);
      setTimeout(() => setLyricsSaved(false), 2000);
    } catch (e) {
      console.error('Lyrics save failed:', e);
    }
  };

  // The host's Spec-Sight scan used to die with the tab. Save it onto the
  // room's own record — the fan's submission for roast-pan rooms, the session
  // record for own-track rooms. The 250ms series is downsampled to 1s windows
  // before saving: analysis-grade grid detail doesn't belong in a stored record.
  const saveScanToRecord = async (scan) => {
    const downsample = (series, factor) => {
      const out = [];
      for (let i = 0; i < series.length; i += factor) {
        const slice = series.slice(i, i + factor);
        out.push(+(slice.reduce((a, b) => a + b, 0) / slice.length).toFixed(4));
      }
      return out;
    };
    const slim = {
      saved_at: new Date().toISOString(),
      source: 'spec_sight_live_room',
      // The room's commentary grounding and toast gate sample by window_sec —
      // the 250ms series is downsampled ×4 to 1s below.
      window_sec: 1,
      engine_version: 'spec-sight-native-v1',
      // Separability travels with the saved scan so a re-entered room keeps
      // the pairs the scan measured.
      ...(Array.isArray(scan.inseparable_pairs) ? { inseparable_pairs: scan.inseparable_pairs } : {}),
      elements: (scan.elements || []).map((e) => ({
        element: e.element,
        declared_range: e.declared_range,
        measured_peak_hz: e.measured_peak_hz,
        measured_energy: e.measured_energy,
        time_series: Array.isArray(e.time_series) ? downsample(e.time_series, 4) : [],
      })),
      collisions: scan.collisions || [],
    };
    try {
      if (session.live_submission_id) {
        await base44.entities.LiveSubmission.update(session.live_submission_id, { spec_sight_scan: slim });
      } else {
        await base44.entities.Session.update(session.id, { spec_sight_scan: slim });
      }
    } catch (e) {
      console.warn('Spec-Sight scan save failed (scan stays in this browser):', e?.message || e);
    }
  };

  // Toast discipline — the spectral toasts obey the same law as Frenzy's
  // spoken lines (frenzyCommentPolicy): a vocal dip is only a burial inside
  // a KNOWN vocal section (never a break/intro/drop, never an unmarked
  // section), one toast per issue fingerprint per listen, and conceded
  // issues stay dead. Toasts are HOST-ONLY — fans on stream never see them.
  const [hostFlags, setHostFlags] = useState([]);
  const processedFlagIdsRef = useRef(new Set());
  const toastFingerprintsRef = useRef(new Set());
  // Toasts come ONLY from the scan result (the queue-time Spec-Sight Lab
  // scan for submission rooms, else the in-browser Spec-Sight scan) — the
  // 250ms live analyzer stays display/timing only. The gate replays the
  // scan's time series at the playhead and steps the same policy state
  // machine (relative vocal share, 2s sustain, 30s cooldown, episode mud;
  // server zone energies normalized to browser scale inside the gate).
  const [scanToastFlags, setScanToastFlags] = useState([]);
  const scanToastStateRef = useRef({ buriedState: {}, mudArmed: false });
  useEffect(() => {
    if (!isHost || !specScan) return;
    const fresh = stepScanToastGate({
      specScan,
      currentTime,
      playing: !!audioPlayerRef.current?.isPlaying,
      state: scanToastStateRef.current,
    });
    if (fresh.length > 0) setScanToastFlags((prev) => [...prev, ...fresh]);
  }, [currentTime, isHost, specScan]);
  useEffect(() => {
    const fresh = (scanToastFlags || []).filter((f) => !processedFlagIdsRef.current.has(f.id));
    if (fresh.length === 0) return;
    fresh.forEach((f) => processedFlagIdsRef.current.add(f.id));
    const audioEl = audioPlayerRef.current?.getAudioElement?.();
    const dur = Number.isFinite(audioEl?.duration) ? audioEl.duration : null;
    const passed = [];
    for (const f of fresh) {
      if (f.type !== 'buried_vocal') { passed.push(f); continue; } // mud: episode gate already
      const fp = normalizeFingerprint(`${String(f.element || 'vocals').toLowerCase()}:buried`);
      if (toastFingerprintsRef.current.has(fp)) continue;   // one toast per issue per listen
      if (concededRef.current.has(fp)) continue;           // a listener already won this argument
      const section = currentSectionAt(arrangementRef.current, f.timestamp, dur);
      if (!section || !section.timingKnown || !section.vocalsExpected) continue;
      toastFingerprintsRef.current.add(fp);
      passed.push(f);
    }
    if (passed.length > 0) setHostFlags((prev) => [...prev, ...passed].slice(-20));
  }, [scanToastFlags]);

  // Host-only mode switch — the "asshole level" dial. Takes effect on her NEXT
  // line (the current batch's prompts are already built), and posts a spoken
  // feed line so viewers see the change — good show content.
  const switchTone = async (mode) => {
    if (!isHost || mode === (currentSession.ai_personality || DEFAULT_TONE)) return;
    try {
      await base44.entities.Session.update(session.id, { ai_personality: mode });
      setCurrentSession((s) => ({ ...s, ai_personality: mode }));
      const t = toneById(mode);
      await postFrenzyComment({
        sessionId: session.id,
        message: `Frenzy switched to ${t.label} — same roast, new energy.`,
        timestamp: Math.floor(currentTimeRef.current),
        commentary_type: 'reaction',
        voice: !trainingModeRef.current,
      });
      // The live call agent keeps her own prompt — push the new directive into
      // the open conversation too, so callers get the same tone switch.
      if (frenzyCallStatus === 'connected') {
        sendFrenzyContext(`The host just switched your tone mode to ${t.label.toUpperCase()}. ${toneDirective(mode)} Switch your delivery NOW — the facts stay identical.`);
      }
    } catch (e) {
      console.error('Tone switch failed:', e);
    }
  };

  // Host RESET: run the track back from the top with a FRESH commentary pass —
  // coverage windows, issue fingerprints and the end-of-track wrap-up all
  // start over, exactly like the room's first listen. Conceded issues stay
  // settled (a won argument is never reopened by a reset), and reaction/lyric
  // memory persists so she doesn't repeat herself across passes. Listeners
  // follow via the host's existing position/play broadcast.
  const resetSession = () => {
    if (!isHost || !audioPlayerRef.current) return;
    if (lineFallbackRef.current) { clearTimeout(lineFallbackRef.current); lineFallbackRef.current = null; }
    lastPlayheadRef.current = 0;
    passEpochStartRef.current = Date.now();
    fingerprintsRef.current = {};
    summaryDoneRef.current = false;
    // The fresh pass starts with a CLEAN issue ledger. Mark the policy seeded
    // here: otherwise the batch below re-seeds fingerprints from the room's
    // whole history right after we just cleared them — every first-pass issue
    // came back "already mentioned" and the fresh pass died silent.
    policySeededRef.current = session.id;
    audioPlayerRef.current.seekTo(0);
    // The room's own clock follows audio timeupdate events only — a reset
    // while paused never fires one, so the room kept showing (and
    // broadcasting) the stale pre-reset position.
    currentTimeRef.current = 0;
    setCurrentTime(0);
    audioPlayerRef.current.play();
    // A refused restart (preview autoplay policy) must SAY so — a silently
    // paused room after a reset reads as "the agent died". The tap-to-resume
    // prompt is a real user gesture and is always permitted.
    if (resumeCheckRef.current) clearTimeout(resumeCheckRef.current);
    resumeCheckRef.current = setTimeout(() => {
      const el = audioPlayerRef.current?.getAudioElement?.();
      if (el && el.paused) setShowResumeTap(true);
    }, 1500);
    postFrenzyComment({
      sessionId: session.id,
      message: 'Reset — running it back from the top. Fresh ears.',
      timestamp: 0,
      commentary_type: 'reaction',
      voice: !trainingModeRef.current,
    }).catch((e) => console.error('Reset feed line failed:', e));
    triggerLiveAIAnalysis(session.track_name, session.id, 0);
  };

  const triggerLiveAIAnalysis = async (trackName, sessionId, atTime) => {
    setIsAnalyzing(true);
    // Anchor every comment to where the song ACTUALLY is: the LLM only picks
    // offsets from now, and we stamp the absolute timestamp ourselves — so
    // timestamps can never drift back to 0 or ignore a moved playhead.
    const playheadTime = Math.floor(atTime ?? currentTimeRef.current);
    // A big jump backwards = a new pass of the song: reset the coverage epoch.
    if (playheadTime < lastPlayheadRef.current - 10) passEpochStartRef.current = Date.now();
    lastPlayheadRef.current = playheadTime;
    const audioEl = audioPlayerRef.current?.getAudioElement?.();
    const trackDuration = Number.isFinite(audioEl?.duration) ? Math.floor(audioEl.duration) : null;
    // Ground the comments in measured audio, best source first:
    //  1. Spec-Sight scan (lock-map instruments, peak separation, collisions)
    //  2. the fan's zone scan (look-ahead, zones only)
    //  There is NO live-analyser fallback: issue claims come only from a scan
    //  result — the 250ms live analyzer stays display/timing only.
    // Batches cover 75s ahead in 25s windows, matching the 75s loop —
    // a calmer cadence: roughly one comment every 15-20s, not a flood.
    // Commentary discipline, part 1: lock-map reliability. Only calibrated/
    // locked ranges may back an issue — estimate-range collisions and
    // "dominating" events are filtered out before the LLM ever sees them.
    const reliability = reliabilityOf(lockMap);
    const elementNames = (lockMap || []).map((e) => String(e.element || '')).filter(Boolean);
    const reliableNames = elementNames.filter((n) => reliability[n.toLowerCase()]?.status !== 'estimate');
    const estimateNames = elementNames.filter((n) => !reliableNames.includes(n));
    const reliableSet = new Set(reliableNames.map((n) => n.toLowerCase()));
    const reliabilityNote = reliableNames.length
      ? reliableNames.join(', ') + ' have calibrated/locked ranges — issues about them are fair game.'
      : 'no instrument has a calibrated/locked range — do NOT raise any instrument-specific issue.';
    const estimateNote = estimateNames.length
      ? ' ESTIMATE-RANGE instruments (' + estimateNames.join(', ') + ') — never raise issues or collisions about these; describe what they are doing at most.'
      : '';
    const spec = describeFromSpecSight(specRef.current, playheadTime, 75, WINDOW_SEC, reliableSet);
    const upcoming = spec ? null : describeUpcomingFromScan(scanRef.current, playheadTime, 75, WINDOW_SEC);
    // LYRIC HEARD-WINDOW: the lyric block is CUT AT THE PLAYHEAD — she only
    // ever weighs in on writing the room has actually heard. Timed lines from
    // the intent when present, else an even-distribution estimate. A future
    // chorus she can't see, she can't spoil.
    const heardLyrics = heardLyricsUpTo({
      lyrics: lyricsRef.current,
      playheadSec: playheadTime,
      durationSec: trackDuration,
      timedLyrics: timedLyricsRef.current,
    });

    // ── No stacking: read what this room ALREADY has before writing more. ──
    // A restarted song, a replay, or a second host (host-code claim) used to
    // re-cover the same moments — four comments at 0:00, contradictions between
    // batches. Windows that already have a critique are skipped; reactions and
    // lyric lines already used in this room are never repeated.
    let existing = [];
    try {
      existing = await base44.entities.Comment.filter({ session_id: sessionId, is_ai_commentary: true }, 'timestamp', 500);
    } catch (_) {}
    const isCritiqueType = (t) => !['reaction', 'lyrics', 'summary', 'challenge', 'reconciliation'].includes(t);
    // Coverage dedupe is scoped to THIS pass only — comments from earlier
    // passes don't count, so replays get fresh commentary.
    const epochStart = passEpochStartRef.current;
    const fromThisPass = (c) => new Date(c.created_date).getTime() >= epochStart;
    const existingCritiqueTs = existing.filter((c) => isCritiqueType(c.commentary_type) && fromThisPass(c)).map((c) => Number(c.timestamp) || 0);
    const existingReactionTs = existing.filter((c) => c.commentary_type === 'reaction' && fromThisPass(c)).map((c) => Number(c.timestamp) || 0);
    for (const c of existing) {
      if (c.commentary_type === 'reaction' && !usedReactionsRef.current.includes(c.message)) usedReactionsRef.current.push(c.message);
    }
    const usedLyricQuotes = new Set(
      existing.filter((c) => c.commentary_type === 'lyrics').flatMap((c) => quotedPhrases(c.message)).map(normQuote)
    );
    const windowCovered = (startTs) => existingCritiqueTs.some((t) => t >= startTs && t < startTs + WINDOW_SEC);
    const openOffsets = [0, WINDOW_SEC, WINDOW_SEC * 2]
      .filter((o) => !trackDuration || playheadTime + o < trackDuration)
      .filter((o) => !windowCovered(playheadTime + o));
    if (openOffsets.length === 0) {
      setIsAnalyzing(false);
      return; // this stretch is already covered — nothing new to say
    }
    batchCountRef.current += 1;
    const coverageRule = `\nONLY write "critique" items for these window offsets (the others already have commentary in this room): ${openOffsets.length ? openOffsets.join(', ') : 'none — skip critiques this time'}.`;
    const lyricMemory = usedLyricQuotes.size
      ? `\nLyric lines you ALREADY discussed in this room — pick something else or skip the lyrics item: ${[...usedLyricQuotes].map((q) => `"${q}"`).join(', ')}`
      : '';

    // ── Commentary discipline (frenzyCommentPolicy.js) ──────────────────────
    // Budget (~1 line per 30s of track, spent across this pass), section-aware
    // absence checks, and room-wide issue fingerprints: one issue, one line —
    // repeats only feed the end-of-track summary's callback.
    const postedThisPass = existing.filter((c) => fromThisPass(c) && c.commentary_type !== 'summary');
    const postedTs = postedThisPass.map((c) => Number(c.timestamp) || 0);
    const remaining = lineBudget(trackDuration) - postedThisPass.length;
    if (remaining <= 0) {
      setIsAnalyzing(false);
      return; // the room's line budget is spent — silence is the correct move
    }
    if (policySeededRef.current !== session.id) {
      // Seed repeat memory from the room's own history so a re-entered room
      // never re-voices an issue a previous visit already covered.
      policySeededRef.current = session.id;
      for (const c of existing) {
        // A stored fingerprint is authoritative for EVERY comment type —
        // reactions carry issue fingerprints too, and skipping them let a
        // re-entered room re-voice exactly the issue a reaction covered.
        // Legacy "element:collision" values normalize onto the canonical slot.
        if (c.issue_fingerprint) {
          const fp = normalizeFingerprint(c.issue_fingerprint);
          fingerprintsRef.current[fp] = (fingerprintsRef.current[fp] || 0) + 1;
          continue;
        }
        if (c.commentary_type === 'summary' || c.commentary_type === 'reaction') continue;
        const fp = fingerprintFromMessage(c.message, elementNames);
        fingerprintsRef.current[fp] = (fingerprintsRef.current[fp] || 0) + 1;
      }
    }
    const section = currentSectionAt(arrangementRef.current, playheadTime, trackDuration);
    const sectionNote = section
      ? 'Currently in the declared section "' + section.name + '"' +
        (section.energy ? ' (' + section.energy + ' energy)' : '') + '.' +
        (section.vocalsExpected
          ? ''
          : ' This is a NON-VOCAL section (break/intro/outro/drop/instrumental) — vocals being absent here is correct and NEVER an issue.') +
        (section.timingKnown
          ? ''
          : ' The section boundaries are an ESTIMATE (no start times were marked) — treat this section as UNKNOWN: NEVER claim anything is missing or absent here.') +
        ' Only call an element missing if the declared arrangement puts it in this section.'
      : 'No declared section structure exists for this track — NEVER claim anything is missing or absent.';
    const policyRule = [
      'COMMENTARY POLICY (hard rules):',
      '- Only raise an issue the measurements actually back; a steady, clean stretch earns silence, not filler.',
      reliableNames.length
        ? '- Issues are fair game ONLY for: ' + reliableNames.join(', ') + ' (calibrated/locked ranges). Never raise an issue or collision about an estimate-range instrument — describe at most.'
        : '',
      '- ABSENCE: ' + sectionNote,
      '- ONE ISSUE, ONE MENTION: each distinct issue gets ONE line for the whole listen — never repeat or re-phrase an issue already covered. The end-of-track summary calls the repeats back with counts.',
      '- EVIDENCE LIMITS: never claim clipping, headroom, gain staging, true peak, or compression/sidechain behavior — nothing in this room measures those.',
      '- FIXES: phrase any fix as a Suno style/exclude prompt change, or explicitly say it is a DAW-only fix. Never recommend MORE of something you flagged as the problem.',
      concededRef.current.size
        ? '- CONCEDED: ' + [...concededRef.current].join(', ') + ' — these were conceded after a listener won the argument. NEVER raise, re-phrase, or call them back.'
        : '',
      '- BUDGET: at most ' + remaining + ' total lines this batch (critiques, reactions and lyrics all count). Rank by confidence x severity and write only the strongest — when in doubt, say less.'
    ].filter(Boolean).join('\n');
    const fieldsRule = 'For every "critique" item also fill: element (the exact lock-map instrument name it is about, or "mix" for the overall mix), issue (a short slug: mud, collision, buried, missing, dominating, quiet, harsh, timing, structure, praise — or your own 1-2 words), confidence (0-1: how solidly the measurements back this issue — be honest, not everything is a 0.9), severity (1-3: 3 = a real problem for the track).';

    let measuredBlock;
    let offsetRule;
    if (spec) {
      measuredBlock = `SPEC-SIGHT MEASUREMENTS — each INSTRUMENT from the artist's lock map, measured with per-frame peak separation.
Per 25s window: instrument level vs its own loudest point in the song (0-100), and (mix N) = its rough share of the whole mix (0-100). These numbers are for YOU — never say them out loud:
${spec.lines.join('\n')}

TIMED EVENTS (things you can react to, at these exact offsets):
${spec.events.length ? spec.events.join('\n') : '(none — steady stretch)'}

COLLISIONS (two+ instruments peaking together — isolation is uncertain here):
${spec.collisions.length ? spec.collisions.join('\n') : '(none)'}

INSTRUMENTS WHOSE FREQUENCY RANGES OVERLAP (can't always tell them apart):
${spec.overlaps.length ? spec.overlaps.join(', ') : '(none)'}

RANGE RELIABILITY: ${reliabilityNote}${estimateNote}`;
      offsetRule = `Write THREE kinds of items:

A) kind "critique": one per allowed 25s window, offset = that window's offset. One or two short spoken lines on what's happening in THAT window — name the instruments by their lock-map names (${spec.elementNames.join(', ')}). ${fieldsRule}${coverageRule}

B) kind "reaction": 1-2 short spoken interjections, 2-8 words each, each at the offset of a TIMED EVENT or COLLISION above. Like a person listening along: "ok, I see", "yeah, cool", "I see what you're trying to do", "ooh, that's interesting", "oh, I heard that snare crack, good levels", "why is the snare busting my eardrums".
- Level calls: praise when the instrument sits well (mix share balanced); complain when it's dominating the mix.
- Name an instrument only if it's in the lock map. "hits hard" on a drums/snare element = a crack or hit.
- HONESTY: for a COLLISION, or an event on an instrument in an overlapping pair, do NOT pick one — name both suspects, e.g. "not sure if that was the bass or the kick, but something got out of hand there".
${aiGonnaAiCountRef.current < 2 && batchCountRef.current > 1 ? '- You MAY (once, only when hedging) add the self-aware line "my instrument isolation can be wonky, cause AI gonna AI".' : '- Do NOT use the "AI gonna AI" line in this batch.'}
C) kind "lyrics" (only when the lyrics block above is present): AT MOST ONE item, offset 0 — weigh in on the LYRIC WRITING itself: word choice, a hook that lands or wears out, clunky lines, structure. If you quote, copy the words EXACTLY as they appear in the lyrics — never paraphrase inside quotes, never invent a line. Never claim a line is sung at a specific second. The lyrics block is CUT AT THE PLAYHEAD — it holds only what the room has heard; never discuss, tease, predict or quote sections that come later. Skip this item entirely if you have nothing new to say about the writing.${lyricMemory}
${usedReactionsRef.current.length ? `- Already said in this room — do NOT repeat or closely echo: ${usedReactionsRef.current.slice(-20).map((r) => `"${r}"`).join(', ')}` : ''}`;
    } else if (upcoming) {
      measuredBlock = `MEASURED ENERGY for the next stretch of the track (per frequency zone, 100 = that zone's loudest point in the whole song, 0 = silent):\n${upcoming.lines.join('\n')}`;
      offsetRule = `Write one kind "critique" per allowed window (offset = that window's offset) describing what's happening there, plus at most 1 kind "reaction" interjection (2-8 words, e.g. "ok, I see", "yeah, cool") at an offset where the numbers change most. These are frequency ZONES, not instruments — don't name a specific instrument you can't know. The numbers are for YOU — never say them. ${fieldsRule}${coverageRule}${heardLyrics ? ` You MAY add one kind "lyrics" item (offset 0) on the lyric writing — quote words EXACTLY as written or not at all, never claim timing.${lyricMemory}` : ''}${usedReactionsRef.current.length ? ` Don't repeat: ${usedReactionsRef.current.slice(-20).map((r) => `"${r}"`).join(', ')}` : ''}`;
    } else {
      measuredBlock = 'No measurements are available yet.';
      offsetRule = `Write 1 kind "reaction" vibe check with offset 0. Do NOT describe specific production events you cannot know.${heardLyrics ? ` You MAY add one kind "lyrics" item (offset 0) on the lyric writing — quote words EXACTLY as written or not at all, never claim timing.${lyricMemory}` : ''}`;
    }

    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are FRENZY, a live AI music critic in a co-listening session for the AI-made track "${trackName}". Everything submitted here is AI music (Suno etc.) — critique it as an AI render: prompt choices, what the model did with them, mix and arrangement.
The playhead is currently at ${playheadTime}s${trackDuration ? ` of a ${trackDuration}s track` : ''}.

${toneDirective(currentSession.ai_personality)}

${policyRule}

${measuredBlock}${heardLyrics ? `

The track's lyrics SO FAR (untimed — [Verse]/[Chorus]/[Bridge] tags show structure; quote or react to the ACTUAL words, e.g. "cool choice of words there", but don't claim a line is sung at a specific second). This block is CUT AT THE PLAYHEAD (${playheadTime}s): it contains ONLY what the room has heard so far — later sections are UNHEARD and off-limits:
${heardLyrics.slice(0, 3000)}` : ''}${phoneticBlockRef.current}

${offsetRule}

${SPOKEN_STYLE}

Stay inside your MODE's voice on every line — real production opinions, always.`,
        response_json_schema: {
          type: "object",
          properties: {
            commentary: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  offset: { type: "number" },
                  message: { type: "string" },
                  kind: { type: "string", enum: ["critique", "reaction", "lyrics"] },
                  type: { type: "string", enum: ["analysis", "roast", "praise", "technical", "vibe_check"] },
                  element: { type: "string" },
                  issue: { type: "string" },
                  confidence: { type: "number" },
                  severity: { type: "number" }
                },
                required: ["offset", "message", "kind", "type"]
              }
            }
          },
          required: ["commentary"]
        }
      });

      const items = [...(result.commentary || [])].sort((a, b) => (a.offset || 0) - (b.offset || 0));
      const candidates = [];
      const batchFps = new Set();
      for (const comment of items) {
        const isReaction = comment.kind === 'reaction';
        const isLyric = comment.kind === 'lyrics';
        const msg = (comment.message || '').trim();
        if (!msg) continue;
        if (leaksNumbers(msg)) continue;                         // internal scores never reach listeners
        if (!isLyric && makesUnmeasuredClaim(msg)) continue;     // clipping/headroom/gain/true-peak/compression claims are never measured in a live room
        let ts = playheadTime + Math.max(0, Math.floor(comment.offset || 0));
        if (trackDuration) ts = Math.min(ts, Math.max(0, trackDuration - 1));
        if (isLyric) {
          // Quote gate runs against the HEARD window — a line the room hasn't
          // played yet is as forbidden as an invented one.
          if (!heardLyrics || !quotesAreReal(msg, heardLyrics)) continue;  // no invented or unheard lyric quotes
          const qs = quotedPhrases(msg).map(normQuote);
          if (qs.some((q) => usedLyricQuotes.has(q))) continue;   // no repeated lyric targets
          const lyricVibe = gateVibeLine({ msg }, { section, fingerprints: fingerprintsRef.current, elementNames });
          if (!lyricVibe.pass) continue;
          // Lyric critiques carry their own fingerprint family (lyrics:spelling
          // / lyrics:syllables / lyrics:phrasing) so a challenge concession
          // settles the writing point room-wide and the end-of-track summary
          // can't re-raise it.
          const lyricFp = lyricFingerprint(msg);
          if (concededRef.current.has(lyricFp)) continue;         // conceded — settled
          if (fingerprintsRef.current[lyricFp]) {                 // one lyric issue, one mention
            fingerprintsRef.current[lyricFp] += 1;
            continue;
          }
          qs.forEach((q) => usedLyricQuotes.add(q));
          candidates.push({ message: msg, timestamp: ts, commentary_type: 'lyrics', confidence: 0.9, severity: 2, fingerprint: lyricFp });
        } else if (isReaction) {
          const key = msg.toLowerCase().replace(/[^a-z ]/g, '');
          if (usedReactionsRef.current.some((r) => r.toLowerCase().replace(/[^a-z ]/g, '') === key)) continue;
          if (existingReactionTs.some((t) => Math.abs(t - ts) < 3)) continue;
          // Finished-line check even on vibes: no absence claims in a break or
          // undeclared section, no re-voicing an issue another line covered.
          const vibe = gateVibeLine({ msg }, { section, fingerprints: fingerprintsRef.current, elementNames });
          if (!vibe.pass) continue;
          if (vibe.fingerprint && concededRef.current.has(vibe.fingerprint)) continue; // conceded — settled
          usedReactionsRef.current.push(msg);
          existingReactionTs.push(ts);
          candidates.push({ message: msg, timestamp: ts, commentary_type: 'reaction', confidence: 0.7, severity: 1, fingerprint: vibe.fingerprint });
        } else {
          if (windowCovered(ts)) continue;                       // someone already covered this stretch
          // Policy gate: evidence confidence, section-aware absence, one mention per issue.
          const verdict = gateCandidate(
            { msg, element: comment.element, issue: comment.issue, confidence: comment.confidence, type: comment.type },
            { reliability, section, fingerprints: fingerprintsRef.current, elementNames,
              inseparablePairs: effectiveInseparablePairs(specScan) }
          );
          if (!verdict.pass) continue;
          if (verdict.fingerprint && concededRef.current.has(verdict.fingerprint)) continue; // conceded — settled
          if (batchFps.has(verdict.fingerprint)) continue;       // same issue twice in one batch
          batchFps.add(verdict.fingerprint);
          existingCritiqueTs.push(ts);
          candidates.push({
            message: msg,
            timestamp: ts,
            commentary_type: comment.type,
            confidence: verdict.confidence,
            severity: Math.max(1, Math.min(3, Number(comment.severity) || 2)),
            fingerprint: verdict.fingerprint,
          });
        }
        if (/ai gonna ai/i.test(msg)) aiGonnaAiCountRef.current += 1;
      }
      // Budget: rank by confidence x severity, keep only what the room has
      // left, and never land two lines within 20 seconds of each other.
      const kept = applyBudget({ candidates, postedTs, remaining });
      for (const c of kept) {
        if (c.fingerprint) fingerprintsRef.current[c.fingerprint] = 1; // voiced once — repeats now only count
      }
      await Promise.all(kept.map((c) => postFrenzyComment({ sessionId, message: c.message, timestamp: c.timestamp, commentary_type: c.commentary_type, fingerprint: c.fingerprint, voice: !trainingModeRef.current })));
    } catch (error) {
      console.error('Live AI analysis failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  useEffect(() => {
    initializeSession();

    // Subscribe to session updates for real-time sync
    const unsubscribe = base44.entities.Session.subscribe((event) => {
      if (event.id === session.id && event.type === 'update') {
        setCurrentSession(event.data);
        setListenerCount(event.data.listener_count || 0);
        // A host opening the line broadcasts here — every listener's button unlocks.
        if (event.data.call_line_open) setCallLineOpen(true);
        
        // Sync playback state if not host — follow the host's play/pause transitions
        if (!isHostRef.current && audioPlayerRef.current) {
          const broadcastPlaying = !!event.data.is_playing;
          const playingChanged = broadcastPlaying !== lastPlayingSyncRef.current;
          lastPlayingSyncRef.current = broadcastPlaying;

          if (playingChanged) {
            if (broadcastPlaying) audioPlayerRef.current.play();
            else audioPlayerRef.current.pause();
          }
          // Only the host's LIVE broadcast drives position — a stale position
          // riding on an unrelated update (listener count, etc.) never seeks.
          if (
            broadcastPlaying &&
            Math.abs(event.data.current_playback_position - currentTimeRef.current) > 2
          ) {
            audioPlayerRef.current.seekTo(event.data.current_playback_position);
          }
        }
      }
    });

    // If the auto-resume got refused (autoplay policy — common when re-entering
    // on tablet/mobile browsers), surface a one-tap resume instead of a
    // silently paused room with a silent Frenzy.
    resumeCheckRef.current = setTimeout(() => {
      const el = audioPlayerRef.current?.getAudioElement?.();
      if (el && el.paused && (isHostRef.current || session.is_playing)) setShowResumeTap(true);
    }, 2500);

    return () => {
      updateListenerCount(-1);
      unsubscribe();
      if (syncIntervalRef.current) clearInterval(syncIntervalRef.current);
      if (aiIntervalRef.current) clearInterval(aiIntervalRef.current);
      if (commentaryWaitRef.current) clearInterval(commentaryWaitRef.current);
      if (lineFallbackRef.current) clearTimeout(lineFallbackRef.current);
      if (resumeCheckRef.current) clearTimeout(resumeCheckRef.current);
    };
  }, []);

  // Live-call song cues #1: her own measured lines and the room's chat stream
  // into the active conversation as non-interrupting context.
  useEffect(() => {
    // Call-line unlock: her end-of-track summary is the roast's last word —
    // once it exists (or lands live), the line is open for everyone in the room.
    base44.entities.Comment.filter({ session_id: session.id, commentary_type: 'summary' }, 'created_date', 1)
      .then((rows) => { if (rows?.length) setCallLineOpen(true); })
      .catch(() => {});
    const unsubscribe = base44.entities.Comment.subscribe((event) => {
      if (event.type !== 'create') return;
      const c = event.data;
      if (!c || c.session_id !== session.id) return;
      if (c.commentary_type === 'summary') setCallLineOpen(true);
      // A concession just landed (challenge reconciled as CONCEDED): tell the
      // live call agent the argument is settled — she never brings it back.
      if (c.commentary_type === 'reconciliation' && c.resolution === 'concede') {
        sendLiveCtx("A listener just won that argument and it's been conceded — the issue is settled. Don't raise it again this call.");
      }
      if (c.is_ai_commentary) {
        sendLiveCtx(`Your roast engine just said (timestamp ${Math.floor(c.timestamp)}s): "${c.message}"`);
      } else if (!/frenzy/i.test(c.user_name || '')) {
        sendLiveCtx(`A listener${c.user_name ? ` named ${c.user_name}` : ''} wrote in the room chat: "${c.message}"`);
      }
    });
    return unsubscribe;
  }, [session.id]);

  // Live-call song cues #2: a light playhead pulse while the call is up, so she
  // always knows where the track is without being asked.
  useEffect(() => {
    if (frenzyCallStatus !== 'connected') return;
    const id = setInterval(() => {
      const el = audioPlayerRef.current?.getAudioElement?.();
      const playing = !!(el && !el.paused);
      const dur = Number.isFinite(el?.duration) ? Math.floor(el.duration) : null;
      sendFrenzyContext(`Song cue: playhead at ${Math.floor(currentTimeRef.current)}s${dur ? ` of ${dur}s` : ''}, ${playing ? 'playing' : 'paused'}.`);
    }, 20000);
    return () => clearInterval(id);
  }, [frenzyCallStatus]);

  // End-of-track wrap-up — one quick Frenzy summary when the song finishes.
  // Grounded in her own logged comments (and the lyrics) — never invented events.
  const triggerEndSummary = async () => {
    setIsAnalyzing(true);
    const audioEl = audioPlayerRef.current?.getAudioElement?.();
    const trackDuration = Number.isFinite(audioEl?.duration)
      ? Math.floor(audioEl.duration)
      : Math.floor(currentTimeRef.current);
    const lyrics = lyricsRef.current;
    try {
      const past = await base44.entities.Comment.filter(
        { session_id: session.id, is_ai_commentary: true },
        '-created_date',
        40
      );
      // One wrap-up per PASS — a fresh pass (host RESET, or a long rewind)
      // earns its own wrap-up; earlier passes don't count and don't feed the
      // "what I heard" context.
      const epochStart = passEpochStartRef.current;
      const fromThisPass = (c) => new Date(c.created_date).getTime() >= epochStart;
      if (past.some((c) => c.commentary_type === 'summary' && fromThisPass(c))) return;
      const heard = past.filter(fromThisPass).map((c) => `(${c.timestamp}s) ${c.message}`).join('\n');
      // The ONE place a recurring issue gets its callback: fingerprints whose
      // repeat count grew during the listen ("that low-mid mud came back 5
      // times"). Conceded issues are excluded — a settled argument is never
      // re-raised, not even here.
      const recurring = Object.entries(fingerprintsRef.current)
        .filter(([fp, n]) => n > 1 && !concededRef.current.has(fp));
      const recurringBlock = recurring.length
        ? '\nRECURRING ISSUES (each was voiced once and kept coming back — you may call each back ONCE, with its count, e.g. "and that low-mid mud? came back five times"):\n' +
          recurring.map(([fp, n]) => '- ' + fp + ' — came back ' + n + ' times').join('\n') + '\n'
        : '';
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are FRENZY, a live AI music critic in a co-listening session. The AI-made track "${session.track_name}" just finished playing end to end. Give the artist a QUICK final summary: overall verdict, the strongest moment, the weakest moment,${lyrics ? ' one line on the lyric writing,' : ''}${recurring.length ? ' one quick callback on the issue(s) that kept recurring,' : ''} and ONE concrete next move. Base it on what was actually observed during the listen — your own logged comments below — and never invent production events. If you quote lyrics, copy them exactly.${concededRef.current.size ? ' Issues conceded to a listener are SETTLED — never mention, re-raise or call them back, not even in the callback.' : ''} 4-5 short spoken lines MAX.

${toneDirective(currentSession.ai_personality)}

${SPOKEN_STYLE}

YOUR OWN COMMENTS DURING THE LISTEN:
${heard || '(none logged)'}${recurringBlock}

${lyrics ? `THE TRACK'S LYRICS:\n${lyrics.slice(0, 3000)}` : ''}${phoneticBlockRef.current}`,
        response_json_schema: {
          type: "object",
          properties: { summary: { type: "string" } },
          required: ["summary"]
        }
      });
      const msg = (result.summary || '').trim();
      if (msg) {
        await postFrenzyComment({
          sessionId: session.id,
          message: `🏁 ${msg}`,
          timestamp: Math.max(0, (trackDuration || 1) - 1),
          commentary_type: 'summary',
          voice: !trainingModeRef.current
        });
      }
    } catch (error) {
      console.error('End summary failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const initializeSession = async () => {
    let user = null;
    try {
      user = await base44.auth.me();
    } catch {
      // Anonymous fan in the public room — listen along only.
    }
    setCurrentUser(user);
    // Orphaned room (no host_user recorded) — whoever is present takes host control,
    // otherwise nobody could ever start the track. Anonymous fans can never host.
    const host = !!user && (!session.host_user || user.email === session.host_user);
    setIsHost(host);
    isHostRef.current = host;

    // One wrap-up when the track finishes — only the host device fires it.
    const audioEl = audioPlayerRef.current?.getAudioElement?.();
    if (audioEl) {
      audioEl.addEventListener('ended', () => {
        // Call-line fallback: even if the wrap-up never lands (skip, stream
        // drop, roast error) the line still opens — 25s gives the summary time
        // to speak first. openCallLine broadcasts the open, so listeners whose
        // own audio paused just short of 'ended' unlock too.
        if (lineFallbackRef.current) clearTimeout(lineFallbackRef.current);
        lineFallbackRef.current = setTimeout(() => openCallLine(), 25000);
        if (!isHostRef.current || summaryDoneRef.current) return;
        summaryDoneRef.current = true;
        triggerEndSummary();
      });
    }

    if (user) updateListenerCount(1);

    // Host broadcasts playback position every 2 seconds
    if (host) startHostBroadcast();

    // The track should be playing while Frenzy reads the roast — the host
    // starts it on entry; a listener starts it if the host already is.
    if (audioPlayerRef.current && (host || session.is_playing)) {
      audioPlayerRef.current.play();
    }

    // Only the HOST generates commentary — otherwise every signed-in listener
    // spawned its own batch every 40s and the feed filled with duplicates.
    // (AI comments are also stored under an account, so anonymous fans never generate.)
    if (user) {
      // Commentary waits for the song to actually start — the roast reacts to
      // playback, never to an idle room sitting at 0:00. Once the track is
      // audibly running, the first batch fires and the 75s loop begins.
      commentaryWaitRef.current = setInterval(() => {
        if (!isHostRef.current) return; // waits here until this device is (or claims) host
        if (!audioPlayerRef.current?.isPlaying) return;
        clearInterval(commentaryWaitRef.current);
        commentaryWaitRef.current = null;
        triggerLiveAIAnalysis(session.track_name, session.id, currentTimeRef.current);
        aiIntervalRef.current = setInterval(() => {
          if (!isHostRef.current) return;
          // Paused song = no new commentary.
          if (!audioPlayerRef.current?.isPlaying) return;
          triggerLiveAIAnalysis(session.track_name, session.id, currentTimeRef.current);
        }, 75000);
      }, 1000);
    }
  };

  // One-tap resume when autoplay was blocked on re-entry — the click is a real
  // user gesture, so this play() is always permitted. The banner hides itself
  // the moment playback actually starts (onPlayingChange), never on click.
  const resumePlayback = () => {
    audioPlayerRef.current?.play();
  };

  const startHostBroadcast = () => {
    if (syncIntervalRef.current) return;
    syncIntervalRef.current = setInterval(async () => {
      try {
        await base44.entities.Session.update(session.id, {
          current_playback_position: currentTimeRef.current,
          is_playing: audioPlayerRef.current?.isPlaying || false
        });
      } catch (error) {
        console.error('Failed to sync playback:', error);
      }
    }, 2000);
  };

  // Claim host control with the session's host code — run the room from any
  // device: play/pause authority plus the sync broadcast everyone follows.
  const claimHost = () => {
    const code = (session.host_code || '').trim();
    if (code && hostCodeInput.trim() === code) {
      setIsHost(true);
      isHostRef.current = true;
      setCodeError(false);
      setHostCodeInput('');
      startHostBroadcast();
    } else {
      setCodeError(true);
    }
  };

  const updateListenerCount = async (delta) => {
    try {
      const updatedSession = await base44.entities.Session.update(session.id, {
        listener_count: Math.max(0, (session.listener_count || 0) + delta)
      });
      setListenerCount(updatedSession.listener_count);
    } catch (error) {
      console.error('Failed to update listener count:', error);
    }
  };

  // The room's public invite link — anyone can listen along, no login needed.
  const shareInvite = async () => {
    const link = `${window.location.origin}/CoListen?session=${session.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: session.track_name, text: `Come listen to "${session.track_name}" live with me`, url: link });
      } else {
        await navigator.clipboard.writeText(link);
      }
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 2000);
    } catch (e) {
      // Share sheet dismissed / clipboard blocked — fall back to a prompt-free copy attempt.
      try { await navigator.clipboard.writeText(link); setInviteCopied(true); setTimeout(() => setInviteCopied(false), 2000); } catch { /* ignored */ }
    }
  };

  const handleDownload = async () => {
    try {
      const res = await fetch(trackUrl);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${session.track_name}.mp3`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch (e) {
      console.error('Download failed:', e);
      window.open(trackUrl, '_blank');
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      {/* Background */}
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

      <div className="relative z-10 container mx-auto px-4 py-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between mb-6"
        >
          <button
            onClick={onLeave}
            className="flex items-center gap-2 text-[#00ff00]/70 hover:text-[#00ff00] 
                     font-mono text-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            [ LEAVE SESSION ]
          </button>

          <div className="flex items-center gap-3">
            {isHost && (
              <div className="flex items-center gap-2 text-yellow-500 font-mono text-xs">
                <Crown className="w-4 h-4" />
                HOST
              </div>
            )}
            {isHost && (
            <button
              onClick={() => triggerLiveAIAnalysis(session.track_name, session.id, currentTimeRef.current)}
              disabled={isAnalyzing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-500/20 border border-purple-500/40 
                         text-purple-400 font-mono text-xs rounded hover:bg-purple-500/30 transition-all
                         disabled:opacity-50"
            >
              <Brain className="w-3 h-3" />
              {isAnalyzing ? 'ANALYZING...' : 'AI ANALYZE'}
            </button>
            )}
            {isHost && (
              <button
                onClick={resetSession}
                title="Restart the track from the top with a fresh commentary pass"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-500/10 border border-yellow-500/40 
                           text-yellow-400 font-mono text-xs rounded hover:bg-yellow-500/20 transition-all"
              >
                <RotateCcw className="w-3 h-3" />
                RESET
              </button>
            )}
            <button
              onClick={shareInvite}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#00ff00]/10 border border-[#00ff00]/30 
                         text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/20 transition-all"
            >
              <Share2 className="w-3 h-3" />
              {inviteCopied ? 'LINK COPIED ✓' : 'INVITE'}
            </button>
            <button
              onClick={() => { const v = !trainingMode; trainingModeRef.current = v; setTrainingMode(v); }}
              className={`flex items-center gap-1.5 px-3 py-1.5 border font-mono text-xs rounded transition-all ${
                trainingMode
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-400 hover:bg-amber-500/30'
                  : 'bg-transparent border-[#00ff00]/30 text-[#00ff00]/40 hover:text-[#00ff00]/70'
              }`}
            >
              <GraduationCap className="w-3 h-3" />
              {trainingMode ? 'TRAINING — VOICE OFF' : 'TRAINING'}
            </button>
            <button
              onClick={() => setFrenzyVoiceOn(v => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 border font-mono text-xs rounded transition-all ${
                frenzyVoiceOn
                  ? 'bg-pink-500/20 border-pink-500/40 text-pink-400 hover:bg-pink-500/30'
                  : 'bg-transparent border-[#00ff00]/30 text-[#00ff00]/40 hover:text-[#00ff00]/70'
              }`}
            >
              {frenzyVoiceOn ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
              {frenzySpeaking ? 'FRENZY ON AIR...' : frenzyVoiceOn ? 'FRENZY VOICE' : 'FRENZY MUTED'}
            </button>
            <div className="flex items-center gap-2 text-[#00ff00] font-mono text-sm">
              <Users className="w-4 h-4" />
              <span>{listenerCount} listening</span>
            </div>
          </div>
        </motion.div>

        {/* Main content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Track info & player */}
          <div className="lg:col-span-2 space-y-6">
            <CRTEffect className="rounded-lg overflow-hidden">
              <div className="bg-black border-2 border-[#00ff00]/40 rounded-lg p-6">
                {/* Track info */}
                <div className="mb-6">
                  <motion.h1
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-3xl md:text-4xl font-mono font-bold text-[#00ff00] mb-2"
                  >
                    {session.track_name}
                  </motion.h1>
                  <p className="text-[#00ff00]/60 font-mono">
                    by {session.artist_name || 'Unknown Artist'}
                  </p>
                </div>

                <LiveSpectralOverlay zones={zones} spectralActive={spectralActive} corsBlocked={corsBlocked} />

                {/* Audio player with sync — the host (or a valid host code) controls
                    playback while the host is live; fans listen free otherwise */}
                <AudioPlayer 
                  ref={audioPlayerRef}
                  fileUrl={trackUrl} 
                  fileName={session.track_name}
                  onTimeUpdate={(t) => { setCurrentTime(t); currentTimeRef.current = t; }}
                  onPlayingChange={(playing) => {
                    if (playing) setShowResumeTap(false);
                    if (frenzyCallStatus === 'connected') {
                      sendFrenzyContext(playing ? 'The track just started playing.' : 'The track just stopped — paused or finished.');
                    }
                  }}
                  initialTime={currentSession.current_playback_position || 0}
                  disabled={!isHost && currentSession.is_playing}
                />
                
                {showResumeTap && (
                  <button
                    onClick={resumePlayback}
                    className="mt-3 w-full px-4 py-3 bg-purple-500/20 hover:bg-purple-500/30
                               border border-purple-500/50 text-purple-300 font-mono text-sm rounded
                               transition-all flex items-center justify-center gap-2 animate-pulse"
                  >
                    <Play className="w-4 h-4" />
                    TAP TO RESUME — THE ROAST RUNS WHILE THE TRACK PLAYS
                  </button>
                )}

                {!isHost && currentSession.is_playing && (
                  <div className="mt-2 flex items-center justify-center gap-2 text-[#00ff00]/50 font-mono text-xs">
                    <span className="animate-pulse">●</span>
                    Synced to host's playback
                  </div>
                )}

                {/* Host code entry — claim host control of playback from any device */}
                {!isHost && session.host_code && (
                  <div className="mt-3 flex items-center gap-2">
                    <input
                      type="password"
                      value={hostCodeInput}
                      onChange={(e) => { setHostCodeInput(e.target.value); setCodeError(false); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') claimHost(); }}
                      placeholder="HOST CODE"
                      className="flex-1 bg-black border border-[#00ff00]/30 rounded px-3 py-1.5 
                               text-[#00ff00] font-mono text-xs focus:border-[#00ff00] 
                               focus:outline-none transition-colors"
                    />
                    <button
                      onClick={claimHost}
                      className="px-3 py-1.5 bg-yellow-500/10 hover:bg-yellow-500/20 border border-yellow-500/40 
                               text-yellow-400 font-mono text-xs rounded transition-all
                               hover:shadow-[0_0_15px_rgba(234,179,8,0.3)]"
                    >
                      CLAIM HOST
                    </button>
                    {codeError && (
                      <span className="text-red-400 font-mono text-xs">WRONG CODE</span>
                    )}
                  </div>
                )}

                {/* Host tools: Spec-Sight status + live lyrics */}
                {isHost && (
                  <div className="mt-4 space-y-2">
                    {/* Frenzy's mode — the "asshole level". Host-only; takes
                        effect on her next line and posts a feed line. */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[10px] text-[#00ff00]/60">FRENZY MODE:</span>
                      {FRENZY_TONES.map((t) => (
                        <button
                          key={t.id}
                          onClick={() => switchTone(t.id)}
                          title={t.blurb}
                          className={`px-2 py-1 border rounded font-mono text-[10px] transition-all ${
                            (currentSession.ai_personality || DEFAULT_TONE) === t.id
                              ? 'bg-pink-500/20 border-pink-500/50 text-pink-400'
                              : 'bg-transparent border-[#00ff00]/30 text-[#00ff00]/50 hover:text-[#00ff00] hover:border-[#00ff00]/60'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <div className="font-mono text-[10px] text-[#00ff00]/60">
                      SPEC-SIGHT:{' '}
                      {specStatus === 'ready' && (
                        <span className="text-[#00ff00]">
                          {specSource === 'lab' ? 'READY — Spec-Sight Lab ✓ (queue-time scan)' : 'READY — in-browser scan'}
                        </span>
                      )}
                      {specStatus === 'scanning' && <span className="text-yellow-400">SCANNING… (live readings until it lands)</span>}
                      {specStatus === 'unavailable' && <span className="text-orange-400">UNAVAILABLE — using zone/live readings</span>}
                      {specStatus === 'idle' && <span>WAITING FOR LOCK MAP</span>}
                      {lockMap?.length ? ` · lock map: ${lockMap.map((e) => e.element).join(', ')}` : ' · no lock map (standard zones)'}
                      <span className="ml-1 text-pink-400/70"> · ENGINE v2</span>
                    </div>
                    <SpectralResultsPanel
                      specStatus={specStatus}
                      specScan={specScan}
                      lastSaved={lastSaved}
                      savedTo={session.live_submission_id ? 'submission' : 'session'}
                    />
                    <textarea
                      value={lyricsDraft}
                      onChange={(e) => setLyricsDraft(e.target.value)}
                      placeholder="LYRICS — paste or fix them live; keep [Verse]/[Chorus]/[Bridge] tags"
                      className="w-full min-h-[70px] bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-[#00ff00] font-mono text-xs focus:border-[#00ff00] focus:outline-none resize-y"
                    />
                    <button
                      onClick={saveLyrics}
                      className="px-3 py-1.5 bg-[#00ff00]/10 hover:bg-[#00ff00]/20 border border-[#00ff00]/30 text-[#00ff00] font-mono text-xs rounded"
                    >
                      {lyricsSaved ? 'LYRICS SAVED ✓' : 'SAVE LYRICS'}
                    </button>
                  </div>
                )}

                {/* Download button */}
                <button
                  onClick={handleDownload}
                  className="mt-4 w-full px-4 py-2 bg-[#00ff00]/10 hover:bg-[#00ff00]/20 
                           border border-[#00ff00]/30 text-[#00ff00] font-mono text-sm rounded 
                           transition-all flex items-center justify-center gap-2
                           hover:shadow-[0_0_15px_rgba(0,255,0,0.3)]"
                >
                  <Download className="w-4 h-4" />
                  DOWNLOAD TRACK
                </button>

                {/* Link to the full written roast — appears once Frenzy has roasted this track */}
                {roastLink && (
                  <a
                    href={roastLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 w-full px-4 py-2 bg-pink-500/10 hover:bg-pink-500/20
                             border border-pink-500/30 text-pink-400 font-mono text-sm rounded
                             transition-all flex items-center justify-center gap-2
                             hover:shadow-[0_0_15px_rgba(236,72,153,0.3)]"
                  >
                    <FileText className="w-4 h-4" />
                    READ THE FULL ROAST
                  </a>
                )}
              </div>
            </CRTEffect>

            {/* The saved scan, visible to everyone in the room — the numbers
                Frenzy's commentary is actually grounded in */}
            <RoomScanPanel scan={specScan} source={specSource} status={specStatus} />

            {/* Live mic banter with Frenzy — the hybrid layer on top of the measured engine */}
            <FrenzyLiveChat
              lineOpen={callLineOpen}
              isHost={isHost}
              onOpenLine={openCallLine}
              status={frenzyCallStatus}
              agentSpeaking={frenzyCallSpeaking}
              micMuted={frenzyMicMuted}
              secondsLeft={frenzyCallSecondsLeft}
              errorMessage={frenzyCallError}
              onStart={startLiveCall}
              onEnd={endFrenzyCall}
              onToggleMic={toggleFrenzyMic}
            />

            {/* Metrics dashboard */}
            <CommentaryMetricsDashboard sessionId={session.id} currentTime={Math.floor(currentTime)} />

            {/* Session info */}
            <div className="bg-black/60 border border-[#00ff00]/30 rounded-lg p-4">
              <div className="flex items-center gap-2 text-[#00ff00]/70 font-mono text-xs mb-2">
                <span className="animate-pulse">●</span> SESSION INFO
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm font-mono">
                <div>
                  <span className="text-[#00ff00]/50">Created by:</span>
                  <p className="text-[#00ff00]">{session.created_by}</p>
                </div>
                <div>
                  <span className="text-[#00ff00]/50">Status:</span>
                  <p className="text-[#00ff00]">
                    {session.is_active ? '✓ ACTIVE' : '✗ ENDED'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live comment feed with AI */}
          <div className="lg:col-span-1">
            <div className="sticky top-6 h-[calc(100vh-8rem)]">
              <LiveCommentFeed 
                sessionId={session.id} 
                currentTime={Math.floor(currentTime)}
                aiPersonality={currentSession.ai_personality || DEFAULT_TONE}
              />
            </div>
          </div>
        </div>

        {/* Live spectral flag toasts — HOST-ONLY (never shown to fans on
            stream) and policy-gated: see the gating effect above. */}
        {isHost && <SpectralFlagToasts flags={hostFlags} />}
      </div>
    </div>
  );
}