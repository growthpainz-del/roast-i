import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap, AlertTriangle, CheckCircle2, Clock, Send, RotateCcw,
  Shield, TrendingUp, ChevronDown, ChevronUp, BookOpen, Lock, Copy
} from 'lucide-react';

const SEVERITY_COLORS = {
  P1: { border: 'border-red-500/40', bg: 'bg-red-500/10', text: 'text-red-400' },
  P2: { border: 'border-yellow-500/40', bg: 'bg-yellow-500/10', text: 'text-yellow-400' },
  P3: { border: 'border-blue-500/40', bg: 'bg-blue-500/10', text: 'text-blue-400' },
};

const STATUS_LABEL = {
  queued: { label: 'QUEUED', color: 'text-yellow-400' },
  submitted: { label: 'SUBMITTED', color: 'text-blue-400' },
  closed: { label: 'CLOSED', color: 'text-green-400' },
  partial: { label: 'PARTIAL', color: 'text-yellow-400' },
  persists: { label: 'PERSISTS', color: 'text-orange-400' },
  suno_ceiling: { label: 'SUNO CEILING', color: 'text-purple-400' },
};

function SectionHeader({ icon: Icon, title, count }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <Icon className="w-4 h-4 text-[#00ff00]/60" />
      <span className="text-xs font-bold text-[#00ff00]/70 uppercase tracking-wider">{title}</span>
      {count !== undefined && (
        <span className="text-xs text-[#00ff00]/30 border border-[#00ff00]/20 px-1.5 rounded">{count}</span>
      )}
    </div>
  );
}

function GapCard({ gap, onRatify, ratifying }) {
  const [expanded, setExpanded] = useState(false);
  const sev = SEVERITY_COLORS[gap.severity] || SEVERITY_COLORS.P3;
  const st = STATUS_LABEL[gap.status] || { label: gap.status?.toUpperCase(), color: 'text-[#00ff00]/50' };
  const canRatify = gap.status === 'closed' && !gap.ratified;

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className={`border rounded p-3 ${sev.border} ${sev.bg}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className={`text-xs font-bold ${sev.text}`}>{gap.severity}</span>
            <span className="text-xs text-[#00ff00]/70">[{gap.gap_type?.replace(/_/g, ' ')}]</span>
            <span className={`text-xs font-bold ${st.color}`}>{st.label}</span>
            {gap.attempt_number > 1 && (
              <span className="text-[10px] text-[#00ff00]/30">attempt {gap.attempt_number}/3</span>
            )}
            {gap.ratified && (
              <span className="text-[10px] text-green-400 border border-green-500/30 px-1 rounded">RATIFIED</span>
            )}
          </div>

          <div className="text-xs text-[#00ff00]/60 leading-relaxed mb-1">{gap.description}</div>

          {gap.track_name && (
            <div className="text-[10px] text-[#00ff00]/30 mb-2">Track: {gap.track_name}</div>
          )}

          {gap.test_prompt && (
            <>
              <button
                onClick={() => setExpanded(e => !e)}
                className="flex items-center gap-1 text-[10px] text-[#00ff00]/40 hover:text-[#00ff00]/70 transition-colors mb-1"
              >
                TEST PROMPT {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
              {expanded && (
                <div className="bg-black/40 border border-[#00ff00]/10 rounded p-2 text-[10px] text-[#00ff00]/70 leading-relaxed flex items-start gap-2">
                  <span className="flex-1">{gap.test_prompt}</span>
                  <button
                    onClick={() => navigator.clipboard.writeText(gap.test_prompt)}
                    className="shrink-0 border border-[#00ff00]/20 px-1 rounded hover:bg-[#00ff00]/10"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {canRatify && (
          <button
            onClick={() => onRatify(gap)}
            disabled={ratifying}
            className="shrink-0 px-2 py-1 text-xs border border-green-500/50 text-green-400 rounded hover:bg-green-500/20 disabled:opacity-40 transition-all"
          >
            {ratifying ? '...' : '✓ RATIFY'}
          </button>
        )}
      </div>
    </motion.div>
  );
}

function ProtocolCard({ version }) {
  return (
    <div className={`border rounded p-3 text-xs ${version.is_current ? 'border-[#00ff00]/40 bg-[#00ff00]/5' : 'border-[#00ff00]/10'}`}>
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          {version.is_current && <CheckCircle2 className="w-3 h-3 text-[#00ff00]" />}
          <span className={`font-bold ${version.is_current ? 'text-[#00ff00]' : 'text-[#00ff00]/50'}`}>
            {version.version}
          </span>
          {version.is_current && (
            <span className="text-[10px] border border-[#00ff00]/30 px-1 rounded text-[#00ff00]/60">ACTIVE</span>
          )}
        </div>
        <span className="text-[#00ff00]/30 text-[10px]">
          {version.ratified_at ? new Date(version.ratified_at).toLocaleDateString() : '—'}
        </span>
      </div>
      <div className="text-[#00ff00]/60 leading-relaxed">{version.amendment_description}</div>
      {version.fix_tag_added && (
        <div className="text-green-400/50 text-[10px] mt-1 font-mono">+ {version.fix_tag_added}</div>
      )}
      {version.evidence && (
        <div className="text-[#00ff00]/30 text-[10px] mt-1 italic">{version.evidence}</div>
      )}
      {version.ratified_by && (
        <div className="text-[#00ff00]/20 text-[10px] mt-1">Ratified by: {version.ratified_by}</div>
      )}
    </div>
  );
}

export default function AGTLDashboard() {
  const [gapLogs, setGapLogs] = useState([]);
  const [protocols, setProtocols] = useState([]);
  const [patterns, setPatterns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ratifying, setRatifying] = useState({});
  const [activeTab, setActiveTab] = useState('gaps');
  const [ratifySuccess, setRatifySuccess] = useState(null);

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    const [logs, versions, pats] = await Promise.all([
      base44.entities.AGTLGapLog.list('-created_date', 50),
      base44.entities.AGTLProtocolVersion.list('-version_number', 20),
      base44.entities.AGTLPatternRegistry.list('-occurrence_count', 20),
    ]);
    setGapLogs(logs || []);
    setProtocols(versions || []);
    setPatterns(pats || []);
    setLoading(false);
  };

  const handleRatify = async (gap) => {
    setRatifying(r => ({ ...r, [gap.id]: true }));
    const res = await base44.functions.invoke('agtlEngine', {
      action: 'ratify_amendment',
      gap_log_id: gap.id,
      amendment_description: `Gap [${gap.gap_type?.replace(/_/g, ' ')}] closed — fix tag confirmed and integrated into remix prompt engine.`,
      evidence: `Validation CLOSED on track: ${gap.track_name || 'Unknown'}`,
      gap_type: gap.gap_type,
      fix_tag: gap.test_prompt,
      contributing_scan_ids: gap.analysis_id ? [gap.analysis_id] : []
    });
    setRatifying(r => ({ ...r, [gap.id]: false }));
    setRatifySuccess(res.data?.new_version);
    await loadAll();
    setTimeout(() => setRatifySuccess(null), 4000);
  };

  // Derived
  const pendingRatification = gapLogs.filter(g => g.status === 'closed' && !g.ratified);
  const activeGaps = gapLogs.filter(g => ['queued', 'submitted', 'partial'].includes(g.status));
  const resolvedGaps = gapLogs.filter(g => ['closed', 'suno_ceiling', 'persists'].includes(g.status));
  const currentProtocol = protocols.find(p => p.is_current);

  const tabs = [
    { id: 'gaps', label: 'GAP LOG', count: activeGaps.length },
    { id: 'ratify', label: 'RATIFY', count: pendingRatification.length },
    { id: 'protocol', label: 'PROTOCOL', count: protocols.length },
    { id: 'patterns', label: 'PATTERNS', count: patterns.length },
  ];

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-mono">
      {/* Header */}
      <div className="border-b border-[#00ff00]/20 bg-black/60 px-4 py-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-1">
            <Zap className="w-5 h-5 text-[#00ff00]" />
            <h1 className="text-lg font-bold text-[#00ff00]">ARCHI AGTL — LEARNING DASHBOARD</h1>
            <span className="text-xs border border-[#00ff00]/30 px-2 py-0.5 rounded text-[#00ff00]/60">ACTIVE</span>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#00ff00]/40">
            <span>{currentProtocol?.version || "R'kZ v1.0.0"}</span>
            <span>·</span>
            <span>{gapLogs.length} gaps logged</span>
            <span>·</span>
            <span>{pendingRatification.length} pending ratification</span>
          </div>
        </div>
      </div>

      {/* Ratify success toast */}
      <AnimatePresence>
        {ratifySuccess && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-green-900/90 border border-green-500/50 text-green-400 text-xs font-mono px-4 py-2 rounded shadow-lg"
          >
            ✓ Protocol upgraded to {ratifySuccess}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Tabs */}
        <div className="flex gap-1 mb-6 border-b border-[#00ff00]/10 pb-3">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs rounded transition-all flex items-center gap-1.5 ${
                activeTab === tab.id
                  ? 'bg-[#00ff00]/20 text-[#00ff00] border border-[#00ff00]/40'
                  : 'text-[#00ff00]/40 hover:text-[#00ff00]/70 hover:bg-[#00ff00]/5'
              }`}
            >
              {tab.label}
              {tab.count > 0 && (
                <span className={`text-[10px] px-1 rounded ${activeTab === tab.id ? 'bg-[#00ff00]/20' : 'bg-[#00ff00]/10'}`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
          <button
            onClick={loadAll}
            className="ml-auto text-[#00ff00]/30 hover:text-[#00ff00]/60 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>

        {loading ? (
          <div className="text-center py-16 text-[#00ff00]/30 text-xs animate-pulse">Loading AGTL data...</div>
        ) : (
          <>
            {/* GAP LOG TAB */}
            {activeTab === 'gaps' && (
              <div className="space-y-6">
                {activeGaps.length > 0 && (
                  <div>
                    <SectionHeader icon={AlertTriangle} title="Active Gaps" count={activeGaps.length} />
                    <div className="space-y-2">
                      {activeGaps.map(gap => (
                        <GapCard key={gap.id} gap={gap} onRatify={handleRatify} ratifying={ratifying[gap.id]} />
                      ))}
                    </div>
                  </div>
                )}

                {resolvedGaps.length > 0 && (
                  <div>
                    <SectionHeader icon={CheckCircle2} title="Resolved / Ceiling" count={resolvedGaps.length} />
                    <div className="space-y-2">
                      {resolvedGaps.map(gap => (
                        <GapCard key={gap.id} gap={gap} onRatify={handleRatify} ratifying={ratifying[gap.id]} />
                      ))}
                    </div>
                  </div>
                )}

                {gapLogs.length === 0 && (
                  <div className="text-center py-16 text-[#00ff00]/20 text-xs">
                    No gaps detected yet. Run an analysis from the Home page and trigger a gap scan.
                  </div>
                )}
              </div>
            )}

            {/* RATIFY TAB */}
            {activeTab === 'ratify' && (
              <div>
                <SectionHeader icon={Shield} title="Pending Ratification" count={pendingRatification.length} />
                {pendingRatification.length === 0 ? (
                  <div className="text-center py-16 text-[#00ff00]/20 text-xs">
                    No gaps awaiting ratification. Validate test results first.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="text-xs text-[#00ff00]/30 mb-4 leading-relaxed border border-[#00ff00]/10 rounded p-3 bg-[#00ff00]/5">
                      ⚠ Ratifying a gap promotes its fix tag to the active protocol version. 
                      This permanently records the amendment in the R'kZ version history.
                      Only ratify fixes that produced a confirmed CLOSED result.
                    </div>
                    {pendingRatification.map(gap => (
                      <GapCard key={gap.id} gap={gap} onRatify={handleRatify} ratifying={ratifying[gap.id]} />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* PROTOCOL TAB */}
            {activeTab === 'protocol' && (
              <div>
                <SectionHeader icon={Lock} title="Protocol Version History" count={protocols.length} />
                {protocols.length === 0 ? (
                  <div className="text-center py-16 text-[#00ff00]/20 text-xs">No protocol versions recorded.</div>
                ) : (
                  <div className="space-y-2">
                    {protocols.map(v => (
                      <ProtocolCard key={v.id} version={v} />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* PATTERNS TAB */}
            {activeTab === 'patterns' && (
              <div>
                <SectionHeader icon={TrendingUp} title="Pattern Intelligence Registry" count={patterns.length} />
                {patterns.length === 0 ? (
                  <div className="text-center py-16 text-[#00ff00]/20 text-xs">
                    No patterns registered yet. Gap detection builds this over time.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {patterns.map(p => {
                      const sev = SEVERITY_COLORS[p.severity] || SEVERITY_COLORS.P3;
                      return (
                        <div key={p.id} className={`border rounded p-3 ${sev.border} ${p.is_suno_ceiling ? 'opacity-60' : ''}`}>
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <span className={`text-xs font-bold ${sev.text}`}>{p.severity}</span>
                              <span className="text-xs text-[#00ff00]/70">{p.gap_type?.replace(/_/g, ' ')}</span>
                              {p.is_suno_ceiling && (
                                <span className="text-[10px] border border-purple-500/30 text-purple-400 px-1 rounded">CEILING</span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-[10px] text-[#00ff00]/40">
                              <span>×{p.occurrence_count} seen</span>
                              <span className="text-green-400">✓{p.closed_count}</span>
                              {p.persists_count > 0 && <span className="text-red-400">✗{p.persists_count}</span>}
                            </div>
                          </div>
                          {p.top_fix_tag && (
                            <div className="text-[10px] text-green-400/60 mt-1 font-mono">Best fix: {p.top_fix_tag}</div>
                          )}
                          {p.last_seen && (
                            <div className="text-[10px] text-[#00ff00]/20 mt-1">
                              Last seen: {new Date(p.last_seen).toLocaleDateString()}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}