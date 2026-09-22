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
  const windowRef = useRef(null);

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
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audioRef.current = null;
    };
  }, [src]);

  const cue = useCallback((peakTs) => {
    const audio = audioRef.current;
    if (!audio) return;
    const start = Math.max(0, peakTs - 1.5);
    windowRef.current = { start, end: peakTs + 4.5 };
    audio.currentTime = start;
    audio
      .play()
      .then(() => setBlocked(false))
      .catch(() => setBlocked(true));
  }, []);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      const w = windowRef.current;
      if (w && (audio.currentTime < w.start || audio.currentTime >= w.end)) {
        audio.currentTime = w.start;
      }
      audio
        .play()
        .then(() => setBlocked(false))
        .catch(() => setBlocked(true));
    } else {
      audio.pause();
    }
  }, []);

  return { playing, blocked, time, cue, toggle };
}