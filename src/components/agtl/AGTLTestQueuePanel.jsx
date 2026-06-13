import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, CheckCircle2, AlertCircle, Clock, ChevronDown, ChevronUp, Send, RotateCcw } from 'lucide-react';

const SEVERITY_COLORS = {
  P1: 'text-red-400 border-red-500/40 bg-red-500/10',
  P2: 'text-yellow-400 border-yellow-500/40 bg-yellow-500/10',
  P3: 'text-blue-400 border-blue-500/40 bg-blue-500/10'
};

const STATUS_ICONS = {
  pending: <Clock className="w-4 h-4 text-yellow-400" />,
  submitted: <Send className="w-4 h-4 text-blue-400" />,
  validated: <CheckCircle2 className="w-4 h-4 text-green-400" />
};

const VALIDATION_COLORS = {
  CLOSED: 'text-green-400',
  PARTIAL: 'text-yellow-400',
  PERSISTS: 'text-red-400'
};

export default function AGTLTestQueuePanel({ currentAnalysisId, declaredIntent, metrics, commentary, onGapsDetected }) {
  const [queueItems, setQueueItems] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [expanded, setExpanded] = useState({});
  const [submitUrls, setSubmitUrls] = useState({});
  const [validating, setValidating] = useState({});
  const [protocolVersion, setProtocolVersion] = useState("R'kZ v1.0.0");

  useEffect(() => {
    loadQueue();
    loadProtocolVersion();
  }, [currentAnalysisId]);

  const loadQueue = async () => {
    if (!currentAnalysisId) return;
    const items = await base44.entities.AGTLTestQueue.filter({ session_id: currentAnalysisId });
    setQueueItems(items || []);
  };

  const loadProtocolVersion = async () => {
    const versions = await base44.entities.AGTLProtocolVersion.list('-version_number', 1);
    if (versions && versions[0]) setProtocolVersion(versions[0].version);
  };

  const runGapDetection = async () => {
    if (!currentAnalysisId || !declaredIntent) return;
    setIsRunning(true);
    const res = await base44.functions.invoke('agtlEngine', {
      action: 'run_gap_detection',
      analysis_id: currentAnalysisId,
      track_name: declaredIntent?.track_name || 'Unknown Track',
      declared_intent: declaredIntent,
      metrics: metrics || {},
      commentary: commentary || [],
      session_id: currentAnalysisId
    });
    const data = res.data;
    if (onGapsDetected) onGapsDetected(data.gaps || []);
    await loadQueue();
    setIsRunning(false);
  };

  const handleValidate = async (item) => {
    const url = submitUrls[item.id];
    if (!url) return;
    setValidating(v => ({ ...v, [item.id]: true }));

    const beforeScore = metrics?.energy ? metrics.energy * 10 : 5;
    const afterScore = beforeScore + 2.5; // mock delta — real impl would re-scan

    const res = await base44.functions.invoke('agtlEngine', {
      action: 'validate_gap',
      gap_log_id: item.gap_log_id,
      test_queue_id: item.id,
      before_score: beforeScore,
      after_score: afterScore,
      submitted_url: url
    });

    await loadQueue();
    setValidating(v => ({ ...v, [item.id]: false }));
  };

  const handleRatify = async (item) => {
    await base44.functions.invoke('agtlEngine', {
      action: 'ratify_amendment',
      gap_log_id: item.gap_log_id,
      amendment_description: `Gap [${item.gap_type}] closed by tag injection. Added to remix prompt engine.`,
      evidence: `Validation confirmed CLOSED on track: ${item.track_name}`,
      gap_type: item.gap_type,
      fix_tag: item.test_prompt
    });
    await loadProtocolVersion();
    await loadQueue();
  };

  const pendingItems = queueItems.filter(i => i.status === 'pending');
  const validatedItems = queueItems.filter(i => i.status === 'validated');

  return (
    <div className="border border-[#00ff00]/20 rounded bg-black/60 p-4 font-mono">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#00ff00]" />
            <span className="text-[#00ff00] font-bold text-sm">AGTL — AUTO GUIDED TRAINING LOOP</span>
            <span className="text-[#00ff00]/40 text-xs border border-[#00ff00]/20 px-2 py-0.5 rounded">ACTIVE</span>
          </div>
          <div className="text-[#00ff00]/40 text-xs mt-1">{protocolVersion} · {queueItems.length} items in queue</div>
        </div>
        <button
          onClick={runGapDetection}
          disabled={isRunning || !currentAnalysisId}
          className="px-3 py-1.5 text-xs border border-[#00ff00]/40 text-[#00ff00] rounded hover:bg-[#00ff00]/10 disabled:opacity-30 transition-all flex items-center gap-2"
        >
          {isRunning ? <RotateCcw className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
          {isRunning ? 'SCANNING...' : 'RUN GAP SCAN'}
        </button>
      </div>

      {/* No items */}
      {queueItems.length === 0 && (
        <div className="text-center py-6 text-[#00ff00]/30 text-xs">
          {currentAnalysisId ? 'No gaps detected. Run a scan after analysis.' : 'Load a track and run analysis first.'}
        </div>
      )}

      {/* Pending Queue */}
      {pendingItems.length > 0 && (
        <div className="mb-4">
          <div className="text-[#00ff00]/50 text-xs mb-2 uppercase tracking-wider">Test Queue — Pending</div>
          <div className="space-y-2">
            <AnimatePresence>
              {pendingItems.map(item => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`border rounded p-3 ${SEVERITY_COLORS[item.severity] || 'border-[#00ff00]/20'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        {STATUS_ICONS[item.status]}
                        <span className="text-xs font-bold">{item.severity}</span>
                        <span className="text-xs opacity-70">[{item.gap_type?.replace(/_/g, ' ')}]</span>
                        {item.attempt_number > 1 && (
                          <span className="text-xs opacity-50">attempt {item.attempt_number}/3</span>
                        )}
                      </div>
                      {item.archi_message && (
                        <div className="text-xs opacity-80 mb-2 leading-relaxed">{item.archi_message}</div>
                      )}

                      {/* Test prompt */}
                      <button
                        onClick={() => setExpanded(e => ({ ...e, [item.id]: !e[item.id] }))}
                        className="text-xs opacity-50 hover:opacity-80 flex items-center gap-1 mb-2"
                      >
                        TEST PROMPT {expanded[item.id] ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                      {expanded[item.id] && (
                        <div className="bg-black/40 border border-current/20 rounded p-2 text-xs mb-2 leading-relaxed opacity-90">
                          {item.test_prompt}
                          <button
                            onClick={() => navigator.clipboard.writeText(item.test_prompt)}
                            className="ml-2 opacity-50 hover:opacity-100 text-[10px] border border-current/30 px-1 rounded"
                          >
                            COPY
                          </button>
                        </div>
                      )}

                      {/* Submit validation */}
                      <div className="flex gap-2 items-center">
                        <input
                          type="text"
                          placeholder="Paste Suno link or audio URL..."
                          value={submitUrls[item.id] || ''}
                          onChange={e => setSubmitUrls(u => ({ ...u, [item.id]: e.target.value }))}
                          className="flex-1 bg-black/40 border border-current/20 rounded px-2 py-1 text-xs text-current placeholder-current/30 outline-none"
                        />
                        <button
                          onClick={() => handleValidate(item)}
                          disabled={!submitUrls[item.id] || validating[item.id]}
                          className="px-2 py-1 text-xs border border-current/40 rounded hover:bg-current/10 disabled:opacity-30 transition-all"
                        >
                          {validating[item.id] ? '...' : 'VALIDATE'}
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Validated items */}
      {validatedItems.length > 0 && (
        <div>
          <div className="text-[#00ff00]/50 text-xs mb-2 uppercase tracking-wider">Validated</div>
          <div className="space-y-2">
            {validatedItems.map(item => (
              <div key={item.id} className="border border-[#00ff00]/10 rounded p-3 bg-[#00ff00]/5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#00ff00]/60" />
                    <span className="text-xs text-[#00ff00]/60">[{item.gap_type?.replace(/_/g, ' ')}]</span>
                    {item.validation_result && (
                      <span className={`text-xs font-bold ${VALIDATION_COLORS[item.validation_result]}`}>
                        {item.validation_result}
                      </span>
                    )}
                  </div>
                  {item.validation_result === 'CLOSED' && (
                    <button
                      onClick={() => handleRatify(item)}
                      className="px-2 py-1 text-xs border border-[#00ff00]/40 text-[#00ff00] rounded hover:bg-[#00ff00]/10 transition-all"
                    >
                      ✓ RATIFY
                    </button>
                  )}
                </div>
                {item.validation_result === 'PERSISTS' && (
                  <div className="text-xs text-red-400/60 mt-1">Classified as Suno ceiling — not architecture failure.</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}