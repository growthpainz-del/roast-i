import React from 'react';
import { Check, Undo2, Play, Pause, RotateCcw, Plus, RefreshCw, ArrowUpDown } from 'lucide-react';
import SectionPinControls from '@/components/trainer/SectionPinControls';

// APPLY / UNDO action bar for the Vocal DAWgI graph. Pure presentational
// extraction — every handler and status flag is passed in from VocalDawgiGraph
// so no persistence logic lives here.

function fmt(sec) {
  if (sec == null || !isFinite(sec)) return '--';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export default function DawgiActionBar({
  placing,
  applyAnchor,
  canUndo,
  undoAnchor,
  placingSection,
  sectionGroups,
  boundaryBySection,
  playheadSec,
  timelineDuration,
  setSectionEdge,
  unpinSection,
  setPlacingSection,
  secStatus,
  candidates,
  selCand,
  setSelCand,
  loadCandidate,
  saveCandidate,
  anchorCount,
  candStatus,
  handleInsertAtPlayhead,
  canInsert,
  insertStatus,
  handleSyncLyrics,
  dirtyCount,
  lyricSyncStatus,
  handleRefreshOrder,
  canRefreshOrder,
  refreshStatus,
  onPlayPause,
  isPlaying,
  onRestart,
  playhead,
}) {
  return (
    <div className="flex items-center gap-2 flex-wrap px-3 py-2 border-t border-white/5 bg-black/30">
      <button
        onClick={applyAnchor}
        disabled={placing == null}
        className={`flex items-center gap-1.5 font-mono text-[11px] font-bold px-4 py-2 rounded-md transition ${placing != null ? 'bg-emerald-500 text-black hover:bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.6)]' : 'bg-white/5 text-white/30 cursor-not-allowed'}`}
      >
        <Check className="w-4 h-4" /> APPLY
      </button>
      <button
        onClick={undoAnchor}
        disabled={!canUndo}
        className={`flex items-center gap-1.5 font-mono text-[10px] px-3 py-2 rounded-md border ${canUndo ? 'border-white/20 text-white/70 hover:bg-white/5' : 'border-white/10 text-white/25 cursor-not-allowed'}`}
      >
        <Undo2 className="w-3.5 h-3.5" /> UNDO
      </button>

      {/* Section-window pinning — active when a section band is selected in
          the section lane. START/END can be TYPED (m:ss or raw seconds,
          empty clears the edge) or grabbed at the playhead via the crosshair.
          Overlaps warn, never block. */}
      {placingSection != null && (() => {
        const g = sectionGroups.find(x => x.key === placingSection);
        if (!g) return null;
        return (
          <SectionPinControls
            sectionKey={placingSection}
            label={g.label}
            boundary={boundaryBySection.get(placingSection) || null}
            estStart={g.start}
            estEnd={g.end}
            playheadSec={playheadSec}
            maxSec={timelineDuration}
            onCommitEdge={(field, sec, typed) => setSectionEdge(placingSection, field, sec, typed)}
            onUnpin={() => { unpinSection(placingSection); setPlacingSection(null); }}
            status={secStatus}
          />
        );
      })()}

      {/* Candidate anchors picker — swap which render's timing feeds the roast.
          delivery_anchors (the active set the roast reads) is the only thing the
          pipeline consumes; candidate_anchors is the side store of per-render
          snapshots. Load = copy a candidate into the active slot. Save current =
          snapshot the active anchors as a new candidate tagged to this render. */}
      <div className="flex items-center gap-1 ml-1 pl-2 border-l border-white/10">
        <select
          value={selCand}
          onChange={(e) => setSelCand(Number(e.target.value))}
          disabled={!candidates.length}
          className="font-mono text-[9px] bg-[#0b0e14] border border-white/15 rounded px-1.5 py-1 text-white/70 max-w-[140px]"
          title="Saved per-render anchor sets"
        >
          {!candidates.length && <option value={0}>no candidates</option>}
          {candidates.map((c, i) => {
            const tag = c.label || (c.suno_link ? c.suno_link.split('/').pop().slice(0, 12) : `Candidate ${i + 1}`);
            return <option key={i} value={i}>{tag} · {c.anchors?.length || 0}⚓</option>;
          })}
        </select>
        <button
          onClick={() => loadCandidate(selCand)}
          disabled={!candidates.length || selCand >= candidates.length}
          className="font-mono text-[9px] px-2 py-1 rounded border border-white/15 text-white/70 hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed"
          title="Load the selected candidate's anchors into the active slot"
        >
          LOAD
        </button>
        <button
          onClick={saveCandidate}
          disabled={!anchorCount}
          className="font-mono text-[9px] px-2 py-1 rounded border border-white/15 text-white/70 hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed"
          title="Save the current anchors as a new render candidate"
        >
          SAVE AS
        </button>
        {candStatus && (
          <span className={`font-mono text-[9px] ${candStatus === 'saving' ? 'text-white/40' : candStatus === 'saved' ? 'text-emerald-400' : candStatus === 'loaded' ? 'text-cyan-400' : 'text-red-400'}`}>
            {candStatus === 'saving' ? '…' : candStatus === 'saved' ? 'saved ✓' : candStatus === 'loaded' ? 'loaded ✓' : 'failed'}
          </span>
        )}

        <button
          onClick={handleInsertAtPlayhead}
          disabled={!canInsert || insertStatus === 'saving'}
          className="font-mono text-[9px] px-2 py-1 rounded border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/10 flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed"
          title="Insert a new lyric line at the playhead position (mints a stable line_id)"
        >
          <Plus className="w-2.5 h-2.5" /> INSERT
        </button>
        {insertStatus && (
          <span className={`font-mono text-[9px] ${insertStatus === 'saving' ? 'text-white/40' : insertStatus === 'saved' ? 'text-emerald-400' : insertStatus === 'repaired' ? 'text-cyan-400' : 'text-red-400'}`}>
            {insertStatus === 'saving' ? '…' : insertStatus === 'saved' ? 'inserted ✓' : insertStatus === 'repaired' ? 'repaired ✓' : 'failed'}
          </span>
        )}
        <button
          onClick={handleSyncLyrics}
          disabled={dirtyCount === 0 || lyricSyncStatus === 'saving'}
          className="font-mono text-[9px] px-2 py-1 rounded border flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed"
          style={{
            borderColor: dirtyCount > 0 ? 'rgba(251,191,36,0.5)' : 'rgba(255,255,255,0.15)',
            color: dirtyCount > 0 ? '#fbbf24' : 'rgba(255,255,255,0.7)',
            background: dirtyCount > 0 ? 'rgba(251,191,36,0.08)' : 'transparent',
          }}
          title={dirtyCount > 0 ? 'Sync pending lyric edits back to the intent lyrics' : 'No pending lyric edits'}
        >
          <RefreshCw className={'w-2.5 h-2.5' + (lyricSyncStatus === 'saving' ? ' animate-spin' : '')} />
          SYNC LYRICS{dirtyCount > 0 ? ' (' + dirtyCount + ')' : ''}
        </button>
        {lyricSyncStatus && (
          <span className={`font-mono text-[9px] ${lyricSyncStatus === 'saving' ? 'text-white/40' : lyricSyncStatus === 'saved' ? 'text-emerald-400' : 'text-red-400'}`}>
            {lyricSyncStatus === 'saving' ? '…' : lyricSyncStatus === 'saved' ? 'synced ✓' : 'sync failed'}
          </span>
        )}

        <button
          onClick={handleRefreshOrder}
          disabled={!canRefreshOrder || refreshStatus === 'saving'}
          className="font-mono text-[9px] px-2 py-1 rounded border border-violet-500/40 text-violet-300 hover:bg-violet-500/10 flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed"
          title="Re-sort anchored lines chronologically within each section. Unanchored lines stay in place; sections never reorder."
        >
          <ArrowUpDown className="w-2.5 h-2.5" /> REFRESH ORDER
        </button>
        {refreshStatus && (
          <span className={`font-mono text-[9px] ${refreshStatus === 'saving' ? 'text-white/40' : refreshStatus === 'refreshed' ? 'text-emerald-400' : refreshStatus === 'nochange' ? 'text-white/40' : refreshStatus === 'cross_section' ? 'text-amber-400' : 'text-red-400'}`}>
            {refreshStatus === 'saving' ? '…' : refreshStatus === 'refreshed' ? 'reordered ✓' : refreshStatus === 'nochange' ? 'already in order' : refreshStatus === 'cross_section' ? 'same section only' : 'failed'}
          </span>
        )}
      </div>

      {/* Player console — play/pause + restart, right beside APPLY.
          Lets the artist stop/loop the song while pinning lyric anchors
          without reaching up to the full AudioPlayer bar. */}
      {onPlayPause && (
        <div className="flex items-center gap-1 ml-1 pl-2 border-l border-white/10">
          <button
            onClick={onPlayPause}
            className="flex items-center justify-center w-9 h-9 rounded-md bg-[#d4ff00] text-black hover:bg-[#bfe000] transition"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 translate-x-0.5" />}
          </button>
          <button
            onClick={onRestart}
            className="flex items-center justify-center w-9 h-9 rounded-md border border-white/20 text-white/70 hover:bg-white/5 transition"
            title="Restart from beginning"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <span className="font-mono text-[9px] text-white/40 ml-1">{fmt(playhead)}</span>
        </div>
      )}

      {placing != null ? (
        <span className="font-mono text-[9px] text-cyan-400 ml-auto">active: line {placing} · anchor at playhead</span>
      ) : (
        <span className="font-mono text-[9px] text-white/40 ml-auto">click a lyric line, scrub to where you hear it, then APPLY</span>
      )}
    </div>
  );
}