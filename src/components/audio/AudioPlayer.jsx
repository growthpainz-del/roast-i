import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, Volume2, VolumeX } from 'lucide-react';
import { normalizeStorageUrl } from '@/lib/storageUrl';

const AudioPlayer = React.forwardRef(({ fileUrl, fileName, onTimeUpdate, onSeekReady, onPlayingChange, initialTime = 0, disabled = false }, ref) => {
  const audioRef = useRef(null);

  // Web Audio FFT (live spectral analysis) only receives real data when the
  // browser loads the audio as a CORS request. Without crossorigin, cross-origin
  // audio plays fine but the analyser is fed silence ("CORS" banner). Only
  // request CORS mode from hosts that serve it — base44 file storage does;
  // arbitrary hosts (Suno CDN etc.) don't, and would fail to load entirely.
  const srcUrl = normalizeStorageUrl(fileUrl);
  const crossOrigin = (() => {
    try {
      const u = new URL(srcUrl, window.location.href);
      if (u.protocol === 'blob:' || u.protocol === 'data:') return 'anonymous';
      if (u.origin === window.location.origin) return 'anonymous';
      if (/(^|\.)base44\.(app|com)$/.test(u.hostname)) return 'anonymous';
      return undefined;
    } catch {
      return undefined;
    }
  })();
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialTime);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  const setPlayState = (playing) => {
    setIsPlaying(playing);
    if (onPlayingChange) onPlayingChange(playing);
  };

  React.useImperativeHandle(ref, () => ({
    seekTo: (time) => {
      if (audioRef.current) {
        audioRef.current.currentTime = time;
        setCurrentTime(time);
      }
    },
    play: () => {
      const el = audioRef.current;
      if (!el) return;
      // Autoplay can refuse on re-entry (activation race) — retry once briefly
      // before giving up; the room surfaces a one-tap resume when it does.
      el.play().then(() => setPlayState(true)).catch(() => {
        setTimeout(() => el.play().then(() => setPlayState(true)).catch(() => {}), 800);
      });
    },
    pause: () => { audioRef.current?.pause(); setPlayState(false); },
    restart: () => {
      if (audioRef.current) { audioRef.current.currentTime = 0; setCurrentTime(0); audioRef.current.play().then(() => setPlayState(true)).catch(() => {}); }
    },
    isPlaying: isPlaying,
    getAudioElement: () => audioRef.current
  }));

  useEffect(() => {
    if (onSeekReady && audioRef.current) {
      onSeekReady((time) => {
        if (audioRef.current) {
          audioRef.current.currentTime = time;
          // Resume playback after seeking via timestamp link
          audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
        }
      });
    }
  }, [onSeekReady]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      if (onTimeUpdate) onTimeUpdate(audio.currentTime);
    };
    const handleLoadedMetadata = () => {
      setDuration(audio.duration);
      if (initialTime > 0) {
        audio.currentTime = initialTime;
      }
    };
    const handleEnded = () => setPlayState(false);

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [initialTime]);

  const togglePlay = () => {
    if (disabled) return;
    
    if (isPlaying) {
      audioRef.current?.pause();
      setPlayState(false);
    } else {
      audioRef.current?.play().then(() => setPlayState(true)).catch(() => {});
    }
  };

  const handleSeek = (e) => {
    if (disabled) return;
    
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = x / rect.width;
    const newTime = percentage * duration;
    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
    }
  };

  const toggleMute = () => {
    if (audioRef.current) {
      audioRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const handleVolumeChange = (e) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    if (audioRef.current) {
      audioRef.current.volume = newVolume;
    }
  };

  const formatTime = (time) => {
    if (isNaN(time)) return '0:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black/80 border-2 border-[#00ff00]/40 rounded-lg p-4 backdrop-blur-sm"
    >
      <audio ref={audioRef} src={srcUrl} crossOrigin={crossOrigin} />
      
      <div className="space-y-3">
        {/* File name */}
        <div className="flex items-center gap-2 text-[#00ff00]/70 font-mono text-xs">
          <span className="animate-pulse">●</span>
          <span className="truncate">{fileName || 'Audio Track'}</span>
        </div>

        {/* Progress bar */}
        <div 
          className={`h-2 bg-[#00ff00]/10 rounded relative overflow-hidden group ${
            disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
          }`}
          onClick={handleSeek}
        >
          <motion.div
            className="h-full bg-[#00ff00] rounded"
            style={{ 
              width: `${progress}%`,
              boxShadow: '0 0 10px rgba(0, 255, 0, 0.6)',
            }}
          />
          {!disabled && (
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity">
              <div className="h-full bg-[#00ff00]/20" />
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Play/Pause */}
            <button
              onClick={togglePlay}
              disabled={disabled}
              className="w-8 h-8 flex items-center justify-center bg-[#00ff00]/20 hover:bg-[#00ff00]/30 
                       border border-[#00ff00]/40 rounded transition-all
                       hover:shadow-[0_0_15px_rgba(0,255,0,0.4)]
                       disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 text-[#00ff00]" fill="currentColor" />
              ) : (
                <Play className="w-4 h-4 text-[#00ff00]" fill="currentColor" />
              )}
            </button>

            {/* Time */}
            <span className="text-[#00ff00] font-mono text-xs">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          {/* Volume controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleMute}
              className="text-[#00ff00]/70 hover:text-[#00ff00] transition-colors"
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              className="w-16 h-1 bg-[#00ff00]/20 rounded appearance-none cursor-pointer
                       [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 
                       [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-[#00ff00] 
                       [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:cursor-pointer"
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
});

AudioPlayer.displayName = 'AudioPlayer';

export default AudioPlayer;