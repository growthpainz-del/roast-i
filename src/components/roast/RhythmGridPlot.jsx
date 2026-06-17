import React, { useState } from 'react';
import { motion } from 'framer-motion';

/**
 * RhythmGridPlot
 *
 * Plots each lyric line as a horizontal beat-grid row.
 * - Grey tick marks = beat slots (capacity)
 * - Coloured blocks = syllables placed left-to-right
 * - Overflow syllables bleed past the capacity line in red
 * - Dead-zone = empty slots shown as dashes
 * - The capacity boundary is a hard vertical rule
 *
 * Props:
 *   lines        — content lines from timingAudit() (non-header, non-empty)
 *   capacity     — syllable capacity per bar (from syllableCapacityPerBar)
 *   intentional  — { [idx]: bool } map from parent
 *   onToggleIntentional — (idx) => void
 */

const BLOCK_W = 14; // px per syllable block
const BLOCK_H = 14;
const GAP = 2;
const ROW_PADDING = 6; // left padding before blocks

function bandColor(band, intentional) {
  if (intentional) return { fill: '#22c55e', stroke: '#16a34a', text: '#4ade80' }; // green
  if (band === 'green') return { fill: '#22c55e', stroke: '#16a34a', text: '#4ade80' };
  if (band === 'amber') return { fill: '#eab308', stroke: '#ca8a04', text: '#facc15' };
  return { fill: '#ef4444', stroke: '#dc2626', text: '#f87171' };
}

function SyllableRow({ line, intentional, onToggleIntentional }) {
  const isIntentional = intentional[line.idx];
  const colors = bandColor(line.band, isIntentional);
  const sylCount = line.syllables;
  const cap = line.capacity;
  const maxSlots = Math.max(sylCount, cap) + 2; // extra room to show overflow clearly

  // Total SVG width
  const svgW = ROW_PADDING + maxSlots * (BLOCK_W + GAP);
  const svgH = BLOCK_H + 2;

  // Capacity line x position
  const capLineX = ROW_PADDING + cap * (BLOCK_W + GAP) - GAP / 2;

  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25 }}
      className="flex items-center gap-2 group"
    >
      {/* Line number + text label */}
      <div className="w-28 flex-shrink-0 text-right">
        <span className="font-mono text-[9px] text-[#00ff00]/30 mr-1">L{line.n}</span>
        <span
          className="font-mono text-[9px] text-[#00ff00]/50 truncate inline-block max-w-[84px] align-bottom"
          title={line.text}
        >
          {line.text.length > 14 ? line.text.slice(0, 13) + '…' : line.text}
        </span>
      </div>

      {/* SVG beat grid */}
      <div className="flex-1 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
        <svg
          width={svgW}
          height={svgH}
          className="block"
          style={{ minWidth: svgW }}
        >
          {/* Background slot ticks up to capacity */}
          {Array.from({ length: cap }).map((_, i) => {
            const x = ROW_PADDING + i * (BLOCK_W + GAP);
            return (
              <rect
                key={`slot-${i}`}
                x={x} y={1}
                width={BLOCK_W} height={BLOCK_H}
                rx={2}
                fill="rgba(0,255,0,0.04)"
                stroke="rgba(0,255,0,0.10)"
                strokeWidth={1}
              />
            );
          })}

          {/* Capacity boundary line */}
          <line
            x1={capLineX} y1={0}
            x2={capLineX} y2={svgH}
            stroke="rgba(0,255,0,0.35)"
            strokeWidth={1.5}
            strokeDasharray="3,2"
          />

          {/* Syllable blocks */}
          {Array.from({ length: sylCount }).map((_, i) => {
            const x = ROW_PADDING + i * (BLOCK_W + GAP);
            const isOverflow = i >= cap;
            const fill = isIntentional
              ? 'rgba(34,197,94,0.35)'
              : isOverflow
                ? 'rgba(239,68,68,0.75)'
                : line.band === 'green'
                  ? 'rgba(34,197,94,0.55)'
                  : line.band === 'amber'
                    ? 'rgba(234,179,8,0.55)'
                    : 'rgba(34,197,94,0.45)';
            const stroke = isOverflow && !isIntentional ? '#dc2626' : colors.stroke;

            return (
              <rect
                key={`syl-${i}`}
                x={x} y={1}
                width={BLOCK_W} height={BLOCK_H}
                rx={2}
                fill={fill}
                stroke={stroke}
                strokeWidth={isOverflow && !isIntentional ? 1.5 : 0.8}
              />
            );
          })}

          {/* Dead-zone dashes for empty slots */}
          {sylCount < cap && Array.from({ length: cap - sylCount }).map((_, i) => {
            const slotIdx = sylCount + i;
            const cx = ROW_PADDING + slotIdx * (BLOCK_W + GAP) + BLOCK_W / 2;
            const cy = svgH / 2;
            return (
              <line
                key={`dead-${i}`}
                x1={cx - 3} y1={cy}
                x2={cx + 3} y2={cy}
                stroke={line.band === 'amber' ? 'rgba(234,179,8,0.4)' : 'rgba(239,68,68,0.4)'}
                strokeWidth={1.5}
                strokeLinecap="round"
              />
            );
          })}
        </svg>
      </div>

      {/* Delta badge */}
      <div className="w-20 flex-shrink-0 flex items-center gap-1.5">
        <span
          className="font-mono text-[9px] font-bold"
          style={{ color: isIntentional ? '#4ade80' : colors.text }}
        >
          {line.delta > 0 ? '+' : ''}{line.delta}
        </span>
        <span
          className="font-mono text-[8px]"
          style={{ color: isIntentional ? 'rgba(74,222,128,0.5)' : `${colors.text}88` }}
        >
          {isIntentional ? 'INTL' : line.flag}
        </span>

        {/* Intentional toggle — always visible on hover, or when flagged */}
        {line.band !== 'green' && (
          <button
            onClick={() => onToggleIntentional(line.idx)}
            title={isIntentional ? 'Unmark intentional' : 'Mark as intentional space'}
            className="opacity-0 group-hover:opacity-100 transition-opacity ml-auto text-[8px] font-mono text-[#00ff00]/30 hover:text-[#00ff00]/70"
          >
            {isIntentional ? '✓' : '○'}
          </button>
        )}
      </div>
    </motion.div>
  );
}

export default function RhythmGridPlot({ lines, intentional, onToggleIntentional }) {
  const [hoverLegend, setHoverLegend] = useState(false);

  const contentLines = lines.filter(l => !l.isHeader && !l.isEmpty);

  if (!contentLines.length) return null;

  // Group by section for labeling
  let currentSection = null;
  const rows = [];
  lines.forEach((line) => {
    if (line.isHeader) {
      currentSection = line.section;
      rows.push({ type: 'header', section: currentSection });
      return;
    }
    if (line.isEmpty) return;
    rows.push({ type: 'line', line, section: currentSection });
  });

  return (
    <div className="space-y-1">
      {/* Legend */}
      <div
        className="flex items-center gap-3 flex-wrap pb-1 cursor-default"
        onMouseEnter={() => setHoverLegend(true)}
        onMouseLeave={() => setHoverLegend(false)}
      >
        <span className="font-mono text-[8px] text-[#00ff00]/25 uppercase tracking-widest">GRID LEGEND</span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 rounded-sm bg-green-500/50 border border-green-500/70" />
          <span className="font-mono text-[8px] text-[#00ff00]/30">locked</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 rounded-sm bg-yellow-500/50 border border-yellow-500/70" />
          <span className="font-mono text-[8px] text-[#00ff00]/30">tight/loose</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-3 rounded-sm bg-red-500/70 border border-red-500" />
          <span className="font-mono text-[8px] text-[#00ff00]/30">overflow</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="font-mono text-[8px] text-red-400/40">— — —</span>
          <span className="font-mono text-[8px] text-[#00ff00]/30">dead zone</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-px h-3 border-l border-dashed border-green-400/50" />
          <span className="font-mono text-[8px] text-[#00ff00]/30">capacity line</span>
        </span>
      </div>

      {/* Rows */}
      {rows.map((row, i) => {
        if (row.type === 'header') {
          return (
            <div key={`h-${i}`} className="font-mono text-[8px] text-[#00ff00]/30 pt-2 pb-0.5 uppercase tracking-widest pl-1">
              ── {row.section}
            </div>
          );
        }
        return (
          <SyllableRow
            key={`l-${row.line.idx}`}
            line={row.line}
            intentional={intentional}
            onToggleIntentional={onToggleIntentional}
          />
        );
      })}
    </div>
  );
}