import { useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { computeZones, measureRange, ZONES } from '@/lib/spectralAnalysis';

const SAMPLE_INTERVAL_MS = 250;
const PERSIST_INTERVAL_MS = 5000;
const ENERGY_THRESHOLD_LOW = 0.30;
const MUD_THRESHOLD = 0.75;

export function useLiveSpectralAnalysis({ audioPlayerRef, trackName, sessionId, getCurrentTime, lockMapOverride }) {
  const [zones, setZones] = useState([]);
  const [flags, setFlags] = useState([]);
  const [spectralActive, setSpectralActive] = useState(false);
  const [corsBlocked, setCorsBlocked] = useState(false);

  const ctxRef = useRef(null);
  const analyserRef = useRef(null);
  const sampleIntervalRef = useRef(null);
  const persistTimerRef = useRef(null);
  const pollIntervalRef = useRef(null);
  const lockMapRef = useRef([]);
  const snapshotBufferRef = useRef([]);
  const activeFlagsRef = useRef(new Set());
  const corsCheckedRef = useRef(false);
  const wasPlayingRef = useRef(false);
  const getCurrentTimeRef = useRef(getCurrentTime);

  getCurrentTimeRef.current = getCurrentTime;

  // Resolve lock map for the track
  useEffect(() => {
    // A room opened from the roast pan passes the submission's OWN intent lock
    // map — no fragile track-name match (a stray quote in a name broke it).
    if (Array.isArray(lockMapOverride) && lockMapOverride.length > 0) {
      lockMapRef.current = lockMapOverride;
      return;
    }
    if (!trackName) return;
    let cancelled = false;
    (async () => {
      try {
        const intents = await base44.entities.DeclaredIntent.filter(
          { track_name: trackName }, '-created_date', 1
        );
        if (!cancelled && intents?.length > 0 && intents[0].lock_map?.length > 0) {
          lockMapRef.current = intents[0].lock_map;
          return;
        }
        const analyses = await base44.entities.Analysis.filter(
          { track_name: trackName }, '-created_date', 1
        );
        if (!cancelled && analyses?.length > 0 && analyses[0].lock_map?.length > 0) {
          lockMapRef.current = analyses[0].lock_map;
          return;
        }
        if (!cancelled) {
          lockMapRef.current = ZONES.map(z => ({ element: z.key, hz_range: [z.min, z.max] }));
        }
      } catch (e) {
        console.error('Lock map resolution failed:', e);
        if (!cancelled) {
          lockMapRef.current = ZONES.map(z => ({ element: z.key, hz_range: [z.min, z.max] }));
        }
      }
    })();
    return () => { cancelled = true; };
  }, [trackName, lockMapOverride]);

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

      // Flag detection — buried vocals and mud
      const newFlags = [];
      for (const el of elementMeasurements) {
        const elName = (el.element || '').toLowerCase();
        const isVocal = /vocal|voice|lead|rap|whisper|chant/.test(elName);
        if (isVocal && el.measured_energy < ENERGY_THRESHOLD_LOW) {
          const flagKey = `buried_vocal_${el.element}_${Math.floor(currentTime)}`;
          if (!activeFlagsRef.current.has(flagKey)) {
            activeFlagsRef.current.add(flagKey);
            newFlags.push({
              id: flagKey,
              type: 'buried_vocal',
              element: el.element,
              energy: el.measured_energy,
              timestamp: currentTime,
              message: `"${el.element}" energy ${el.measured_energy.toFixed(2)} below ${ENERGY_THRESHOLD_LOW} at ${formatTime(currentTime)}`,
            });
          }
        }
      }

      const lowMid = zoneData.find(z => z.zone === 'low_mid');
      if (lowMid && lowMid.energy > MUD_THRESHOLD) {
        const mudKey = `mud_${Math.floor(currentTime)}`;
        if (!activeFlagsRef.current.has(mudKey)) {
          activeFlagsRef.current.add(mudKey);
          newFlags.push({
            id: mudKey,
            type: 'mud',
            zone: 'low_mid',
            energy: lowMid.energy,
            timestamp: currentTime,
            message: `Low-mid zone ${(lowMid.energy * 100).toFixed(0)}% saturated at ${formatTime(currentTime)}`,
          });
        }
      }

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
      if (buffer.length === 0 || !trackName) return;

      const latest = buffer[buffer.length - 1];
      snapshotBufferRef.current = [];

      try {
        await base44.functions.invoke('ingestSpectralAnalysis', {
          source: 'live_co_listen',
          track_id: trackName,
          suno_link: null,
          elements: latest.elements.map(el => ({
            element: el.element,
            declared_range: el.declared_range,
            measured_peak_hz: el.measured_peak_hz,
            measured_energy: el.measured_energy,
            within_lock: el.within_lock,
            note: `Live key-frame at ${formatTime(latest.timestamp)} (250ms capture, session ${sessionId || 'unknown'})`,
          })),
          save_to_drive: false,
        });
      } catch (e) {
        // 404 if no Analysis entity exists for this track — live analysis continues in-memory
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
  }, [trackName, sessionId, audioPlayerRef]);

  return { zones, flags, spectralActive, corsBlocked };
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}