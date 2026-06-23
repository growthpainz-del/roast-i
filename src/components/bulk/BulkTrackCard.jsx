import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Music, Link2, Loader2, CheckCircle2, AlertCircle, ChevronDown, ChevronRight, Download, Clock, Copy, Check, Zap } from 'lucide-react';
import SunoPlayer from '@/components/bulk/SunoPlayer';
import SpectralBadge from '@/components/spectral/SpectralBadge';

const STATUS_CONFIG = {
  pending: { label: 'QUEUED', color: '#888', icon: Clock },
  processing: { label: 'ANALYZING', color: '#ccff00', icon: Loader2, spin: true },
  done: { label: 'COMPLETE', color: '#00ff00', icon: CheckCircle2 },
  error: { label: 'ERROR', color: '#ff4444', icon: AlertCircle },
};

export default function BulkTrackCard({ track, index, onRemixSubmit }) {
  const status = STATUS_CONFIG[track.status] || STATUS_CONFIG.pending;
  const StatusIcon = status.icon;
  const [showResults, setShowResults] = useState(false);
  const [remixLink, setRemixLink] = useState('');
  const [remixing, setRemixing] = useState(false);
  const [copied, setCopied] = useState(false);

  const deltaScore = track.analysisData?.delta?.delta_score;
  const verdict = track.analysisData?.verdict;
  const remixPrompt = track.analysisData?.remix_prompt;
  const needsRemix = deltaScore != null && deltaScore < 0;

  const copyRemixPrompt = () => {
    navigator.clipboard.writeText(remixPrompt || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRemix = async () => {
    if (!remixLink.trim() || !onRemixSubmit) return;
    setRemixing(true);
    try {
      await onRemixSubmit(track, remixLink.trim(), remixPrompt);
      setRemixLink('');
    } finally {
      setRemixing(false);
    }
  };

  const downloadJson = () => {
    const payload = {
      track_name: track.title,
      analysis_id: track.analysisId,
      suno_link: track.suno_link || null,
      genre: track.genre || null,
      subgenre_tag: track.subgenre_tag || null,
      bpm: track.bpm || null,
      analysis: track.analysisData,
      exported_at: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${track.title.replace(/[^a-z0-9]/gi, '_')}_roast.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="border rounded-lg overflow-hidden bg-black/40 transition-all"
      style={{ borderColor: `${status.color}40` }}
    >
      {/* Header row */}
      <div className="flex items-start gap-3 px-4 py-3">
        {/* Status icon */}
        <div className="shrink-0 mt-0.5">
          {StatusIcon ? (
            <StatusIcon
              className={`w-5 h-5 ${status.spin ? 'animate-spin' : ''}`}
              style={{ color: status.color }}
            />
          ) : (
            <div className="w-5 h-5 rounded-full border-2" style={{ borderColor: `${status.color}60` }} />
          )}
        </div>

        {/* Track info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] text-white/30">{String(index + 1).padStart(2, '0')}</span>
            <h3 className="font-mono text-sm font-bold text-white/90 truncate">{track.title}</h3>
          </div>
          <p className="font-mono text-[10px] text-white/40 mt-0.5 truncate">
            {track.genre}
            {track.subgenre_tag ? ` · ${track.subgenre_tag}` : ''}
            {track.bpm ? ` · ${track.bpm} BPM` : ' · BPM not declared'}
          </p>

          {/* Suno link + player */}
          {track.suno_link && (
            <div className="mt-1 space-y-1.5">
              <a
                href={track.suno_link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[9px] text-[#00ccff]/60 hover:text-[#00ccff] transition-colors"
              >
                <Link2 className="w-3 h-3" />
                {track.suno_link}
              </a>
              <SunoPlayer sunoLink={track.suno_link} />
            </div>
          )}

          {/* Error */}
          {track.error && (
            <p className="font-mono text-[10px] text-red-400/80 mt-1.5">{track.error}</p>
          )}
        </div>

        {/* Spectral indicator + Status badge */}
        <div className="shrink-0 flex items-center gap-1.5">
          <SpectralBadge analysisData={track.analysisData} />
          <span
            className="font-mono text-[9px] font-bold tracking-widest px-2 py-1 rounded border"
            style={{ color: status.color, borderColor: `${status.color}40`, background: `${status.color}10` }}
          >
            {status.label}
          </span>
        </div>
      </div>

      {/* Results preview (when done) */}
      <AnimatePresence>
        {track.status === 'done' && track.analysisData && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t"
            style={{ borderColor: `${status.color}20` }}
          >
            <div className="px-4 py-3 space-y-3">
              {/* Delta score + verdict */}
              {deltaScore != null && (
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[10px] text-white/40">DELTA:</span>
                  <span className="font-mono text-sm font-bold" style={{ color: status.color }}>
                    {deltaScore}
                  </span>
                  {track.analysisData?.delta?.deviation_classification && (
                    <span className="font-mono text-[10px] text-white/50">
                      {track.analysisData.delta.deviation_classification}
                    </span>
                  )}
                </div>
              )}

              {verdict && (
                <p className="font-mono text-[10px] text-white/60 leading-relaxed">{verdict}</p>
              )}

              {/* Remix required — in-process section */}
              {needsRemix && (
                <div className="border border-[#ccff00]/30 bg-[#ccff00]/5 rounded p-3 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-[#ccff00]" />
                    <span className="font-mono text-[10px] font-bold text-[#ccff00] tracking-widest">
                      REMIX REQUIRED — DELTA {deltaScore}
                    </span>
                  </div>
                  <p className="font-mono text-[9px] text-white/40 leading-relaxed">
                    Copy the remix prompt → generate in Suno → paste the new link below for quick re-analysis.
                  </p>
                  <button
                    onClick={copyRemixPrompt}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest border border-[#ccff00]/30 text-[#ccff00]/70 hover:bg-[#ccff00]/10 rounded transition-all"
                  >
                    {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copied ? 'COPIED' : 'COPY REMIX PROMPT'}
                  </button>
                  <input
                    value={remixLink}
                    onChange={(e) => setRemixLink(e.target.value)}
                    placeholder="Paste new Suno link..."
                    className="w-full bg-black border border-[#ccff00]/20 px-3 py-2 font-mono text-[10px] text-white/70 focus:outline-none focus:border-[#ccff00]/50 rounded"
                  />
                  <button
                    onClick={handleRemix}
                    disabled={!remixLink.trim() || remixing}
                    className="w-full inline-flex items-center justify-center gap-2 py-2 font-mono text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-40"
                    style={{ background: 'rgba(204,255,0,0.2)', border: '1px solid rgba(204,255,0,0.5)', color: '#ccff00' }}
                  >
                    {remixing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                    {remixing ? 'QUEUING...' : 'RE-ANALYZE REMIX'}
                  </button>
                </div>
              )}

              {/* Expandable remix prompt */}
              {remixPrompt && (
                <div>
                  <button
                    onClick={() => setShowResults(!showResults)}
                    className="flex items-center gap-1 font-mono text-[10px] text-[#ccff00]/60 hover:text-[#ccff00] transition-colors"
                  >
                    {showResults ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                    REMIX PROMPT
                  </button>
                  <AnimatePresence>
                    {showResults && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <pre className="mt-1.5 font-mono text-[10px] text-white/50 bg-black/60 border border-white/5 rounded p-2 whitespace-pre-wrap max-h-40 overflow-y-auto">
                          {remixPrompt}
                        </pre>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Download JSON + Analysis ID */}
              <div className="flex items-center justify-between gap-2">
                {track.analysisId && (
                  <p className="font-mono text-[9px] text-white/20">
                    Analysis ID: {track.analysisId}
                  </p>
                )}
                <button
                  onClick={downloadJson}
                  className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest border border-[#ccff00]/30 text-[#ccff00]/70 hover:bg-[#ccff00]/10 rounded transition-all"
                >
                  <Download className="w-3 h-3" />
                  JSON
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}