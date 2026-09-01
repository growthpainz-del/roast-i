import React, { useState, useCallback, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { autoSample, detectCollisions, clusterCollisions } from '@/lib/spectralAnalysis';
import { getFrequencyLockMap } from '@/utils/freqLockMap';
import { buildLockMapFromStyleSpec, refreshSanctionsFromDB } from '@/utils/analysisEngine';
import TrainerHeader from '@/components/trainer/TrainerHeader';
import StatusCards from '@/components/trainer/StatusCards';
import DawgiTimeline from '@/components/trainer/DawgiTimeline';
import VocalDeliveryCurve from '@/components/trainer/VocalDeliveryCurve';
import VocalDawgiGraph from '@/components/trainer/VocalDawgiGraph';
import AudioSourceSelector from '@/components/trainer/AudioSourceSelector';
import AudioPlayer from '@/components/audio/AudioPlayer';
import TargetElementModal from '@/components/trainer/TargetElementModal';
import DriveSyncNotification from '@/components/trainer/DriveSyncNotification';
import IntentUploadPanel from '@/components/trainer/IntentUploadPanel';
import SpectralIngestInput from '@/components/spectral/SpectralIngestInput';
import ProposedElementsPanel from '@/components/spectral/ProposedElementsPanel';
import BulkSpectralRunner from '@/components/trainer/BulkSpectralRunner';
import RatifyPocketsPanel from '@/components/trainer/RatifyPocketsPanel';
import PeakDriftDashboard from '@/components/trainer/PeakDriftDashboard';
import { mergeSpecnoPeaks } from '@/lib/specnoMerge';
import { MessageSquare, FileJson } from 'lucide-react';

export default function SpectralIngest() {
  const [audioBuffer, setAudioBuffer] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [trackName, setTrackName] = useState('');
  const [lockMap, setLockMap] = useState([]);
  const [intentMeta, setIntentMeta] = useState(null);
  const [sampling, setSampling] = useState(false);
  const [autoSampleResults, setAutoSampleResults] = useState([]);
  const [collisions, setCollisions] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [duration, setDuration] = useState(0);
  const [playhead, setPlayhead] = useState(0);
  const [driveResult, setDriveResult] = useState(null);
  const [llmCommentary, setLlmCommentary] = useState(null);
  const [error, setError] = useState('');
  const [showTargetModal, setShowTargetModal] = useState(false);
  const [backendProcessing, setBackendProcessing] = useState(false);
  const [intentLoaded, setIntentLoaded] = useState(false);
  const [specnoData, setSpecnoData] = useState(null);
  const playerRef = useRef(null);

  // Drive the audio element from timeline/curve/graph seeks, and keep the
  // shared playhead in sync with real playback so the lock-map / vocal lanes
  // stay aligned to what the artist actually hears.
  const handleSeek = useCallback((sec) => {
    setPlayhead(sec);
    if (playerRef.current?.seekTo) playerRef.current.seekTo(sec);
  }, []);
  const handleTimeUpdate = useCallback((sec) => setPlayhead(sec), []);

  // ─── Resolve lock map from DeclaredIntent / Analysis / freq data ───────────
  const resolveLockMap = async (name) => {
    // 1. DeclaredIntent matching track name
    try {
      const intents = await base44.entities.DeclaredIntent.filter({ track_name: name }, '-created_date', 1);
      if (intents && intents.length > 0) {
        const intent = intents[0];
        setIntentMeta(intent);
        if (Array.isArray(intent.lock_map) && intent.lock_map.length > 0) {
          return intent.lock_map;
        }
        // Fall back to style_spec-derived map
        const derived = buildLockMapFromStyleSpec(intent.style_spec);
        if (derived.length > 0) return derived;
      }
    } catch (_) {}

    // 2. Analysis entity lock_map
    try {
      const analyses = await base44.entities.Analysis.filter({ track_name: name }, '-created_date', 1);
      if (analyses && analyses.length > 0) {
        const a = analyses[0];
        if (Array.isArray(a.lock_map) && a.lock_map.length > 0) return a.lock_map;
        if (a.declared_intent) setIntentMeta(a.declared_intent);
      }
    } catch (_) {}

    // 3. Hardcoded TRACK_MAPS
    const freqMap = getFrequencyLockMap(name);
    if (freqMap && freqMap.length > 0) return freqMap;

    return [];
  };

  // ─── Audio ready → load lock map → auto-sample → backend ───────────────────
  const handleAudioReady = useCallback(async (buffer, url) => {
    setAudioBuffer(buffer);
    setAudioUrl(url);
    setDuration(buffer.duration);
    setError('');

    // Use uploaded lock map if present, otherwise resolve from DeclaredIntent / Analysis / freq data
    const lm = (intentLoaded && lockMap.length > 0) ? lockMap : await resolveLockMap(trackName);
    if (lm.length === 0) {
      setError(`No lock map found for "${trackName}". Upload a DeclaredIntent or create one with a lock_map first.`);
      return;
    }
    if (!intentLoaded) setLockMap(lm);

    // Run browser DSP
    setSampling(true);
    try {
      const rawResults = await autoSample(buffer, lm);
      // If SpecNo spectral data was ingested, override local DSP peaks/energies
      // with real measured values. Time_series stays from local DSP for collision
      // windowing (hybrid — peaks from SpecNo, windows from local DSP).
      const sampleResults = specnoData
        ? mergeSpecnoPeaks(rawResults, specnoData.elements)
        : rawResults;
      setAutoSampleResults(sampleResults);

      // Frontend collision detection (for immediate display)
      const flags = detectCollisions(sampleResults);
      const clustered = clusterCollisions(flags);
      setCollisions(flags);
      setClusters(clustered);

      // Stamp intent with fresh sanctions from DB before sending to backend.
      // Without this, the backend's sanction gate gets stale/unstamped intent
      // and sanctioned collisions are sent to the LLM instead of being skipped.
      const stampedIntent = await refreshSanctionsFromDB(intentMeta, trackName);
      setBackendProcessing(true);
      const res = await base44.functions.invoke('roasterAnalysis', {
        track_name: trackName,
        suno_link: url,
        lock_map: lm,
        auto_sample_results: sampleResults,
        spectral_source: specnoData ? 'specno' : 'local_dsp',
        intent_metadata: stampedIntent,
        save_to_analysis: true,
        save_to_drive: true,
      });

      if (res.data?.drive_result) {
        setDriveResult(res.data.drive_result);
      }
      if (res.data?.llm_commentary) {
        setLlmCommentary(res.data.llm_commentary);
      }
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Analysis failed');
    } finally {
      setSampling(false);
      setBackendProcessing(false);
    }
  }, [trackName, intentMeta, specnoData]);

  const handleRefresh = () => {
    setAudioBuffer(null);
    setAutoSampleResults([]);
    setCollisions([]);
    setClusters([]);
    setLockMap([]);
    setDriveResult(null);
    setLlmCommentary(null);
    setError('');
    setPlayhead(0);
    setIntentLoaded(false);
    setSpecnoData(null);
  };

  // ─── Intent uploaded directly → set track name, lock map, intent meta ──────
  const handleIntentLoaded = useCallback(({ trackName: name, lockMap: lm, intentMeta: meta }) => {
    setTrackName(name);
    setLockMap(lm);
    setIntentMeta(meta);
    setIntentLoaded(true);
    setError('');
  }, []);

  const handleSpecnoIngest = useCallback((data) => {
    setSpecnoData(data);
    setError('');
  }, []);

  const hasResults = autoSampleResults.length > 0;

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-white">
      <TrainerHeader onRefresh={handleRefresh} />

      {/* Peak Drift Dashboard — peak movement across scans for a chosen track */}
      <PeakDriftDashboard />

      {/* Audio source + Intent upload — shown when no audio loaded yet */}
      {!audioBuffer && (
        <>
          <AudioSourceSelector onAudioReady={handleAudioReady} onTrackName={setTrackName} />

          {/* Divider */}
          <div className="flex items-center gap-3 px-4 py-2">
            <div className="flex-1 h-px bg-white/5" />
            <span className="text-white/20 text-[10px] font-mono">OR</span>
            <div className="flex-1 h-px bg-white/5" />
          </div>

          {/* Intent upload */}
          <div className="bg-[#0b0e14] border-t border-white/5">
            {intentLoaded ? (
              <div className="px-4 py-3 flex items-center gap-2">
                <FileJson className="w-4 h-4 text-indigo-400" />
                <div className="flex-1 min-w-0">
                  <span className="text-indigo-300 text-xs font-mono font-bold">INTENT LOADED</span>
                  <p className="text-white/50 text-xs font-mono truncate">
                    {trackName} · {lockMap.length} elements
                  </p>
                </div>
                <button
                  onClick={() => { setIntentLoaded(false); setLockMap([]); setTrackName(''); }}
                  className="text-white/30 hover:text-white/60"
                >
                  <span className="text-xs font-mono px-2 py-1 border border-white/10 rounded">REPLACE</span>
                </button>
              </div>
            ) : (
              <IntentUploadPanel onIntentLoaded={handleIntentLoaded} />
            )}
          </div>

          {/* Divider */}
          <div className="flex items-center gap-3 px-4 py-2">
            <div className="flex-1 h-px bg-white/5" />
            <span className="text-white/20 text-[10px] font-mono">OR</span>
            <div className="flex-1 h-px bg-white/5" />
          </div>

          {/* SpecNo spectral ingest — loaded before the roaster scan so real
              measured peaks override local DSP guesses */}
          <div className="bg-[#0b0e14] border-t border-white/5">
            {specnoData ? (
              <div className="px-4 py-3 flex items-center gap-2">
                <FileJson className="w-4 h-4 text-emerald-400" />
                <div className="flex-1 min-w-0">
                  <span className="text-emerald-300 text-xs font-mono font-bold">SPECNO LOADED</span>
                  <p className="text-white/50 text-xs font-mono truncate">
                    {specnoData.track_id} · {specnoData.elements?.length || 0} elements · peaks override local DSP
                  </p>
                </div>
                <button
                  onClick={() => setSpecnoData(null)}
                  className="text-white/30 hover:text-white/60"
                >
                  <span className="text-xs font-mono px-2 py-1 border border-white/10 rounded">REPLACE</span>
                </button>
              </div>
            ) : (
              <SpectralIngestInput onIngest={handleSpecnoIngest} />
            )}
          </div>
        </>
      )}

      {/* Bulk runner — always visible so you can queue saved tracks */}
      {!audioBuffer && <BulkSpectralRunner />}

      {/* Error */}
      {error && (
        <div className="mx-4 mb-2 px-3 py-2 bg-red-500/10 border border-red-500/30 rounded text-red-400 text-xs font-mono">
          {error}
        </div>
      )}

      {/* Proposed Elements pre-scan — §2.2. Runs before any lock_map exists:
          builds a synthetic FREQ_ZONES map, measures band energy + per-zone peak,
          registry-matches each peak, and writes proposed_elements to the track's
          DeclaredIntent (requires an existing intent — never creates one). */}
      {audioBuffer && trackName && (
        <ProposedElementsPanel audioBuffer={audioBuffer} trackName={trackName} />
      )}

      {/* Status cards */}
      {audioBuffer && (
        <StatusCards
          lockMap={lockMap}
          autoSampleDone={hasResults}
          collisionCount={clusters.length}
          coActivityWindowCount={collisions.length}
          sampling={sampling}
          trackName={trackName}
        />
      )}

      {/* INVALID_RANGE banner — [0,0] or degenerate ranges: peak nulled, re-declare required */}
      {hasResults && autoSampleResults.some(r => r.invalid_range) && (() => {
        const invalid = autoSampleResults.filter(r => r.invalid_range);
        return (
          <div className="mx-4 mb-2 px-3 py-2 rounded bg-red-500/10 border border-red-500/35">
            <p className="font-mono text-[10px] uppercase tracking-widest mb-1 text-red-400">
              ⚠ INVALID_RANGE — {invalid.length} element{invalid.length > 1 ? 's' : ''} have [0,0] or degenerate Hz ranges — peak measurement SKIPPED, re-declare required
            </p>
            <div className="flex flex-wrap gap-1 mt-1">
              {invalid.map((r, i) => (
                <span key={i} className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-red-500/10 border border-red-500/25 text-red-400">
                  {r.element} [{r.declared_range?.[0] ?? 0}–{r.declared_range?.[1] ?? 0}Hz]
                </span>
              ))}
            </div>
            <p className="font-mono text-[10px] text-red-400/60 mt-1">
              These ranges were never locked — no within_lock verdict is reported. Fix the lock_map in your DeclaredIntent.
            </p>
          </div>
        );
      })()}

      {/* DUPLICATE_PEAK_GUARD banner */}
      {hasResults && (() => {
        // Group warned elements by their shared peak Hz — one warning per
        // collapsed group, not per element. A 4-way collapse reads as 1 group
        // of 4, not 4 elements. This matches the acceptance framing (N collapsed
        // pairs = N warnings).
        const warned = autoSampleResults.filter(r => r.shared_peak_warning);
        const groups = {};
        for (const r of warned) {
          const hz = r.shared_peak_warning.hz;
          if (!groups[hz]) groups[hz] = { hz, severity: r.shared_peak_warning.severity, members: [] };
          groups[hz].members.push(r.element);
        }
        const groupList = Object.values(groups).sort((a, b) => a.hz - b.hz);
        if (groupList.length === 0) return null;
        return (
          <div className="mx-4 mb-2 px-3 py-2 rounded" style={{ background: 'rgba(255,165,0,0.08)', border: '1px solid rgba(255,165,0,0.35)' }}>
            <p className="font-mono text-[10px] uppercase tracking-widest mb-1" style={{ color: '#ffa500' }}>
              ⚠ DUPLICATE_PEAK_GUARD — {groupList.length} collapsed peak group{groupList.length > 1 ? 's' : ''} detected
            </p>
            <p className="font-mono text-[10px]" style={{ color: 'rgba(255,165,0,0.7)' }}>
              Local DSP readings may be smeared — SpecNo trainer data recommended. Affected elements excluded from buried-element flags.
            </p>
            <div className="flex flex-wrap gap-1 mt-1">
              {groupList.map((g, i) => (
                <span key={i} className="font-mono text-[9px] px-1.5 py-0.5 rounded" style={{ background: 'rgba(255,165,0,0.12)', border: '1px solid rgba(255,165,0,0.3)', color: '#ffa500' }}>
                  {g.members.join(' + ')} @ {g.hz}Hz [{g.severity}]
                </span>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Drive sync notification */}
      {driveResult && (
        <DriveSyncNotification result={driveResult} onClose={() => setDriveResult(null)} />
      )}

      {/* LLM commentary (clusters with verdicts) */}
      {llmCommentary?.cluster_verdicts && (
        <div className="mx-4 mb-2 space-y-1">
          {llmCommentary.cluster_verdicts.map((cv, i) => {
            const cluster = cv.cluster_index != null ? null : null;
            const color = cv.verdict === 'intended_climax' ? 'text-emerald-400'
              : cv.verdict === 'unplanned_crowding' ? 'text-red-400'
              : 'text-amber-400';
            return (
              <div key={i} className="bg-[#151921] rounded-lg px-3 py-2">
                <span className={`text-xs font-mono font-bold ${color}`}>
                  {cv.verdict.replace(/_/g, ' ').toUpperCase()}
                </span>
                <p className="text-white/60 text-xs mt-0.5">{cv.commentary}</p>
              </div>
            );
          })}
          {llmCommentary.overall_assessment && (
            <div className="bg-[#151921] rounded-lg px-3 py-2">
              <span className="text-indigo-400 text-xs font-mono font-bold">ASSESSMENT</span>
              <p className="text-white/60 text-xs mt-0.5">{llmCommentary.overall_assessment}</p>
            </div>
          )}
        </div>
      )}

      {/* DAWGI Timeline */}
      {hasResults && (
        <DawgiTimeline
          elements={autoSampleResults}
          collisions={collisions}
          duration={duration}
          playhead={playhead}
          onSeek={handleSeek}
        />
      )}

      {/* Audio player — sticky so it stays reachable while calibrating the
          lock map and anchoring vocals below. Placed between the DAWgI
          timeline and the vocal delivery / DAWgI graph. */}
      {audioBuffer && audioUrl && (
        <div className="sticky top-12 z-20 mx-4 my-2 pb-2 bg-[#0a0a0c] border-b border-[#00ff00]/15">
          <AudioPlayer
            ref={playerRef}
            fileUrl={audioUrl}
            fileName={trackName || 'Audio Track'}
            onTimeUpdate={handleTimeUpdate}
          />
        </div>
      )}

      {/* Vocal Delivery Speed Curve */}
      {hasResults && (
        <VocalDeliveryCurve
          autoSampleResults={autoSampleResults}
          duration={duration}
          playhead={playhead}
          onSeek={handleSeek}
          intentMeta={intentMeta}
        />
      )}

      {/* Vocal DAWgI Graph + Anchoring — single dedicated lead_vocal lane,
          predicted lyric placement vs measured phrase windows, tap-to-anchor. */}
      {hasResults && (
        <VocalDawgiGraph
          autoSampleResults={autoSampleResults}
          duration={duration}
          playhead={playhead}
          onSeek={handleSeek}
          intentMeta={intentMeta}
        />
      )}

      {/* Ratify Pockets — generate Permanent Registry code from measured peaks */}
      {hasResults && (
        <RatifyPocketsPanel
          autoSampleResults={autoSampleResults}
          trackName={trackName}
          spectralSource={specnoData ? 'specno' : 'local_dsp'}
        />
      )}

      {/* Chat to Edit — floating button */}
      {hasResults && (
        <div className="fixed bottom-20 right-4 z-40">
          <button className="flex items-center gap-2 px-4 py-2.5 bg-black border-2 border-white rounded-full text-white text-sm font-medium hover:bg-white/10 transition-colors">
            <MessageSquare className="w-4 h-4" />
            Chat to Edit
          </button>
        </div>
      )}
    </div>
  );
}