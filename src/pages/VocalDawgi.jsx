import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { autoSample } from '@/lib/spectralAnalysis';
import { getFrequencyLockMap } from '@/utils/freqLockMap';
import { buildLockMapFromStyleSpec } from '@/utils/analysisEngine';
import { buildCaptions } from '@/lib/captionsExport';
import AudioSourceSelector from '@/components/trainer/AudioSourceSelector';
import IntentUploadPanel from '@/components/trainer/IntentUploadPanel';
import VocalDawgiGraph from '@/components/trainer/VocalDawgiGraph';
import CaptionBar from '@/components/trainer/CaptionBar';
import CaptionsExportPanel from '@/components/trainer/CaptionsExportPanel';
import CaptionsImportPanel from '@/components/trainer/CaptionsImportPanel';
import CandidateAnchorPicker from '@/components/trainer/CandidateAnchorPicker';
import IntentLinkPicker from '@/components/trainer/IntentLinkPicker';
import ActiveAnchorGuide from '@/components/trainer/ActiveAnchorGuide';
import AudioPlayer from '@/components/audio/AudioPlayer';
import { persistAnchors } from '@/lib/anchorPersistence';
import { RefreshCw, Mic, FileJson } from 'lucide-react';

// Dedicated Vocal DAWgI anchoring page — a lightweight standalone entry to the
// graph that doesn't require running the full roaster scan. Loads audio + intent,
// runs the local vocal-energy auto-sample, and renders the VocalDawgiGraph for
// tap-to-anchor timing calibration. No backend roast call (the graph only needs
// measured vocal energy + declared intent).
export default function VocalDawgi() {
  const [audioBuffer, setAudioBuffer] = useState(null);
  const [trackName, setTrackName] = useState('');
  const [lockMap, setLockMap] = useState([]);
  const [intentMeta, setIntentMeta] = useState(null);
  const [intentLoaded, setIntentLoaded] = useState(false);
  const [autoSampleResults, setAutoSampleResults] = useState([]);
  const [duration, setDuration] = useState(0);
  const [playhead, setPlayhead] = useState(0);
  const [sampling, setSampling] = useState(false);
  const [error, setError] = useState('');
  const [audioUrl, setAudioUrl] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [graphKey, setGraphKey] = useState(0); // bumped on external anchor edits to remount the graph so it reloads fresh anchors
  const playerRef = useRef(null);

  // Auto-load the most recent locked intent on mount so the Suno link field
  // pre-populates and the lock map / lyrics / BPM are ready before audio loads.
  useEffect(() => {
    (async () => {
      try {
        // "Current" = the most recently LOCKED intent by date, not the is_current
        // flag (that flag can stick to an older record when a new lock doesn't
        // clear it, so the page would pre-fill a stale intent). Pull the newest
        // few and skip in-progress drafts so the graph loads the real latest.
        const intents = await base44.entities.DeclaredIntent.filter({}, '-created_date', 10);
        const locked = (intents || []).filter(d => !d.is_draft);
        if (locked.length > 0) {
          const intent = locked[0];
          // The locked version may not carry a suno_link (lock flow sometimes
          // drops it). Fall back to the most recent same-track intent that has
          // one so the Suno field still pre-fills.
          let intentWithLink = intent;
          if (!intent.suno_link && intent.track_name) {
            try {
              const sameTrack = await base44.entities.DeclaredIntent.filter({ track_name: intent.track_name }, '-created_date', 20);
              const withLink = sameTrack.find(d => d.suno_link);
              if (withLink) intentWithLink = { ...intent, suno_link: withLink.suno_link };
            } catch (_) {}
          }
          setIntentMeta(intentWithLink);
          if (intentWithLink.track_name) setTrackName(intentWithLink.track_name);
          const lm = (Array.isArray(intentWithLink.lock_map) && intentWithLink.lock_map.length > 0)
            ? intentWithLink.lock_map
            : buildLockMapFromStyleSpec(intentWithLink.style_spec);
          if (lm.length > 0) { setLockMap(lm); setIntentLoaded(true); }
        }
      } catch (_) {}
    })();
  }, []);

  const handlePlayPause = useCallback(() => {
    if (!playerRef.current) return;
    if (isPlaying) playerRef.current.pause();
    else playerRef.current.play();
  }, [isPlaying]);

  const handleRestart = useCallback(() => {
    playerRef.current?.restart();
  }, []);

  // Caption cues for the display bar — usable (anchored/interpolated) only, so
  // the bar never shows a misleading estimated line. The export panel manages
  // its own build (with an include-estimated toggle) from the same prediction.
  const captions = useMemo(() => buildCaptions(prediction), [prediction]);

  // Per-line predicted onset map — fed into anchor audit entries so a guide
  // delete/edit captures the same drift datum (predicted vs anchored) as a
  // graph-tap apply.
  const predictedByLine = useMemo(() => {
    const m = new Map();
    for (const l of (prediction?.lines || [])) m.set(l.line_index, l.predicted_start_sec);
    return m;
  }, [prediction]);

  const resolveLockMap = async (name) => {
    try {
      const intents = await base44.entities.DeclaredIntent.filter({ track_name: name }, '-created_date', 1);
      if (intents && intents.length > 0) {
        const intent = intents[0];
        setIntentMeta(intent);
        if (Array.isArray(intent.lock_map) && intent.lock_map.length > 0) return intent.lock_map;
        const derived = buildLockMapFromStyleSpec(intent.style_spec);
        if (derived.length > 0) return derived;
      }
    } catch (_) {}
    try {
      const analyses = await base44.entities.Analysis.filter({ track_name: name }, '-created_date', 1);
      if (analyses && analyses.length > 0) {
        const a = analyses[0];
        if (Array.isArray(a.lock_map) && a.lock_map.length > 0) return a.lock_map;
        if (a.declared_intent) setIntentMeta(a.declared_intent);
      }
    } catch (_) {}
    const freqMap = getFrequencyLockMap(name);
    if (freqMap && freqMap.length > 0) return freqMap;
    return [];
  };

  const handleAudioReady = useCallback(async (buffer, url, name) => {
    setAudioBuffer(buffer);
    setAudioUrl(url || null);
    setDuration(buffer.duration);
    setError('');
    // Clear stale per-track state from any previously-scanned file so the graph,
    // caption bar, and prediction never show the old track's data while the new
    // scan runs (the "old track data after scanning a different file" bleed).
    setAutoSampleResults([]);
    setPrediction(null);
    setPlayhead(0);
    // The name is passed straight through from the loader (Library/Suno/upload)
    // so the lock-map lookup doesn't read a stale `trackName` from this closure —
    // setTrackName is async and wouldn't have flushed before resolveLockMap runs.
    const tn = name || trackName;
    if (tn) setTrackName(tn);
    // Only reuse the loaded intent's lock map when it belongs to THIS track.
    // After the mount auto-load (or a prior intent upload) intentLoaded is true
    // with a different track's lock map — reusing it scans the new audio against
    // the old track's elements. Track mismatch → clear and resolve fresh.
    const reuseLoaded = intentLoaded && intentMeta?.track_name === tn && lockMap.length > 0;
    if (!reuseLoaded) { setIntentMeta(null); setLockMap([]); setIntentLoaded(false); }
    const lm = reuseLoaded ? lockMap : await resolveLockMap(tn);
    if (!reuseLoaded) setLockMap(lm);
    // The graph builds (prediction + anchoring + SRT export) from lyrics + BPM
    // alone — the spectral scan is OPTIONAL. Only run the energy scan when a
    // lock map resolved; a missing map drops the graph into prediction-only mode
    // instead of blocking the whole page ("allow vocal dawgi build before scan").
    if (lm.length === 0) {
      setError(`No lock map for "${tn}" — prediction-only mode. Anchor lyrics and export SRT without a spectral scan; run a scan later to add the measured vocal energy lane.`);
      return;
    }
    setSampling(true);
    try {
      const results = await autoSample(buffer, lm);
      setAutoSampleResults(results);
    } catch (e) {
      setError(e.message || 'Vocal scan failed — prediction-only mode active.');
    } finally {
      setSampling(false);
    }
  }, [trackName, intentLoaded, lockMap, intentMeta]);

  // Manual intent link — when audio loaded but the filename didn't match any
  // intent (the mismatch case), the artist picks one from the link picker.
  // Loads its lock map and re-runs the vocal-energy sample against the
  // already-decoded audio so the graph builds without re-uploading.
  const handleLinkIntent = useCallback(async (intent) => {
    setIntentMeta(intent);
    if (intent.track_name) setTrackName(intent.track_name);
    const lm = (Array.isArray(intent.lock_map) && intent.lock_map.length > 0)
      ? intent.lock_map
      : buildLockMapFromStyleSpec(intent.style_spec);
    setLockMap(lm);
    setIntentLoaded(lm.length > 0);
    setError('');
    if (!audioBuffer) return;
    if (lm.length === 0) {
      setError(`No lock map for "${intent.track_name}" — prediction-only mode. Anchor lyrics and export SRT without a spectral scan; run a scan later to add the measured vocal energy lane.`);
      return;
    }
    setSampling(true);
    try {
      const results = await autoSample(audioBuffer, lm);
      setAutoSampleResults(results);
    } catch (e) {
      setError(e.message || 'Vocal scan failed — prediction-only mode active.');
    } finally {
      setSampling(false);
    }
  }, [audioBuffer]);

  const handleIntentLoaded = useCallback(({ trackName: name, lockMap: lm, intentMeta: meta }) => {
    setTrackName(name);
    setLockMap(lm);
    setIntentMeta(meta);
    setIntentLoaded(true);
    setError('');
  }, []);

  // After a candidate-anchors apply, refresh intentMeta so the picker's ACTIVE
  // highlight tracks the newly-written delivery_anchors without a full reload.
  const handleCandidateApplied = useCallback((updated) => {
    setIntentMeta(prev => (prev ? { ...prev, ...updated } : prev));
  }, []);

  // SRT import → same persist path as a graph tap, then bump graphKey so the
  // graph remounts and reloads the freshly-locked anchor set.
  const handleImportAnchors = useCallback((res) => {
    setIntentMeta(prev => prev
      ? { ...prev, delivery_anchors: res.delivery_anchors, anchor_history: res.anchor_history }
      : prev);
    setGraphKey(k => k + 1);
  }, []);

  const handleRefresh = () => {
    setAudioBuffer(null);
    setAutoSampleResults([]);
    setLockMap([]);
    setIntentMeta(null);
    setIntentLoaded(false);
    setTrackName('');
    setPlayhead(0);
    setAudioUrl(null);
    setError('');
  };

  // Seek from the graph → drives the audio element so the status bar + playhead move together.
  const handleSeek = useCallback((sec) => {
    setPlayhead(sec);
    if (playerRef.current?.seekTo) playerRef.current.seekTo(sec);
  }, []);

  const handleTimeUpdate = useCallback((sec) => {
    setPlayhead(sec);
  }, []);

  // Graph -> page: keep intentMeta.delivery_anchors fresh after in-graph pin /
  // remove / candidate-load so the Active Anchor guide never goes stale.
  const handleAnchorsChanged = useCallback((updated) => {
    setIntentMeta(prev => prev
      ? { ...prev, ...updated }
      : prev);
  }, []);

  // Delete an anchor from the guide list. Persists, refreshes intentMeta, and
  // bumps graphKey so the graph remounts and reloads the updated anchor set
  // (the graph keeps its own authoritative anchor state, keyed off intentMeta).
  const handleDeleteAnchor = useCallback(async (lineIndex) => {
    if (!intentMeta) return;
    const prev = Array.isArray(intentMeta.delivery_anchors) ? intentMeta.delivery_anchors : [];
    const next = prev.filter(a => a.line_index !== lineIndex);
    try {
      const res = await persistAnchors({
        intentMeta, prevAnchors: prev, prevHistory: intentMeta.anchor_history,
        nextAnchors: next, predictedByLine,
      });
      setIntentMeta(m => m ? { ...m, delivery_anchors: res.delivery_anchors, anchor_history: res.anchor_history } : m);
      setGraphKey(k => k + 1);
    } catch (e) { setError(e.message || 'Failed to delete anchor'); }
  }, [intentMeta, predictedByLine]);

  // Edit an anchor's time from the guide list. Runs the same monotonicity guard
  // as the graph's APPLY so an out-of-order pin is confirmed, never silent.
  const handleEditAnchor = useCallback(async (lineIndex, sec) => {
    if (!intentMeta) return;
    const prev = Array.isArray(intentMeta.delivery_anchors) ? intentMeta.delivery_anchors : [];
    const now = new Date().toISOString();
    const next = prev.filter(a => a.line_index !== lineIndex).concat([{
      line_index: lineIndex,
      anchored_start_sec: Math.round(sec * 100) / 100,
      set_by: 'artist',
      set_at: now,
      method: 'guide_edit',
    }]).sort((a, b) => a.line_index - b.line_index);
    try {
      const res = await persistAnchors({
        intentMeta, prevAnchors: prev, prevHistory: intentMeta.anchor_history,
        nextAnchors: next, predictedByLine,
      });
      setIntentMeta(m => m ? { ...m, delivery_anchors: res.delivery_anchors, anchor_history: res.anchor_history } : m);
      setGraphKey(k => k + 1);
    } catch (e) { setError(e.message || 'Failed to edit anchor'); }
  }, [intentMeta, predictedByLine]);

  const hasResults = autoSampleResults.length > 0;

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-white">
      {/* Header */}
      <header className="sticky top-12 z-30 bg-black/90 backdrop-blur-sm border-b border-[#00ff00]/20">
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mic className="w-5 h-5 text-[#d4ff00]" />
            <div>
              <h1 className="text-[#d4ff00] font-mono font-bold text-sm">VOCAL DAWgI</h1>
              <p className="text-white/40 font-mono text-[10px]">tap-to-anchor vocal timing calibration</p>
            </div>
          </div>
          {audioBuffer && (
            <button onClick={handleRefresh} className="flex items-center gap-1 text-white/60 hover:text-white text-xs font-mono px-2 py-1 border border-white/15 rounded">
              <RefreshCw className="w-3.5 h-3.5" /> NEW
            </button>
          )}
        </div>
      </header>

      {/* Intent loaded badge */}
      {intentLoaded && (
        <div className="mx-4 mt-3 px-3 py-2 flex items-center gap-2 bg-[#0b0e14] border border-indigo-500/25 rounded">
          <FileJson className="w-4 h-4 text-indigo-400 shrink-0" />
          <div className="flex-1 min-w-0">
            <span className="text-indigo-300 text-[10px] font-mono font-bold">INTENT</span>
            <p className="text-white/50 text-[11px] font-mono truncate">
              {trackName} · {lockMap.length} elements
              {intentMeta?.lyrics ? ' · lyrics ✓' : ' · no lyrics'}
              {intentMeta?.bpm ? ` · ${intentMeta.bpm} BPM` : ''}
            </p>
          </div>
        </div>
      )}

      {/* Candidate anchor picker — toggle which saved timing model feeds the roast.
          Shown as soon as the loaded intent has candidate_anchors, before audio. */}
      {intentLoaded && intentMeta && (
        <CandidateAnchorPicker intentMeta={intentMeta} onApplied={handleCandidateApplied} />
      )}

      {/* Active anchor guide — shows the exact delivery_anchors that will feed
          the roast, so the artist can confirm what's locked before committing. */}
      {intentLoaded && intentMeta && (
        <ActiveAnchorGuide
          anchors={intentMeta.delivery_anchors}
          prediction={prediction}
          lyrics={intentMeta.lyrics}
          timedLyrics={intentMeta.timed_lyrics}
          onDelete={handleDeleteAnchor}
          onEditTime={handleEditAnchor}
        />
      )}

      {/* Audio + intent entry — shown until audio loads */}
      {!audioBuffer && (
        <>
          <AudioSourceSelector
            onAudioReady={handleAudioReady}
            onTrackName={setTrackName}
            prefillSunoUrl={intentMeta?.suno_link}
            intentTrackName={intentMeta?.track_name}
          />
          {!intentLoaded && (
            <>
              <div className="flex items-center gap-3 px-4 py-2">
                <div className="flex-1 h-px bg-white/5" />
                <span className="text-white/20 text-[10px] font-mono">OR LOAD INTENT FIRST</span>
                <div className="flex-1 h-px bg-white/5" />
              </div>
              <div className="bg-[#0b0e14] border-t border-white/5">
                <IntentUploadPanel onIntentLoaded={handleIntentLoaded} />
              </div>
            </>
          )}
        </>
      )}

      {/* Error */}
      {error && (
        <div className="mx-4 mt-3 px-3 py-2 bg-red-500/10 border border-red-500/30 rounded text-red-400 text-xs font-mono">
          {error}
        </div>
      )}

      {/* Sampling indicator */}
      {sampling && (
        <div className="mx-4 mt-3 px-3 py-2 bg-[#0b0e14] border border-[#d4ff00]/20 rounded">
          <p className="font-mono text-[11px] text-[#d4ff00]/80 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#d4ff00] animate-pulse" />
            Sampling vocal energy…
          </p>
        </div>
      )}

      {/* Audio player — play status bar moves with playback time; seeking from
          the graph drives this element so bar + playhead stay in sync. */}
      {audioBuffer && audioUrl && (
        <div className="sticky top-12 z-20 mx-4 mt-3 pb-2 bg-[#0a0a0c] border-b border-[#00ff00]/15">
          <AudioPlayer
            ref={playerRef}
            fileUrl={audioUrl}
            fileName={trackName || 'Audio Track'}
            onTimeUpdate={handleTimeUpdate}
            onPlayingChange={setIsPlaying}
          />
        </div>
      )}

      {/* The graph */}
      {/* Live caption bar — shows the line whose predicted window contains the playhead */}
      {audioBuffer && (
        <CaptionBar captions={captions} playhead={playhead} />
      )}

      {/* The graph */}
      {/* The graph — renders prediction-only (no energy curve) when no scan has
          run, so anchoring + SRT export work BEFORE a spectral scan. */}
      {audioBuffer && intentMeta && (
        <VocalDawgiGraph
          key={graphKey}
          autoSampleResults={autoSampleResults}
          duration={duration}
          playhead={playhead}
          onSeek={handleSeek}
          intentMeta={intentMeta}
          onPrediction={setPrediction}
          isPlaying={isPlaying}
          onPlayPause={handlePlayPause}
          onRestart={handleRestart}
          onAnchorsChanged={handleAnchorsChanged}
        />
      )}

      {/* Caption import — reverse of export: lock an .srt's timings as anchors */}
      {prediction && intentMeta && (
        <CaptionsImportPanel
          prediction={prediction}
          intentMeta={intentMeta}
          predictedByLine={predictedByLine}
          onAnchorsChanged={handleImportAnchors}
        />
      )}

      {/* Caption export — SRT/VTT straight from the delivery prediction */}
      {prediction && (
        <CaptionsExportPanel prediction={prediction} trackName={trackName} />
      )}

      {/* Hint when no audio yet */}
      {!audioBuffer && !sampling && !error && (
        <div className="mx-4 mt-4 p-4 rounded-lg bg-[#0b0e14] border border-white/10">
          <p className="font-mono text-[11px] text-white/45 leading-relaxed">
            Load audio + a DeclaredIntent (lyrics + BPM) to build the delivery graph. A spectral scan is optional —
            you can anchor lyric timing and export SRT before scanning. Tap a lyric line, scrub to where you hear it,
            then APPLY to pin an anchor that persists to the intent.
          </p>
        </div>
      )}
      {audioBuffer && !intentMeta && !sampling && (
        <div className="mx-4 mt-4 p-4 rounded-lg bg-[#0b0e14] border border-amber-500/30">
          <p className="font-mono text-[11px] text-amber-300/80 leading-relaxed">
            No intent matched this file name — pick a DeclaredIntent below to link it to this audio.
          </p>
          <IntentLinkPicker onLink={handleLinkIntent} />
        </div>
      )}
    </div>
  );
}