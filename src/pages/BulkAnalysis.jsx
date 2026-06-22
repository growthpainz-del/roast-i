import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Layers, Play, RotateCcw, CheckCircle2, AlertCircle, Loader2, Download } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import BulkBatchInput from '@/components/bulk/BulkBatchInput';
import BulkTrackCard from '@/components/bulk/BulkTrackCard';
import { batchTrackToIntent } from '@/utils/batchToIntent';
import {
  buildIntentContext,
  buildV2Schema,
  buildAnalysisPrompt,
  normalizeResult,
  saveAnalysisRecords,
} from '@/utils/analysisEngine';

export default function BulkAnalysis() {
  const [batch, setBatch] = useState(null);
  const [tracks, setTracks] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [coldStopFailures, setColdStopFailures] = useState(() => {
    try { return parseInt(sessionStorage.getItem('rkz_coldstop_failures') || '0'); } catch { return 0; }
  });

  const updateTrack = useCallback((index, updates) => {
    setTracks(prev => prev.map((t, i) => i === index ? { ...t, ...updates } : t));
  }, []);

  const handleParsed = (parsedBatch) => {
    setBatch(parsedBatch);
    setTracks(parsedBatch.tracks.map(t => ({
      ...t,
      status: 'pending',
      audioUrl: null,
      audioFile: null,
      analysisData: null,
      analysisId: null,
      error: null,
    })));
  };

  const handleFileUpload = (index, file) => {
    updateTrack(index, { audioFile: file });
  };

  const runBatch = async () => {
    setIsRunning(true);
    let currentColdStopFailures = coldStopFailures;

    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      try {
        let audioUrl = track.audioUrl;

        // Step 1: Resolve audio source
        if (track.suno_link && !audioUrl) {
          updateTrack(i, { status: 'resolving' });
          const res = await base44.functions.invoke('resolveSunoLink', { url: track.suno_link });
          if (res.data?.audioUrl) {
            audioUrl = res.data.audioUrl;
            updateTrack(i, { audioUrl });
          } else {
            throw new Error(res.data?.error || 'Could not resolve Suno link');
          }
        } else if (track.audioFile && !audioUrl) {
          updateTrack(i, { status: 'uploading' });
          const { file_url } = await base44.integrations.Core.UploadFile({ file: track.audioFile });
          audioUrl = file_url;
          updateTrack(i, { audioUrl });
        } else if (!audioUrl) {
          throw new Error('No Suno link or audio file provided for this track.');
        }

        // Step 2: Build intent + context
        const intent = batchTrackToIntent(track);
        const intentCtx = buildIntentContext(intent, track.title, currentColdStopFailures);

        // Step 3: Run LLM analysis
        updateTrack(i, { status: 'analyzing' });
        const result = await base44.integrations.Core.InvokeLLM({
          prompt: buildAnalysisPrompt(track.title, intentCtx, !!track.suno_link),
          response_json_schema: buildV2Schema(),
        });

        // Step 4: Normalize
        const resolvedLyrics = intent._lyrics || null;
        const analysisData = normalizeResult(result, intent, track.title, resolvedLyrics);

        // Step 5: Save to entities
        updateTrack(i, { status: 'saving' });
        const { analysis, newColdStopCount } = await saveAnalysisRecords(analysisData, {
          declaredIntent: intent,
          coldStopFailures: currentColdStopFailures,
          rawVerdict: result.overall_verdict,
          rawMetrics: result.metrics,
        });
        currentColdStopFailures = newColdStopCount;
        setColdStopFailures(newColdStopCount);
        sessionStorage.setItem('rkz_coldstop_failures', String(newColdStopCount));

        // Step 6: Done
        updateTrack(i, { status: 'done', analysisData, analysisId: analysis.id, error: null });
      } catch (err) {
        updateTrack(i, { status: 'error', error: err.message || 'Analysis failed.' });
      }
    }

    setIsRunning(false);
  };

  const handleReset = () => {
    setBatch(null);
    setTracks([]);
  };

  const downloadAllJson = () => {
    const completed = tracks.filter(t => t.status === 'done' && t.analysisData);
    const payload = {
      batch_export: true,
      exported_at: new Date().toISOString(),
      total_tracks: completed.length,
      tracks: completed.map(t => ({
        track_name: t.title,
        analysis_id: t.analysisId,
        suno_link: t.suno_link || null,
        genre: t.genre || null,
        subgenre_tag: t.subgenre_tag || null,
        bpm: t.bpm || null,
        analysis: t.analysisData,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bulk_roast_batch_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const completedCount = tracks.filter(t => t.status === 'done').length;
  const errorCount = tracks.filter(t => t.status === 'error').length;
  const allReady = tracks.length > 0 && tracks.every(t => t.suno_link || t.audioFile);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white overflow-x-hidden">
      {/* Background grid */}
      <div
        className="fixed inset-0 opacity-5 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(rgba(204, 255, 0, 0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(204, 255, 0, 0.1) 1px, transparent 1px)
          `,
          backgroundSize: '50px 50px',
        }}
      />

      <div className="relative z-10 container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#ccff00]/30 bg-[#ccff00]/5 mb-4">
            <Layers className="w-3.5 h-3.5 text-[#ccff00]/70" />
            <span className="font-mono text-[10px] text-[#ccff00]/70 tracking-widest uppercase">Growth pAInz · Bulk Engine</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-mono font-bold mb-2 tracking-wider">
            <span className="text-[#ccff00]">BULK</span>{' '}
            <span className="text-white">ANALYSIS</span>
          </h1>
          <p className="text-white/40 font-mono text-xs md:text-sm max-w-lg mx-auto">
            Run delta-aware roasts on an entire intent batch — Suno links or audio files.
          </p>
        </motion.div>

        {/* Input (when no batch loaded) */}
        {!batch && (
          <BulkBatchInput onParsed={handleParsed} isLoading={false} />
        )}

        {/* Track list + controls (when batch loaded) */}
        {batch && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-4"
          >
            {/* Summary bar */}
            <div className="flex items-center justify-between flex-wrap gap-3 px-4 py-3 bg-black/60 border border-[#ccff00]/20 rounded-lg">
              <div className="flex items-center gap-4">
                <span className="font-mono text-xs text-white/60">
                  {tracks.length} TRACK{tracks.length !== 1 ? 'S' : ''}
                </span>
                {completedCount > 0 && (
                  <span className="font-mono text-xs text-[#00ff00]/70 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {completedCount} DONE
                  </span>
                )}
                {errorCount > 0 && (
                  <span className="font-mono text-xs text-red-400/70 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {errorCount} ERROR{errorCount !== 1 ? 'S' : ''}
                  </span>
                )}
                {isRunning && (
                  <span className="font-mono text-xs text-[#ccff00]/70 flex items-center gap-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    PROCESSING...
                  </span>
                )}
              </div>

              <div className="flex gap-2">
                {!isRunning && completedCount < tracks.length && (
                  <button
                    onClick={runBatch}
                    disabled={!allReady}
                    className="flex items-center gap-2 px-4 py-2 font-mono text-xs font-black uppercase tracking-widest transition-all disabled:opacity-40"
                    style={{ background: 'rgba(204,255,0,0.2)', border: '1px solid rgba(204,255,0,0.5)', color: '#ccff00' }}
                  >
                    <Play className="w-3.5 h-3.5" />
                    {completedCount > 0 ? 'RESUME BATCH' : 'RUN BATCH'}
                  </button>
                )}
                {completedCount > 0 && !isRunning && (
                  <button
                    onClick={downloadAllJson}
                    className="flex items-center gap-2 px-4 py-2 font-mono text-xs font-black uppercase tracking-widest transition-all"
                    style={{ background: 'rgba(204,255,0,0.15)', border: '1px solid rgba(204,255,0,0.4)', color: '#ccff00' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    DOWNLOAD ALL JSON
                  </button>
                )}
                <button
                  onClick={handleReset}
                  disabled={isRunning}
                  className="flex items-center gap-2 px-4 py-2 font-mono text-xs uppercase tracking-widest border border-white/20 text-white/50 hover:text-white/80 hover:border-white/40 rounded transition-all disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  NEW BATCH
                </button>
              </div>
            </div>

            {/* Not-ready warning */}
            {!allReady && !isRunning && (
              <p className="font-mono text-[10px] text-yellow-400/60 px-4">
                ⚠ Some tracks have no Suno link or audio file. Upload audio for those tracks before running.
              </p>
            )}

            {/* Track cards */}
            <div className="space-y-3">
              {tracks.map((track, i) => (
                <BulkTrackCard
                  key={track.id || i}
                  track={track}
                  index={i}
                  onFileUpload={handleFileUpload}
                  isLoading={isRunning}
                />
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}