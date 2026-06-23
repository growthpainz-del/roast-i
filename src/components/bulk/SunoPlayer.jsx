import React, { useState } from 'react';
import { Play, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function SunoPlayer({ sunoLink }) {
  const [audioUrl, setAudioUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadAudio = async () => {
    if (audioUrl) return;
    setLoading(true);
    setError('');
    try {
      const res = await base44.functions.invoke('resolveSunoLink', { url: sunoLink });
      const url = res.data?.audioUrl;
      if (!url) throw new Error(res.data?.error || 'No audio URL returned');
      setAudioUrl(url);
    } catch (err) {
      setError(err.message || 'Failed to resolve Suno link');
    } finally {
      setLoading(false);
    }
  };

  if (!sunoLink) return null;

  return (
    <div className="space-y-1.5">
      {!audioUrl && !error && (
        <button
          onClick={loadAudio}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest border border-[#00ccff]/30 text-[#00ccff]/70 hover:bg-[#00ccff]/10 rounded transition-all disabled:opacity-40"
        >
          {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
          {loading ? 'LOADING...' : 'LISTEN'}
        </button>
      )}
      {error && (
        <p className="font-mono text-[9px] text-red-400/70">{error}</p>
      )}
      {audioUrl && (
        <audio
          controls
          src={audioUrl}
          className="w-full"
          style={{ height: 32, filter: 'invert(0.9) hue-rotate(180deg)' }}
        />
      )}
    </div>
  );
}