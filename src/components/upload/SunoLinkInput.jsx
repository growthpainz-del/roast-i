import React, { useState } from 'react';
import { motion } from 'framer-motion';

function extractSunoId(input) {
  // Handles:
  // https://suno.com/song/UUID
  // https://suno.com/s/shortcode  (short share links resolve to song pages — we can't directly get UUID)
  // https://cdn1.suno.ai/UUID.mp3
  const songMatch = input.match(/suno\.com\/song\/([a-f0-9-]{36})/i);
  if (songMatch) return songMatch[1];

  const cdnMatch = input.match(/cdn\d*\.suno\.ai\/([a-f0-9-]{36})(?:\.mp3|\.wav)?/i);
  if (cdnMatch) return cdnMatch[1];

  // Short share link: https://suno.com/s/XXXXX — can't resolve to UUID client-side
  const shortMatch = input.match(/suno\.com\/s\/([A-Za-z0-9]+)/i);
  if (shortMatch) return null; // unsupported short link

  return null;
}

export default function SunoLinkInput({ onSunoTrack }) {
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  const handleLoad = () => {
    setError('');
    const id = extractSunoId(link.trim());
    if (!id) {
      setError('Paste a full Suno song URL (suno.com/song/...) or a CDN .mp3 link.');
      return;
    }
    const audioUrl = `https://cdn1.suno.ai/${id}.mp3`;
    const trackName = `suno_${id.slice(0, 8)}`;
    onSunoTrack({ audioUrl, trackName, sunoId: id });
    setLink('');
    setOpen(false);
  };

  return (
    <div className="w-full">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="w-full py-2 font-mono text-xs uppercase tracking-widest border transition-all"
          style={{ background: 'rgba(0,200,255,0.05)', border: '1px solid rgba(0,200,255,0.25)', color: 'rgba(0,200,255,0.7)', borderRadius: 2 }}
        >
          ⬡ LOAD FROM SUNO LINK
        </button>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-2"
        >
          <div className="flex gap-2">
            <input
              autoFocus
              value={link}
              onChange={e => { setLink(e.target.value); setError(''); }}
              onKeyDown={e => e.key === 'Enter' && handleLoad()}
              placeholder="https://suno.com/song/..."
              className="flex-1 bg-black border px-3 py-2 font-mono text-xs text-[#00ccff]/80 focus:outline-none placeholder-white/20 rounded-none"
              style={{ borderColor: 'rgba(0,200,255,0.3)' }}
            />
            <button
              onClick={handleLoad}
              className="px-4 py-2 font-mono text-xs font-black uppercase tracking-widest transition-all"
              style={{ background: 'rgba(0,200,255,0.2)', border: '1px solid rgba(0,200,255,0.5)', color: '#00ccff' }}
            >
              LOAD
            </button>
            <button
              onClick={() => { setOpen(false); setError(''); setLink(''); }}
              className="px-3 py-2 font-mono text-xs text-white/30 hover:text-white/60 transition-all"
            >
              ✕
            </button>
          </div>
          {error && (
            <p className="font-mono text-[10px] text-red-400/70">{error}</p>
          )}
          <p className="font-mono text-[9px] text-white/20">
            Supports: suno.com/song/UUID or cdn1.suno.ai/UUID.mp3
          </p>
        </motion.div>
      )}
    </div>
  );
}