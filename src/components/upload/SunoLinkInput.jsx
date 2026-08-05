import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';

const HISTORY_KEY = 'sunoLinkHistory';

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; }
}

function saveToHistory(url) {
  const prev = loadHistory().filter(u => u !== url);
  const next = [url, ...prev].slice(0, 10);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}

function isShortLink(input) {
  return /suno\.com\/s\/[A-Za-z0-9]+/i.test(input);
}

export default function SunoLinkInput({ onSunoTrack, prefillLink }) {
  const [link, setLink] = useState(prefillLink || '');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(!!prefillLink);

  // When a locked intent carries a Suno link (e.g. an uploaded intent file
  // contained one), prefill the box so the user just hits LOAD instead of
  // re-pasting. Re-syncs if a new intent is locked mid-session, but never
  // clobbers a link the user is already typing.
  useEffect(() => {
    if (prefillLink && !link) {
      setLink(prefillLink);
      setOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillLink]);
  const [resolving, setResolving] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState([]);
  const historyRef = useRef(null);

  useEffect(() => {
    if (open) setHistory(loadHistory());
  }, [open]);

  useEffect(() => {
    const handler = (e) => {
      if (historyRef.current && !historyRef.current.contains(e.target)) setShowHistory(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLoad = async () => {
    setError('');
    const trimmed = link.trim();
    if (!trimmed) return;

    // Resolve every Suno link through the backend so we also get the song's
    // display title (pulled from Suno's og:title) to use as the track name.
    if (isShortLink(trimmed) || trimmed.includes('suno.com') || trimmed.includes('suno.ai')) {
      setResolving(true);
      try {
        const res = await base44.functions.invoke('resolveSunoLink', { url: trimmed });
        const data = res.data;
        if (data?.id) {
          saveToHistory(trimmed);
          setHistory(loadHistory());
          onSunoTrack({
            audioUrl: data.audioUrl,
            trackName: data.title || `suno_${data.id.slice(0, 8)}`,
            sunoId: data.id,
          });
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
          <div className="flex gap-2" ref={historyRef}>
            <div className="flex-1 relative">
              <input
                autoFocus
                value={link}
                onChange={e => { setLink(e.target.value); setError(''); setShowHistory(false); }}
                onKeyDown={e => e.key === 'Enter' && !resolving && handleLoad()}
                onFocus={() => { if (history.length > 0) setShowHistory(true); }}
                placeholder="https://suno.com/s/... or suno.com/song/..."
                className="w-full bg-black border px-3 py-2 font-mono text-xs text-[#00ccff]/80 focus:outline-none placeholder-white/20 rounded-none"
                style={{ borderColor: 'rgba(0,200,255,0.3)' }}
                disabled={resolving}
              />
              <AnimatePresence>
                {showHistory && history.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.1 }}
                    className="absolute left-0 right-0 top-full z-50 border border-[#00ccff]/30 bg-black/95 max-h-48 overflow-y-auto"
                    style={{ borderTop: 'none' }}
                  >
                    <div className="px-3 py-1 font-mono text-[9px] text-[#00ccff]/30 tracking-widest border-b border-[#00ccff]/10">RECENT LINKS</div>
                    {history.map((url, i) => (
                      <button
                        key={i}
                        type="button"
                        onMouseDown={e => {
                          e.preventDefault();
                          setLink(url);
                          setShowHistory(false);
                        }}
                        className="w-full text-left px-3 py-1.5 font-mono text-[10px] text-[#00ccff]/60 hover:bg-[#00ccff]/10 hover:text-[#00ccff] truncate transition-colors"
                      >
                        {url}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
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