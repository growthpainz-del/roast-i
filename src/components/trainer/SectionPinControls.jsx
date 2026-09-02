import React, { useState } from 'react';
import { Crosshair } from 'lucide-react';

// Parse a typed time into seconds. Accepts "1:23.4" (m:ss.d), "83.4" (raw
// seconds), "1:02:03" (h:m:s). Returns null when unparseable — the caller
// decides whether null means "reject" (garbage typed) or "clear" (empty).
export function parseTimeInput(str) {
  const s = String(str ?? '').trim();
  if (!s) return null;
  const parts = s.split(':');
  if (parts.length > 3) return null;
  let sec = 0;
  for (const p of parts) {
    if (!/^\d*\.?\d*$/.test(p) || p === '' || p === '.') return null;
    sec = sec * 60 + parseFloat(p);
  }
  return Number.isFinite(sec) ? sec : null;
}

function fmt(sec) {
  if (sec == null || !isFinite(sec)) return '';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// One typed-time field (START or END) for the selected section window.
// Shows the pinned value; the estimate shows as the placeholder. Commits on
// Enter/blur: a parseable time pins that edge, an EMPTY field clears it,
// garbage flashes red and reverts. The crosshair grabs the current playhead —
// the original tap-to-pin gesture, kept intact.
function EdgeInput({ label, valueSec, estSec, playheadSec, maxSec, onCommit, onGrabPlayhead }) {
  const [draft, setDraft] = useState(null); // null = not typing — show pinned value
  const [bad, setBad] = useState(false);
  const commit = () => {
    if (draft == null) return;
    const trimmed = draft.trim();
    setDraft(null);
    if (trimmed === '') { onCommit(null); return; } // empty = clear this edge
    const sec = parseTimeInput(trimmed);
    if (sec == null || sec < 0 || sec > maxSec + 0.05) {
      setBad(true);
      setTimeout(() => setBad(false), 1200);
      return;
    }
    onCommit(Math.round(sec * 100) / 100);
  };
  return (
    <span className="flex items-center gap-0.5">
      <span className="font-mono text-[8px] text-white/40">{label}</span>
      <input
        data-edge={label.toLowerCase()}
        value={draft ?? (valueSec != null ? fmt(valueSec) : '')}
        placeholder={estSec != null ? `~${fmt(estSec)}` : 'm:ss'}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          else if (e.key === 'Escape') setDraft(null);
        }}
        onBlur={commit}
        className={`font-mono text-[9px] w-[52px] px-1 py-0.5 rounded border bg-[#0b0e14] outline-none text-cyan-200 placeholder-white/25 focus:border-cyan-400/60 ${bad ? 'border-red-500/70 text-red-300' : 'border-cyan-500/30'}`}
        title={`Type a time — m:ss.d or raw seconds (max ${fmt(maxSec)}). Empty clears this edge.`}
      />
      <button
        onClick={onGrabPlayhead}
        className="flex items-center justify-center w-5 h-5 rounded border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/10"
        title={`Set ${label.toLowerCase()} at the playhead (${fmt(playheadSec)})`}
      >
        <Crosshair className="w-2.5 h-2.5" />
      </button>
    </span>
  );
}

// Section-window pin controls for the section selected in the lane: typed
// START/END times, a playhead grab per edge, and UNPIN. Persists through the
// parent's serialized write queue via onCommitEdge(field, sec, typed).
export default function SectionPinControls({ sectionKey, label, boundary, estStart, estEnd, playheadSec, maxSec, onCommitEdge, onUnpin, status }) {
  const shown = label || sectionKey;
  return (
    <div className="flex items-center gap-1 ml-1 pl-2 border-l border-white/10">
      <span className="font-mono text-[9px] text-cyan-300 truncate max-w-[110px]" title={sectionKey}>§{shown}</span>
      <EdgeInput
        label="START" valueSec={boundary?.start_sec ?? null} estSec={estStart} playheadSec={playheadSec} maxSec={maxSec}
        onCommit={(sec) => onCommitEdge('start_sec', sec, true)}
        onGrabPlayhead={() => onCommitEdge('start_sec', playheadSec, false)}
      />
      <EdgeInput
        label="END" valueSec={boundary?.end_sec ?? null} estSec={estEnd} playheadSec={playheadSec} maxSec={maxSec}
        onCommit={(sec) => onCommitEdge('end_sec', sec, true)}
        onGrabPlayhead={() => onCommitEdge('end_sec', playheadSec, false)}
      />
      <button
        onClick={onUnpin}
        disabled={!boundary}
        className="font-mono text-[9px] px-2 py-1 rounded border border-white/15 text-white/60 hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed"
        title="Remove this section's pinned window (back to estimates)"
      >
        UNPIN
      </button>
      {status && (
        <span className={`font-mono text-[9px] ${status === 'saving' ? 'text-white/40' : status === 'saved' ? 'text-emerald-400' : 'text-red-400'}`}>
          {status === 'saving' ? '…' : status === 'saved' ? 'pinned ✓' : 'failed'}
        </span>
      )}
    </div>
  );
}