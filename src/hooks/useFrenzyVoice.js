import { useCallback, useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { cleanForSpeech } from '@/lib/frenzyVoiceLines';
import { normalizeStorageUrl } from '@/lib/storageUrl';

// Frenzy's spoken-commentary voice — her custom ElevenLabs voice, generated
// server-side by the frenzySpeak function (key + voice ID live in secrets).

// Track volume while Frenzy is talking — she never gets buried (her own rule).
const DUCK_LEVEL = 0.25;
// Quick reactions ("ok, I see") only dip the track a little — a full duck for
// every interjection would keep yanking the song down.
const LIGHT_DUCK_LEVEL = 0.6;
const MAX_QUEUE = 30;

/**
 * Speaks live AI roast commentary aloud in Frenzy's voice.
 * Subscribes to the room's comment feed; every new is_ai_commentary comment
 * is queued, converted to speech via GenerateSpeech, and played — with the
 * co-listen track ducked underneath so her voice always cuts through.
 */
export function useFrenzyVoice({ sessionId, audioPlayerRef, enabled = false }) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const queueRef = useRef([]);
  const pendingRef = useRef([]);
  const tickerRef = useRef(null);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const enabledRef = useRef(enabled);
  const speechRef = useRef(null);
  const pendingResolveRef = useRef(null);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const duckTrack = (level = DUCK_LEVEL) => {
    const el = audioPlayerRef?.current?.getAudioElement?.();
    if (el && el.volume > level) {
      el.dataset.frenzyPrevVolume = String(el.volume);
      el.volume = level;
    }
  };

  const restoreTrack = () => {
    const el = audioPlayerRef?.current?.getAudioElement?.();
    if (el && el.dataset.frenzyPrevVolume !== undefined) {
      el.volume = parseFloat(el.dataset.frenzyPrevVolume);
      delete el.dataset.frenzyPrevVolume;
    }
  };

  const stopSpeech = useCallback(() => {
    if (speechRef.current) {
      speechRef.current.pause();
      speechRef.current.removeAttribute('src');
      speechRef.current = null;
    }
    restoreTrack();
    // Unblock the play promise so the worker loop can exit cleanly.
    pendingResolveRef.current?.();
    pendingResolveRef.current = null;
  }, []);

  const speakNext = useCallback(async () => {
    if (busyRef.current || queueRef.current.length === 0) return;
    const { text, light, audioUrl, kind } = queueRef.current.shift();
    busyRef.current = true;
    setIsSpeaking(true);
    try {
      // Every listener plays the SAME pre-rendered clip saved on the comment —
      // anonymous fans included (they can't call frenzySpeak themselves).
      // Older comments without a clip fall back to live synthesis (signed-in only).
      let src = normalizeStorageUrl(audioUrl) || null;
      if (!src) {
        const res = await base44.functions.invoke('frenzySpeak', { text: cleanForSpeech(text), kind });
        src = `data:audio/mpeg;base64,${res.data.audio_b64}`;
      }
      if (!mountedRef.current || !enabledRef.current) return;
      await new Promise((resolve) => {
        const audio = new Audio(src);
        speechRef.current = audio;
        pendingResolveRef.current = resolve;
        duckTrack(light ? LIGHT_DUCK_LEVEL : DUCK_LEVEL);
        audio.onended = resolve;
        audio.onerror = resolve;
        audio.play().catch(resolve);
      });
    } catch (error) {
      console.error('Frenzy voice failed:', error);
    } finally {
      speechRef.current = null;
      pendingResolveRef.current = null;
      restoreTrack();
      busyRef.current = false;
      setIsSpeaking(false);
      if (mountedRef.current && enabledRef.current && queueRef.current.length > 0) {
        speakNext();
      }
    }
  }, []);

  const enqueue = useCallback((message, light = false, audioUrl = null, kind = 'critique') => {
    if (!message || queueRef.current.length >= MAX_QUEUE) return;
    queueRef.current.push({ text: message, light, audioUrl, kind });
    speakNext();
  }, [speakNext]);

  // Listen for new AI commentary in this session and speak it live — but only
  // once the playhead reaches the comment's timestamp. A comment created while
  // the song is paused (or still ahead of the playhead) is held pending and
  // spoken when the listener actually gets there; nothing is voiced over an
  // idle room.
  useEffect(() => {
    mountedRef.current = true;
    const unsubscribe = base44.entities.Comment.subscribe((event) => {
      if (event.type !== 'create') return;
      const comment = event.data;
      if (!comment || comment.session_id !== sessionId || !comment.is_ai_commentary) return;
      if (!enabledRef.current) return;
      const el = audioPlayerRef?.current?.getAudioElement?.();
      const at = Number(comment.timestamp);
      const light = comment.commentary_type === 'reaction';
      const kind = light ? 'reaction' : comment.commentary_type === 'summary' ? 'summary' : 'critique';
      const audioUrl = comment.audio_url || null;
      // The end-of-track summary speaks right away — the song is over,
      // so there's no playhead left to wait for.
      if (comment.commentary_type === 'summary') {
        enqueue(comment.message, false, audioUrl, kind);
        return;
      }
      if (Number.isFinite(at) && (!el || el.paused || el.currentTime + 0.25 < at)) {
        pendingRef.current.push({ text: comment.message, at, light, audioUrl, kind });
      } else {
        enqueue(comment.message, light, audioUrl, kind);
      }
    });
    // Release pending comments as the playhead reaches them.
    tickerRef.current = setInterval(() => {
      const el = audioPlayerRef?.current?.getAudioElement?.();
      if (!el || el.paused) return;
      const now = el.currentTime + 0.25;
      const due = pendingRef.current.filter(p => p.at <= now);
      if (due.length === 0) return;
      pendingRef.current = pendingRef.current.filter(p => p.at > now);
      due.forEach(p => enqueue(p.text, p.light, p.audioUrl, p.kind));
    }, 500);
    return () => {
      mountedRef.current = false;
      unsubscribe();
      if (tickerRef.current) clearInterval(tickerRef.current);
      tickerRef.current = null;
      stopSpeech();
      queueRef.current = [];
      pendingRef.current = [];
    };
  }, [sessionId, enqueue, stopSpeech]);

  // The PLAYER owns her voice: pausing the track stops Frenzy mid-sentence and
  // drops what she was about to say next; resuming playback lets her continue.
  // (Timestamped pending comments are untouched — those wait for the playhead
  // either way, so a pause simply holds them.)
  useEffect(() => {
    if (!enabled) return;
    const handlePause = () => {
      stopSpeech();
      queueRef.current = [];
    };
    const handlePlay = () => {
      if (!busyRef.current && queueRef.current.length > 0) speakNext();
    };
    let el = null;
    const attach = () => {
      el = audioPlayerRef?.current?.getAudioElement?.();
      if (!el) return false;
      el.addEventListener('pause', handlePause);
      el.addEventListener('play', handlePlay);
      return true;
    };
    if (attach()) {
      return () => {
        el.removeEventListener('pause', handlePause);
        el.removeEventListener('play', handlePlay);
      };
    }
    // The audio element may not exist yet (player still mounting) — retry until it does.
    const poll = setInterval(() => {
      if (attach()) clearInterval(poll);
    }, 500);
    return () => {
      clearInterval(poll);
      el?.removeEventListener('pause', handlePause);
      el?.removeEventListener('play', handlePlay);
    };
  }, [enabled, speakNext, stopSpeech]);

  // Muting her stops the current speech and clears the queue;
  // unmuting resumes with anything still waiting.
  useEffect(() => {
    if (!enabled) {
      stopSpeech();
      queueRef.current = [];
      pendingRef.current = [];
    } else if (queueRef.current.length > 0 && !busyRef.current) {
      speakNext();
    }
  }, [enabled, speakNext, stopSpeech]);

  return { isSpeaking };
}