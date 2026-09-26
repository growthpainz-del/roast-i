import { useCallback, useEffect, useRef, useState } from 'react';

// Auto-cued audio for the ear-verify wizard: seeks to just before the zone's
// measured peak timestamp, loops a short window around it, and reports
// autoplay blocks so the UI can fall back to a tap-to-listen button
// (browsers block unmuted autoplay without a user gesture).
export function useEarAudio(src) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const windowRef = useRef(null);
  // True once the fan taps pause — auto-cues then re-seek silently instead
  // of forcing playback back on. Only an explicit play clears it.
  const userPausedRef = useRef(false);

  useEffect(() => {
    if (!src) return undefined;
    const audio = new Audio();
    audio.src = src;
    audio.preload = 'auto';
    audioRef.current = audio;
    const onTime = () => {
      setTime(audio.currentTime);
      const w = windowRef.current;
      if (w && !audio.paused && audio.currentTime >= w.end) {
        audio.currentTime = w.start;
      }
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onMeta = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('loadedmetadata', onMeta);
    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('loadedmetadata', onMeta);
      audioRef.current = null;
    };
  }, [src]);

  const cue = useCallback((peakTs) => {
    const audio = audioRef.current;
    if (!audio) return;
    const start = Math.max(0, peakTs - 1.5);
    windowRef.current = { start, end: peakTs + 4.5 };
    audio.currentTime = start;
    if (userPausedRef.current) return;
    audio
      .play()
      .then(() => setBlocked(false))
      .catch(() => setBlocked(true));
  }, []);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      userPausedRef.current = false;
      const w = windowRef.current;
      if (w && (audio.currentTime < w.start || audio.currentTime >= w.end)) {
        audio.currentTime = w.start;
      }
      audio
        .play()
        .then(() => setBlocked(false))
        .catch(() => setBlocked(true));
    } else {
      userPausedRef.current = true;
      audio.pause();
    }
  }, []);

  // Hard stop — used when the wizard leaves the listening step, so the cued
  // loop never keeps playing into the done screen.
  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    userPausedRef.current = true;
    audio.pause();
  }, []);

  // Free scrub — moves the playhead with NO loop window. Used by the
  // quick-mode section marker so fans can roam the track while marking
  // section starts (cue()'s window would snap them back into a loop).
  const seek = useCallback((ts) => {
    const audio = audioRef.current;
    if (!audio) return;
    windowRef.current = null;
    audio.currentTime = Math.max(0, Number(ts) || 0);
  }, []);

  return { playing, blocked, time, duration, cue, toggle, stop, seek };
}