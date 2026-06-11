import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';

const IEH_LEVELS = [
  { key: 'lvl_1', label: 'THE CORE', sub: 'Extreme Ownership / Gooey Center', color: '#ff4444', glow: 'rgba(255,68,68,0.4)' },
  { key: 'lvl_2', label: 'FRACTURE', sub: 'Shame / Regret / White Flag', color: '#ff8800', glow: 'rgba(255,136,0,0.4)' },
  { key: 'lvl_3', label: 'DEFENSE', sub: 'Ego / Preachy / Lecture', color: '#ffcc00', glow: 'rgba(255,204,0,0.4)' },
  { key: 'lvl_4', label: 'REACTION', sub: 'Surface / Vibe', color: '#00ff00', glow: 'rgba(0,255,0,0.4)' },
];

function ScoreBar({ label, value, color, max = 10 }) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div className="space-y-1">
      <div className="flex justify-between font-mono text-[10px]">
        <span style={{ color }}>{label}</span>
        <span className="text-white/60">{typeof value === 'number' ? value.toFixed(1) : '—'}/10</span>
      </div>
      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="h-full rounded-full"
          style={{ background: color, boxShadow: `0 0 6px ${color}` }}
        />
      </div>
    </div>
  );
}

export default function EEEMMPanel({ analysisData }) {
  const [scores, setScores] = useState(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const run = async () => {
    if (scores) { setOpen(o => !o); return; }
    setLoading(true);
    setOpen(true);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are the Base 44 v2.0 SoulFill/Roaster engine analyzing a music track.

Track: "${analysisData.track_name}"
Verdict: ${analysisData.verdict}
Commentary: ${JSON.stringify(analysisData.commentary?.slice(0, 6) || [])}
Lyrics: ${analysisData.lyrics || 'none provided'}

Score the following modules on a 0-10 scale:

EE MODULE (Emotional Evolution — Internal Emotional Hierarchy):
- lvl_4_reaction: Surface/Vibe emotional resonance (0=flat, 10=immediate hook)
- lvl_3_defense: Ego/Defense layer — how preachy or guarded is the lyrical stance (0=wide open, 10=full armor)
- lvl_2_fracture: Fracture depth — shame/regret/white-flag authenticity (0=none, 10=raw)
- lvl_1_core: Extreme Ownership / Gooey Center — how deep does it go (0=surface, 10=visceral truth)
- vri: Vulnerability Release Index — noun-to-viscera ratio (0-10)
- cf: Contextual Friction — struggle-to-life delta (0-10)
- ieh_dominant_level: which level dominates (1, 2, 3, or 4)
- ee_verdict: one punchy sentence on the emotional evolution of this track

EMM MODULE (Emotional Moment Maker — Emotive Momentum):
- sc: Syllabic Compression / Machete score (0=bloated, 10=surgical)
- ssi: Surgical Silence Index — effective 3-second stop usage (0=none, 10=masterclass)
- pc: Phonetic Contrast / Artist DNA alignment (0-10)
- momentum_score: overall emotive momentum (0-10)
- emm_verdict: one punchy sentence on the emotional moment-making quality

SYSTEM FEEDBACK:
- soulfill_rating: overall SoulFill render quality (0-10)
- roaster_ee_grade: letter grade A/B/C/D/F for emotional evolution
- upgrade_prompt: one action sentence — what would push this track to lvl_1 core`,
        response_json_schema: {
          type: 'object',
          properties: {
            lvl_4_reaction: { type: 'number' },
            lvl_3_defense: { type: 'number' },
            lvl_2_fracture: { type: 'number' },
            lvl_1_core: { type: 'number' },
            vri: { type: 'number' },
            cf: { type: 'number' },
            ieh_dominant_level: { type: 'number' },
            ee_verdict: { type: 'string' },
            sc: { type: 'number' },
            ssi: { type: 'number' },
            pc: { type: 'number' },
            momentum_score: { type: 'number' },
            emm_verdict: { type: 'string' },
            soulfill_rating: { type: 'number' },
            roaster_ee_grade: { type: 'string' },
            upgrade_prompt: { type: 'string' },
          },
          required: ['lvl_4_reaction','lvl_3_defense','lvl_2_fracture','lvl_1_core','vri','cf','ieh_dominant_level','ee_verdict','sc','ssi','pc','momentum_score','emm_verdict','soulfill_rating','roaster_ee_grade','upgrade_prompt'],
        },
      });
      setScores(result);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const dominantLevel = scores ? IEH_LEVELS.find(l => l.key === `lvl_${scores.ieh_dominant_level}`) || IEH_LEVELS[3] : null;

  return (
    <div className="border border-[#ff4444]/30 rounded-lg overflow-hidden bg-black">
      {/* Header trigger */}
      <button
        onClick={run}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-[#ff4444] animate-pulse" />
          <div className="text-left">
            <div className="font-mono text-xs text-[#ff4444] font-bold tracking-widest">EE / EMM ANALYSIS</div>
            <div className="font-mono text-[9px] text-white/30 tracking-wide">Emotional Evolution · Emotional Moment Maker</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {scores && (
            <span
              className="font-mono text-lg font-black"
              style={{ color: dominantLevel?.color }}
            >
              {scores.roaster_ee_grade}
            </span>
          )}
          <span className="font-mono text-[10px] text-white/30">
            {loading ? 'SCANNING…' : scores ? (open ? 'COLLAPSE' : 'EXPAND') : 'RUN SCAN'}
          </span>
        </div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            {loading ? (
              <div className="px-4 py-8 text-center font-mono text-xs text-[#ff4444]/60 animate-pulse border-t border-[#ff4444]/10">
                [ SOULFILL ENGINE SCANNING… ]
              </div>
            ) : scores && (
              <div className="border-t border-[#ff4444]/10 px-4 py-4 space-y-5">

                {/* IEH Level Indicator */}
                {dominantLevel && (
                  <div
                    className="rounded px-3 py-2 flex items-center justify-between"
                    style={{ background: dominantLevel.glow, border: `1px solid ${dominantLevel.color}40` }}
                  >
                    <div>
                      <div className="font-mono text-[9px] text-white/40 tracking-widest">IEH DOMINANT LEVEL</div>
                      <div className="font-mono text-sm font-black" style={{ color: dominantLevel.color }}>
                        LVL {scores.ieh_dominant_level} — {dominantLevel.label}
                      </div>
                      <div className="font-mono text-[9px] text-white/40">{dominantLevel.sub}</div>
                    </div>
                    <div className="font-mono text-3xl font-black opacity-20">{scores.ieh_dominant_level}</div>
                  </div>
                )}

                {/* EE Module */}
                <div className="space-y-3">
                  <div className="font-mono text-[9px] text-[#ff4444]/60 tracking-widest uppercase border-b border-[#ff4444]/10 pb-1">
                    EE — Emotional Evolution (IEH)
                  </div>
                  {IEH_LEVELS.map(l => (
                    <ScoreBar
                      key={l.key}
                      label={`${l.label} — ${l.sub}`}
                      value={scores[l.key]}
                      color={l.color}
                    />
                  ))}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <ScoreBar label="VRI — Vulnerability Release" value={scores.vri} color="#ff6666" />
                    <ScoreBar label="CF — Contextual Friction" value={scores.cf} color="#ff9944" />
                  </div>
                  {scores.ee_verdict && (
                    <p className="font-mono text-[10px] text-white/50 leading-relaxed pt-1 border-t border-white/5">
                      {scores.ee_verdict}
                    </p>
                  )}
                </div>

                {/* EMM Module */}
                <div className="space-y-3">
                  <div className="font-mono text-[9px] text-[#00ccff]/60 tracking-widest uppercase border-b border-[#00ccff]/10 pb-1">
                    EMM — Emotional Moment Maker
                  </div>
                  <ScoreBar label="SC — Syllabic Compression (Machete)" value={scores.sc} color="#00ccff" />
                  <ScoreBar label="SSI — Surgical Silence Index" value={scores.ssi} color="#0099ff" />
                  <ScoreBar label="PC — Phonetic Contrast / DNA" value={scores.pc} color="#6666ff" />
                  <ScoreBar label="MOMENTUM SCORE" value={scores.momentum_score} color="#aa44ff" />
                  {scores.emm_verdict && (
                    <p className="font-mono text-[10px] text-white/50 leading-relaxed pt-1 border-t border-white/5">
                      {scores.emm_verdict}
                    </p>
                  )}
                </div>

                {/* SoulFill Rating + Upgrade */}
                <div className="space-y-2">
                  <ScoreBar label="SOULFILL RENDER QUALITY" value={scores.soulfill_rating} color="#ccff00" />
                  {scores.upgrade_prompt && (
                    <div className="rounded px-3 py-2 bg-[#ccff00]/5 border border-[#ccff00]/20">
                      <div className="font-mono text-[9px] text-[#ccff00]/50 tracking-widest mb-1">UPGRADE VECTOR</div>
                      <p className="font-mono text-[10px] text-[#ccff00]/80 leading-relaxed">{scores.upgrade_prompt}</p>
                    </div>
                  )}
                </div>

              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}