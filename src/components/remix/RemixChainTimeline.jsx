import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import { GitBranch, ChevronDown, ChevronUp, Lock, ArrowRight } from 'lucide-react';

function buildChains(sessions) {
  // Group sessions by base track name (strip "(remix N)" suffixes)
  const chains = {};
  sessions.forEach(s => {
    const base = s.track_name?.replace(/\s*[\(\[]remix\s*\d*[\)\]]/i, '').trim() || s.track_name;
    if (!chains[base]) chains[base] = [];
    chains[base].push(s);
  });
  // Only show chains with more than 1 entry
  return Object.entries(chains)
    .filter(([, arr]) => arr.length > 1)
    .map(([base, arr]) => ({
      base,
      nodes: arr.sort((a, b) => new Date(a.session_date) - new Date(b.session_date))
    }));
}

function NodeBadge({ node, index, isLast }) {
  const [expanded, setExpanded] = useState(false);
  const rd = node.report_data || {};
  const gapsClosed = rd.gaps_closed || [];
  const gapsOpened = rd.gaps_opened || [];
  const netDelta = rd.net_delta_movement;
  const isOriginal = index === 0;
  const isLocked = isLast && rd.is_locked;

  const deltaColor = netDelta >= 50 ? 'text-green-400' : netDelta >= 25 ? 'text-yellow-400' : netDelta !== undefined ? 'text-red-400' : 'text-[#00ff00]/30';

  return (
    <div className="flex items-start gap-2">
      <div className="flex flex-col items-center">
        <button
          onClick={() => setExpanded(e => !e)}
          className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs font-bold transition-all ${
            isOriginal
              ? 'border-[#00ff00] bg-[#00ff00]/20 text-[#00ff00]'
              : isLocked
              ? 'border-purple-400 bg-purple-500/20 text-purple-400'
              : 'border-[#00ff00]/40 bg-[#00ff00]/5 text-[#00ff00]/60'
          }`}
        >
          {isLocked ? <Lock className="w-3 h-3" /> : isOriginal ? 'O' : `R${index}`}
        </button>
        {!isLast && <div className="w-px h-4 bg-[#00ff00]/20 my-1" />}
      </div>

      <div className="flex-1 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-[#00ff00]/80 font-mono font-bold truncate max-w-[180px]">{node.track_name}</span>
          {netDelta !== undefined && (
            <span className={`text-[10px] font-bold ${deltaColor}`}>Δ{netDelta}</span>
          )}
          <button onClick={() => setExpanded(e => !e)} className="text-[#00ff00]/30 hover:text-[#00ff00]/60">
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
        <div className="text-[10px] text-[#00ff00]/30 mt-0.5">
          {new Date(node.session_date).toLocaleDateString()}
        </div>

        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-2 space-y-1 text-[10px] font-mono">
                {gapsClosed.length > 0 && (
                  <div className="text-green-400/70">✅ Closed: {gapsClosed.join(', ')}</div>
                )}
                {gapsOpened.length > 0 && (
                  <div className="text-red-400/70">🔴 Opened: {gapsOpened.join(', ')}</div>
                )}
                {rd.fix_tags_applied?.length > 0 && (
                  <div className="text-purple-400/70">Tags: {rd.fix_tags_applied.join(', ')}</div>
                )}
                {rd.style_spec_delta && (
                  <div className="text-[#00ff00]/40">Δ: {rd.style_spec_delta}</div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function RemixChainTimeline() {
  const [chains, setChains] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState({});

  useEffect(() => {
    loadChains();
  }, []);

  const loadChains = async () => {
    const sessions = await base44.entities.SessionLibrary.list('-session_date', 200);
    const built = buildChains(sessions || []);
    setChains(built);
    setLoading(false);
  };

  if (loading) return (
    <div className="text-xs text-[#00ff00]/30 font-mono text-center py-4 animate-pulse">Loading remix chains...</div>
  );

  if (chains.length === 0) return (
    <div className="border border-[#00ff00]/10 rounded p-4 text-xs text-[#00ff00]/20 font-mono text-center">
      No remix chains detected. Chains appear when multiple sessions share the same base track name.
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-3">
        <GitBranch className="w-4 h-4 text-[#00ff00]/60" />
        <span className="text-xs font-bold text-[#00ff00]/70 uppercase tracking-wider">Remix Chain Timeline</span>
        <span className="text-xs text-[#00ff00]/30 border border-[#00ff00]/20 px-1.5 rounded">{chains.length}</span>
      </div>

      {chains.map(chain => (
        <div key={chain.base} className="border border-[#00ff00]/20 rounded bg-black/40">
          <button
            onClick={() => setExpanded(e => ({ ...e, [chain.base]: !e[chain.base] }))}
            className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#00ff00]/5 transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#00ff00]/80 font-mono font-bold">{chain.base}</span>
              <span className="text-[10px] text-[#00ff00]/30">{chain.nodes.length} versions</span>
            </div>
            <div className="flex items-center gap-1 text-[#00ff00]/30">
              <span className="text-[10px]">ORIG</span>
              {chain.nodes.slice(1).map((_, i) => (
                <React.Fragment key={i}>
                  <ArrowRight className="w-3 h-3" />
                  <span className="text-[10px]">R{i + 1}</span>
                </React.Fragment>
              ))}
              {expanded[chain.base] ? <ChevronUp className="w-3 h-3 ml-2" /> : <ChevronDown className="w-3 h-3 ml-2" />}
            </div>
          </button>

          <AnimatePresence>
            {expanded[chain.base] && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="border-t border-[#00ff00]/10 px-4 pt-4 pb-2">
                  {chain.nodes.map((node, i) => (
                    <NodeBadge
                      key={node.id}
                      node={node}
                      index={i}
                      isLast={i === chain.nodes.length - 1}
                    />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}