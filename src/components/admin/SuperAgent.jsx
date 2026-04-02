import React, { useState, useRef, useEffect } from 'react';
import { Cpu, Play, CheckCircle, XCircle, Loader, ChevronDown, ChevronUp, Zap } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';

const STEPS = [
  { id: 'audit',     label: 'PROJECT AUDIT',         color: 'text-red-400',    border: 'border-red-400/40',    bg: 'bg-red-900/10' },
  { id: 'phonetics', label: 'PHONETIC DNA INJECTION', color: 'text-cyan-400',   border: 'border-cyan-400/40',   bg: 'bg-cyan-900/10' },
  { id: 'sections',  label: 'ARRANGEMENT BUILD',      color: 'text-yellow-400', border: 'border-yellow-400/40', bg: 'bg-yellow-900/10' },
  { id: 'lyrics',    label: 'LYRIC MACHETE AUDIT',    color: 'text-purple-400', border: 'border-purple-400/40', bg: 'bg-purple-900/10' },
  { id: 'finalize',  label: 'FINAL LOCK',             color: 'text-green-400',  border: 'border-green-400/40',  bg: 'bg-green-900/10' },
];

function StepRow({ step, status, result, expanded, onToggle }) {
  const icon = status === 'done'
    ? <CheckCircle className="w-4 h-4 text-[#00ff00] shrink-0" />
    : status === 'running'
    ? <Loader className="w-4 h-4 animate-spin shrink-0" style={{ color: '#00ff00' }} />
    : status === 'error'
    ? <XCircle className="w-4 h-4 text-red-400 shrink-0" />
    : <div className="w-4 h-4 rounded-full border border-white/20 shrink-0" />;

  return (
    <div className={`rounded border transition-all ${status === 'done' ? `${step.border} ${step.bg}` : status === 'running' ? 'border-[#00ff00]/40 bg-[#00ff00]/5 animate-pulse' : 'border-white/10 bg-black/20'}`}>
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 px-3 py-2.5 text-left"
        disabled={!result}
      >
        {icon}
        <span className={`font-mono text-xs font-bold tracking-wider flex-1 ${status === 'idle' ? 'text-white/30' : step.color}`}>
          {step.label}
        </span>
        {result && (
          expanded
            ? <ChevronUp className="w-3.5 h-3.5 text-white/30" />
            : <ChevronDown className="w-3.5 h-3.5 text-white/30" />
        )}
      </button>

      {expanded && result && (
        <div className="px-3 pb-3 space-y-2 border-t border-white/5 pt-2">
          <p className={`font-mono text-[10px] font-bold ${step.color}`}>{result.summary}</p>
          {result.details?.length > 0 && (
            <ul className="space-y-1">
              {result.details.map((d, i) => (
                <li key={i} className="font-mono text-[9px] text-white/50 flex gap-1.5">
                  <span className="text-white/20 shrink-0">›</span>
                  <span>{d}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default function SuperAgent({ currentState, onPatch }) {
  const [isOpen, setIsOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [stepStatuses, setStepStatuses] = useState({});   // stepId → 'idle'|'running'|'done'|'error'
  const [stepResults, setStepResults] = useState({});     // stepId → result obj
  const [expandedStep, setExpandedStep] = useState(null);
  const [liveState, setLiveState] = useState(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const runAgent = async () => {
    if (running) return;
    setRunning(true);
    setStepStatuses({});
    setStepResults({});
    setExpandedStep(null);

    let state = { ...currentState };

    for (const step of STEPS) {
      if (!mountedRef.current) break;

      setStepStatuses(prev => ({ ...prev, [step.id]: 'running' }));

      try {
        const res = await base44.functions.invoke('superAgent', {
          currentState: state,
          stepId: step.id,
        });

        if (!mountedRef.current) break;

        const { patch, summary, details } = res.data;

        // Deep-merge patch into running state
        state = mergeState(state, patch);
        onPatch(patch);

        setStepStatuses(prev => ({ ...prev, [step.id]: 'done' }));
        setStepResults(prev => ({ ...prev, [step.id]: { summary, details } }));
        setExpandedStep(step.id);
      } catch (err) {
        if (!mountedRef.current) break;
        setStepStatuses(prev => ({ ...prev, [step.id]: 'error' }));
        setStepResults(prev => ({ ...prev, [step.id]: { summary: `✗ ${err.message}`, details: [] } }));
      }
    }

    if (mountedRef.current) setRunning(false);
  };

  const doneCount = STEPS.filter(s => stepStatuses[s.id] === 'done').length;
  const hasRun = doneCount > 0;

  return (
    <div className="fixed bottom-6 left-6 z-50 flex flex-col items-start gap-3">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 20 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            className="w-80 md:w-96 rounded-2xl overflow-hidden shadow-2xl border border-[#00ff00]/30"
            style={{ background: '#04100a' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#00ff00]/20 bg-black/60">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#00ff00]" />
                <span className="text-[#00ff00] font-mono text-sm font-bold tracking-widest">SUPERAGENT</span>
                {hasRun && !running && (
                  <span className="font-mono text-[9px] text-[#00ff00]/50">{doneCount}/{STEPS.length} COMPLETE</span>
                )}
              </div>
              <button onClick={() => setIsOpen(false)} className="text-white/30 hover:text-white/70 transition-colors font-mono text-xs">✕</button>
            </div>

            {/* Body */}
            <div className="px-4 py-4 space-y-3">
              <p className="font-mono text-[9px] text-white/30 leading-relaxed">
                Autonomous 5-step pipeline: audit → phonetics → arrangement → lyrics → final lock. Runs all steps sequentially and patches your project state live.
              </p>

              {/* Step list */}
              <div className="space-y-2">
                {STEPS.map(step => (
                  <StepRow
                    key={step.id}
                    step={step}
                    status={stepStatuses[step.id] || 'idle'}
                    result={stepResults[step.id]}
                    expanded={expandedStep === step.id}
                    onToggle={() => setExpandedStep(v => v === step.id ? null : step.id)}
                  />
                ))}
              </div>

              {/* Run button */}
              <button
                onClick={runAgent}
                disabled={running}
                className={`w-full flex items-center justify-center gap-2 py-3 rounded border font-mono text-sm font-bold tracking-wider transition-all ${
                  running
                    ? 'border-[#00ff00]/60 text-[#00ff00] bg-[#00ff00]/10 animate-pulse cursor-not-allowed'
                    : 'border-[#00ff00]/50 text-[#00ff00] bg-[#00ff00]/10 hover:bg-[#00ff00]/20'
                }`}
              >
                {running
                  ? <><Loader className="w-4 h-4 animate-spin" /> AGENT RUNNING…</>
                  : <><Zap className="w-4 h-4" /> {hasRun ? 'RE-RUN FULL PIPELINE' : 'RUN FULL PIPELINE'}</>
                }
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating trigger button */}
      <motion.button
        onClick={() => setIsOpen(v => !v)}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-full border font-mono text-xs font-bold tracking-wider shadow-lg transition-all ${
          running
            ? 'border-[#00ff00]/80 text-[#00ff00] bg-[#00ff00]/20 animate-pulse shadow-[#00ff00]/20'
            : 'border-[#00ff00]/50 text-[#00ff00]/80 bg-black/80 hover:border-[#00ff00]/80 hover:text-[#00ff00] shadow-[#00ff00]/10'
        }`}
        style={{ boxShadow: running ? '0 0 20px rgba(0,255,0,0.3)' : '0 0 12px rgba(0,255,0,0.1)' }}
      >
        <Cpu className={`w-4 h-4 ${running ? 'animate-spin' : ''}`} />
        SUPERAGENT
        {hasRun && !running && (
          <span className="ml-1 w-2 h-2 rounded-full bg-[#00ff00] inline-block" />
        )}
      </motion.button>
    </div>
  );
}

// Deep merge patch into state without losing existing data
function mergeState(state, patch) {
  if (!patch || Object.keys(patch).length === 0) return state;
  const next = { ...state };
  for (const [key, val] of Object.entries(patch)) {
    if (key === 'phonetic' && typeof val === 'object' && val !== null) {
      next.phonetic = { ...(state.phonetic || {}), ...val };
    } else if (val !== undefined && val !== null && val !== '') {
      next[key] = val;
    }
  }
  return next;
}