import React, { useRef, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronUp, GitBranch } from 'lucide-react';
import { timingAudit, syllableCapacityPerBar } from '@/utils/syllableMath';

/**
 * BeatTimelineView
 *
 * Plots ALL lyric lines against a single continuous beat timeline.
 * The horizontal axis = beat slots (capacity units).
 * Each line occupies one "lane" vertically.
 * You can see across the entire song where syllables fall short or overflow.
 *
 * Key visual elements:
 *  - Vertical bar beat grid (every capacityPerBar = one bar boundary)
 *  - Per-line syllable fill bar (width proportional to syllable count vs capacity)
 *  - Overflow bleeds past the bar boundary in red
 *  - Dead-zone = gap shown as faded striped region
 *  - Divergence sparkline: delta across all lines as a mini chart above the grid
 */

const LANE_H = 18;       // px per lyric lane
const LANE_GAP = 3;      // px gap between lanes
const LABEL_W = 100;     // px for line label column
const MIN_TOTAL_W = 320; // minimum grid width in px

function bandFill(band, isOverflow, isIntentional) {
  if (isIntentional) return 'rgba(34,197,94,0.30)';
  if (isOverflow) return 'rgba(239,68,68,0.70)';
  if (band === 'green') return 'rgba(34,197,94,0.50)';
  if (band === 'amber') return 'rgba(234,179,8,0.50)';
  return 'rgba(99,102,241,0.45)'; // purple for red-band under-filled (dead zone)
}

function bandStroke(band, isOverflow, isIntentional) {
  if (isIntentional) return 'rgba(34,197,94,0.6)';
  if (isOverflow) return '#dc2626';
  if (band === 'green') return 'rgba(34,197,94,0.8)';
  if (band === 'amber') return 'rgba(234,179,8,0.8)';
  return 'rgba(99,102,241,0.6)';
}

export default function BeatTimelineView({ lyrics, bpm, densityProfile = 'standard' }) {
  const [open, setOpen] = useState(false);
  const [barsDefault, setBarsDefault] = useState(1);
  const [hoveredLine, setHoveredLine] = useState(null);
  const containerRef = useRef(null);

  const { lines, summary } = useMemo(
    () => timingAudit(lyrics || '', bpm, { barsPerLineDefault: barsDefault, densityProfile }),
    [lyrics, bpm, barsDefault, densityProfile]
  );

  const capacityPerBar = useMemo(
    () => (bpm > 0 ? syllableCapacityPerBar(bpm, densityProfile) : 8),
    [bpm, densityProfile]
  );

  const contentLines = useMemo(() => lines.filter(l => !l.isHeader && !l.isEmpty), [lines]);

  // Max syllables or capacity across all lines — sets the timeline width
  const maxSlots = useMemo(() => {
    if (!contentLines.length) return capacityPerBar * barsDefault;
    return Math.max(...contentLines.map(l => Math.max(l.syllables, l.capacity))) + capacityPerBar;
  }, [contentLines, capacityPerBar, barsDefault]);

  // How many bar boundaries to draw
  const barCount = Math.ceil(maxSlots / capacityPerBar);

  const hasData = lyrics?.trim()?.length > 0 && bpm > 0 && contentLines.length > 0;

  // Sparkline: delta values per content line
  const deltas = contentLines.map(l => l.delta);
  const maxAbsDelta = Math.max(1, ...deltas.map(Math.abs));
  const SPARK_H = 28;
  const SPARK_ZERO_Y = SPARK_H / 2;

  // Grid width: number of slots × pixels-per-slot
  // We want slot width to fill available space but min 10px
  // Use fixed 12px per slot for clarity
  const SLOT_PX = 12;
  const gridW = Math.max(MIN_TOTAL_W, maxSlots * SLOT_PX);

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#00ff00]/5 transition-colors"
      >
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-[#00ff00]/60" />
          <span className="font-mono text-xs text-[#00ff00]/80">BEAT TIMELINE</span>
          <span className="font-mono text-[9px] text-[#00ff00]/30 border border-[#00ff00]/20 rounded px-1.5 py-0.5">
            syllables · bar grid
          </span>
          {hasData && summary && (
            <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded border ${
              (summary.spillover + summary.deadZone) > 0
                ? 'text-red-400 border-red-500/30 bg-red-500/10'
                : 'text-green-400 border-green-500/30 bg-green-500/10'
            }`}>
              {summary.spillover} over · {summary.deadZone} under
            </span>
          )}
        </div>
        {open
          ? <ChevronUp className="w-3.5 h-3.5 text-[#00ff00]/40" />
          : <ChevronDown className="w-3.5 h-3.5 text-[#00ff00]/40" />}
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
            <div className="px-4 pb-4 border-t border-[#00ff00]/10 pt-3 space-y-3">

              {/* Controls */}
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[#00ff00]/50">BPM</span>
                  <span className="font-mono text-[10px] text-[#00ff00]">{bpm || '—'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[#00ff00]/50">BARS/LINE</span>
                  <select
                    value={barsDefault}
                    onChange={e => setBarsDefault(Number(e.target.value))}
                    className="bg-black border border-[#00ff00]/30 text-[#00ff00] font-mono text-[10px] rounded px-2 py-0.5 focus:outline-none"
                  >
                    <option value={1}>1 bar</option>
                    <option value={2}>2 bars</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[#00ff00]/50">CAP/BAR</span>
                  <span className="font-mono text-[10px] text-[#00ff00]">{capacityPerBar} syl</span>
                </div>
              </div>

              {!hasData && (
                <p className="font-mono text-[10px] text-yellow-400/60 bg-yellow-500/10 border border-yellow-500/20 rounded px-3 py-2">
                  Requires lyrics + BPM.
                </p>
              )}

              {hasData && (
                <div
                  ref={containerRef}
                  className="overflow-x-auto"
                  style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(0,255,0,0.15) transparent' }}
                >
                  <div style={{ minWidth: LABEL_W + gridW + 8 }}>

                    {/* ── DELTA SPARKLINE ── */}
                    <div className="flex items-end mb-1">
                      <div style={{ width: LABEL_W }} className="flex-shrink-0 pr-2 text-right">
                        <span className="font-mono text-[8px] text-[#00ff00]/25 uppercase tracking-wider">Δ drift</span>
                      </div>
                      <svg width={gridW} height={SPARK_H} className="block overflow-visible">
                        {/* Zero line */}
                        <line
                          x1={0} y1={SPARK_ZERO_Y}
                          x2={gridW} y2={SPARK_ZERO_Y}
                          stroke="rgba(0,255,0,0.12)" strokeWidth={1}
                        />
                        {/* Spark bars */}
                        {contentLines.map((line, i) => {
                          const slotX = i * (gridW / contentLines.length);
                          const slotW = Math.max(4, (gridW / contentLines.length) - 2);
                          const d = line.delta;
                          const barH = Math.abs(d) / maxAbsDelta * (SPARK_H / 2 - 3);
                          const y = d >= 0 ? SPARK_ZERO_Y - barH : SPARK_ZERO_Y;
                          const fill = d > 2 ? 'rgba(239,68,68,0.7)'
                            : d < -2 ? 'rgba(99,102,241,0.7)'
                            : d === 0 ? 'rgba(34,197,94,0.6)'
                            : 'rgba(234,179,8,0.6)';
                          return (
                            <rect
                              key={i}
                              x={slotX} y={y}
                              width={slotW} height={Math.max(1, barH)}
                              fill={fill}
                              rx={1}
                              opacity={hoveredLine !== null && hoveredLine !== i ? 0.3 : 1}
                            />
                          );
                        })}
                        {/* Delta value on hover */}
                        {hoveredLine !== null && contentLines[hoveredLine] && (
                          <text
                            x={(hoveredLine + 0.5) * (gridW / contentLines.length)}
                            y={4}
                            textAnchor="middle"
                            fill="rgba(255,255,255,0.8)"
                            fontSize={8}
                            fontFamily="monospace"
                          >
                            {contentLines[hoveredLine].delta > 0 ? '+' : ''}
                            {contentLines[hoveredLine].delta}
                          </text>
                        )}
                      </svg>
                    </div>

                    {/* ── MAIN TIMELINE GRID ── */}
                    <div className="flex">
                      {/* Label column */}
                      <div style={{ width: LABEL_W }} className="flex-shrink-0 space-y-0" style={{ marginTop: 0 }}>
                        {(() => {
                          const labelRows = [];
                          let prevSection = null;
                          lines.forEach((line, i) => {
                            if (line.isHeader) {
                              prevSection = line.section;
                              labelRows.push(
                                <div
                                  key={`lh-${i}`}
                                  className="font-mono text-[8px] text-[#00ff00]/30 uppercase tracking-wider pr-2 text-right"
                                  style={{ height: LANE_H + LANE_GAP, lineHeight: `${LANE_H + LANE_GAP}px` }}
                                >
                                  [{line.section}]
                                </div>
                              );
                              return;
                            }
                            if (line.isEmpty) return;
                            const isHovered = hoveredLine === contentLines.indexOf(line);
                            labelRows.push(
                              <div
                                key={`ll-${line.idx}`}
                                className="flex items-center justify-end pr-2 gap-1"
                                style={{ height: LANE_H + LANE_GAP }}
                              >
                                <span className="font-mono text-[8px] text-[#00ff00]/25">L{line.n}</span>
                                <span
                                  className={`font-mono text-[9px] truncate text-right transition-colors ${
                                    isHovered ? 'text-white/80' : 'text-[#00ff00]/45'
                                  }`}
                                  title={line.text}
                                  style={{ maxWidth: 72 }}
                                >
                                  {line.text.length > 12 ? line.text.slice(0, 11) + '…' : line.text}
                                </span>
                              </div>
                            );
                          });
                          return labelRows;
                        })()}
                      </div>

                      {/* SVG grid */}
                      <svg
                        width={gridW}
                        height={lines.filter(l => !l.isEmpty).length * (LANE_H + LANE_GAP)}
                        className="block overflow-visible flex-shrink-0"
                      >
                        {/* Bar boundary verticals */}
                        {Array.from({ length: barCount + 1 }).map((_, bi) => {
                          const x = bi * capacityPerBar * SLOT_PX;
                          return (
                            <g key={`bar-${bi}`}>
                              <line
                                x1={x} y1={0}
                                x2={x} y2={lines.filter(l => !l.isEmpty).length * (LANE_H + LANE_GAP)}
                                stroke={bi === 0 ? 'rgba(0,255,0,0.25)' : 'rgba(0,255,0,0.10)'}
                                strokeWidth={bi === 0 ? 1.5 : 1}
                                strokeDasharray={bi === 0 ? undefined : '3,3'}
                              />
                              {bi > 0 && (
                                <text
                                  x={x + 2} y={10}
                                  fill="rgba(0,255,0,0.20)"
                                  fontSize={7}
                                  fontFamily="monospace"
                                >
                                  B{bi}
                                </text>
                              )}
                            </g>
                          );
                        })}

                        {/* Slot tick marks along top */}
                        {Array.from({ length: maxSlots }).map((_, si) => {
                          const x = si * SLOT_PX;
                          const isBarBeat = si % capacityPerBar === 0;
                          return (
                            <line
                              key={`tick-${si}`}
                              x1={x + SLOT_PX / 2} y1={0}
                              x2={x + SLOT_PX / 2} y2={isBarBeat ? 6 : 3}
                              stroke={isBarBeat ? 'rgba(0,255,0,0.30)' : 'rgba(0,255,0,0.10)'}
                              strokeWidth={1}
                            />
                          );
                        })}

                        {/* Per-line lanes */}
                        {(() => {
                          const svgRows = [];
                          let laneY = 0;
                          let contentIdx = 0;
                          lines.forEach((line) => {
                            if (line.isHeader) {
                              // Section divider strip
                              svgRows.push(
                                <rect
                                  key={`sh-${line.idx}`}
                                  x={0} y={laneY}
                                  width={gridW} height={LANE_H + LANE_GAP}
                                  fill="rgba(0,255,0,0.03)"
                                />
                              );
                              laneY += LANE_H + LANE_GAP;
                              return;
                            }
                            if (line.isEmpty) return;

                            const ci = contentIdx;
                            contentIdx++;
                            const isHov = hoveredLine === ci;

                            // Background lane
                            svgRows.push(
                              <rect
                                key={`lane-bg-${line.idx}`}
                                x={0} y={laneY + 1}
                                width={gridW} height={LANE_H - 1}
                                fill={isHov ? 'rgba(0,255,0,0.06)' : 'rgba(0,0,0,0)'}
                                rx={2}
                                style={{ cursor: 'default' }}
                                onMouseEnter={() => setHoveredLine(ci)}
                                onMouseLeave={() => setHoveredLine(null)}
                              />
                            );

                            // Capacity zone background
                            svgRows.push(
                              <rect
                                key={`cap-bg-${line.idx}`}
                                x={0} y={laneY + 2}
                                width={line.capacity * SLOT_PX} height={LANE_H - 3}
                                fill="rgba(0,255,0,0.04)"
                                rx={2}
                              />
                            );

                            // Syllable fill bar
                            const sylW = line.syllables * SLOT_PX;
                            const capW = line.capacity * SLOT_PX;
                            const isOverflow = line.syllables > line.capacity;
                            const isIntentional = false; // parent can extend if needed

                            if (line.syllables > 0) {
                              // Draw up to capacity portion
                              const withinW = Math.min(sylW, capW);
                              svgRows.push(
                                <rect
                                  key={`syl-within-${line.idx}`}
                                  x={0} y={laneY + 3}
                                  width={withinW} height={LANE_H - 6}
                                  fill={bandFill(line.band, false, isIntentional)}
                                  stroke={bandStroke(line.band, false, isIntentional)}
                                  strokeWidth={0.8}
                                  rx={2}
                                  style={{ pointerEvents: 'none' }}
                                />
                              );
                              // Draw overflow portion (past capacity)
                              if (isOverflow) {
                                svgRows.push(
                                  <rect
                                    key={`syl-over-${line.idx}`}
                                    x={capW} y={laneY + 2}
                                    width={sylW - capW} height={LANE_H - 4}
                                    fill="rgba(239,68,68,0.75)"
                                    stroke="#dc2626"
                                    strokeWidth={1}
                                    rx={2}
                                    style={{ pointerEvents: 'none' }}
                                  />
                                );
                              }
                            }

                            // Dead zone stripe if under capacity
                            if (line.syllables < line.capacity) {
                              const stripeX = sylW;
                              const stripeW = capW - sylW;
                              const stripeColor = line.band === 'amber'
                                ? 'rgba(234,179,8,0.15)'
                                : 'rgba(239,68,68,0.12)';
                              svgRows.push(
                                <rect
                                  key={`dead-${line.idx}`}
                                  x={stripeX} y={laneY + 3}
                                  width={stripeW} height={LANE_H - 6}
                                  fill={stripeColor}
                                  rx={2}
                                  style={{ pointerEvents: 'none' }}
                                />
                              );
                              // Dash marks in dead zone
                              const dashCount = Math.floor(stripeW / (SLOT_PX));
                              for (let di = 0; di < dashCount; di++) {
                                const dx = stripeX + di * SLOT_PX + SLOT_PX / 2;
                                svgRows.push(
                                  <line
                                    key={`dash-${line.idx}-${di}`}
                                    x1={dx - 2} y1={laneY + LANE_H / 2}
                                    x2={dx + 2} y2={laneY + LANE_H / 2}
                                    stroke={line.band === 'amber' ? 'rgba(234,179,8,0.4)' : 'rgba(239,68,68,0.35)'}
                                    strokeWidth={1.5}
                                    strokeLinecap="round"
                                    style={{ pointerEvents: 'none' }}
                                  />
                                );
                              }
                            }

                            // Capacity boundary rule
                            svgRows.push(
                              <line
                                key={`capline-${line.idx}`}
                                x1={capW} y1={laneY + 1}
                                x2={capW} y2={laneY + LANE_H}
                                stroke={isHov ? 'rgba(0,255,0,0.60)' : 'rgba(0,255,0,0.22)'}
                                strokeWidth={1.5}
                                strokeDasharray="2,2"
                                style={{ pointerEvents: 'none' }}
                              />
                            );

                            // Delta label at end of bar
                            if (isHov || Math.abs(line.delta) > 2) {
                              const labelX = Math.max(sylW, capW) + 4;
                              const deltaColor = line.delta > 2 ? '#f87171'
                                : line.delta < -2 ? '#818cf8'
                                : line.delta === 0 ? '#4ade80'
                                : '#facc15';
                              svgRows.push(
                                <text
                                  key={`dlabel-${line.idx}`}
                                  x={labelX}
                                  y={laneY + LANE_H - 4}
                                  fill={deltaColor}
                                  fontSize={8}
                                  fontFamily="monospace"
                                  style={{ pointerEvents: 'none' }}
                                >
                                  {line.delta > 0 ? '+' : ''}{line.delta}
                                </text>
                              );
                            }

                            laneY += LANE_H + LANE_GAP;
                          });
                          return svgRows;
                        })()}
                      </svg>
                    </div>

                    {/* ── BAR RULER ── */}
                    <div className="flex mt-1">
                      <div style={{ width: LABEL_W }} className="flex-shrink-0" />
                      <svg width={gridW} height={12}>
                        {Array.from({ length: barCount }).map((_, bi) => {
                          const x = bi * capacityPerBar * SLOT_PX;
                          const barW = capacityPerBar * SLOT_PX;
                          return (
                            <g key={`ruler-${bi}`}>
                              <line
                                x1={x} y1={0} x2={x + barW} y2={0}
                                stroke="rgba(0,255,0,0.15)" strokeWidth={1}
                              />
                              <text
                                x={x + barW / 2} y={9}
                                textAnchor="middle"
                                fill="rgba(0,255,0,0.25)"
                                fontSize={7}
                                fontFamily="monospace"
                              >
                                {capacityPerBar} slots
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>

                    {/* ── LEGEND ── */}
                    <div className="flex items-center gap-4 flex-wrap mt-2">
                      <div className="flex items-center gap-1.5">
                        <div className="w-6 h-3 rounded-sm bg-green-500/50 border border-green-500/70" />
                        <span className="font-mono text-[8px] text-[#00ff00]/35">locked</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-6 h-3 rounded-sm bg-yellow-500/50 border border-yellow-500/70" />
                        <span className="font-mono text-[8px] text-[#00ff00]/35">±1–2 tight/loose</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-6 h-3 rounded-sm bg-red-500/70 border border-red-600" />
                        <span className="font-mono text-[8px] text-[#00ff00]/35">overflow (past bar line)</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-6 h-3 rounded-sm bg-indigo-500/40 border border-indigo-500/60" />
                        <span className="font-mono text-[8px] text-[#00ff00]/35">dead zone (under)</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-px h-3 border-l-2 border-dashed border-green-400/50" />
                        <span className="font-mono text-[8px] text-[#00ff00]/35">bar boundary</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}