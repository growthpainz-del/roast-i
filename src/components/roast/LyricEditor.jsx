import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';

function getAlerts(commentary = []) {
  const alerts = { mud: false, tempo: false, sub: false };
  commentary.forEach(c => {
    const m = c.message?.toLowerCase() || '';
    if (m.includes('200') || m.includes('300') || m.includes('400') || m.includes('muddy') || m.includes('mud')) alerts.mud = true;
    if (m.includes('bpm') || m.includes('dragging') || m.includes('tempo') || m.includes('lag')) alerts.tempo = true;
    if (m.includes('60 hz') || m.includes('sub') || m.includes('missing body') || m.includes('808')) alerts.sub = true;
  });
  return alerts;
}

export default function LyricEditor({ commentary = [], lyrics: initialLyrics = '', onLyricsSaved, suggestions = [] }) {
  const [lyrics, setLyrics] = useState(initialLyrics);

  useEffect(() => {
    if (initialLyrics) {
      setLyrics(initialLyrics);
    }
  }, [initialLyrics]);
  const [saved, setSaved] = useState(false);

  const alerts = useMemo(() => getAlerts(commentary), [commentary]);

  const handleApplySuggestions = () => {
    if (suggestions.length === 0) return;
    let updated = lyrics;
    suggestions.forEach(suggestion => {
      if (suggestion.original && suggestion.replacement) {
        const escaped = suggestion.original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        updated = updated.replace(new RegExp(escaped, 'g'), suggestion.replacement);
      }
    });
    setLyrics(updated);
    setSaved(false);
  };

  const handleSave = () => {
    if (onLyricsSaved) onLyricsSaved(lyrics);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black border border-[#00ff00]/20 rounded-lg overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[#00ff00]/20">
        <span className="font-mono text-[#00ff00]/70 text-xs tracking-widest">LYRIC_EDITOR.exe</span>
        <div className="flex gap-2">
          {alerts.mud && (
            <motion.span
              animate={{ opacity: [1, 0.2, 1] }}
              transition={{ duration: 0.6, repeat: Infinity }}
              className="font-mono text-[10px] px-2 py-0.5 bg-red-600/20 border border-red-500 text-red-400 rounded"
            >
              ⚠ MUD_300Hz
            </motion.span>
          )}
          {alerts.tempo && (
            <motion.span
              animate={{ x: [0, -2, 2, -1, 1, 0] }}
              transition={{ duration: 0.4, repeat: Infinity, repeatDelay: 1 }}
              className="font-mono text-[10px] px-2 py-0.5 bg-red-600/20 border border-red-500 text-red-400 rounded"
            >
              ⚠ BPM_LAG
            </motion.span>
          )}
          {alerts.sub && (
            <motion.span
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ duration: 1, repeat: Infinity }}
              className="font-mono text-[10px] px-2 py-0.5 bg-[#c8ff00]/10 border border-[#c8ff00]/60 text-[#c8ff00] rounded"
            >
              ↑ BOOST_SUB
            </motion.span>
          )}
        </div>
      </div>

      {/* Alert bar */}
      {(alerts.mud || alerts.tempo || alerts.sub) && (
        <div className="px-4 py-2 bg-red-950/30 border-b border-red-500/20">
          <p className="font-mono text-red-400 text-[10px] tracking-wide">
            ROASTER DETECTED ISSUES — Fix your lyrics/arrangement to address the flagged problems above.
          </p>
        </div>
      )}

      {/* Textarea */}
      <div className="p-4">
        <textarea
          value={lyrics}
          onChange={e => { setLyrics(e.target.value); setSaved(false); }}
          placeholder={"Paste your lyrics here...\n\n[VERSE 1]\n...\n\n[CHORUS]\n..."}
          rows={10}
          className="w-full bg-[#0a0a0a] border border-[#00ff00]/20 rounded p-3 
                     font-mono text-[#c8ff00] text-xs leading-relaxed resize-y
                     focus:outline-none focus:border-[#00ff00]/50 placeholder-[#00ff00]/20"
        />
      </div>

      {/* Footer */}
      <div className="px-4 pb-4 flex gap-2 justify-end">
        {suggestions.length > 0 && (
          <button
            onClick={handleApplySuggestions}
            className="px-4 py-2 font-mono text-xs rounded tracking-widest transition-all
                       bg-purple-500/10 border border-purple-500/40 text-purple-400 
                       hover:bg-purple-500/20"
          >
            [ APPLY FIXES ]
          </button>
        )}
        <button
          onClick={handleSave}
          disabled={!lyrics.trim()}
          className={`px-4 py-2 font-mono text-xs rounded tracking-widest transition-all
            ${saved
              ? 'bg-[#c8ff00]/30 border-2 border-[#c8ff00] text-[#c8ff00]'
              : 'bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] hover:bg-[#00ff00]/20 disabled:opacity-30'
            }`}
        >
          {saved ? '[ VAULTED ✓ ]' : '[ VAULT LYRICS ]'}
        </button>
      </div>
    </motion.div>
  );
}