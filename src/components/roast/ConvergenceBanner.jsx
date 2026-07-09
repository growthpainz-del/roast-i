import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { GitBranch } from 'lucide-react';
import { detectPersistentIssues, generateConvergenceGuidance } from '@/utils/convergenceTracker';

const TREND_META = {
  CONVERGING: { color: '#ffaa00', icon: '↗', label: 'CONVERGING' },
  DIVERGING: { color: '#ff4444', icon: '↘', label: 'DIVERGING' },
  STAGNANT: { color: '#c8961a', icon: '→', label: 'STAGNANT' },
  RESOLVED: { color: '#3ddc84', icon: '✓', label: 'RESOLVED' },
};

function HistorySparkline({ history }) {
  return (
    <div className="font-mono text-[10px] flex items-center flex-wrap gap-y-0.5">
      {history.map((h, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span className="text-[#00ff00]/30 mx-1">→</span>}
          <span className={h.flagged ? 'text-[#ff4444]' : 'text-[#3ddc84]'}>{h.relPct ?? '?'}%</span>
        </React.Fragment>
      ))}
    </div>
  );
}

// Persistent-issue banner — surfaces render-to-render convergence/divergence
// for flagged spectral elements across a track's lineage. Separate from the
// per-render SuggestionEngine: this is about the pattern across attempts,
// not a single render's finding.
export default function ConvergenceBanner({ roastData }) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [guidance, setGuidance] = useState({});
  const [guidanceLoading, setGuidanceLoading] = useState(false);

  // Re-run detection only when the spectral signature changes (new render),
  // not on every roastData mutation (e.g. lyric edits).
  const spectralSig = (roastData?.spectral_analysis?.elements || [])
    .map(e => `${e.element}:${e.measured_peak_hz}:${e.measured_energy}`).join('|');

  useEffect(() => {
    if (!roastData?.spectral_analysis?.elements?.length) { setResult(null); return; }
    let cancelled = false;
    setLoading(true);
    detectPersistentIssues(roastData).then(res => {
      if (!cancelled) { setResult(res); setLoading(false); }
    });
    return () => { cancelled = true; };
  }, [spectralSig, roastData?.track_name, roastData?.declared_intent?._intent_id]);

  const persistent = (result?.issues || []).filter(i => i.trend !== 'RESOLVED');
  const resolved = (result?.issues || []).filter(i => i.trend === 'RESOLVED');
  const guidanceKey = persistent.map(i => `${i.element}:${i.trend}:${i.trailingFlagged}`).join(',');

  useEffect(() => {
    if (!persistent.length) { setGuidance({}); setGuidanceLoading(false); return; }
    let cancelled = false;
    setGuidanceLoading(true);
    generateConvergenceGuidance(persistent).then(g => {
      if (cancelled) return;
      const map = {};
      (g || []).forEach(item => { if (item.element) map[item.element] = item.text; });
      setGuidance(map);
      setGuidanceLoading(false);
    }).catch(() => { if (!cancelled) setGuidanceLoading(false); });
    return () => { cancelled = true; };
  }, [guidanceKey]);

  if (loading || !result?.issues?.length) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-4 space-y-2"
    >
      <div className="flex items-center gap-2">
        <GitBranch className="w-3.5 h-3.5 text-amber-400" />
        <h3 className="font-mono text-xs font-bold text-amber-400 tracking-widest uppercase">Lineage Convergence</h3>
        <span className="font-mono text-[9px] text-amber-400/50 ml-auto">{result.lineageSize} renders in lineage</span>
      </div>

      {persistent.map((issue, idx) => {
        const meta = TREND_META[issue.trend] || TREND_META.STAGNANT;
        const tip = guidance[issue.element];
        const sparkHistory = issue.history.slice(-Math.max(issue.trailingFlagged, 3));
        return (
          <div key={idx} className="rounded bg-black/40 border border-white/5 p-2.5 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs text-white">{issue.element}</span>
              <span
                className="font-mono text-[10px] px-1.5 py-0.5 rounded"
                style={{ color: meta.color, border: `1px solid ${meta.color}40` }}
              >
                {meta.icon} {meta.label}
              </span>
              <span className="font-mono text-[9px] text-white/40">{issue.trailingFlagged} consecutive flagged</span>
            </div>
            <HistorySparkline history={sparkHistory} />
            {tip
              ? <p className="font-mono text-[11px] text-amber-200/80 leading-snug">{tip}</p>
              : guidanceLoading
                ? <p className="font-mono text-[10px] text-white/30">Analyzing lineage…</p>
                : null}
          </div>
        );
      })}

      {resolved.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1">
          {resolved.map((issue, idx) => (
            <span key={idx} className="font-mono text-[10px] text-[#3ddc84] flex items-center gap-1">
              {TREND_META.RESOLVED.icon} {issue.element} cleared after {issue.priorStreak} attempts
            </span>
          ))}
        </div>
      )}
    </motion.div>
  );
}