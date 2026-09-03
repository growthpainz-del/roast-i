import React from 'react';
import { Droppable, Draggable } from '@hello-pangea/dnd';
import { Anchor, GripVertical } from 'lucide-react';

// Lyric lines column — the full written song (EVERY line, pinned + unpinned)
// listed beside the Vocal DAWgI timeline. Solves the "can't see the tail
// lyrics" problem: the graph lane deduplicates ticks at full zoom and the
// Active Anchor guide only lists PINNED lines, so unpinned lines had no
// readable home. Two drag gestures (see VocalDawgiGraph's DragDropContext):
//   · drag a row onto the timeline lane → pin that line at the dropped time
//   · drag a row onto another row → reorder within the SAME section
//     (cross-section drops refuse and spring back — sections never reorder)
// Tap a row to LOCK it: the line is anchored at the playhead instantly —
// the artist's ear ruling, persisted verbatim like a graph tap. No APPLY step.

const CONF_COLOR = {
  anchored: '#22d3ee',
  interpolated: '#60a5fa',
  extrapolated: '#fbbf24',
  estimated: 'rgba(255,255,255,0.35)',
};

function fmt(sec) {
  if (sec == null || !isFinite(sec)) return '';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function LyricRow({ l, anchorTime, isPlacing, onLockLine }) {
  const color = CONF_COLOR[l.confidence_status] || CONF_COLOR.estimated;
  return (
    <Draggable draggableId={`lyric-${l.line_index}`} index={l.line_index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={() => onLockLine(l.line_index)}
          title={`#${l.line_index} · ${l.confidence_status} — tap to LOCK at the playhead · drag onto the timeline to pin at a time · drag onto another row to reorder`}
          className="flex items-start gap-1.5 px-2 py-1 rounded cursor-grab active:cursor-grabbing"
          style={{
            ...provided.draggableProps.style,
            background: snapshot.isDragging ? 'rgba(34,211,238,0.15)' : (isPlacing ? 'rgba(34,211,238,0.08)' : 'transparent'),
            borderLeft: `2px solid ${color}`,
          }}
        >
          <span className="font-mono text-[8px] shrink-0 mt-0.5" style={{ color }}>#{l.line_index}</span>
          <span className="font-mono text-[9px] text-white/70 flex-1 min-w-0 break-words leading-snug">{l.text}</span>
          {anchorTime != null && (
            <span className="font-mono text-[8px] text-cyan-300/90 shrink-0 mt-0.5 flex items-center gap-0.5">
              <Anchor className="w-2 h-2" />{fmt(anchorTime)}
            </span>
          )}
        </div>
      )}
    </Draggable>
  );
}

export default function LyricLinesColumn({ lines, anchorTimes, placing, onLockLine }) {
  if (!Array.isArray(lines) || lines.length === 0) return null;
  return (
    <div className="h-full flex flex-col max-h-[320px] md:max-h-none bg-[#0b0e14]">
      <div className="flex items-center gap-1.5 px-2 py-1.5 border-b border-white/5 shrink-0">
        <GripVertical className="w-3 h-3 text-white/30 shrink-0" />
        <span className="font-mono text-[9px] text-white/60 uppercase tracking-wider">Lyric lines</span>
        <span className="ml-auto font-mono text-[8px] text-white/30">{lines.length}</span>
      </div>
      <p className="px-2 py-1 font-mono text-[8px] text-white/35 leading-snug border-b border-white/5 shrink-0">
        tap a line to LOCK it at the playhead · drag onto the timeline to pin at a time · drag rows to reorder (same section)
      </p>
      <Droppable droppableId="lyric-column" type="LYRIC">
        {(provided) => (
          <div ref={provided.innerRef} {...provided.droppableProps} className="flex-1 overflow-y-auto py-1 min-h-0">
            {lines.map((l, i) => (
              <React.Fragment key={l.line_id ?? l.line_index}>
                {(i === 0 || l.section_key !== lines[i - 1].section_key) && (
                  <div className="px-2 pt-1.5 pb-0.5 font-mono text-[8px] text-indigo-300/60 uppercase tracking-wider truncate">
                    {l.section ? l.section.split(/\s[-–]\s|,/)[0] : '(no section)'}
                  </div>
                )}
                <LyricRow
                  l={l}
                  anchorTime={anchorTimes?.get(l.line_index)}
                  isPlacing={placing === l.line_index}
                  onLockLine={onLockLine}
                />
              </React.Fragment>
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </div>
  );
}