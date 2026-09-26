import { useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { computeZones, measureRange, ZONES } from '@/lib/spectralAnalysis';
import { stepSpectralFlags, formatTime } from '@/lib/spectralFlagGate';

const SAMPLE_INTERVAL_MS = 250;
const PERSIST_INTERVAL_MS = 5000;

// Live spectral analysis for a co-listen room: zone energy, element
// measurements against the room's lock map, policy-gated burial/mud flags,
// and periodic persistence of key-frames.
//
// Persistence attaches by REAL id only — never a track name. A track-name
// match was a second copy of the name-collision bug: a fan room named like
// a studio track overwrote the studio roast's spectral data every 5 seconds,
// and fan tracks without a matching roast saved nothing at all. Fan rooms
// flush onto their LiveSubmission (live_spectral); own-track rooms onto the
// session record.
//
// Lock map: resolved by the ROOM (submission intent → linked intent →, for
// own-track rooms only, name fallback) and handed in here. There is no name
// lookup in this hook — for rooms with a live_submission_id it would load a
// stranger's lock map mid-load. Until the room's resolution lands
// (lockMapResolved) we simply measure nothing at element level.
export function useLiveSpectralAnalysis({
  audioPlayerRef,
  sessionId,
  liveSubmissionId,
  getCurrentTime,
  lockMapOverride,
  lockMapResolved,
  inseparablePairs,
}) {
  const [zones, setZones] = useState([]);
  const [flags, setFlags] = useState([]);
  const [spectralActive, setSpectralActive] = useState(false);
  const [corsBlocked, setCorsBlocked] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);

  const ctxRef = useRef(null);
  const analyserRef = useRef(null);
  const sampleIntervalRef = useRef(null);
  const persistTimerRef = useRef(null);
  const pollIntervalRef = useRef(null);
  const lockMapRef = useRef([]);
  const snapshotBufferRef = useRef([]);
  // Episode state for the spectral flag gate (spectralFlagGate.js): per
  // vocal element dip/cooldown bookkeeping, and mud saturation.
  const buriedStateRef = useRef({});
  const mudArmedRef = useRef(false);
  const corsCheckedRef = useRef(false);
  const wasPlayingRef = useRef(false);
  const getCurrentTimeRef = useRef(getCurrentTime);
  // Separability pairs from the room's Spec-Sight scan — the buried-vocal
  // share excludes elements inseparable from the vocal (see spectralFlagGate).
  const inseparablePairsRef = useRef([]);

  getCurrentTimeRef.current = getCurrentTime;

  useEffect(() => {
    inseparablePairsRef.current = Array.isArray(inseparablePairs) ? inseparablePairs : [];
  }, [inseparablePairs]);

  // Lock map: the room's resolved map wins; until resolution lands we wait
  // (no element measurements); resolved-and-empty falls to standard zones.
  useEffect(() => {
    if (Array.isArray(lockMapOverride) && lockMapOverride.length > 0) {
      lockMapRef.current = lockMapOverride;
      return;
    }
    if (!lockMapResolved) return; // room still resolving — never guess by name
    lockMapRef.current = ZONES.map(z => ({ element: z.key, hz_range: [z.min, z.max] }));
  }, [lockMapOverride, lockMapResolved]);

  // Main effect: poll for playback, setup analyser, sample at 250ms, persist every 5s
  useEffect(() => {
    const sampleFrame = () => {
      const analyser = analyserRef.current;
      if (!analyser) return;

      // CORS check (first frame only — analyser outputs all zeros for cross-origin audio without CORS headers)
      if (!corsCheckedRef.current) {
        const testData = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(testData);
        let sum = 0;
        for (let i = 0; i < testData.length; i++) sum += testData[i];
        if (sum === 0) {
          setCorsBlocked(true);
          return;
        }
        corsCheckedRef.current = true;
        setCorsBlocked(false);
      }

      const currentTime = getCurrentTimeRef.current ? getCurrentTimeRef.current() : 0;

      // Zone-level energy (7 standard frequency zones)
      const zoneData = computeZones(analyser);
      setZones(zoneData);

      // Element-level measurements from the track's lock map
      const lockMap = lockMapRef.current;
      const elementMeasurements = lockMap.map(entry => {
        const hz = entry.hz_range || entry.hzRange || [100, 500];
        const { peak_hz, energy } = measureRange(analyser, hz);
        return {
          element: entry.element,
          declared_range: hz,
          measured_peak_hz: peak_hz,
          measured_energy: energy,
          within_lock: true,
        };
      });

      // Flag detection — sustained-dip burial + mud, one toast per episode
      // (see spectralFlagGate.js). Section/fingerprint/host gates live in the room.
      const { newFlags, mudArmed } = stepSpectralFlags({
        elementMeasurements,
        zoneData,
        currentTime,
        playing: !!audioPlayerRef.current?.isPlaying,
        buriedState: buriedStateRef.current,
        mudArmed: mudArmedRef.current,
        now: Date.now(),
        inseparablePairs: inseparablePairsRef.current,
      });
      mudArmedRef.current = mudArmed;

      if (newFlags.length > 0) {
        setFlags(prev => [...prev, ...newFlags].slice(-20));
      }

      // Buffer snapshot for backend persist
      snapshotBufferRef.current.push({
        timestamp: currentTime,
        elements: elementMeasurements,
        zones: zoneData,
      });
    };

    const flushToBackend = async () => {
      const buffer = snapshotBufferRef.current;
      if (buffer.length === 0) return;

      const latest = buffer[buffer.length - 1];
      snapshotBufferRef.current = [];

      // Attach by real id only — never a track name.
      const payload = {
        source: 'live_co_listen',
        suno_link: null,
        playhead_sec: latest.timestamp,
        zone_snapshot: latest.zones,
        elements: latest.elements.map(el => ({
          element: el.element,
          declared_range: el.declared_range,
          measured_peak_hz: el.measured_peak_hz,
          measured_energy: el.measured_energy,
          within_lock: el.within_lock,
          note: `Live key-frame at ${formatTime(latest.timestamp)} (250ms capture, session ${sessionId || 'unknown'})`,
        })),
        save_to_drive: false,
      };
      if (liveSubmissionId) payload.live_submission_id = liveSubmissionId;
      else if (sessionId) payload.session_id = sessionId;
      else return; // nowhere real to save — live analysis stays in-memory

      try {
        await base44.functions.invoke('ingestSpectralAnalysis', payload);
        setLastSaved({
          at: Date.now(),
          playhead: latest.timestamp,
          target: liveSubmissionId ? 'submission' : 'session',
        });
      } catch (e) {
        // Save failures are non-fatal — live analysis continues in-memory.
        console.error('Live spectral persist failed:', e?.message || e);
      }
    };

    const startSampling = () => {
      const audioEl = audioPlayerRef.current?.getAudioElement?.();
      if (!audioEl) return;

      // Reuse existing context if already created on this element (handles React strict mode re-render)
      if (audioEl._spectralCtx) {
        ctxRef.current = audioEl._spectralCtx;
        analyserRef.current = audioEl._spectralAnalyser;
      } else {
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          const ctx = new AudioCtx();
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 2048;
          analyser.smoothingTimeConstant = 0.7;
          const source = ctx.createMediaElementSource(audioEl);
          source.connect(analyser);
          analyser.connect(ctx.destination);
          audioEl._spectralCtx = ctx;
          audioEl._spectralAnalyser = analyser;
          ctxRef.current = ctx;
          analyserRef.current = analyser;
          setSpectralActive(true);
        } catch (e) {
          console.error('Spectral analyser setup failed:', e);
          return;
        }
      }

      // Resume if suspended (browser autoplay policy requires user gesture)
      if (ctxRef.current.state === 'suspended') {
        ctxRef.current.resume().catch(() => {});
      }

      if (sampleIntervalRef.current) clearInterval(sampleIntervalRef.current);
      sampleIntervalRef.current = setInterval(sampleFrame, SAMPLE_INTERVAL_MS);

      if (persistTimerRef.current) clearInterval(persistTimerRef.current);
      persistTimerRef.current = setInterval(flushToBackend, PERSIST_INTERVAL_MS);
    };

    // Poll for playback start — AudioContext can only be created after user gesture
    pollIntervalRef.current = setInterval(() => {
      const playing = audioPlayerRef.current?.isPlaying;
      if (playing && !wasPlayingRef.current) {
        wasPlayingRef.current = true;
        startSampling();
      } else if (!playing) {
        wasPlayingRef.current = false;
      }
    }, 500);

    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (sampleIntervalRef.current) clearInterval(sampleIntervalRef.current);
      if (persistTimerRef.current) clearInterval(persistTimerRef.current);
      // Flush remaining buffer on unmount
      flushToBackend();
    };
  }, [sessionId, liveSubmissionId, audioPlayerRef]);

  return { zones, flags, spectralActive, corsBlocked, lastSaved };
}