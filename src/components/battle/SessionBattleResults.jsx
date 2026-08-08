import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Trophy, Crown, Activity, Heart } from 'lucide-react';
import ExportButton from '@/components/export/ExportButton';

const SCORE_BAR = (label, val, color) => (
  <div>
    <div className="flex items-center justify-between mb-1">
      <span className="font-mono text-[10px] text-white/50">{label}</span>
      <span className="font-mono text-xs font-bold" style={{ color }}>{Math.round(val)}/100</span>
    </div>
    <div className="h-2 bg-black/60 rounded overflow-hidden border border-white/10">
      <motion.div initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(100, val))}%` }} transition={{ duration: 0.6 }} className="h-full rounded" style={{ background: color }} />
    </div>
  </div>
);

const TRACK_CARD = ({ label, snap, data, isWinner, color, accent }) => (
  <div className={`rounded-lg border-2 p-4 ${isWinner ? (accent === 'red' ? 'border-red-500 bg-red-500/5' : 'border-blue-500 bg-blue-500/5') : 'border-white/10 bg-black/40'}`}>
    <div className="flex items-center justify-between mb-3">
      <div className="min-w-0">
        <p className={`font-mono text-[10px] ${color === 'red' ? 'text-red-500/70' : 'text-blue-500/70'}`}>{label}</p>
        <p className="font-mono text-sm font-bold uppercase truncate text-white">{snap.track_name}</p>
      </div>
      {isWinner && <Crown className="w-6 h-6 text-yellow-500 shrink-0" />}
    </div>

    {/* BPM line */}
    <div className="bg-black/50 rounded p-2 mb-3 flex items-center justify-between">
      <span className="font-mono text-[10px] text-white/50 flex items-center gap-1"><Activity className="w-3 h-3" /> BPM</span>
      <span className="font-mono text-xs text-white">
        {snap.bpm_skipped ? 'skip' : `tgt ${snap.target_bpm ?? '—'}`} → <span className="text-[#00ff00] font-bold">{snap.detected_bpm ?? '—'}</span>
      </span>
    </div>

    {/* Emotional line */}
    <div className="bg-black/50 rounded p-2 mb-3">
      <span className="font-mono text-[10px] text-white/50 flex items-center gap-1"><Heart className="w-3 h-3" /> EMOTIONAL</span>
      <p className="font-mono text-[11px] text-white/70 mt-1 leading-snug">
        {snap.emotional_arc.join(' → ') || snap.emotional_target || 'none declared'}
        {snap.emotional_stage ? ` · stage ${snap.emotional_stage}` : ''}
      </p>
    </div>

    <div className="space-y-2 mb-3">
      {SCORE_BAR('BPM HIT', data.bpm_hit ?? 0, color === 'red' ? '#ef4444' : '#3b82f6')}
      {SCORE_BAR('EMOTIONAL INTENT', data.emotional_intent ?? 0, color === 'red' ? '#ef4444' : '#3b82f6')}
    </div>

    <p className="font-mono text-[10px] text-white/50 mb-1">BPM NOTE</p>
    <p className="font-mono text-[11px] text-white/70 mb-3 leading-snug">{data.bpm_note}</p>
    <p className="font-mono text-[10px] text-white/50 mb-1">EMOTIONAL NOTE</p>
    <p className="font-mono text-[11px] text-white/70 mb-3 leading-snug">{data.emotional_note}</p>

    {data.strengths?.length > 0 && (
      <div className="mb-2">
        <p className="font-mono text-[10px] text-green-500/70 mb-1">+ STRENGTHS</p>
        <ul className="space-y-1">{data.strengths.map((s, i) => <li key={i} className="font-mono text-[11px] text-white/70 leading-snug">+ {s}</li>)}</ul>
      </div>
    )}
    {data.flaws?.length > 0 && (
      <div>
        <p className="font-mono text-[10px] text-red-500/70 mb-1">- FATAL FLAWS</p>
        <ul className="space-y-1">{data.flaws.map((s, i) => <li key={i} className="font-mono text-[11px] text-white/70 leading-snug">- {s}</li>)}</ul>
      </div>
    )}
  </div>
);

export default function SessionBattleResults({ result, onReset }) {
  const winnerKey = result.winner;
  const aData = result.track_a;
  const bData = result.track_b;
  return (
    <div className="space-y-6">
      {/* Winner banner */}
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
        className="relative bg-gradient-to-r from-yellow-500/20 via-orange-500/20 to-yellow-500/20 border-2 border-yellow-500 rounded-lg p-6 text-center overflow-hidden">
        <motion.div animate={{ rotate: [0, 10, -10, 0] }} transition={{ duration: 2, repeat: Infinity }} className="absolute top-3 right-4">
          <Crown className="w-10 h-10 text-yellow-500" />
        </motion.div>
        <Trophy className="w-12 h-12 text-yellow-500 mx-auto mb-2" />
        <h2 className="text-2xl font-mono font-bold text-yellow-500 mb-1">WINNER</h2>
        <p className="text-[#00ff00] font-mono text-lg font-bold uppercase mb-3">{(winnerKey === 'track_a' ? aData : bData).track_name}</p>
        <div className="max-w-xl mx-auto bg-black/60 border border-yellow-500/30 rounded p-3">
          <p className="text-[#00ff00]/80 font-mono text-xs leading-relaxed">{result.verdict}</p>
        </div>
      </motion.div>

      {/* Head-to-head */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TRACK_CARD label="TRACK A" snap={result.track_a} data={aData} isWinner={winnerKey === 'track_a'} color="red" accent="red" />
        <TRACK_CARD label="TRACK B" snap={result.track_b} data={bData} isWinner={winnerKey === 'track_b'} color="blue" accent="blue" />
      </div>

      {/* Actions */}
      <div className="flex flex-wrap justify-center gap-4">
        <ExportButton data={result} filename="session_battle_results.json" label="EXPORT BATTLE" />
        <button onClick={onReset}
          className="px-8 py-3 bg-transparent border-2 border-[#00ff00]/50 text-[#00ff00] font-mono text-sm rounded hover:bg-[#00ff00]/10 hover:border-[#00ff00] transition-all">
          [ NEW BATTLE ]
        </button>
      </div>
    </div>
  );
}