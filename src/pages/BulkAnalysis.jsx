import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Layers, RotateCcw, CheckCircle2, AlertCircle, Loader2, Download, Clock, Zap, Library, ChevronRight } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import BulkBatchInput from '@/components/bulk/BulkBatchInput';
import BulkTrackCard from '@/components/bulk/BulkTrackCard';
import { batchTrackToIntent } from '@/utils/batchToIntent';
import { buildIntentContext, buildAnalysisPrompt } from '@/utils/analysisEngine';
import { fetchActiveRoasterCorrections } from '@/lib/roasterCorrections';

export default function BulkAnalysis() {
  const [batchId, setBatchId] = useState(null);
  const [queueItems, setQueueItems] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [batches, setBatches] = useState([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);

  // Load library of previous imports on mount
  const loadLibrary = async () => {
    setLoadingLibrary(true);
    try {
      const items = await base44.entities.BulkQueueItem.list('-created_date', 200);
      const grouped = {};
      for (const item of items) {
        const bid = item.batch_id;
        if (!bid) continue;
        if (!grouped[bid]) grouped[bid] = { batch_id: bid, date: item.created_date, items: [] };
        grouped[bid].items.push(item);
      }
      setBatches(Object.values(grouped).sort((a, b) => new Date(b.date) - new Date(a.date)));
    } catch (err) {
      console.error('Failed to load library:', err);
    } finally {
      setLoadingLibrary(false);
    }
  };

  useEffect(() => { loadLibrary(); }, []);

  const loadBatch = (batch) => {
    setBatchId(batch.batch_id);
    setQueueItems(batch.items);
  };

  // Subscribe to queue item updates for live status
  useEffect(() => {
    if (!batchId) return;
    const unsubscribe = base44.entities.BulkQueueItem.subscribe((event) => {
      if (event.data?.batch_id !== batchId) return;
      if (event.type === 'create') {
        setQueueItems(prev => prev.some(i => i.id === event.id) ? prev : [...prev, event.data]);
      } else if (event.type === 'update') {
        setQueueItems(prev => prev.map(item => item.id === event.id ? event.data : item));
      } else if (event.type === 'delete') {
        setQueueItems(prev => prev.filter(item => item.id !== event.id));
      }
    });
    return unsubscribe;
  }, [batchId]);

  const handleParsed = async (parsedBatch) => {
    setIsSubmitting(true);
    const newBatchId = `batch_${Date.now()}`;
    // Fetched once for the whole batch — these are global, cross-track
    // corrections, not per-track data, so every track in the batch shares them.
    const roasterCorrections = await fetchActiveRoasterCorrections();

    const records = parsedBatch.tracks.map(track => {
      const intent = batchTrackToIntent(track);
      intent._roaster_corrections = roasterCorrections;
      const intentCtx = buildIntentContext(intent, track.title, 0);
      const prompt = buildAnalysisPrompt(track.title, intentCtx, !!track.suno_link);
      return {
        track_name: track.title,
        batch_id: newBatchId,
        raw_track: track,
        intent,
        prompt,
        is_suno: !!track.suno_link,
        status: 'pending',
      };
    });

    try {
      const created = await Promise.all(
        records.map(r => base44.entities.BulkQueueItem.create(r))
      );
      setQueueItems(created);
      setBatchId(newBatchId);

      // Kick off processing immediately (don't await — runs in background)
      base44.functions.invoke('processBulkQueue', {}).catch(() => {});
    } catch (err) {
      console.error('Failed to queue tracks:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemixSubmit = async (track, sunoLink, sourceRemixPrompt) => {
    const originalIntent = track.intent;
    if (!originalIntent) return;

    const remixTitle = `${track.title} (Remix)`;
    const remixIntent = {
      ...originalIntent,
      track_name: remixTitle,
      style_spec: sourceRemixPrompt,
      remix_source_prompt: sourceRemixPrompt,
      _lyrics: originalIntent._lyrics || track.analysisData?.lyrics || null,
      _roaster_corrections: await fetchActiveRoasterCorrections(),
    };
    const intentCtx = buildIntentContext(remixIntent, remixTitle, 0);
    const prompt = buildAnalysisPrompt(remixTitle, intentCtx, true);

    const record = {
      track_name: remixTitle,
      batch_id: batchId,
      raw_track: {
        ...(track.rawTrack || {}),
        title: remixTitle,
        suno_link: sunoLink,
        original_analysis_id: track.analysisId,
      },
      intent: remixIntent,
      prompt,
      is_suno: true,
      status: 'pending',
    };

    try {
      const created = await base44.entities.BulkQueueItem.create(record);
      setQueueItems(prev => [...prev, created]);
      base44.functions.invoke('processBulkQueue', {}).catch(() => {});
    } catch (err) {
      console.error('Failed to queue remix:', err);
    }
  };

  const handleReset = () => {
    setBatchId(null);
    setQueueItems([]);
    loadLibrary();
  };

  const downloadAllJson = () => {
    const completed = queueItems.filter(t => t.status === 'done' && t.analysis_data);
    const payload = {
      batch_export: true,
      exported_at: new Date().toISOString(),
      total_tracks: completed.length,
      tracks: completed.map(t => ({
        track_name: t.track_name,
        analysis_id: t.analysis_id,
        suno_link: t.raw_track?.suno_link || null,
        genre: t.raw_track?.genre || null,
        subgenre_tag: t.raw_track?.subgenre_tag || null,
        bpm: t.raw_track?.bpm || null,
        analysis: t.analysis_data,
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

  const completedCount = queueItems.filter(t => t.status === 'done').length;
  const errorCount = queueItems.filter(t => t.status === 'error').length;
  const processingCount = queueItems.filter(t => t.status === 'processing').length;
  const pendingCount = queueItems.filter(t => t.status === 'pending').length;

  // Map queue items to the display shape BulkTrackCard expects
  const tracksForDisplay = queueItems.map(item => ({
    id: item.id,
    title: item.raw_track?.title || item.track_name,
    genre: item.raw_track?.genre,
    subgenre_tag: item.raw_track?.subgenre_tag,
    bpm: item.raw_track?.bpm,
    suno_link: item.raw_track?.suno_link,
    status: item.status,
    analysisData: item.analysis_data,
    analysisId: item.analysis_id,
    error: item.error_message,
    intent: item.intent,
    rawTrack: item.raw_track,
  }));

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
            <span className="font-mono text-[10px] text-[#ccff00]/70 tracking-widest uppercase">Growth pAInz · JSON Importer</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-mono font-bold mb-2 tracking-wider">
            <span className="text-[#ccff00]">JSON</span>{' '}
            <span className="text-white">IMPORTER</span>
          </h1>
          <p className="text-white/40 font-mono text-xs md:text-sm max-w-lg mx-auto">
            Import a track or batch JSON — a background worker auto-processes every track. Previous imports are saved below.
          </p>
        </motion.div>

        {/* Library + Input (when no batch loaded) */}
        {!batchId && !isSubmitting && (
          <div className="space-y-6">
            <BulkBatchInput onParsed={handleParsed} isLoading={isSubmitting} />

            {/* Previous imports library */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Library className="w-4 h-4 text-[#ccff00]/60" />
                <span className="font-mono text-xs font-bold text-white/60 tracking-widest">PREVIOUS IMPORTS</span>
              </div>
              {loadingLibrary ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-[#ccff00]/60" />
                </div>
              ) : batches.length === 0 ? (
                <p className="font-mono text-[10px] text-white/30 text-center py-8">No previous imports yet.</p>
              ) : (
                <div className="space-y-2">
                  {batches.map(batch => {
                    const done = batch.items.filter(i => i.status === 'done').length;
                    const total = batch.items.length;
                    const firstTitle = batch.items[0]?.track_name || 'Unknown';
                    return (
                      <button
                        key={batch.batch_id}
                        onClick={() => loadBatch(batch)}
                        className="w-full flex items-center justify-between gap-3 px-4 py-3 bg-black/40 border border-white/10 hover:border-[#ccff00]/30 rounded-lg transition-all text-left"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-xs text-white/80 truncate">{firstTitle}</p>
                          <p className="font-mono text-[9px] text-white/30 mt-0.5">
                            {new Date(batch.date).toLocaleString()} · {total} track{total !== 1 ? 's' : ''}
                          </p>
                        </div>
                        <div className="shrink-0 flex items-center gap-2">
                          <span className="font-mono text-[9px] text-[#00ff00]/60">{done}/{total} done</span>
                          <ChevronRight className="w-4 h-4 text-white/30" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Submitting state */}
        {isSubmitting && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-[#ccff00]" />
            <span className="ml-3 font-mono text-xs text-white/60">QUEUING TRACKS...</span>
          </div>
        )}

        {/* Track list + controls (when batch loaded) */}
        {batchId && !isSubmitting && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-4"
          >
            {/* Summary bar */}
            <div className="flex items-center justify-between flex-wrap gap-3 px-4 py-3 bg-black/60 border border-[#ccff00]/20 rounded-lg">
              <div className="flex items-center gap-4 flex-wrap">
                <span className="font-mono text-xs text-white/60">
                  {queueItems.length} TRACK{queueItems.length !== 1 ? 'S' : ''}
                </span>
                {pendingCount > 0 && (
                  <span className="font-mono text-xs text-white/40 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {pendingCount} QUEUED
                  </span>
                )}
                {processingCount > 0 && (
                  <span className="font-mono text-xs text-[#ccff00]/70 flex items-center gap-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {processingCount} ANALYZING
                  </span>
                )}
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
              </div>

              <div className="flex gap-2">
                {completedCount > 0 && (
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
                  className="flex items-center gap-2 px-4 py-2 font-mono text-xs uppercase tracking-widest border border-white/20 text-white/50 hover:text-white/80 hover:border-white/40 rounded transition-all"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  BACK TO LIBRARY
                </button>
              </div>
            </div>

            {/* Auto-processing banner */}
            <div className="flex items-center gap-2 px-4 py-2.5 bg-[#ccff00]/5 border border-[#ccff00]/20 rounded-lg">
              <Zap className="w-3.5 h-3.5 text-[#ccff00]/60 shrink-0" />
              <span className="font-mono text-[10px] text-[#ccff00]/60">
                AUTO-PROCESSING ACTIVE — A background worker picks up queued tracks every 5 minutes and runs the full roast automatically.
              </span>
            </div>

            {/* Track cards */}
            <div className="space-y-3">
              {tracksForDisplay.map((track, i) => (
                <BulkTrackCard
                  key={track.id || i}
                  track={track}
                  index={i}
                  onRemixSubmit={handleRemixSubmit}
                />
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}