import React, { useState, useEffect, useCallback, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { autoSample, detectCollisions, clusterCollisions, decodeAudioWithProxyRescue } from '@/lib/spectralAnalysis';
import { buildLockMapFromStyleSpec, refreshSanctionsFromDB } from '@/utils/analysisEngine';
import { getFrequencyLockMap } from '@/utils/freqLockMap';
import { mergeSpecnoPeaks } from '@/lib/specnoMerge';
import { Play, Square, CheckCircle2, XCircle, Loader2, ChevronDown, ChevronRight, Link2, FileJson } from 'lucide-react';

const STATUS = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  DONE: 'done',
  ERROR: 'error',
  SKIPPED: 'skipped',
};

export default function BulkSpectralRunner() {
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [filter, setFilter] = useState('all'); // all | no-spectral | with-audio
  const [source, setSource] = useState('analysis'); // analysis | intent
  const [expanded, setExpanded] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const stopRef = useRef(false);

  useEffect(() => {
    loadTracks();
  }, [source]);

  const loadTracks = async () => {
    setLoading(true);
    if (!currentUser) {
      try { setCurrentUser(await base44.auth.me()); } catch (_) {}
    }
    try {
      if (source === 'intent') {
        // Load ALL DeclaredIntent files — no dedup, every version is its own row
        const intents = await base44.entities.DeclaredIntent.filter({}, '-created_date', 500);
        const list = intents.map(i => ({
          id: i.id,
          track_name: i.track_name,
          analysis_id: null,
          intent_id: i.id,
          suno_link: i?.suno_link || '',
          spectral_source: '',
          has_spectral: false,
          has_lock_map: Array.isArray(i?.lock_map) && i.lock_map.length > 0,
          is_draft: i?.is_draft || false,
          version: i?.version || '',
          is_current: i?.is_current || false,
          status: STATUS.PENDING,
          error: '',
          url_override: '',
        }));
        setTracks(list);
      } else {
        // Load from Analysis records
        const analyses = await base44.entities.Analysis.filter({}, '-created_date', 500);
        const seen = new Map();
        for (const a of analyses) {
          const name = a.track_name;
          if (!seen.has(name)) seen.set(name, a);
        }
        const list = Array.from(seen.values()).map(a => {
          const sunoLink = a?.spectral_analysis?.suno_link || a?.declared_intent?.suno_link || '';
          const spectralSource = a?.spectral_analysis?.source || '';
          const hasLockMap = Array.isArray(a?.lock_map) && a.lock_map.length > 0;
          const intentLockMap = Array.isArray(a?.declared_intent?.lock_map) && a.declared_intent.lock_map.length > 0;
          return {
            id: a.id,
            track_name: a.track_name,
            analysis_id: a.id,
            intent_id: null,
            suno_link: sunoLink,
            spectral_source: spectralSource,
            has_spectral: !!a?.spectral_analysis,
            has_lock_map: hasLockMap || intentLockMap,
            status: STATUS.PENDING,
            error: '',
            url_override: '',
          };
        });
        setTracks(list);
      }
    } catch (e) {
      console.error('Failed to load tracks', e);
    } finally {
      setLoading(false);
    }
  };

  const filteredTracks = tracks.filter(t => {
    if (filter === 'no-spectral') return !t.has_spectral;
    if (filter === 'with-audio') return !!(t.suno_link || t.url_override);
    return true;
  });

  const selectedCount = tracks.filter(t => t.selected).length;
  const doneCount = tracks.filter(t => t.status === STATUS.DONE).length;
  const errorCount = tracks.filter(t => t.status === STATUS.ERROR).length;

  const toggleSelect = (id) => {
    setTracks(prev => prev.map(t => t.id === id ? { ...t, selected: !t.selected } : t));
  };

  const setUrlOverride = (id, url) => {
    setTracks(prev => prev.map(t => t.id === id ? { ...t, url_override: url } : t));
  };

  const updateTrack = (id, updates) => {
    setTracks(prev => prev.map(t => t.id === id ? { ...t, ...updates } : t));
  };

  const resolveLockMap = async (track) => {
    // Intent-sourced tracks already have the intent_id — load directly
    if (track.intent_id) {
      try {
        const intent = await base44.entities.DeclaredIntent.get(track.intent_id);
        if (intent && Array.isArray(intent.lock_map) && intent.lock_map.length > 0) {
          return { lockMap: intent.lock_map, intentMeta: intent };
        }
        if (intent) {
          const derived = buildLockMapFromStyleSpec(intent.style_spec);
          if (derived.length > 0) return { lockMap: derived, intentMeta: intent };
        }
      } catch (_) {}
    }
    // 1. DeclaredIntent by track name
    try {
      const intents = await base44.entities.DeclaredIntent.filter({ track_name: track.track_name }, '-created_date', 1);
      if (intents?.length > 0) {
        const intent = intents[0];
        if (Array.isArray(intent.lock_map) && intent.lock_map.length > 0) {
          return { lockMap: intent.lock_map, intentMeta: intent };
        }
        const derived = buildLockMapFromStyleSpec(intent.style_spec);
        if (derived.length > 0) return { lockMap: derived, intentMeta: intent };
      }
    } catch (_) {}
    // 2. Analysis lock_map
    try {
      const analyses = await base44.entities.Analysis.filter({ track_name: track.track_name }, '-created_date', 1);
      if (analyses?.length > 0 && Array.isArray(analyses[0].lock_map) && analyses[0].lock_map.length > 0) {
        return { lockMap: analyses[0].lock_map, intentMeta: analyses[0].declared_intent || null };
      }
    } catch (_) {}
    // 3. Hardcoded maps
    const freqMap = getFrequencyLockMap(track.track_name);
    if (freqMap?.length > 0) return { lockMap: freqMap, intentMeta: null };
    return { lockMap: [], intentMeta: null };
  };

  const processTrack = async (track) => {
    const audioUrl = track.url_override.trim() || track.suno_link;
    if (!audioUrl) {
      updateTrack(track.id, { status: STATUS.ERROR, error: 'No audio URL — paste a Suno link or file URL' });
      return;
    }

    updateTrack(track.id, { status: STATUS.PROCESSING, error: '' });

    try {
      // Step 1: Resolve Suno link if needed
      let finalUrl = audioUrl;
      if (audioUrl.includes('suno.com')) {
        const res = await base44.functions.invoke('resolveSunoLink', { url: audioUrl });
        finalUrl = res.data?.audioUrl;
        if (!finalUrl) throw new Error('Could not resolve Suno audio URL');
      }

      // Step 2: Decode audio (proxy rescue when the browser blocks the fetch —
      // Brave Shields / CORS throw AUDIO_FETCH_NETWORK on the direct fetch).
      const audioBuffer = await decodeAudioWithProxyRescue(finalUrl, (u) =>
        base44.functions.invoke('proxySunoAudio', { suno_url: u }));

      // Step 3: Resolve lock map
      const { lockMap, intentMeta } = await resolveLockMap(track);
      if (lockMap.length === 0) {
        throw new Error('No lock map found — create a DeclaredIntent with a lock_map first');
      }

      // Step 4: Auto-sample (browser DSP)
      const localResults = await autoSample(audioBuffer, lockMap);

      // Step 4.5: Cross-app SpecNo call — pull real measured peaks/energies and
      // merge them into the local DSP results. Time_series stays local for
      // collision windowing (hybrid: peaks from SpecNo, windows from local DSP).
      // If the call fails or times out, local DSP is the fallback — never block
      // the whole run on the external app.
      let sampleResults = localResults;
      let spectralSource = 'local_dsp';
      try {
        const specnoRes = await base44.functions.invoke('fetchSpectralAnalysis', {
          track_id: track.track_name,
          audio_source: finalUrl,
          lock_map: lockMap,
          declared_bpm: intentMeta?.bpm || null,
          auto_sample_results: localResults,
        });
        if (specnoRes.data?.spectral_analysis?.elements?.length > 0) {
          sampleResults = mergeSpecnoPeaks(localResults, specnoRes.data.spectral_analysis.elements);
          spectralSource = 'specno';
        }
      } catch (specnoErr) {
        console.warn('[BulkSpectralRunner] SpecNo call failed for', track.track_name, specnoErr?.message);
      }

      // Step 5: Collision detection
      const collisions = detectCollisions(sampleResults);
      const clusters = clusterCollisions(collisions);

      // Step 6: Backend analysis
      const stampedIntent = await refreshSanctionsFromDB(intentMeta, track.track_name);
      const res = await base44.functions.invoke('roasterAnalysis', {
        track_name: track.track_name,
        suno_link: finalUrl,
        lock_map: lockMap,
        auto_sample_results: sampleResults,
        spectral_source: spectralSource,
        intent_metadata: stampedIntent,
        save_to_analysis: true,
        save_to_drive: true,
      });

      updateTrack(track.id, {
        status: STATUS.DONE,
        error: '',
        result: {
          clusters: clusters.length,
          collisions: collisions.length,
          elements: sampleResults.length,
          spectral_source: spectralSource,
        },
      });

      // Step 7: Add to the Session Library so the spectral file + Suno link are
      // reachable from the library — each entry carries the Suno link and a
      // Drive link to the saved spectral JSON. Non-blocking: a library add
      // failure never fails the run.
      try {
        await base44.entities.SessionLibrary.create({
          session_type: 'analysis',
          track_name: track.track_name,
          session_date: new Date().toISOString(),
          user_name: currentUser?.full_name || 'Anonymous',
          analysis_id: res.data?.analysis_id || null,
          report_data: {
            spectral_analysis: res.data?.spectral_export || null,
            track_url: finalUrl,
            suno_link: track.suno_link || audioUrl,
            declared_intent: intentMeta || null,
            has_spectral_data: true,
            drive_link: res.data?.drive_result?.drive_link || null,
          },
        });
      } catch (libErr) {
        console.warn('[BulkSpectralRunner] Library add failed:', libErr?.message);
      }
    } catch (e) {
      const msg = e.response?.data?.error || e.message || 'Analysis failed';
      updateTrack(track.id, { status: STATUS.ERROR, error: msg });
    }
  };

  const runSelected = async () => {
    const selected = tracks.filter(t => t.selected);
    if (selected.length === 0) return;

    setRunning(true);
    stopRef.current = false;

    // Reset statuses
    const ids = new Set(selected.map(t => t.id));
    setTracks(prev => prev.map(t => ids.has(t.id) ? { ...t, status: STATUS.PENDING, error: '', result: null } : t));

    for (const track of selected) {
      if (stopRef.current) {
        // Mark remaining as skipped
        const remaining = selected.filter(t => t.status === STATUS.PENDING || !ids.has(t.id));
        setTracks(prev => prev.map(t => ids.has(t.id) && t.status === STATUS.PENDING ? { ...t, status: STATUS.SKIPPED } : t));
        break;
      }
      await processTrack(track);
    }

    setRunning(false);
  };

  const stopRun = () => {
    stopRef.current = true;
  };

  const selectAll = () => {
    const allSelected = filteredTracks.every(t => t.selected);
    setTracks(prev => prev.map(t => {
      if (filteredTracks.find(ft => ft.id === t.id)) {
        return { ...t, selected: !allSelected };
      }
      return t;
    }));
  };

  if (loading) {
    return (
      <div className="px-4 py-6 flex items-center justify-center gap-2 text-white/40">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span className="text-xs font-mono">Loading saved tracks…</span>
      </div>
    );
  }

  const allSelected = filteredTracks.length > 0 && filteredTracks.every(t => t.selected);

  return (
    <div className="bg-[#0b0e14] border-y border-white/5">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 px-4 py-3 hover:bg-white/5 transition-colors"
      >
        {expanded ? <ChevronDown className="w-4 h-4 text-white/40" /> : <ChevronRight className="w-4 h-4 text-white/40" />}
        <Play className="w-4 h-4 text-indigo-400" />
        <span className="text-indigo-300 text-xs font-mono font-bold">BULK SPECTRAL RUNNER</span>
        <span className="text-white/30 text-xs font-mono ml-auto">
          {tracks.length} tracks · {selectedCount} selected
          {doneCount > 0 && ` · ${doneCount} done`}
          {errorCount > 0 && ` · ${errorCount} errors`}
        </span>
      </button>

      {expanded && (
        <>
          {/* Controls */}
          <div className="px-4 pb-3 flex flex-wrap items-center gap-2">
            {/* Source toggle */}
            <div className="flex gap-1 mr-2 pr-2 border-r border-white/10">
              {[
                { key: 'analysis', label: 'Analysis', icon: null },
                { key: 'intent', label: 'Intents', icon: FileJson },
              ].map(s => {
                const Icon = s.icon;
                const active = source === s.key;
                return (
                  <button
                    key={s.key}
                    onClick={() => { setSource(s.key); setFilter('all'); }}
                    disabled={running}
                    className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono transition-colors ${
                      active
                        ? 'bg-indigo-600/20 border border-indigo-500/40 text-indigo-300'
                        : 'bg-[#151921] border border-white/5 text-white/40 hover:text-white/60'
                    }`}
                  >
                    {Icon && <Icon className="w-3 h-3" />}
                    {s.label}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-1">
              {[
                { key: 'all', label: 'All' },
                { key: 'no-spectral', label: 'No Spectral' },
                { key: 'with-audio', label: 'Has Audio' },
              ].map(f => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={`px-2 py-1 rounded text-[10px] font-mono transition-colors ${
                    filter === f.key
                      ? 'bg-indigo-600/20 border border-indigo-500/40 text-indigo-300'
                      : 'bg-[#151921] border border-white/5 text-white/40 hover:text-white/60'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              onClick={selectAll}
              className="px-2 py-1 rounded text-[10px] font-mono bg-[#151921] border border-white/5 text-white/50 hover:text-white/80"
            >
              {allSelected ? 'Deselect All' : 'Select All'}
            </button>

            <div className="flex-1" />

            {running ? (
              <button
                onClick={stopRun}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600/20 border border-red-500/40 rounded-lg text-red-400 text-xs font-mono hover:bg-red-600/30"
              >
                <Square className="w-3 h-3" />
                Stop
              </button>
            ) : (
              <button
                onClick={runSelected}
                disabled={selectedCount === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 rounded-lg text-white text-xs font-mono font-bold transition-colors"
              >
                <Play className="w-3 h-3" />
                Run {selectedCount > 0 ? `(${selectedCount})` : 'Selected'}
              </button>
            )}
          </div>

          {/* Track list */}
          <div className="max-h-80 overflow-y-auto border-t border-white/5">
            {filteredTracks.length === 0 ? (
              <p className="text-white/30 text-xs font-mono text-center py-6">No tracks match filter</p>
            ) : (
              filteredTracks.map(track => (
                <div
                  key={track.id}
                  className={`flex items-center gap-2 px-4 py-2 border-b border-white/5 transition-colors ${
                    track.status === STATUS.PROCESSING ? 'bg-indigo-600/10' : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={track.selected || false}
                    onChange={() => toggleSelect(track.id)}
                    disabled={running}
                    className="accent-indigo-500 w-3.5 h-3.5"
                  />

                  {/* Status icon */}
                  <div className="w-4 flex-shrink-0">
                    {track.status === STATUS.PROCESSING && <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />}
                    {track.status === STATUS.DONE && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                    {track.status === STATUS.ERROR && <XCircle className="w-4 h-4 text-red-400" />}
                    {track.status === STATUS.SKIPPED && <Square className="w-3 h-3 text-white/20" />}
                  </div>

                  {/* Track info */}
                  <div className="flex-1 min-w-0">
                    <span className="text-white/70 text-xs font-mono truncate block">
                      {track.track_name}
                    </span>
                    {(track.error || track.result) && (
                      <span className={`text-[10px] font-mono block truncate ${
                        track.error ? 'text-red-400/70' : 'text-emerald-400/70'
                      }`}>
                        {track.error || `${track.result.clusters} clusters · ${track.result.elements} elements${track.result.spectral_source === 'specno' ? ' · specno' : ''}`}
                      </span>
                    )}
                  </div>

                  {/* Spectral badge */}
                  {track.has_spectral && (
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400/60 flex-shrink-0">
                      {track.spectral_source || 'spectral'}
                    </span>
                  )}

                  {/* Lock map badge */}
                  <span className={`text-[9px] font-mono flex-shrink-0 ${track.has_lock_map ? 'text-white/30' : 'text-amber-400/60'}`}>
                    {track.has_lock_map ? 'lock' : 'NO LOCK'}
                  </span>

                  {/* Version badge (intent mode) */}
                  {track.version && (
                    <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-purple-500/10 border border-purple-500/20 text-purple-400/60 flex-shrink-0">
                      v{track.version}
                    </span>
                  )}
                  {track.is_draft && (
                    <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-400/60 flex-shrink-0">
                      draft
                    </span>
                  )}
                  {track.is_current && !track.is_draft && (
                    <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-400/60 flex-shrink-0">
                      current
                    </span>
                  )}

                  {/* URL input — for tracks without audio source */}
                  {!track.suno_link && (
                    <div className="flex items-center gap-1 flex-shrink-0 w-40">
                      <Link2 className="w-3 h-3 text-white/20" />
                      <input
                        value={track.url_override}
                        onChange={e => setUrlOverride(track.id, e.target.value)}
                        disabled={running}
                        placeholder="paste Suno URL…"
                        className="flex-1 bg-[#0a0a0c] border border-white/10 rounded px-2 py-1 text-[10px] text-white/60 placeholder-white/20 focus:outline-none focus:border-indigo-500/40"
                      />
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}