import React from 'react';
import { motion } from 'framer-motion';
import { GitCompare, AlertTriangle, CheckCircle, Info } from 'lucide-react';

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

export default function DeltaScorePanel({ delta, detection }) {
  if (!delta) return null;

  const rawScore = delta.delta_score ?? 0;
  const deltaScore = Math.max(0, rawScore);
  const floorApplied = rawScore < 0;
  const { label: deltaLabel, color: deltaColor } = getDeltaLabel(deltaScore, delta.deviation_classification);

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
          </div>
        )}
      </div>

      {/* Delta Note */}
      {(delta.delta_note || floorApplied) && (
        <p className="font-mono text-xs text-[#00ff00]/50 border-t border-[#00ff00]/10 pt-2 leading-relaxed">
          {floorApplied ? 'Architecture sits close to declared intent — low deviation detected.' : delta.delta_note}
        </p>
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