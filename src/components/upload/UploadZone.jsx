import React, { useState, useRef } from 'react';
import { Upload, Music, FileAudio } from 'lucide-react';
import { motion } from 'framer-motion';

// SIZE GUARD — the browser decodes the ENTIRE uploaded file into a float32
// AudioBuffer before any analysis runs (downsample happens AFTER decode).
// A large compressed file (MP3/FLAC/M4A) blows the tab's RAM ceiling and the
// OS hard-kills the process — not a catchable JS exception, just a silent tab
// death. The guard threshold is set well below the observed OOM point (42MB
// crashed in testing) to leave margin across devices/mobile/heavier sessions.
// WAV EXEMPTION: uncompressed PCM WAVs no longer take that path — the streaming
// decoder (lib/streamingWavDecode.js) reads them chunk-by-chunk and downsamples
// on the fly, so the full-resolution buffer never exists in RAM. Large WAVs
// are accepted up to a sanity ceiling (the scan still materializes the final
// scan-rate mono buffer). When the guard trips on a compressed file, route to
// the SpecNo-direct + import path (server-side decode, browser only holds JSON).
const MAX_SAFE_UPLOAD_BYTES = 25 * 1024 * 1024; // 25MB — margin below observed 42MB OOM
const MAX_STREAMABLE_WAV_BYTES = 400 * 1024 * 1024; // 400MB sanity ceiling for streaming WAVs
const isWavFile = (f) => /\.wav$/i.test(f.name || '') || /wav|wave/i.test(f.type || '');
const exceedsGuard = (f) =>
  f.size > MAX_SAFE_UPLOAD_BYTES && !(isWavFile(f) && f.size <= MAX_STREAMABLE_WAV_BYTES);

export default function UploadZone({ onUpload, isLoading }) {
  const [dragOver, setDragOver] = useState(false);
  const [sizeWarning, setSizeWarning] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    if (e.target.files?.[0]) {
      const f = e.target.files[0];
      if (exceedsGuard(f)) {
        const mb = (f.size / (1024 * 1024)).toFixed(1);
        setSizeWarning(`${mb}MB is too large for in-browser decode — this tab can crash. Run SpecNo direct on the file and import the measured JSON instead.`);
        e.target.value = '';
        return;
      }
      setSizeWarning(null);
      onUpload(f);
      // Reset so selecting the same file again still fires onChange
      e.target.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.[0]) {
      const f = e.dataTransfer.files[0];
      if (exceedsGuard(f)) {
        const mb = (f.size / (1024 * 1024)).toFixed(1);
        setSizeWarning(`${mb}MB is too large for in-browser decode — this tab can crash. Run SpecNo direct on the file and import the measured JSON instead.`);
        return;
      }
      setSizeWarning(null);
      onUpload(f);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInputRef.current?.click();
    }
  };

  const handleClick = () => {
    if (isLoading) return;
    fileInputRef.current?.click();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className={`
        relative block cursor-pointer p-8 md:p-12 rounded-lg
        border-2 border-dashed transition-all duration-300
        ${dragOver 
          ? 'border-[#00ff00] bg-[#00ff00]/10 shadow-[0_0_30px_rgba(0,255,0,0.3)]' 
          : 'border-[#00ff00]/50 hover:border-[#00ff00] hover:bg-[#00ff00]/5'
        }
        ${isLoading ? 'pointer-events-none opacity-50' : ''}
      `}
      onDragOver={handleDragOver}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      aria-label="Upload audio file"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a"
        onChange={handleFileChange}
        className="sr-only"
      />
      
      <div className="flex flex-col items-center gap-4 text-center pointer-events-none">
        {/* Animated icon */}
        <motion.div
          animate={dragOver ? { scale: 1.1, rotate: [0, -5, 5, 0] } : { scale: 1 }}
          transition={{ duration: 0.3 }}
          className="relative"
        >
          <div className="absolute inset-0 blur-xl bg-[#00ff00]/30 rounded-full" />
          {dragOver ? (
            <FileAudio className="w-16 h-16 md:w-20 md:h-20 text-[#00ff00] relative z-10" />
          ) : (
            <Upload className="w-16 h-16 md:w-20 md:h-20 text-[#00ff00]/70 relative z-10" />
          )}
        </motion.div>

        <div className="space-y-2">
          <p className="text-[#00ff00] text-lg md:text-xl font-mono">
            {dragOver ? '>> DROP IT LIKE IT\'S HOT <<' : 'DROP YOUR AI BANGER HERE'}
          </p>
          <p className="text-[#00ff00]/50 text-sm font-mono">
            or click to upload • MP3, WAV, FLAC supported
          </p>
        </div>

        {/* Sound wave animation */}
        <div className="flex items-end gap-1 h-8 mt-2">
          {[...Array(12)].map((_, i) => (
            <motion.div
              key={i}
              className="w-1 bg-[#00ff00]/60 rounded-full"
              animate={{
                height: [8, 24, 12, 32, 8],
              }}
              transition={{
                duration: 1,
                repeat: Infinity,
                delay: i * 0.1,
                ease: "easeInOut",
              }}
            />
          ))}
        </div>
      </div>

      {sizeWarning && (
        <div className="mt-6 px-4 py-3 bg-amber-500/10 border border-amber-500/50 rounded font-mono text-xs text-amber-300 text-left pointer-events-auto">
          <p className="font-bold mb-1">⚠ TOO LARGE FOR BROWSER DECODE</p>
          <p className="text-amber-300/80 leading-relaxed">{sizeWarning}</p>
          <button
            onClick={(e) => { e.stopPropagation(); setSizeWarning(null); }}
            className="mt-2 text-amber-300/50 hover:text-amber-300"
          >
            [ dismiss ]
          </button>
        </div>
      )}
    </motion.div>
  );
}