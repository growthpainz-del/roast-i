import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Upload, Music, Link } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { FRENZY_TONES, DEFAULT_TONE } from '@/lib/frenzyTone';

// Host passcode for co-listen rooms — grants host control of playback from any device
const HOST_CODE = 'Edcrfv54321#';

export default function CreateSessionModal({ isOpen, onClose, onSessionCreated }) {
  const [trackName, setTrackName] = useState('');
  const [artistName, setArtistName] = useState('');
  const [file, setFile] = useState(null);
  const [sunoLink, setSunoLink] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [inputMode, setInputMode] = useState('file'); // 'file' | 'suno'
  // How Frenzy roasts this room — default tone pre-selected, one tap to change.
  const [tone, setTone] = useState(DEFAULT_TONE);
  const [isUploading, setIsUploading] = useState(false);
  // Optional intent link — the room then uses this intent's exact lock map and
  // lyrics instead of matching by track name (a stray quote once broke that).
  const [intents, setIntents] = useState([]);
  const [intentId, setIntentId] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    base44.entities.DeclaredIntent.filter({ is_current: true }, '-updated_date', 100)
      .then((rows) => setIntents(rows || []))
      .catch(() => setIntents([]));
  }, [isOpen]);

  const pickIntent = (id) => {
    setIntentId(id);
    const it = intents.find((r) => r.id === id);
    if (!it) return;
    // Fill only what's still empty — never overwrite what you typed.
    if (!trackName) setTrackName(String(it.track_name || '').replace(/^["'“”]+|["'“”]+$/g, ''));
    if (!lyrics && it.lyrics) setLyrics(it.lyrics);
  };
  const fileInputRef = useRef(null);

  // Read the track's real length so commentary timestamps span the whole song
  // instead of the old hardcoded 0-105s range.
  const probeAudioDuration = (url) => new Promise((resolve) => {
    let settled = false;
    const finish = (v) => { if (!settled) { settled = true; resolve(v); } };
    try {
      const audio = new Audio();
      audio.preload = 'metadata';
      audio.addEventListener('loadedmetadata', () => finish(Number.isFinite(audio.duration) ? Math.floor(audio.duration) : null));
      audio.addEventListener('error', () => finish(null));
      setTimeout(() => finish(null), 5000);
      audio.src = url;
    } catch {
      finish(null);
    }
  });

  const generateAICommentary = async (sessionId, trackName, trackDuration, trackLyrics) => {
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `Generate detailed timestamp-based live commentary for an AI music track called "${trackName}".

Create 8-12 specific commentary moments ${trackDuration
          ? `spread EVENLY across the whole track — it is ${trackDuration} seconds long, so use timestamps covering 0 up to ${Math.max(0, trackDuration - 1)}s`
          : 'at timestamps (0, 15, 30, 45, 60, 75, 90, 105s, etc.)'} mixing:
- Technical analysis (mixing, frequencies, sound design)
- Savage but constructive critique
- Occasional genuine praise
- Vibe checks

Be EXTREMELY SPECIFIC about production details.${trackLyrics ? ` Reference the actual lyrics — quote or roast specific lines where the moment calls for it.

The track's lyrics:
${trackLyrics.slice(0, 2500)}` : ''}`,
        response_json_schema: {
          type: "object",
          properties: {
            commentary: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  timestamp: { type: "number" },
                  message: { type: "string" },
                  type: { 
                    type: "string", 
                    enum: ["analysis", "roast", "praise", "technical", "vibe_check"]
                  }
                }
              }
            }
          }
        }
      });

      // Save AI commentary as special comments — clamp timestamps to the track
      const maxTs = trackDuration ? Math.max(0, trackDuration - 1) : null;
      for (const comment of result.commentary) {
        let ts = Math.max(0, Math.floor(comment.timestamp || 0));
        if (maxTs !== null) ts = Math.min(ts, maxTs);
        await base44.entities.Comment.create({
          session_id: sessionId,
          user_name: 'AI Analyst',
          message: comment.message,
          timestamp: ts,
          is_ai_commentary: true,
          commentary_type: comment.type
        });
      }
    } catch (error) {
      console.error('Failed to generate AI commentary:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if ((!file && !sunoLink) || !trackName) return;

    setIsUploading(true);
    try {
      let file_url;
      if (inputMode === 'suno' && sunoLink) {
        const res = await base44.functions.invoke('resolveSunoLink', { url: sunoLink });
        file_url = res.data?.audioUrl;
        if (!file_url) throw new Error('Could not resolve Suno link');
        // Suno's CDN sends no CORS headers — the room's live spectral analyzer
        // (Web Audio FFT) would read silence on a direct CDN link. Pull the
        // bytes server-side and re-host them on the app's CORS-enabled file
        // storage so spectral analysis works for every listener (and the link
        // can't expire mid-session). Falls back to the CDN link: it still
        // plays, just without live FFT.
        try {
          const proxied = await base44.functions.invoke('proxySunoAudio', { suno_url: file_url });
          const b64 = proxied?.data?.audio_base64;
          if (b64) {
            const bin = atob(b64);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            const safeName = (trackName || 'track').replace(/[^a-z0-9_-]+/gi, '_').slice(0, 60) + '.mp3';
            const rehosted = await base44.integrations.Core.UploadPublicFile({
              file: new File([bytes], safeName, { type: proxied.data.content_type || 'audio/mpeg' }),
            });
            file_url = rehosted.file_url;
          }
        } catch (rehostErr) {
          console.warn('Suno re-host failed — room will play the CDN link but live spectral analysis will be CORS-blocked:', rehostErr);
        }
      } else {
        const uploaded = await base44.integrations.Core.UploadPublicFile({ file });
        file_url = uploaded.file_url;
      }

      // Create session
      const user = await base44.auth.me();
      const session = await base44.entities.Session.create({
        track_name: trackName,
        track_url: file_url,
        artist_name: artistName || user?.full_name || 'Anonymous',
        lyrics: lyrics.trim(),
        ai_personality: tone,
        intent_id: intentId || undefined,
        host_code: HOST_CODE,
        host_user: user?.email,
        is_active: true,
        listener_count: 0
      });

      // No pre-written opening commentary: it was generated from the track name
      // alone, before anyone heard a note, so its timestamps were guesses. The
      // room's live loop now writes commentary grounded in measured audio once
      // the host presses play. (generateAICommentary is kept below, unused.)

      // Save to session library
      await base44.entities.SessionLibrary.create({
        session_type: 'colisten',
        track_name: trackName,
        session_date: new Date().toISOString(),
        user_name: user?.full_name || 'Anonymous',
        colisten_session_id: session.id,
        report_data: {
          session,
          track_name: trackName,
          artist_name: artistName || user?.full_name || 'Anonymous',
          track_url: file_url
        }
      });

      onSessionCreated(session);
      handleClose();
    } catch (error) {
      console.error('Failed to create session:', error);
      alert(`Failed to create session — ${error?.message || 'check the file and try again'}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    setTrackName('');
    setArtistName('');
    setFile(null);
    setSunoLink('');
    setLyrics('');
    setIntentId('');
    setInputMode('file');
    setTone(DEFAULT_TONE);
    onClose();
  };

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      if (!trackName) {
        setTrackName(selectedFile.name.replace(/\.[^/.]+$/, ''));
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-40"
            onClick={handleClose}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="bg-black border-2 border-[#00ff00]/40 rounded-lg max-w-md w-full p-6">
              {/* Header */}
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-[#00ff00] font-mono text-xl">ROOM FOR MY OWN TRACK</h2>
                <button
                  onClick={handleClose}
                  className="text-[#00ff00]/50 hover:text-[#00ff00] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Mode toggle */}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setInputMode('file')}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 rounded font-mono text-xs border transition-all ${
                      inputMode === 'file'
                        ? 'bg-[#00ff00]/20 border-[#00ff00]/60 text-[#00ff00]'
                        : 'bg-transparent border-[#00ff00]/20 text-[#00ff00]/40 hover:border-[#00ff00]/40'
                    }`}
                  >
                    <Upload className="w-3 h-3" /> UPLOAD FILE
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode('suno')}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 rounded font-mono text-xs border transition-all ${
                      inputMode === 'suno'
                        ? 'bg-[#00ff00]/20 border-[#00ff00]/60 text-[#00ff00]'
                        : 'bg-transparent border-[#00ff00]/20 text-[#00ff00]/40 hover:border-[#00ff00]/40'
                    }`}
                  >
                    <Link className="w-3 h-3" /> SUNO LINK
                  </button>
                </div>

                {/* Audio input */}
                <div>
                  <label className="text-[#00ff00]/70 font-mono text-sm mb-2 block">
                    AUDIO TRACK *
                  </label>
                  {inputMode === 'file' ? (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-[#00ff00]/30 hover:border-[#00ff00]/50 
                               rounded-lg p-4 cursor-pointer transition-colors text-center"
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="audio/mpeg,audio/wav,audio/mp3,audio/ogg,audio/m4a,audio/flac,audio/*"
                        onChange={handleFileSelect}
                        className="hidden"
                      />
                      {file ? (
                        <div className="flex items-center justify-center gap-2 text-[#00ff00]">
                          <Music className="w-4 h-4" />
                          <span className="font-mono text-sm truncate">{file.name}</span>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-2 text-[#00ff00]/50">
                          <Upload className="w-4 h-4" />
                          <span className="font-mono text-sm">Click to upload</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <input
                      type="url"
                      value={sunoLink}
                      onChange={(e) => setSunoLink(e.target.value)}
                      placeholder="https://suno.com/song/..."
                      className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 
                               text-[#00ff00] font-mono text-sm focus:border-[#00ff00] 
                               focus:outline-none transition-colors"
                    />
                  )}
                </div>

                {/* Track name */}
                <div>
                  <label className="text-[#00ff00]/70 font-mono text-sm mb-2 block">
                    TRACK NAME *
                  </label>
                  <input
                    type="text"
                    value={trackName}
                    onChange={(e) => setTrackName(e.target.value)}
                    placeholder="My AI Banger"
                    className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 
                             text-[#00ff00] font-mono text-sm focus:border-[#00ff00] 
                             focus:outline-none transition-colors"
                    required
                  />
                </div>

                {/* Artist name */}
                <div>
                  <label className="text-[#00ff00]/70 font-mono text-sm mb-2 block">
                    ARTIST NAME
                  </label>
                  <input
                    type="text"
                    value={artistName}
                    onChange={(e) => setArtistName(e.target.value)}
                    placeholder="AI Mozart"
                    className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 
                             text-[#00ff00] font-mono text-sm focus:border-[#00ff00] 
                             focus:outline-none transition-colors"
                  />
                </div>

                {/* Frenzy's mode — how she roasts this room (default pre-selected) */}
                <div>
                  <label className="text-[#00ff00]/70 font-mono text-sm mb-2 block">
                    FRENZY MODE
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {FRENZY_TONES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTone(t.id)}
                        title={t.blurb}
                        className={`py-2 px-3 rounded font-mono text-xs border text-left transition-all ${
                          tone === t.id
                            ? 'bg-pink-500/20 border-pink-500/50 text-pink-400'
                            : 'bg-transparent border-[#00ff00]/20 text-[#00ff00]/40 hover:border-[#00ff00]/40 hover:text-[#00ff00]/70'
                        }`}
                      >
                        {t.label}
                        <span className="block text-[10px] font-normal opacity-70">{t.blurb}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Link to intent (optional) */}
                <div>
                  <label className="text-[#00ff00]/70 font-mono text-sm mb-2 block">
                    LINK TO INTENT (OPTIONAL)
                  </label>
                  <select
                    value={intentId}
                    onChange={(e) => pickIntent(e.target.value)}
                    className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 
                             text-[#00ff00] font-mono text-sm focus:border-[#00ff00] 
                             focus:outline-none transition-colors"
                  >
                    <option value="">— none (match by track name) —</option>
                    {intents.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.track_name}{it.version ? ` · v${it.version}` : ''}{it.lock_map?.length ? ` · ${it.lock_map.length} instruments` : ' · no lock map'}
                      </option>
                    ))}
                  </select>
                  <p className="text-[#00ff00]/40 font-mono text-[10px] mt-1">
                    Frenzy uses this intent's lock map and lyrics — exact, no name matching.
                  </p>
                </div>

                {/* Lyrics */}
                <div>
                  <label className="text-[#00ff00]/70 font-mono text-sm mb-2 block">
                    LYRICS (OPTIONAL)
                  </label>
                  <textarea
                    value={lyrics}
                    onChange={(e) => setLyrics(e.target.value)}
                    placeholder="Paste the lyrics — Frenzy roasts the actual words, not just the mix"
                    rows={4}
                    className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 
                             text-[#00ff00] font-mono text-sm focus:border-[#00ff00] 
                             focus:outline-none transition-colors resize-y"
                  />
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={(!file && !sunoLink) || !trackName || isUploading}
                  className="w-full bg-[#00ff00]/20 hover:bg-[#00ff00]/30 border border-[#00ff00]/40 
                           text-[#00ff00] font-mono py-3 rounded transition-all
                           disabled:opacity-50 disabled:cursor-not-allowed
                           hover:shadow-[0_0_20px_rgba(0,255,0,0.3)]"
                >
                  {isUploading ? '[ UPLOADING... ]' : '[ OPEN MY ROOM ]'}
                </button>
              </form>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}