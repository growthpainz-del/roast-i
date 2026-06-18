import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Ruler, ChevronDown, ChevronUp, AlertTriangle, CheckCircle2, Minus, LayoutList, Grid3x3, RefreshCw } from 'lucide-react';
import { timingAudit } from '@/utils/syllableMath';
import RhythmGridPlot from './RhythmGridPlot';

const BAND_COLORS = {
  green: { text: 'text-green-400', bg: 'bg-green-500/10', border: 'border-green-500/30', bar: 'bg-green-500' },
  amber: { text: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', bar: 'bg-yellow-500' },
  red:   { text: 'text-red-400',    bg: 'bg-red-500/10',    border: 'border-red-500/30',    bar: 'bg-red-500' },
};

const BAND_ICONS = {
  green: CheckCircle2,
  amber: Minus,
  red:   AlertTriangle,
};

function SummaryBar({ summary }) {
  if (!summary) return null;
  const { locked, amber, spillover, deadZone, total } = summary;
  const redCount = spillover + deadZone;
  return (
    <div className="flex items-center gap-3 flex-wrap">
      <span className="font-mono text-[10px] text-green-400">✓ {locked} locked</span>
      <span className="font-mono text-[10px] text-yellow-400">~ {amber} tight/loose</span>
      <span className="font-mono text-[10px] text-red-400">⚠ {redCount} flagged</span>
      <span className="font-mono text-[10px] text-[#00ff00]/30">/ {total} lines</span>
      {summary.worst_line && (
        <span className="font-mono text-[10px] text-red-400/70 ml-auto">worst: line {summary.worst_line}</span>
      )}
    </div>
  );
}

export default function TimingAuditPanel({ lyrics, bpm, feel, onLyricsChange }) {
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'
  const [barsDefault, setBarsDefault] = useState(1);
  const [densityProfile, setDensityProfile] = useState('standard');
  const [overrides, setOverrides] = useState({});
  const [intentional, setIntentional] = useState({});
  const [editingIdx, setEditingIdx] = useState(null);

  // Local working copy of lyrics — edits here drive the audit re-run
  const [localLyrics, setLocalLyrics] = useState(lyrics || '');
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);
  const prevLyricsRef = useRef(lyrics);

  // Sync in new lyrics from parent ONLY when external lyrics change (not from our own edits)
  useEffect(() => {
    if (lyrics !== prevLyricsRef.current) {
      prevLyricsRef.current = lyrics;
      setLocalLyrics(lyrics || '');
      setHasUnsavedEdits(false);
    }
  }, [lyrics]);

  const { lines, summary } = useMemo(
    () => timingAudit(localLyrics || '', bpm, { barsPerLineDefault: barsDefault, barsPerLineOverrides: overrides, densityProfile }),
    [localLyrics, bpm, barsDefault, overrides, densityProfile]
  );

  const hasLyrics = lyrics?.trim()?.length > 0;
  const hasBpm = bpm > 0;

  const toggleIntentional = (idx) => {
    setIntentional(prev => ({ ...prev, [idx]: !prev[idx] }));
  };

  const commitEdit = (line, newText) => {
    if (newText === line.text) { setEditingIdx(null); return; }
    setEditingIdx(null);
    // Rebuild localLyrics using the raw line index (line.rawIdx = position in full lyrics array)
    const lyricsLines = localLyrics.split('\n');
    lyricsLines[line.rawIdx] = newText;
    const updated = lyricsLines.join('\n');
    setLocalLyrics(updated);
    setHasUnsavedEdits(true);
  };

  const pushEditsToParent = () => {
    if (onLyricsChange) onLyricsChange(localLyrics);
    setHasUnsavedEdits(false);
  };

  const setLineOverride = (idx, val) => {
    const n = parseInt(val);
    if (!n || n < 1) {
      setOverrides(prev => { const next = { ...prev }; delete next[idx]; return next; });
    } else {
      setOverrides(prev => ({ ...prev, [idx]: n }));
    }
  };

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#00ff00]/5 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Ruler className="w-4 h-4 text-[#00ff00]/60" />
          <span className="font-mono text-xs text-[#00ff00]/80">TIMING AUDIT</span>
          <span className="font-mono text-[9px] text-[#00ff00]/30 border border-[#00ff00]/20 rounded px-1.5 py-0.5">v2</span>
          {summary && (
            <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded border ${
              summary.spillover + (summary.deadZone || 0) > 0
                ? 'text-red-400 border-red-500/30 bg-red-500/10'
                : 'text-green-400 border-green-500/30 bg-green-500/10'
            }`}>
              {summary.spillover + (summary.deadZone || 0)} flags
            </span>
          )}
          {hasUnsavedEdits && (
            <span className="font-mono text-[9px] px-1.5 py-0.5 rounded border text-yellow-400 border-yellow-500/30 bg-yellow-500/10 animate-pulse">
              edits pending
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {hasUnsavedEdits && (
            <button
              onClick={e => { e.stopPropagation(); pushEditsToParent(); }}
              className="flex items-center gap-1 px-2 py-1 rounded font-mono text-[9px] border border-yellow-500/40 text-yellow-400 bg-yellow-500/10 hover:bg-yellow-500/20 transition-all"
            >
              ↑ PUSH CHANGES
            </button>
          )}
          {open ? <ChevronUp className="w-3.5 h-3.5 text-[#00ff00]/40" /> : <ChevronDown className="w-3.5 h-3.5 text-[#00ff00]/40" />}
        </div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3 border-t border-[#00ff00]/10">

              {/* Controls row */}
              <div className="flex items-center gap-4 pt-3 flex-wrap justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[#00ff00]/50">BPM</span>
                  <span className="font-mono text-[10px] text-[#00ff00]">{hasBpm ? bpm : '—'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[#00ff00]/50">BARS/LINE</span>
                  <select
                    value={barsDefault}
                    onChange={e => setBarsDefault(Number(e.target.value))}
                    className="bg-black border border-[#00ff00]/30 text-[#00ff00] font-mono text-[10px] rounded px-2 py-0.5 focus:outline-none focus:border-[#00ff00]/60"
                  >
                    <option value={1}>1 bar</option>
                    <option value={2}>2 bars</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[#00ff00]/50">DENSITY</span>
                  <select
                    value={densityProfile}
                    onChange={e => setDensityProfile(e.target.value)}
                    className="bg-black border border-[#00ff00]/30 text-[#00ff00] font-mono text-[10px] rounded px-2 py-0.5 focus:outline-none focus:border-[#00ff00]/60"
                  >
                    <option value="ballad">ballad (~4 syl/bar)</option>
                    <option value="folk">folk (~6 syl/bar)</option>
                    <option value="standard">standard (~8 syl/bar)</option>
                    <option value="rap">rap (~12 syl/bar)</option>
                    <option value="dense">dense (~16 syl/bar)</option>
                  </select>
                </div>

                {/* View mode toggle */}
                <div className="flex items-center gap-1 bg-black border border-[#00ff00]/20 rounded p-0.5">
                  <button
                    onClick={() => setViewMode('grid')}
                    title="Beat grid plot"
                    className={`flex items-center gap-1 px-2 py-1 rounded font-mono text-[9px] transition-all ${
                      viewMode === 'grid'
                        ? 'bg-[#00ff00]/20 text-[#00ff00] border border-[#00ff00]/40'
                        : 'text-[#00ff00]/40 hover:text-[#00ff00]/70'
                    }`}
                  >
                    <Grid3x3 className="w-3 h-3" /> GRID
                  </button>
                  <button
                    onClick={() => setViewMode('table')}
                    title="Text audit table"
                    className={`flex items-center gap-1 px-2 py-1 rounded font-mono text-[9px] transition-all ${
                      viewMode === 'table'
                        ? 'bg-[#00ff00]/20 text-[#00ff00] border border-[#00ff00]/40'
                        : 'text-[#00ff00]/40 hover:text-[#00ff00]/70'
                    }`}
                  >
                    <LayoutList className="w-3 h-3" /> TABLE
                  </button>
                </div>
              </div>

              {/* Prerequisite warnings */}
              {!hasLyrics && (
                <p className="font-mono text-[10px] text-yellow-400/70 bg-yellow-500/10 border border-yellow-500/20 rounded px-3 py-2">
                  No lyrics available — run analysis with lyrics loaded to enable timing audit.
                </p>
              )}
              {hasLyrics && !hasBpm && (
                <p className="font-mono text-[10px] text-yellow-400/70 bg-yellow-500/10 border border-yellow-500/20 rounded px-3 py-2">
                  No BPM declared — set BPM in Declared Intent to activate grid math.
                </p>
              )}

              {/* Summary bar */}
              {hasLyrics && hasBpm && summary && (
                <div className="bg-black/40 border border-[#00ff00]/10 rounded px-3 py-2">
                  <SummaryBar summary={summary} />
                </div>
              )}

              {/* Grid plot view */}
              {hasLyrics && hasBpm && viewMode === 'grid' && lines.length > 0 && (
                <div className="max-h-[480px] overflow-y-auto overflow-x-hidden pr-1"
                  style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(0,255,0,0.1) transparent' }}
                >
                  <RhythmGridPlot
                    lines={lines}
                    intentional={intentional}
                    onToggleIntentional={toggleIntentional}
                  />
                </div>
              )}

              {/* Per-line audit table */}
              {hasLyrics && hasBpm && viewMode === 'table' && lines.length > 0 && (
                <div className="space-y-1 max-h-96 overflow-y-auto pr-1"
                  style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(0,255,0,0.1) transparent' }}
                >
                  {lines.map((line, i) => {
                    if (line.isHeader) {
                      return (
                        <div key={i} className="font-mono text-[9px] text-[#00ff00]/40 pt-2 pb-0.5 uppercase tracking-wider">
                          [{line.section}]
                        </div>
                      );
                    }
                    if (line.isEmpty) return <div key={i} className="h-1" />;

                    const isMarkedIntentional = intentional[line.idx];
                    const effectiveBand = isMarkedIntentional ? 'green' : line.band;
                    const colors = BAND_COLORS[effectiveBand];
                    const Icon = BAND_ICONS[effectiveBand];

                    return (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.015 }}
                        className={`rounded border px-3 py-2 ${colors.bg} ${colors.border} ${
                          isMarkedIntentional ? 'opacity-50' : ''
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <Icon className={`w-3 h-3 mt-0.5 flex-shrink-0 ${colors.text}`} />
                          <div className="flex-1 min-w-0">
                            {/* Line text — click to edit */}
                            <div className="mb-1 flex items-start gap-1.5">
                              <span className="font-mono text-[9px] text-[#00ff00]/30 mt-0.5 flex-shrink-0">L{line.n}.</span>
                              {editingIdx === line.idx ? (
                                <input
                                  autoFocus
                                  defaultValue={line.text}
                                  onBlur={e => commitEdit(line, e.target.value)}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') commitEdit(line, e.target.value);
                                    if (e.key === 'Escape') setEditingIdx(null);
                                  }}
                                  className="flex-1 font-mono text-[10px] bg-black/60 border border-yellow-400/50 text-yellow-300 rounded px-1.5 py-0.5 focus:outline-none focus:border-yellow-400"
                                />
                              ) : (
                               <p
                                 onClick={() => setEditingIdx(line.idx)}
                                 title="Click to edit"
                                 className={`flex-1 font-mono text-[10px] leading-relaxed cursor-text hover:underline decoration-dotted underline-offset-2 ${
                                   line.band === 'red' && !isMarkedIntentional ? 'text-red-300' : 'text-[#00ff00]/70'
                                 }`}
                               >
                                 {line.text}
                               </p>
                              )}
                            </div>

                            {/* Grid stats row */}
                            <div className="flex items-center gap-3 flex-wrap">
                              <span className="font-mono text-[9px] text-[#00ff00]/40">
                                {line.syllables} syl / {line.capacity} slots
                              </span>
                              <span className={`font-mono text-[9px] font-bold ${colors.text}`}>
                                {line.delta > 0 ? '+' : ''}{line.delta} → {isMarkedIntentional ? 'INTENTIONAL' : line.flag}
                              </span>
                              {/* Per-line bars override */}
                              <div className="flex items-center gap-1 ml-auto">
                                <span className="font-mono text-[9px] text-[#00ff00]/25">bars:</span>
                                <select
                                  value={overrides[line.idx] ?? barsDefault}
                                  onChange={e => setLineOverride(line.idx, e.target.value)}
                                  className="bg-black border border-[#00ff00]/20 text-[#00ff00]/60 font-mono text-[9px] rounded px-1 focus:outline-none"
                                >
                                  <option value={1}>1</option>
                                  <option value={2}>2</option>
                                  <option value={3}>3</option>
                                  <option value={4}>4</option>
                                </select>
                              </div>
                            </div>

                            {/* Prescription — only for red, non-intentional */}
                            {line.band === 'red' && !isMarkedIntentional && (
                              <p className="font-mono text-[9px] text-red-400/70 mt-1 leading-relaxed">
                                → {line.prescription}
                              </p>
                            )}

                            {/* Intentional toggle — only for flagged lines */}
                            {line.band !== 'green' && (
                              <button
                                onClick={() => toggleIntentional(line.idx)}
                                className={`mt-1 font-mono text-[9px] transition-colors ${
                                  isMarkedIntentional
                                    ? 'text-green-400/60 hover:text-red-400/60'
                                    : 'text-[#00ff00]/20 hover:text-[#00ff00]/60'
                                }`}
                              >
                                {isMarkedIntentional ? '✓ marked intentional — click to unmark' : '+ mark as intentional space'}
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {/* Draft mode notice */}
              {hasLyrics && hasBpm && viewMode === 'table' && (
                <p className="font-mono text-[9px] text-[#00ff00]/20 pt-1">
                  DRAFT MODE — grid math only, no audio. Results relative to bars-per-line mapping above.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}