import React, { useState, useEffect } from 'react';
import { Upload, Link2, Library, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';

// Three audio source modes: Suno link, file upload, or existing Analysis.
export default function AudioSourceSelector({ onAudioReady, onTrackName, prefillSunoUrl, intentTrackName }) {
  const [mode, setMode] = useState(prefillSunoUrl ? 'suno' : null); // 'suno' | 'upload' | 'existing'
  const [sunoUrl, setSunoUrl] = useState(prefillSunoUrl || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [recentTracks, setRecentTracks] = useState([]);

  useEffect(() => {
    if (mode === 'existing') loadRecent();
  }, [mode]);

  // When the parent resolves an intent with a suno_link (async), seed the
  // Suno field and switch to Suno mode so the artist can just hit Load.
  useEffect(() => {
    if (prefillSunoUrl) { setSunoUrl(prefillSunoUrl); setMode('suno'); }
  }, [prefillSunoUrl]);

  const loadRecent = async () => {
    try {
      const sessions = await base44.entities.Session.list('-created_date', 20);
      setRecentTracks(sessions.filter(s => s.track_url));
    } catch (_) {}
  };

  const decodeFromBase64 = (audio_base64) => {
    const binStr = atob(audio_base64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    return ctx.decodeAudioData(bytes.buffer);
  };

  // Browser fetch of Suno's CDN is CORS-blocked; on that failure, fall back to
  // the server proxy (server-to-server fetch isn't subject to CORS) and decode
  // the returned bytes. Same rescue path the Home scan uses.
  const resolveAndDecode = async (url, name) => {
    const { decodeAudioFromUrl } = await import('@/lib/spectralAnalysis');
    try {
      const audioBuffer = await decodeAudioFromUrl(url);
      onTrackName(name);
      onAudioReady(audioBuffer, url, name);
    } catch (e) {
      const code = e?.code || '';
      const fetchFailed = code === 'NETWORK/CORS' || code.startsWith('HTTP_');
      if (!fetchFailed) throw e;
      const proxyRes = await base44.functions.invoke('proxySunoAudio', { suno_url: url });
      if (proxyRes.data?.success && proxyRes.data.audio_base64) {
        const audioBuffer = await decodeFromBase64(proxyRes.data.audio_base64);
        onTrackName(name);
        onAudioReady(audioBuffer, url, name);
        return;
      }
      throw new Error(proxyRes.data?.error || 'Server proxy could not fetch the audio');
    }
  };

  const handleSuno = async () => {
    if (!sunoUrl.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await base44.functions.invoke('resolveSunoLink', { url: sunoUrl });
      const { audioUrl, id, title } = res.data;
      if (!audioUrl) throw new Error('Could not resolve Suno audio URL');
      const trackName = intentTrackName || title || id || 'suno_track';
      await resolveAndDecode(audioUrl, trackName);
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Failed to resolve Suno link');
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (file) => {
    setLoading(true);
    setError('');
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      if (!file_url) throw new Error('Upload failed');
      const trackName = file.name.replace(/\.[^.]+$/, '');
      await resolveAndDecode(file_url, trackName);
    } catch (e) {
      setError(e.message || 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  const handleExisting = async (session) => {
    setLoading(true);
    setError('');
    try {
      await resolveAndDecode(session.track_url, session.track_name);
    } catch (e) {
      setError(e.message || 'Could not load audio');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-4 py-4">
      {/* Mode buttons */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[
          { key: 'suno', label: 'Suno Link', icon: Link2 },
          { key: 'upload', label: 'Upload', icon: Upload },
          { key: 'existing', label: 'Library', icon: Library },
        ].map(m => {
          const Icon = m.icon;
          const active = mode === m.key;
          return (
            <button
              key={m.key}
              onClick={() => { setMode(m.key); setError(''); }}
              className={`flex flex-col items-center gap-1 py-3 rounded-lg border transition-all ${
                active
                  ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-300'
                  : 'bg-[#151921] border-white/5 text-white/40 hover:text-white/70'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-mono">{m.label}</span>
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 py-6 text-white/40">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-xs font-mono">Loading audio…</span>
        </div>
      )}

      {error && (
        <div className="px-3 py-2 mb-3 bg-red-500/10 border border-red-500/30 rounded text-red-400 text-xs font-mono">
          {error}
        </div>
      )}

      {/* Suno input */}
      {mode === 'suno' && !loading && (
        <div className="flex gap-2">
          <input
            value={sunoUrl}
            onChange={e => setSunoUrl(e.target.value)}
            placeholder="https://suno.com/song/..."
            className="flex-1 bg-[#0a0a0c] border border-white/10 rounded-lg px-3 py-2 text-sm text-white/80 placeholder-white/20 focus:outline-none focus:border-indigo-500/50"
          />
          <button
            onClick={handleSuno}
            disabled={!sunoUrl.trim()}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 rounded-lg text-white text-sm font-medium transition-colors"
          >
            Load
          </button>
        </div>
      )}

      {/* Upload input */}
      {mode === 'upload' && !loading && (
        <label className="block">
          <input
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm"
            className="hidden"
            onChange={e => { const f = e.target.files[0]; if (f) handleUpload(f); }}
          />
          <div className="border-2 border-dashed border-white/15 hover:border-indigo-500/40 rounded-lg py-8 text-center cursor-pointer transition-colors">
            <Upload className="w-6 h-6 text-white/30 mx-auto mb-2" />
            <span className="text-white/40 text-xs font-mono">Drop audio file or click to browse</span>
          </div>
        </label>
      )}

      {/* Existing tracks */}
      {mode === 'existing' && !loading && (
        <div className="space-y-1 max-h-60 overflow-y-auto">
          {recentTracks.length === 0 ? (
            <p className="text-white/30 text-xs font-mono text-center py-4">No tracks with audio URLs found</p>
          ) : (
            recentTracks.map(s => (
              <button
                key={s.id}
                onClick={() => handleExisting(s)}
                className="w-full flex items-center gap-2 px-3 py-2 bg-[#151921] hover:bg-[#1e2230] rounded-lg text-left transition-colors"
              >
                <Library className="w-3.5 h-3.5 text-white/30" />
                <span className="text-white/70 text-xs font-mono truncate">{s.track_name}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}