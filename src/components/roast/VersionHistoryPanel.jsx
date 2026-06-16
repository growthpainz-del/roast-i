import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, ChevronDown, ChevronUp, History } from 'lucide-react';
import { base44 } from '@/api/base44Client';

function norm01(v) {
  if (v == null) return null;
  return v > 1 ? Math.min(v / 10, 1) : v;
}

const METRICS = [
  { key: 'energy_level', label: 'ENERGY' },
  { key: 'danceability', label: 'DANCE' },
  { key: 'valence', label: 'VALENCE' },
  { key: 'loudness', label: 'LOUD' },
  { key: 'delta_score', label: 'DELTA', raw: true },
];

function getDelta(prev, curr) {
  if (prev == null || curr == null) return null;
  return curr - prev;
}

function DeltaBadge({ delta }) {
  if (delta == null) return <span className="text-[#00ff00]/20 font-mono text-[10px]">—</span>;
  if (Math.abs(delta) < 0.02) return <span className="text-gray-500 font-mono text-[10px] flex items-center gap-0.5"><Minus className="w-2.5 h-2.5" />0</span>;
  const up = delta > 0;
  return (
    <span className={`font-mono text-[10px] flex items-center gap-0.5 ${up ? 'text-green-400' : 'text-red-400'}`}>
      {up ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
      {up ? '+' : ''}{(delta * 100).toFixed(0)}%
    </span>
  );
}

export default function VersionHistoryPanel({ currentData }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);

  const trackName = currentData?.track_name;

  useEffect(() => {
    if (!trackName) return;
    setLoading(true);
    base44.entities.Analysis.filter({ track_name: trackName }, '-created_date', 10)
      .then(results => {
        // Filter out the current record (same object by comparing remix_prompt + verdict as proxy)
        const others = results.filter(r =>
          !(r.verdict === currentData.verdict && r.remix_prompt === currentData.remix_prompt)
        );
        setHistory(others.slice(0, 6));
      })
      .finally(() => setLoading(false));
  }, [trackName]);

  if (!trackName) return null;
  if (!loading && history.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black/60 border border-[#00ff00]/30 rounded-lg overflow-hidden"
    >
      {/* Header */}
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#00ff00]/5 transition-colors"
      >
        <div className="flex items-center gap-2">
          <History className="w-3.5 h-3.5 text-[#00ff00]/60" />
          <span className="text-[#00ff00] font-mono text-xs font-bold">VERSION HISTORY</span>
          {!loading && (
            <span className="text-[#00ff00]/40 font-mono text-[10px]">
              {history.length} prior scan{history.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>
        {expanded ? <ChevronUp className="w-3.5 h-3.5 text-[#00ff00]/40" /> : <ChevronDown className="w-3.5 h-3.5 text-[#00ff00]/40" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">
              {loading ? (
                <div className="text-[#00ff00]/30 font-mono text-xs py-3 text-center animate-pulse">
                  LOADING SCAN HISTORY...
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Column headers */}
                  <div className="grid font-mono text-[9px] text-[#00ff00]/30 uppercase border-b border-[#00ff00]/10 pb-1"
                    style={{ gridTemplateColumns: '1fr 60px ' + METRICS.map(() => '48px').join(' ') }}>
                    <span>DATE</span>
                    <span>DELTA</span>
                    {METRICS.map(m => <span key={m.key}>{m.label}</span>)}
                  </div>

                  {/* Current scan row */}
                  <div
                    className="grid items-center font-mono text-[10px] bg-[#00ff00]/10 border border-[#00ff00]/30 rounded px-2 py-1.5"
                    style={{ gridTemplateColumns: '1fr 60px ' + METRICS.map(() => '48px').join(' ') }}
                  >
                    <span className="text-[#00ff00] font-bold">NOW</span>
                    <span className="text-[#00ff00]/40 text-[9px]">current</span>
                    {METRICS.map(m => {
                      const raw = currentData?.metrics?.[m.key];
                      const val = m.raw ? raw : norm01(raw);
                      return (
                        <span key={m.key} className="text-[#00ff00]">
                          {val != null ? (m.raw ? val.toFixed(1) : (val * 100).toFixed(0)) : '—'}
                        </span>
                      );
                    })}
                  </div>

                  {/* Prior scan rows */}
                  {history.map((scan, idx) => {
                    const date = scan.created_date
                      ? new Date(scan.created_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                      : 'Unknown';
                    const scanDeltaScore = scan.metrics?.delta_score ?? scan.delta?.delta_score;
                    const currDeltaScore = currentData?.metrics?.delta_score ?? currentData?.delta?.delta_score;
                    const overallDelta = getDelta(
                      norm01(scan.metrics?.energy_level),
                      norm01(currentData?.metrics?.energy_level)
                    );

                    return (
                      <div
                        key={scan.id || idx}
                        className="grid items-center font-mono text-[10px] border border-[#00ff00]/10 rounded px-2 py-1.5 hover:border-[#00ff00]/30 transition-colors"
                        style={{ gridTemplateColumns: '1fr 60px ' + METRICS.map(() => '48px').join(' ') }}
                      >
                        <span className="text-[#00ff00]/50 text-[9px] truncate pr-1">{date}</span>
                        <DeltaBadge delta={overallDelta} />
                        {METRICS.map(m => {
                          const prevRaw = m.key === 'delta_score'
                            ? (scan.metrics?.delta_score ?? scan.delta?.delta_score)
                            : scan.metrics?.[m.key];
                          const currRaw = m.key === 'delta_score'
                            ? (currentData?.metrics?.delta_score ?? currentData?.delta?.delta_score)
                            : currentData?.metrics?.[m.key];

                          const prevVal = m.raw ? prevRaw : norm01(prevRaw);
                          const currVal = m.raw ? currRaw : norm01(currRaw);
                          const diff = getDelta(prevVal, currVal);

                          return (
                            <div key={m.key} className="flex flex-col gap-0.5">
                              <span className={`text-[10px] ${diff != null && Math.abs(diff) >= 0.02 ? (diff > 0 ? 'text-green-400' : 'text-red-400') : 'text-[#00ff00]/40'}`}>
                                {prevVal != null ? (m.raw ? prevVal.toFixed(1) : (prevVal * 100).toFixed(0)) : '—'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}

                  <p className="text-[#00ff00]/20 font-mono text-[9px] pt-1">
                    ↑ prior scans shown oldest → newest. green/red = change vs. current.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}