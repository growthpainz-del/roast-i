import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';

function extractIdClientSide(input) {
  const songMatch = input.match(/suno\.com\/song\/([a-f0-9-]{36})/i);
  if (songMatch) return songMatch[1];
  const cdnMatch = input.match(/cdn\d*\.suno\.ai\/([a-f0-9-]{36})(?:\.mp3|\.wav)?/i);
  if (cdnMatch) return cdnMatch[1];
  return null;
}

function isShortLink(input) {
  return /suno\.com\/s\/[A-Za-z0-9]+/i.test(input);
}

export default function SunoLinkInput({ onSunoTrack }) {
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [resolving, setResolving] = useState(false);

  const handleLoad = async () => {
    setError('');
    const trimmed = link.trim();
    if (!trimmed) return;

    // Try client-side first
    const directId = extractIdClientSide(trimmed);
    if (directId) {
      onSunoTrack({ audioUrl: `https://cdn1.suno.ai/${directId}.mp3`, trackName: `suno_${directId.slice(0, 8)}`, sunoId: directId });
      setLink('');
      setOpen(false);
      return;
    }

    // Short link or unknown — resolve via backend
    if (isShortLink(trimmed) || trimmed.includes('suno.com')) {
      setResolving(true);
      try {
        const res = await base44.functions.invoke('resolveSunoLink', { url: trimmed });
        const data = res.data;
        if (data?.id) {
          onSunoTrack({ audioUrl: data.audioUrl, trackName: `suno_${data.id.slice(0, 8)}`, sunoId: data.id });
          setLink('');
          setOpen(false);
        } else {
          setError(data?.error || 'Could not resolve Suno link. Try the full song URL.');
        }
      } catch (e) {
        setError('Failed to resolve link: ' + e.message);
      } finally {
        setResolving(false);
      }
      return;
    }

    setError('Paste a Suno link: suno.com/song/..., suno.com/s/..., or a CDN .mp3 URL.');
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
              onKeyDown={e => e.key === 'Enter' && !resolving && handleLoad()}
              placeholder="https://suno.com/s/... or suno.com/song/..."
              className="flex-1 bg-black border px-3 py-2 font-mono text-xs text-[#00ccff]/80 focus:outline-none placeholder-white/20 rounded-none"
              style={{ borderColor: 'rgba(0,200,255,0.3)' }}
              disabled={resolving}
            />
            <button
              onClick={handleLoad}
              disabled={resolving || !link.trim()}
              className="px-4 py-2 font-mono text-xs font-black uppercase tracking-widest transition-all disabled:opacity-40"
              style={{ background: 'rgba(0,200,255,0.2)', border: '1px solid rgba(0,200,255,0.5)', color: '#00ccff' }}
            >
              {resolving ? '...' : 'LOAD'}
            </button>
            <button
              onClick={() => { setOpen(false); setError(''); setLink(''); }}
              className="px-3 py-2 font-mono text-xs text-white/30 hover:text-white/60 transition-all"
              disabled={resolving}
            >
              ✕
            </button>
          </div>
          {error && (
            <p className="font-mono text-[10px] text-red-400/70">{error}</p>
          )}
          <p className="font-mono text-[9px] text-white/20">
            Supports: suno.com/s/... · suno.com/song/UUID · cdn1.suno.ai/UUID.mp3
          </p>
        </motion.div>
      )}
    </div>
  );
}