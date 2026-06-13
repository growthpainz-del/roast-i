import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronUp, Zap, Shield, TrendingUp } from 'lucide-react';

function ConfidenceBar({ score }) {
  const color = score >= 80 ? 'bg-green-500' : score >= 50 ? 'bg-yellow-500' : 'bg-red-500';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-[#00ff00]/10 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 0.5 }}
          className={`h-full rounded-full ${color}`}
        />
      </div>
      <span className={`text-[10px] font-bold font-mono ${score >= 80 ? 'text-green-400' : score >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
        {score}
      </span>
    </div>
  );
}

function CECard({ entry }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`border rounded overflow-hidden ${
      entry.protocol_ratified ? 'border-green-500/30 bg-green-500/5' :
      entry.protocol_proposed ? 'border-yellow-500/30 bg-yellow-500/5' :
      'border-[#00ff00]/20 bg-black/40'
    }`}>
      <button
        onClick={() => setExpanded(e => !e)}
        className="w-full flex items-center justify-between p-3 hover:bg-[#00ff00]/5 transition-colors text-left"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-xs text-[#00ff00]/80 font-bold font-mono">[{entry.target_gap_type?.replace(/_/g, ' ')}]</span>
            {entry.protocol_ratified && (
              <span className="text-[10px] border border-green-500/40 text-green-400 px-1 rounded">RATIFIED</span>
            )}
            {entry.protocol_proposed && !entry.protocol_ratified && (
              <span className="text-[10px] border border-yellow-500/40 text-yellow-400 px-1 rounded">PROPOSED</span>
            )}
            <span className="text-[10px] text-[#00ff00]/30">×{entry.confirmed_on?.length || 1} confirmed</span>
          </div>
          <div className="text-[10px] text-[#00ff00]/50 font-mono truncate">{entry.fix_tag}</div>
          <div className="mt-1.5">
            <ConfidenceBar score={entry.confidence_score || 0} />
          </div>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-[#00ff00]/30 ml-3 shrink-0" /> : <ChevronDown className="w-4 h-4 text-[#00ff00]/30 ml-3 shrink-0" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="border-t border-[#00ff00]/10 p-3 space-y-3 text-xs font-mono">
              {/* ARCHI summary */}
              {entry.archi_summary && (
                <div className="bg-purple-500/5 border border-purple-500/20 rounded p-2 text-purple-300/80 leading-relaxed text-[10px]">
                  {entry.archi_summary}
                </div>
              )}

              {/* Side effects */}
              <div className="grid grid-cols-2 gap-2">
                {entry.positive_side_effects?.length > 0 && (
                  <div>
                    <div className="text-[10px] text-green-400/60 mb-1">+ Positive Effects</div>
                    {entry.positive_side_effects.map((e, i) => (
                      <div key={i} className="text-[10px] text-green-400/70 bg-green-500/5 rounded px-2 py-0.5 mb-1">{e}</div>
                    ))}
                  </div>
                )}
                {entry.negative_side_effects?.length > 0 && (
                  <div>
                    <div className="text-[10px] text-red-400/60 mb-1">− Negative Effects</div>
                    {entry.negative_side_effects.map((e, i) => (
                      <div key={i} className="text-[10px] text-red-400/70 bg-red-500/5 rounded px-2 py-0.5 mb-1">{e}</div>
                    ))}
                  </div>
                )}
              </div>

              {/* Compensating tag */}
              {entry.compensating_tag && (
                <div className="flex items-start gap-2 bg-orange-500/5 border border-orange-500/20 rounded p-2">
                  <Shield className="w-3 h-3 text-orange-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-[10px] text-orange-400/70 mb-0.5">Compensating Tag</div>
                    <div className="text-orange-300 text-[10px]">{entry.compensating_tag}</div>
                  </div>
                </div>
              )}

              {/* Stats */}
              <div className="flex items-center gap-4 text-[10px] text-[#00ff00]/40 pt-1 border-t border-[#00ff00]/10">
                {entry.net_delta_avg !== undefined && (
                  <span><TrendingUp className="w-3 h-3 inline mr-1" />Avg Δ: {entry.net_delta_avg}/100</span>
                )}
                {entry.gap_result_distribution && (
                  <span>
                    ✅{entry.gap_result_distribution.CLOSED || 0}
                    · 🟡{entry.gap_result_distribution.PARTIAL || 0}
                    · 🔴{entry.gap_result_distribution.PERSISTS || 0}
                    · ⚠️{entry.gap_result_distribution.OVERCORRECTED || 0}
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function CauseEffectLibraryViewer() {
  const [filter, setFilter] = useState('all');

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['cause-effect-library'],
    queryFn: () => base44.entities.AGTLCauseEffectLibrary.list('-confidence_score', 100),
  });

  const filtered = entries.filter(e => {
    if (filter === 'ratified') return e.protocol_ratified;
    if (filter === 'proposed') return e.protocol_proposed && !e.protocol_ratified;
    if (filter === 'high') return (e.confidence_score || 0) >= 80;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-[#00ff00]/60" />
          <h2 className="text-sm font-bold text-[#00ff00]/80 font-mono uppercase tracking-wider">
            Cause & Effect Library
          </h2>
          <span className="text-xs text-[#00ff00]/30 border border-[#00ff00]/20 px-1.5 rounded">{entries.length}</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-1 flex-wrap">
        {[
          { key: 'all', label: 'All' },
          { key: 'high', label: '≥80 Confidence' },
          { key: 'proposed', label: 'Proposed' },
          { key: 'ratified', label: 'Ratified' },
        ].map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-2 py-1 rounded text-[10px] font-mono border transition-all ${
              filter === f.key
                ? 'bg-[#00ff00]/20 text-[#00ff00] border-[#00ff00]/40'
                : 'text-[#00ff00]/40 border-[#00ff00]/10 hover:border-[#00ff00]/30'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="text-xs text-[#00ff00]/30 font-mono text-center py-6 animate-pulse">Loading library...</div>
      ) : filtered.length === 0 ? (
        <div className="text-xs text-[#00ff00]/20 font-mono text-center py-6">
          No entries yet. Side effects are logged automatically on remix scans.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(entry => <CECard key={entry.id} entry={entry} />)}
        </div>
      )}
    </div>
  );
}