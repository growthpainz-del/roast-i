import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Type, X } from 'lucide-react';

export default function LyricsInput({ onLyricsChange, onSubmit, isLoading }) {
  const [showInput, setShowInput] = useState(false);
  const [lyrics, setLyrics] = useState('');

  const handleSubmit = () => {
    if (lyrics.trim()) {
      onSubmit(lyrics);
      setLyrics('');
      setShowInput(false);
    }
  };

  return (
    <div className="space-y-3">
      {!showInput ? (
        <button
          onClick={() => setShowInput(true)}
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-2 py-2 px-4
                   bg-[#00ff00]/5 border border-[#00ff00]/30 rounded
                   text-[#00ff00]/70 hover:text-[#00ff00] hover:border-[#00ff00]/60
                   font-mono text-xs uppercase tracking-wider transition-all
                   disabled:opacity-50"
        >
          <Type className="w-4 h-4" />
          + ADD LYRICS (optional)
        </button>
      ) : (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="space-y-2"
        >
          <textarea
            value={lyrics}
            onChange={(e) => setLyrics(e.target.value)}
            placeholder="Paste lyrics here for roast analysis..."
            className="w-full bg-black/60 border border-[#00ff00]/30 rounded px-3 py-2
                     text-[#00ff00] font-mono text-xs focus:border-[#00ff00]/60
                     focus:outline-none resize-none h-24 transition-colors"
          />
          <div className="flex gap-2">
            <button
              onClick={handleSubmit}
              disabled={!lyrics.trim() || isLoading}
              className="flex-1 px-3 py-1 bg-[#00ff00]/20 border border-[#00ff00]/40 rounded
                       font-mono text-xs text-[#00ff00] hover:bg-[#00ff00]/30
                       transition-all disabled:opacity-50"
            >
              ATTACH LYRICS
            </button>
            <button
              onClick={() => { setShowInput(false); setLyrics(''); }}
              className="px-3 py-1 bg-[#333]/40 border border-[#555]/40 rounded
                       font-mono text-xs text-[#888] hover:text-[#aaa] transition-all"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}