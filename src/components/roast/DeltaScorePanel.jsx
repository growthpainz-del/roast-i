import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { GitCompare, AlertTriangle, CheckCircle, Info, CloudLightning, History, Tag } from 'lucide-react';

function getDeltaLabel(score, classification) {
  if (score === 0) {
    if (classification === 'INTENTIONAL') return { label: 'AS DECLARED', color: 'text-green-400' };
    return { label: 'NEUTRAL — NO DEVIATION', color: 'text-green-400' };
  }
  if (score <= 25) return { label: 'CLOSE TO CONVENTION', color: 'text-green-400' };
  if (score <= 50) return { label: 'MODERATE DEVIATION', color: 'text-yellow-400' };
  if (score <= 75) return { label: 'UNCONVENTIONAL ARCH', color: 'text-orange-400' };
  return { label: 'GENRE-DEFYING BY DESIGN', color: 'text-purple-400' };
}

function getConfidenceColor(confidence) {
  const map = {
    high: 'text-green-400',
    medium: 'text-yellow-400',
    low: 'text-orange-400',
    unconventional_architecture: 'text-purple-400',
  };
  return map[confidence] || 'text-[#00ff00]/50';
}

export default function DeltaScorePanel({ delta, detection, phoneticHandoffs, passHistory, moodyVerdictDiscarded, previousNames, trackName }) {
  const [showHistory, setShowHistory] = useState(false);
  if (!delta) return null;

  const hasPreviousNames = Array.isArray(previousNames) && previousNames.length > 0;

  const rawScore = delta.delta_score ?? 0;
  const deltaScore = Math.max(0, rawScore);
  const floorApplied = rawScore < 0;
  const { label: deltaLabel, color: deltaColor } = getDeltaLabel(deltaScore, delta.deviation_classification);
  const isMoody = delta.moody === true || delta.variance_flag === 'MOODY';
  const handoffCount = phoneticHandoffs?.length || 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black/70 border border-purple-500/40 rounded-lg p-4 space-y-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-purple-400 font-mono text-sm flex items-center gap-2 font-bold">
          <GitCompare className="w-4 h-4" />
          DELTA ENGINE — v2.0
        </h3>
        {detection?.detection_confidence && (
          <span className={`font-mono text-[10px] uppercase tracking-widest ${getConfidenceColor(detection.detection_confidence)}`}>
            CONFIDENCE: {detection.detection_confidence.replace('_', ' ')}
          </span>
        )}
      </div>

      {/* Previous Names — old track names automatically tracked when a file is renamed */}
      {hasPreviousNames && (
        <div className="flex items-start gap-2 bg-[#00ff00]/5 border border-[#00ff00]/20 rounded p-2">
          <Tag className="w-3 h-3 text-[#00ff00]/60 flex-shrink-0 mt-0.5" />
          <div className="font-mono text-[10px] leading-relaxed">
            <span className="text-[#00ff00]/60 uppercase tracking-widest">PREVIOUS NAMES: </span>
            <span className="text-[#00ff00]/80">{previousNames.join(' · ')}</span>
          </div>
        </div>
      )}

      {/* MOODY variance flag */}
      {isMoody && (
        <div className="flex items-start gap-2 bg-orange-500/10 border border-orange-500/40 rounded p-2">
          <AlertTriangle className="w-4 h-4 text-orange-400 flex-shrink-0 mt-0.5" />
          <div className="font-mono text-[10px] text-orange-300 leading-relaxed">
            <span className="font-bold">MOODY — VARIANCE DETECTED.</span> Two passes on this render diverged by{' '}
            {delta.divergence ? `${delta.divergence} ` : '>1.0 '}delta score with stable hard numbers.
            The earlier artist-ruled pass stands.{' '}
            {moodyVerdictDiscarded && <span className="text-orange-400 font-bold">Moody verdict discarded — stable confirmations folded into FINAL.</span>}
          </div>
        </div>
      )}

      {/* Delta Score Bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between font-mono text-xs">
          <span className="text-[#00ff00]/60 uppercase tracking-widest">DEVIATION INDEX</span>
          <span className={`font-bold text-sm ${deltaColor}`}>{deltaScore}</span>
        </div>
        <div className="h-3 bg-[#00ff00]/10 rounded overflow-hidden relative">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${deltaScore}%` }}
            transition={{ duration: 1, ease: 'easeOut' }}
            className="h-full rounded"
            style={{ background: 'linear-gradient(to right, #22c55e, #f59e0b, #a855f7)' }}
          />
        </div>
        <p className={`font-mono text-[10px] font-bold ${deltaColor}`}>{deltaLabel}</p>
      </div>

      {/* Delta Fields */}
      <div className="space-y-2">
        {delta.bpm_delta && <DeltaRow label="BPM DELTA" value={delta.bpm_delta} />}
        {delta.genre_delta && <DeltaRow label="GENRE DELTA" value={delta.genre_delta} />}
        {delta.energy_delta && <DeltaRow label="ENERGY DELTA" value={delta.energy_delta} />}
        {delta.deviation_classification && (
          <div className="flex items-center gap-2 pt-1 border-t border-purple-500/20">
            <span className="font-mono text-[10px] text-purple-400/60 uppercase">CLASSIFICATION:</span>
            <span className="font-mono text-[10px] text-purple-300 font-bold">{delta.deviation_classification}</span>
            {delta.variance_flag && (
              <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded ${isMoody ? 'bg-orange-500/20 text-orange-400 border border-orange-400/40' : 'bg-green-500/10 text-green-400/70 border border-green-400/20'}`}>
                {delta.variance_flag}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Delta Note */}
      {(delta.delta_note || floorApplied) && (
        <p className="font-mono text-xs text-[#00ff00]/50 border-t border-[#00ff00]/10 pt-2 leading-relaxed">
          {floorApplied ? 'Architecture sits close to declared intent — low deviation detected.' : delta.delta_note}
        </p>
      )}

      {/* Phonetic Handoff notice */}
      {handoffCount > 0 && (
        <div className="flex items-start gap-2 bg-cyan-500/5 border border-cyan-500/30 rounded p-2">
          <CloudLightning className="w-3 h-3 text-cyan-400 flex-shrink-0 mt-0.5" />
          <span className="font-mono text-[10px] text-cyan-300 leading-relaxed">
            {handoffCount} phonetic handoff{handoffCount > 1 ? 's' : ''} deferred to Phonetic Super Agent — Roaster does not judge phonetics.
          </span>
        </div>
      )}

      {/* Forge Signals */}
      {(delta.SPECTRAL_ANCHOR_ACTIVE || delta.phonetic_protect) && (
        <div className="flex flex-wrap gap-2 pt-1 border-t border-yellow-500/20">
          {delta.SPECTRAL_ANCHOR_ACTIVE && (
            <span className="font-mono text-[10px] text-yellow-400 border border-yellow-400/30 px-2 py-0.5 rounded">
              💩 SPECTRAL_ANCHOR_ACTIVE
            </span>
          )}
          {delta.phonetic_protect && (
            <span className="font-mono text-[10px] text-cyan-400 border border-cyan-400/30 px-2 py-0.5 rounded">
              🛡 PHONETIC_PROTECT
            </span>
          )}
        </div>
      )}

      {/* Pass History log */}
      {passHistory?.length > 0 && (
        <div className="space-y-1 pt-1 border-t border-orange-500/20">
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="flex items-center gap-1.5 font-mono text-[10px] text-orange-400/70 uppercase tracking-widest hover:text-orange-300"
          >
            <History className="w-3 h-3" />
            PASS HISTORY ({passHistory.length})
          </button>
          {showHistory && (
            <div className="space-y-1">
              {passHistory.map((p, i) => (
                <div key={i} className={`flex items-center gap-2 px-2 py-1 rounded font-mono text-[9px] ${p.moody ? 'bg-orange-500/10 border border-orange-500/30' : 'bg-[#00ff00]/5 border border-[#00ff00]/15'}`}>
                  <span className={p.moody ? 'text-orange-400' : 'text-[#00ff00]/60'}>P{p.pass_number}</span>
                  <span className="text-white/50">Δ{p.delta_score ?? '?'}</span>
                  <span className={`truncate flex-1 ${p.moody ? 'text-orange-300' : 'text-[#00ff00]/50'}`}>{p.verdict}</span>
                  {p.divergence_from_prior != null && <span className="text-orange-400/60">↔{p.divergence_from_prior}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Detection note */}
      {detection?.detection_note && (
        <div className="flex items-start gap-2 text-[10px] font-mono text-orange-400/70 bg-orange-400/5 border border-orange-400/20 rounded p-2">
          <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
          <span>{detection.detection_note}</span>
        </div>
      )}
    </motion.div>
  );
}

function DeltaRow({ label, value }) {
  return (
    <div className="grid grid-cols-[100px_1fr] gap-2 items-start">
      <span className="font-mono text-[10px] text-[#00ff00]/40 uppercase tracking-widest pt-0.5">{label}</span>
      <span className="font-mono text-[10px] text-[#00ff00]/70 leading-relaxed">{value}</span>
    </div>
  );
}