import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload, Loader2, CheckCircle2, Music2, FileJson, X } from 'lucide-react';
import { autoSample, createScanAudioContext } from '@/lib/spectralAnalysis';
import { buildZoneLockMap } from '@/lib/elementPreScan';

const GENRE_CHIPS = ['Rap / Hip-Hop', 'Trap', 'Drill', 'R&B', 'Pop', 'EDM', 'Afrobeats', 'Rock', 'Other'];
const MAX_FILE_MB = 60;

const inputCls =
  'w-full bg-black border border-[#00ff00]/30 rounded-lg px-3 py-2.5 text-white placeholder:text-zinc-600 font-mono text-sm focus:outline-none focus:border-[#00ff00] transition-colors';

export default function SubmitForm({ onSubmitted }) {
  const [handle, setHandle] = useState('');
  const [trackName, setTrackName] = useState('');
  const [genre, setGenre] = useState('');
  const [customGenre, setCustomGenre] = useState('');
  const [vibes, setVibes] = useState('');
  const [notes, setNotes] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [file, setFile] = useState(null);
  const [stage, setStage] = useState('idle'); // idle | scanning | uploading | done
  const [stageNote, setStageNote] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [intent, setIntent] = useState(null);
  const [intentFileName, setIntentFileName] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const fileInputRef = useRef(null);
  const intentInputRef = useRef(null);

  const validHandle = /^[a-zA-Z0-9._-]{2,30}$/.test(handle.replace(/^@+/, '').trim());

  // Shared apply logic for both the file loader and the paste box.
  const applyIntent = (parsed, name) => {
    // Prefill every field the intent declares.
    if (parsed.track_name) setTrackName(String(parsed.track_name).slice(0, 120));
    const genreMatch = GENRE_CHIPS.find(
      (g) => g.toLowerCase() === String(parsed.genre || '').toLowerCase()
    );
    if (genreMatch) {
      setGenre(genreMatch);
    } else if (parsed.genre) {
      setGenre('Other');
      setCustomGenre(String(parsed.genre).slice(0, 60));
    }
    if (Array.isArray(parsed.flavor_tags) && parsed.flavor_tags.length > 0) {
      setVibes(parsed.flavor_tags.slice(0, 8).join(', '));
    }
    if (parsed.style_spec) setNotes(String(parsed.style_spec).slice(0, 2000));
    if (parsed.lyrics) setLyrics(String(parsed.lyrics).slice(0, 8000));
    setIntent(parsed);
    setIntentFileName(name);
  };

  const parseIntentJson = (raw) => {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object');
    }
    if (!parsed.track_name && !parsed.genre && !parsed.style_spec) {
      throw new Error('missing fields');
    }
    return parsed;
  };

  const loadIntentFile = (f) => {
    if (f.size > 1024 * 1024) {
      setError('Intent file too big — keep it under 1MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        applyIntent(parseIntentJson(String(reader.result)), f.name);
      } catch (err) {
        setError(
          err.message === 'missing fields'
            ? 'That JSON doesn\'t look like an intent file — export it from the studio first.'
            : 'Could not read the intent file — is it valid JSON?'
        );
      }
    };
    reader.readAsText(f);
  };

  const onIntentFileChange = (e) => {
    const f = e.target.files?.[0];
    setError('');
    if (!f) return;
    loadIntentFile(f);
    e.target.value = '';
  };

  const applyPaste = () => {
    setError('');
    try {
      applyIntent(parseIntentJson(pasteText), 'pasted intent');
      setPasteOpen(false);
      setPasteText('');
    } catch (err) {
      setError(
        err.message === 'missing fields'
          ? 'That JSON doesn\'t look like an intent file — export it from the studio first.'
          : 'That paste isn\'t valid JSON — copy the whole intent file.'
      );
    }
  };

  const clearIntent = () => {
    setIntent(null);
    setIntentFileName('');
  };

  const acceptTrackFile = (f) => {
    const looksAudio = f.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|flac|webm)$/i.test(f.name);
    if (!looksAudio) {
      setError('That file is not audio — drop an MP3, WAV or M4A of your track.');
      return;
    }
    if (f.size > MAX_FILE_MB * 1024 * 1024) {
      setError(`Track too big — keep it under ${MAX_FILE_MB}MB.`);
      return;
    }
    setError('');
    setFile(f);
  };

  const onFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    acceptTrackFile(f);
    e.target.value = '';
  };

  // Ctrl+V a copied file anywhere on the page — audio lands in the track slot,
  // a .json file loads as the intent.
  useEffect(() => {
    const onPaste = (e) => {
      const f = e.clipboardData?.files?.[0];
      if (!f || stage === 'done') return;
      e.preventDefault();
      if (/\.json$/i.test(f.name)) {
        setError('');
        loadIntentFile(f);
      } else if (!busy) {
        acceptTrackFile(f);
      }
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  });

  const scanTrack = async (f) => {
    setStageNote('Decoding your audio…');
    const ctx = createScanAudioContext();
    let buffer;
    try {
      buffer = await ctx.decodeAudioData(await f.arrayBuffer());
    } finally {
      ctx.close();
    }
    setStageNote('Measuring your frequencies (15–60s)…');
    const lockMap = buildZoneLockMap();
    const results = await autoSample(buffer, lockMap, 'local_dsp');
    const measured = results.filter((r) => Array.isArray(r.time_series) && r.time_series.length > 0);
    if (measured.length === 0) throw new Error('the scan found no measurable audio — check the file plays.');
    return { lock_map: lockMap, results: measured };
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!validHandle) return setError('Drop your TikTok handle — letters, numbers, dots and dashes only.');
    if (!trackName.trim()) return setError('Name your track.');
    if (!file) return setError('Upload your track file.');

    let scan;
    try {
      setStage('scanning');
      scan = await scanTrack(file);
    } catch (err) {
      setStage('idle');
      return setError(`Scan failed: ${err?.message || err}`);
    }

    try {
      setStage('uploading');
      setStageNote('Sending to the roast pan…');
      const form = new FormData();
      form.append('tiktok_handle', handle.replace(/^@+/, '').trim());
      form.append('track_name', trackName);
      form.append('genre', genre === 'Other' ? customGenre : genre);
      form.append('vibe_tags', vibes);
      form.append('notes', notes);
      form.append('lyrics', lyrics);
      form.append('scan', JSON.stringify(scan));
      if (intent) form.append('intent_data', JSON.stringify(intent));
      form.append('file', file);
      const res = await fetch('/functions/frenzySubmission', { method: 'POST', body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || 'Submission failed — try again.');
      setResult(data.submission);
      setStage('done');
      if (onSubmitted) onSubmitted();
    } catch (err) {
      setStage('idle');
      setError(err?.message || 'Submission failed — try again.');
    }
  };

  if (stage === 'done' && result) {
    return (
      <div className="border border-[#00ff00]/40 rounded-xl p-6 bg-black">
        <CheckCircle2 className="w-10 h-10 text-[#00ff00] mb-3" />
        <h3 className="text-[#00ff00] font-mono font-bold text-lg">YOU'RE IN THE PAN</h3>
        <p className="text-zinc-300 font-mono text-sm mt-2">
          <span className="text-white">{result.track_name}</span> is queued at position{' '}
          <span className="text-[#00ff00] font-bold">#{result.position}</span>.
        </p>
        <p className="text-zinc-400 font-mono text-xs mt-3 leading-relaxed">
          Frenzy pulls tracks in order on the live show. Bookmark this page and check your status with
          your handle — your roast link lands there when she's done cooking.
        </p>
        <Link
          to={`/EarVerify?handle=${encodeURIComponent(handle.replace(/^@+/, '').trim().toLowerCase())}`}
          className="mt-5 flex items-center justify-center gap-2 w-full bg-[#00ff00] text-black font-mono font-bold text-sm rounded-lg py-3 hover:bg-[#ccff00] transition-colors min-h-[44px]"
        >
          FINISH YOUR SUBMISSION — EAR-VERIFY
        </Link>
        <p className="text-zinc-500 font-mono text-[10px] mt-2">
          One more minute: your ear confirms what the machine read, then you're set for the queue.
        </p>
      </div>
    );
  }

  const busy = stage === 'scanning' || stage === 'uploading';

  return (
    <form onSubmit={submit} className="space-y-4">
      {/* Intent file loader — prefills the form from a studio-exported intent JSON */}
      <div className="border border-[#00ff00]/20 rounded-lg p-3 bg-black">
        <label className="block text-[#00ff00]/70 font-mono text-xs mb-1.5">
          HAVE AN INTENT FILE? LOAD IT (OPTIONAL — SKIPS THE TYPING)
        </label>
        {intent ? (
          <div className="flex items-center justify-between gap-2 border border-[#00ff00]/60 rounded-lg px-3 py-2.5 bg-[#00ff00]/5">
            <span className="flex items-center gap-2 text-[#00ff00] font-mono text-sm truncate">
              <FileJson className="w-4 h-4 shrink-0" />
              {intentFileName || 'intent loaded'}
            </span>
            <button
              type="button"
              onClick={clearIntent}
              className="shrink-0 text-zinc-500 hover:text-red-400 font-mono text-xs flex items-center gap-1 min-h-[24px]"
            >
              <X className="w-4 h-4" /> CLEAR
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => intentInputRef.current?.click()}
              className="w-full flex items-center gap-2 border border-dashed border-zinc-700 rounded-lg px-3 py-2.5 text-zinc-400 hover:border-[#00ff00]/50 hover:text-[#00ff00]/70 font-mono text-sm transition-all"
            >
              <FileJson className="w-4 h-4 shrink-0" />
              <span className="truncate">Load intent JSON — auto-fills name, genre, vibes, prompt & lyrics</span>
            </button>
            <button
              type="button"
              onClick={() => setPasteOpen((v) => !v)}
              className="text-[#00ff00]/60 hover:text-[#00ff00] font-mono text-[11px] underline underline-offset-2"
            >
              {pasteOpen ? 'HIDE PASTE BOX' : 'OR PASTE THE JSON INSTEAD'}
            </button>
            {pasteOpen && (
              <div className="space-y-2">
                <textarea
                  className={`${inputCls} min-h-[100px] resize-y`}
                  placeholder='Paste your intent JSON here — e.g. {"track_name": "Midnight Static", …}'
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                />
                <button
                  type="button"
                  onClick={applyPaste}
                  disabled={!pasteText.trim()}
                  className="bg-[#00ff00] text-black font-mono font-bold text-xs rounded-lg px-4 py-2 hover:bg-[#ccff00] disabled:opacity-40 transition-colors"
                >
                  LOAD PASTED JSON
                </button>
              </div>
            )}
          </div>
        )}
        <input
          ref={intentInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={onIntentFileChange}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[#00ff00]/70 font-mono text-xs mb-1.5">YOUR TIKTOK HANDLE *</label>
          <input
            className={inputCls}
            placeholder="e.g. beatmaker.jay"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            disabled={busy}
          />
        </div>
        <div>
          <label className="block text-[#00ff00]/70 font-mono text-xs mb-1.5">TRACK NAME *</label>
          <input
            className={inputCls}
            placeholder="e.g. Midnight Static"
            value={trackName}
            onChange={(e) => setTrackName(e.target.value)}
            disabled={busy}
          />
        </div>
      </div>

      <div>
        <label className="block text-[#00ff00]/70 font-mono text-xs mb-1.5">GENRE</label>
        <div className="flex flex-wrap gap-2 mb-2">
          {GENRE_CHIPS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenre(g)}
              disabled={busy}
              className={`px-3 py-1.5 rounded-full border font-mono text-xs transition-all ${
                genre === g
                  ? 'border-[#00ff00] text-[#00ff00] bg-[#00ff00]/10'
                  : 'border-zinc-700 text-zinc-400 hover:border-[#00ff00]/50 hover:text-[#00ff00]/70'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
        {genre === 'Other' && (
          <input
            className={inputCls}
            placeholder="What genre is it?"
            value={customGenre}
            onChange={(e) => setCustomGenre(e.target.value)}
            disabled={busy}
          />
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[#00ff00]/70 font-mono text-xs mb-1.5">VIBE (COMMA SEPARATED)</label>
          <input
            className={inputCls}
            placeholder="e.g. dark, bouncy, aggressive"
            value={vibes}
            onChange={(e) => setVibes(e.target.value)}
            disabled={busy}
          />
        </div>
        <div>
          <label className="block text-[#00ff00]/70 font-mono text-xs mb-1.5">YOUR TRACK FILE *</label>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            className={`w-full flex items-center gap-2 border rounded-lg px-3 py-2.5 font-mono text-sm transition-all ${
              file
                ? 'border-[#00ff00]/60 text-[#00ff00] bg-[#00ff00]/5'
                : 'border-dashed border-zinc-700 text-zinc-400 hover:border-[#00ff00]/50 hover:text-[#00ff00]/70'
            }`}
          >
            {file ? <Music2 className="w-4 h-4 shrink-0" /> : <Upload className="w-4 h-4 shrink-0" />}
            <span className="truncate">{file ? file.name : 'Drop or paste (Ctrl+V) your MP3 / WAV / M4A'}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
            className="hidden"
            onChange={onFileChange}
          />
        </div>
      </div>

      <div>
        <label className="block text-[#00ff00]/70 font-mono text-xs mb-1.5">
          WHAT WERE YOU GOING FOR? — PASTE THE GENERATION PROMPT YOU USED (FRENZY READS THIS ON AIR)
        </label>
        <textarea
          className={`${inputCls} min-h-[80px] resize-y`}
          placeholder="Paste the exact prompt that generated your track — style prompt, tags, everything. She roasts against what you actually asked for, not a generic checklist."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={busy}
        />
      </div>

      <div>
        <label className="block text-[#00ff00]/70 font-mono text-xs mb-1.5">
          LYRICS (OPTIONAL — SHE ROASTS THE WORDS TOO)
        </label>
        <textarea
          className={`${inputCls} min-h-[120px] resize-y`}
          placeholder={'Paste your lyrics. Keep your [Verse] / [Chorus] / [Bridge] tags — she uses them to follow the song.'}
          value={lyrics}
          onChange={(e) => setLyrics(e.target.value)}
          disabled={busy}
        />
      </div>

      {busy && (
        <div className="flex items-center gap-2 text-[#00ff00] font-mono text-sm border border-[#00ff00]/30 rounded-lg px-3 py-2.5 bg-[#00ff00]/5">
          <Loader2 className="w-4 h-4 animate-spin" />
          {stageNote}
        </div>
      )}

      {error && (
        <p className="text-red-400 font-mono text-xs border border-red-400/30 rounded-lg px-3 py-2.5 bg-red-400/5">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full bg-[#00ff00] text-black font-mono font-bold text-sm rounded-lg py-3 hover:bg-[#ccff00] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        {busy ? 'COOKING…' : 'SUBMIT TO THE ROAST PAN'}
      </button>
      <p className="text-zinc-500 font-mono text-[10px] leading-relaxed">
        Your browser measures the track's actual frequencies before submitting — Frenzy roasts against
        real measurements, not guesses. Keep the tab open until it finishes.
      </p>
    </form>
  );
}