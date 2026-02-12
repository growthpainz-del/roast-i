import React from 'react';
import { motion } from 'framer-motion';
import { Upload, Music, X } from 'lucide-react';

export default function BattleUploadZone({ track1, track2, onTrack1Upload, onTrack2Upload }) {
  const handleFileChange = (e, trackSetter) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('audio/')) {
      trackSetter({ file, name: file.name });
    }
  };

  const TrackSlot = ({ track, onUpload, onRemove, label, color }) => (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`relative bg-black/60 border-2 ${color} rounded-lg p-6 h-64 flex flex-col items-center justify-center`}
    >
      <input
        type="file"
        accept="audio/*"
        onChange={(e) => handleFileChange(e, onUpload)}
        className="hidden"
        id={`${label}-upload`}
      />

      {!track ? (
        <label
          htmlFor={`${label}-upload`}
          className="cursor-pointer w-full h-full flex flex-col items-center justify-center gap-4 
                   hover:bg-white/5 transition-all rounded group"
        >
          <Upload className={`w-16 h-16 ${color.replace('border', 'text')} group-hover:scale-110 transition-transform`} />
          <div className="text-center">
            <p className={`${color.replace('border', 'text')} font-mono text-lg mb-2`}>
              {label}
            </p>
            <p className="text-[#00ff00]/50 font-mono text-xs">
              Drop audio or click to upload
            </p>
          </div>
        </label>
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-4 relative">
          <button
            onClick={() => onRemove(null)}
            className="absolute top-0 right-0 text-red-500 hover:text-red-400 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <Music className={`w-12 h-12 ${color.replace('border', 'text')}`} />
          <div className="text-center px-4">
            <p className={`${color.replace('border', 'text')} font-mono text-sm font-bold mb-1`}>
              {label}
            </p>
            <p className="text-[#00ff00] font-mono text-xs break-all">
              {track.name}
            </p>
          </div>
        </div>
      )}
    </motion.div>
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <TrackSlot
        track={track1}
        onUpload={onTrack1Upload}
        onRemove={onTrack1Upload}
        label="TRACK 1"
        color="border-red-500/50"
      />
      
      <div className="hidden md:flex items-center justify-center">
        <motion.div
          animate={{ rotate: [0, 180, 360] }}
          transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
        >
          <span className="text-5xl">⚔️</span>
        </motion.div>
      </div>

      <TrackSlot
        track={track2}
        onUpload={onTrack2Upload}
        onRemove={onTrack2Upload}
        label="TRACK 2"
        color="border-blue-500/50"
      />
    </div>
  );
}