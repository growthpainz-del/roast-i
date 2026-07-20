import React, { useState, useRef } from 'react';
import { Upload, Music, FileAudio } from 'lucide-react';
import { motion } from 'framer-motion';

export default function UploadZone({ onUpload, isLoading }) {
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    if (e.target.files?.[0]) {
      onUpload(e.target.files[0]);
      // Reset so selecting the same file again still fires onChange
      e.target.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.[0]) {
      onUpload(e.dataTransfer.files[0]);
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
    </motion.div>
  );
}