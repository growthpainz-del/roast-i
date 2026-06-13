import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { motion } from 'framer-motion';
import { GitBranch, ChevronDown } from 'lucide-react';

const fieldClass = "w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-[#00ff00] font-mono text-xs focus:border-[#00ff00] focus:outline-none transition-colors placeholder-[#00ff00]/20";
const labelClass = "text-[#00ff00]/60 font-mono text-[10px] uppercase tracking-widest mb-1 block";

export default function RemixIntakePanel({ declaredIntent, onRemixConfigured, onClear }) {
  const [isRemix, setIsRemix] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [gapQueue, setGapQueue] = useState([]);
  const [parentTrackId, setParentTrackId] = useState('');
  const [styleSpecDelta, setStyleSpecDelta] = useState('');
  const [targetGapId, setTargetGapId] = useState('');
  const [attemptNumber, setAttemptNumber] = useState(1);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    const [sess, gaps] = await Promise.all([
      base44.entities.SessionLibrary.list('-session_date', 50),
      base44.entities.AGTLGapLog.filter({ status: 'queued' })
    ]);
    setSessions((sess || []).filter(s => s.session_type === 'analysis'));
    setGapQueue(gaps || []);
  };

  // Auto-increment attempt number based on parent track's existing remixes
  useEffect(() => {
    if (!parentTrackId) return;
    const parent = sessions.find(s => s.id === parentTrackId);
    if (!parent) return;
    // Count how many sessions share the same base track_name (remix chain length)
    const trackName = parent.track_name?.replace(/\s*\(remix \d+\)/i, '').trim();
    const remixCount = sessions.filter(s =>
      s.track_name?.toLowerCase().includes(trackName?.toLowerCase()) && s.id !== parentTrackId
    ).length;
    setAttemptNumber(remixCount + 1);
  }, [parentTrackId, sessions]);

  const handleToggle = () => {
    const next = !isRemix;
    setIsRemix(next);
    if (!next) {
      onClear && onClear();
    }
  };

  const handleConfirm = () => {
    if (!parentTrackId) return;
    const parent = sessions.find(s => s.id === parentTrackId);
    const gap = gapQueue.find(g => g.id === targetGapId);
    onRemixConfigured({
      isRemix: true,
      parentTrackId,
      parentTrackName: parent?.track_name || 'Unknown',
      parentAnalysisId: parent?.analysis_id,
      styleSpecDelta,
      targetGapId,
      targetGapType: gap?.gap_type,
      targetGapField: gap?.field,
      attemptNumber
    });
  };

  return (
    <div className="border border-[#00ff00]/20 rounded bg-black/60 font-mono">
      {/* Toggle row */}
      <button
        type="button"
        onClick={handleToggle}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#00ff00]/5 transition-colors"
      >
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-[#00ff00]/60" />
          <span className="text-xs text-[#00ff00]/70 uppercase tracking-wider">This is a Remix</span>
        </div>
        <div className={`px-3 py-1 rounded text-xs font-bold border transition-all ${
          isRemix
            ? 'bg-purple-500/20 border-purple-500/50 text-purple-400'
            : 'bg-[#00ff00]/5 border-[#00ff00]/20 text-[#00ff00]/30'
        }`}>
          {isRemix ? 'YES — REMIX MODE' : 'NO'}
        </div>
      </button>

      {isRemix && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="border-t border-[#00ff00]/10 p-4 space-y-3"
        >
          {/* Parent track selector */}
          <div>
            <label className={labelClass}>Parent Track *</label>
            <div className="relative">
              <select
                value={parentTrackId}
                onChange={e => setParentTrackId(e.target.value)}
                className={fieldClass + " cursor-pointer appearance-none pr-8"}
              >
                <option value="">— Select parent track from library —</option>
                {sessions.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.track_name} · {new Date(s.session_date).toLocaleDateString()}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-[#00ff00]/40 pointer-events-none" />
            </div>
          </div>

          {/* Gap target selector */}
          <div>
            <label className={labelClass}>Target Gap (from AGTL queue)</label>
            <div className="relative">
              <select
                value={targetGapId}
                onChange={e => setTargetGapId(e.target.value)}
                className={fieldClass + " cursor-pointer appearance-none pr-8"}
              >
                <option value="">— Select gap you are trying to close —</option>
                {gapQueue.map(g => (
                  <option key={g.id} value={g.id}>
                    [{g.severity}] {g.gap_type?.replace(/_/g, ' ')} — {g.track_name}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-[#00ff00]/40 pointer-events-none" />
            </div>
          </div>

          {/* Style spec delta */}
          <div>
            <label className={labelClass}>What changed from parent?</label>
            <input
              type="text"
              value={styleSpecDelta}
              onChange={e => setStyleSpecDelta(e.target.value)}
              placeholder="e.g. tightened kick, removed banjo, added dub delay"
              className={fieldClass}
            />
          </div>

          {/* Attempt number display */}
          {parentTrackId && (
            <div className="text-[10px] text-[#00ff00]/40 bg-[#00ff00]/5 border border-[#00ff00]/10 rounded px-3 py-2">
              Auto-detected: Remix Attempt #{attemptNumber} on this track chain
            </div>
          )}

          <button
            type="button"
            onClick={handleConfirm}
            disabled={!parentTrackId}
            className="w-full py-2 text-xs border border-purple-500/50 text-purple-400 rounded hover:bg-purple-500/20 disabled:opacity-30 transition-all"
          >
            ✓ CONFIRM REMIX CONFIG
          </button>
        </motion.div>
      )}
    </div>
  );
}