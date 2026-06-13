import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, AlertCircle, XCircle, Zap } from 'lucide-react';

const RATINGS = [
  { value: 'Accurate',          icon: CheckCircle,  color: 'text-green-400',  border: 'border-green-400/40',  bg: 'bg-green-400/10' },
  { value: 'Partially Accurate',icon: AlertCircle,  color: 'text-yellow-400', border: 'border-yellow-400/40', bg: 'bg-yellow-400/10' },
  { value: 'Missed',            icon: XCircle,      color: 'text-red-400',    border: 'border-red-400/40',    bg: 'bg-red-400/10' },
];

const SESSION_LOG_KEY = 'rkz_scan_log';
const PROTOCOL_PROPOSAL_KEY = 'rkz_protocol_proposals';

function loadLog() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_LOG_KEY) || '[]'); } catch { return []; }
}
function appendLog(entry) {
  try {
    const log = loadLog();
    log.push(entry);
    sessionStorage.setItem(SESSION_LOG_KEY, JSON.stringify(log.slice(-50))); // keep last 50
  } catch {}
}
function checkForPatternAmendment(log) {
  if (log.length < 3) return null;
  const last3 = log.slice(-3);
  // Extract the dominant flag from each scan (most common flag_type)
  const getDominantFlag = (entry) => {
    const flags = entry.commentary?.map(c => c.flag_type) || [];
    if (!flags.length) return null;
    const freq = {};
    flags.forEach(f => { freq[f] = (freq[f] || 0) + 1; });
    return Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  const flags = last3.map(getDominantFlag).filter(Boolean);
  if (flags.length === 3 && flags[0] === flags[1] && flags[1] === flags[2]) {
    return flags[0];
  }
  return null;
}

export default function VerdictRatingPanel({ roastData, onProposalReady }) {
  const [selected, setSelected] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [proposal, setProposal] = useState(null);

  const handleRate = (rating) => {
    if (submitted) return;
    setSelected(rating);
    const entry = {
      timestamp: new Date().toISOString(),
      track_name: roastData?.track_name,
      rating,
      verdict: roastData?.verdict,
      delta_score: roastData?.delta?.delta_score,
      emotional_stage: roastData?.declared_intent?.emotional_stage,
      commentary: roastData?.commentary || [],
      flag_pattern: roastData?.commentary?.map(c => c.flag_type) || [],
    };
    appendLog(entry);
    const log = loadLog();
    const repeatedFlag = checkForPatternAmendment(log);
    if (repeatedFlag) {
      const proposal = {
        flag: repeatedFlag,
        message: `Three consecutive scans share dominant flag: "${repeatedFlag}". Propose protocol amendment?`,
        timestamp: new Date().toISOString(),
        log_excerpt: log.slice(-3).map(e => ({ track: e.track_name, rating: e.rating })),
      };
      setProposal(proposal);
      if (onProposalReady) onProposalReady(proposal);
    }
    setSubmitted(true);
  };

  if (!roastData) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-4 space-y-3"
    >
      <div className="flex items-center gap-2">
        <Zap className="w-3 h-3 text-[#00ff00]/50" />
        <span className="font-mono text-[10px] text-[#00ff00]/50 uppercase tracking-widest">Verdict Accuracy Rating</span>
      </div>

      {!submitted ? (
        <div className="flex gap-2">
          {RATINGS.map(r => {
            const Icon = r.icon;
            return (
              <button
                key={r.value}
                type="button"
                onClick={() => handleRate(r.value)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded border font-mono text-[10px] transition-all hover:opacity-100 opacity-70 ${r.border} ${r.bg} ${r.color}`}
              >
                <Icon className="w-3 h-3" />
                {r.value}
              </button>
            );
          })}
        </div>
      ) : (
        <div className={`flex items-center gap-2 py-2 px-3 rounded border font-mono text-[10px] ${
          selected === 'Accurate' ? 'text-green-400 border-green-400/30 bg-green-400/5' :
          selected === 'Partially Accurate' ? 'text-yellow-400 border-yellow-400/30 bg-yellow-400/5' :
          'text-red-400 border-red-400/30 bg-red-400/5'
        }`}>
          ✓ Logged: {selected}
        </div>
      )}

      {/* Protocol amendment proposal */}
      <AnimatePresence>
        {proposal && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="border border-yellow-400/40 bg-yellow-400/5 rounded p-3 space-y-2"
          >
            <p className="font-mono text-[10px] text-yellow-400 leading-relaxed">
              ⚡ PROTOCOL AMENDMENT PROPOSED<br />
              {proposal.message}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const proposals = JSON.parse(localStorage.getItem(PROTOCOL_PROPOSAL_KEY) || '[]');
                  proposals.push({ ...proposal, ratified: true });
                  localStorage.setItem(PROTOCOL_PROPOSAL_KEY, JSON.stringify(proposals));
                  setProposal(null);
                }}
                className="px-3 py-1 bg-yellow-400/20 border border-yellow-400/40 text-yellow-400 font-mono text-[10px] rounded hover:bg-yellow-400/30 transition-all"
              >
                RATIFY
              </button>
              <button
                type="button"
                onClick={() => setProposal(null)}
                className="px-3 py-1 border border-[#00ff00]/20 text-[#00ff00]/40 font-mono text-[10px] rounded hover:text-[#00ff00] transition-all"
              >
                DISMISS
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}