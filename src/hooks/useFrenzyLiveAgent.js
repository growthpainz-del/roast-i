import { useCallback, useEffect, useRef, useState } from 'react';
import { Conversation } from '@elevenlabs/client';
import { FRENZY_AGENT_ID } from '@/lib/frenzyAgent';

// Live mic conversation with Frenzy (the banter layer of the hybrid):
// the measured roast engine keeps its own queued clips — this hook opens a
// real-time voice conversation with her ElevenLabs agent and lets the room
// push non-interrupting song cues into her live context via
// conversation.sendContextualUpdate().

// Track volume while live Frenzy is talking — same rule as the measured
// engine's clips: she never gets buried. Separate dataset key from the
// engine's ducking so the two mechanisms never clobber each other's
// restore value.
const LIVE_DUCK_LEVEL = 0.25;

// Per-call cap in seconds — the live agent bills by the minute, so no call
// runs open-ended. The room shows a countdown and the call auto-ends.
const LIVE_CALL_CAP_SECONDS = 180;

export function useFrenzyLiveAgent({ audioPlayerRef }) {
  // idle | connecting | connected | error
  const [status, setStatus] = useState('idle');
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(null);
  // The real reason a call failed, verbatim (mic denied, agent not public,
  // domain not allowlisted…) — a generic message hides the fixable cause.
  const [errorMessage, setErrorMessage] = useState(null);
  const convRef = useRef(null);
  const mutedRef = useRef(false);

  // frenzyMode fills her agent prompt's {{frenzy_mode}} dynamic variable at
  // session start (mid-call switches ride the context update instead — the
  // SDK has no setDynamicVariables). clientTools maps tool names her agent
  // may call mid-call; returning a string hands it back to her as the result.
  const start = useCallback(async ({ frenzyMode, clientTools } = {}) => {
    if (convRef.current) return;
    setStatus('connecting');
    setErrorMessage(null);
    try {
      // The SDK acquires the mic itself inside this call — asking for it here
      // first made the browser prompt twice and, on iOS, outside the gesture
      // that WebRTC needs, so the call died before it was even dialled.
      const conv = await Conversation.startSession({
        agentId: FRENZY_AGENT_ID,
        ...(frenzyMode ? { dynamicVariables: { frenzy_mode: frenzyMode } } : {}),
        ...(clientTools ? { clientTools } : {}),
        onStatusChange: (s) => {
          const v = typeof s === 'string' ? s : s?.status;
          if (v === 'connected') setStatus('connected');
          else if (v === 'disconnected' && convRef.current) setStatus('idle');
        },
        onModeChange: (m) => {
          const mode = typeof m === 'string' ? m : m?.mode;
          setAgentSpeaking(mode === 'speaking');
        },
        onDisconnect: () => {
          convRef.current = null;
          setStatus('idle');
          setAgentSpeaking(false);
          setMicMuted(false);
          setSecondsLeft(null);
          mutedRef.current = false;
        },
        onError: (e) => {
          const msg = String(e?.message || e || 'unknown error');
          console.error('Frenzy live agent error:', msg);
          setErrorMessage(msg);
          setStatus('error');
        },
      });
      convRef.current = conv;
      setStatus('connected');
    } catch (e) {
      // Mic denied or connection failed — the room keeps working without her.
      const msg = String(e?.message || e || 'unknown error');
      console.error('Frenzy live call failed to start:', msg);
      convRef.current = null;
      setErrorMessage(msg);
      setStatus('error');
      setAgentSpeaking(false);
    }
  }, []);

  const end = useCallback(async () => {
    const conv = convRef.current;
    convRef.current = null;
    setStatus('idle');
    setAgentSpeaking(false);
    setMicMuted(false);
    setSecondsLeft(null);
    setErrorMessage(null);
    mutedRef.current = false;
    try { await conv?.endSession(); } catch { /* already gone */ }
  }, []);

  // Time cap — the call auto-ends when the countdown hits zero, so a bored
  // room (or one troll) can't run the per-minute bill open-ended.
  useEffect(() => {
    if (status !== 'connected') return;
    const startedAt = Date.now();
    setSecondsLeft(LIVE_CALL_CAP_SECONDS);
    const tick = setInterval(() => {
      const left = LIVE_CALL_CAP_SECONDS - Math.floor((Date.now() - startedAt) / 1000);
      if (left <= 0) {
        clearInterval(tick);
        end();
      } else {
        setSecondsLeft(left);
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [status, end]);

  // Non-interrupting context push — her live persona sees the room without
  // being forced to respond. No-op when no call is active.
  const sendContext = useCallback((text) => {
    if (!convRef.current || !text) return;
    try {
      convRef.current.sendContextualUpdate(text);
    } catch (e) {
      console.error('Frenzy context push failed:', e?.message || e);
    }
  }, []);

  const toggleMic = useCallback(async () => {
    mutedRef.current = !mutedRef.current;
    setMicMuted(mutedRef.current);
    try { await convRef.current?.setMicMuted(mutedRef.current); } catch { /* ignore */ }
  }, []);

  // Duck the co-listen track under her live voice. Restore only when the
  // measured engine isn't ducking too (its own dataset key present).
  useEffect(() => {
    const el = audioPlayerRef?.current?.getAudioElement?.();
    if (!el) return;
    if (agentSpeaking) {
      if (el.dataset.frenzyLivePrevVolume === undefined) {
        el.dataset.frenzyLivePrevVolume = String(el.volume);
      }
      if (el.dataset.frenzyPrevVolume === undefined) el.volume = LIVE_DUCK_LEVEL;
    } else if (
      el.dataset.frenzyLivePrevVolume !== undefined &&
      el.dataset.frenzyPrevVolume === undefined
    ) {
      el.volume = parseFloat(el.dataset.frenzyLivePrevVolume);
      delete el.dataset.frenzyLivePrevVolume;
    }
  }, [agentSpeaking]);

  // Never leave an open mic session behind when the room unmounts.
  useEffect(() => () => {
    try { convRef.current?.endSession(); } catch { /* ignore */ }
    convRef.current = null;
  }, []);

  return { status, agentSpeaking, micMuted, secondsLeft, errorMessage, start, end, sendContext, toggleMic };
}