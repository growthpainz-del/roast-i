import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import SpectralIngestInput from '@/components/spectral/SpectralIngestInput';
import SpectralBadge from '@/components/spectral/SpectralBadge';
import { Activity, CheckCircle2, AlertCircle, Loader2, Link2, HardDrive } from 'lucide-react';

export default function SpectralIngest() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [recent, setRecent] = useState([]);
  const [loadingRecent, setLoadingRecent] = useState(true);

  useEffect(() => {
    loadRecent();
  }, []);

  const loadRecent = async () => {
    setLoadingRecent(true);
    try {
      const all = await base44.entities.Analysis.list('-updated_date', 30);
      setRecent(all.filter(a => a.spectral_analysis?.elements?.length > 0));
    } catch (e) {
      // silent
    } finally {
      setLoadingRecent(false);
    }
  };

  const handleIngest = async (data) => {
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await base44.functions.invoke('ingestSpectralAnalysis', data);
      setResult(res.data);
      loadRecent();
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Ingest failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center gap-3 mb-2">
            <Activity className="w-6 h-6 text-[#00ff88]" />
            <h1 className="font-mono text-xl font-bold text-[#00ff88] tracking-widest">SPECTRAL INGEST</h1>
          </div>
          <p className="font-mono text-[11px] text-white/40 leading-relaxed max-w-2xl">
            Import DSP-measured spectral analysis from the Spectrogram Trainer. Matched to existing tracks by
            track_id, attached as ground-truth spectral_analysis. Buried vocals and frequency misses are flagged
            automatically — LLM frequency guesses for measured zones are suppressed.
          </p>
        </motion.div>

        {/* Ingest input */}
        <SpectralIngestInput onIngest={handleIngest} isLoading={loading} />

        {/* Result */}
        <AnimatePresence>
          {result && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-4 p-4 bg-[#00ff88]/10 border border-[#00ff88]/40 rounded-lg space-y-3"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#00ff88]" />
                <span className="font-mono text-sm font-bold text-[#00ff88]">INGEST SUCCESSFUL</span>
              </div>
              <div className="grid grid-cols-2 gap-3 font-mono text-[10px]">
                <div>
                  <span className="text-white/40">TRACK:</span>{' '}
                  <span className="text-white/80">{result.track_name}</span>
                </div>
                <div>
                  <span className="text-white/40">ANALYSIS ID:</span>{' '}
                  <span className="text-white/80 truncate">{result.analysis_id}</span>
                </div>
                <div>
                  <span className="text-white/40">SPECTRAL FLAGS:</span>{' '}
                  <span className="text-[#00ff88]">{result.spectral_flags_generated}</span>
                </div>
                <div>
                  <span className="text-white/40">COMMENTARY SUPPRESSED:</span>{' '}
                  <span className="text-[#ffaa00]">{result.commentary_suppressed}</span>
                </div>
                <div>
                  <span className="text-white/40">BURIED VOCAL FLAGS:</span>{' '}
                  <span className="text-red-400">{result.buried_vocal_flags}</span>
                </div>
                <div>
                  <span className="text-white/40">FREQUENCY MISS FLAGS:</span>{' '}
                  <span className="text-red-400">{result.frequency_miss_flags}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-white/40">DRIVE SYNC:</span>{' '}
                  {result.drive_synced ? (
                    <span className="text-[#00ff88] inline-flex items-center gap-1">
                      <HardDrive className="w-3 h-3" /> Saved as {result.drive_result?.fileName}
                    </span>
                  ) : result.drive_result?.error ? (
                    <span className="text-red-400">{result.drive_result.error}</span>
                  ) : (
                    <span className="text-white/30">Skipped</span>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Error */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-4 flex items-start gap-2 p-4 bg-red-500/10 border border-red-500/30 rounded-lg"
            >
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
              <p className="font-mono text-[11px] text-red-400/80">{error}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Recent spectral ingests */}
        <div className="mt-8">
          <h2 className="font-mono text-xs font-bold text-[#00ff88]/60 tracking-widest mb-3">
            TRACKS WITH SPECTRAL DATA
          </h2>
          {loadingRecent ? (
            <div className="flex items-center gap-2 text-white/30 font-mono text-[10px]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading...
            </div>
          ) : recent.length === 0 ? (
            <p className="font-mono text-[10px] text-white/30">No tracks have spectral data yet.</p>
          ) : (
            <div className="space-y-2">
              {recent.map((a) => {
                const els = a.spectral_analysis?.elements || [];
                const buried = els.filter(e => e.within_lock === true && typeof e.measured_energy === 'number' && e.measured_energy < 0.30).length;
                const misses = els.filter(e => e.within_lock === false).length;
                return (
                  <div
                    key={a.id}
                    className="flex items-center gap-3 px-3 py-2.5 bg-black/40 border border-[#00ff88]/20 rounded"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-mono text-xs font-bold text-white/80 truncate">{a.track_name}</h3>
                        <SpectralBadge analysisData={a} />
                      </div>
                      <p className="font-mono text-[9px] text-white/30 mt-0.5">
                        {els.length} elements measured
                        {buried > 0 && <span className="text-red-400"> · {buried} buried</span>}
                        {misses > 0 && <span className="text-red-400"> · {misses} misses</span>}
                        {a.spectral_analysis?.suno_link && (
                          <a href={a.spectral_analysis.suno_link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 ml-2 text-[#00ccff]/50 hover:text-[#00ccff]">
                            <Link2 className="w-2.5 h-2.5" /> suno
                          </a>
                        )}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}