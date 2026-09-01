import React from 'react';
import { AlertTriangle, Wrench, X } from 'lucide-react';

// Visible, actionable refusal for the line_ids/lyrics length-mismatch case.
// Stage 3 insert-at-playhead REFUSES when line_ids and parseLines(lyrics) have
// desynced — a mismatch is evidence a prior write went wrong upstream, and
// minting fresh ids against the broken array would paper over that instead of
// fixing it. This banner is the difference between a safety rail and a wall
// you walk into mid-session: it names the problem, explains the tradeoff, and
// hands the artist a one-click repair (re-mint line_ids from the current
// lyrics + re-key pinned anchors by ordinal) rather than a silent no-op.
//
// Surfaced automatically on load when the mismatch is detected (the same
// signal reconcileLineIds warns about), and re-surfaced if the artist hits
// INSERT while the mismatch persists.
export default function LineIdsIntegrityBanner({ expected, actual, onRepair, onDismiss }) {
  return (
    <div className="mx-4 mt-2 px-3 py-2.5 bg-red-500/10 border border-red-500/40 rounded">
      <div className="flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <div className="font-mono text-[11px] font-bold text-red-300 mb-1 tracking-wide">
            LINE_IDS DESYNCED — INSERT PAUSED
          </div>
          <p className="font-mono text-[10px] text-red-200/80 leading-relaxed">
            line_ids has <span className="text-red-300 font-bold">{actual}</span> entries but the lyrics parse to <span className="text-red-300 font-bold">{expected}</span> lines. A prior write lost sync — inserting now would mint ids against a broken array and hide the upstream corruption instead of fixing it.
          </p>
          <p className="font-mono text-[10px] text-amber-300/80 mt-1 leading-relaxed">
            Next step: <span className="text-amber-200">Repair</span> re-mints line_ids from the current lyrics and re-keys your pinned anchors by ordinal. Verify your anchors afterward — their identities change.
          </p>
          <div className="flex items-center gap-2 mt-2">
            <button
              onClick={onRepair}
              className="flex items-center gap-1 font-mono text-[10px] font-bold px-2.5 py-1 rounded border border-red-400/50 text-red-200 hover:bg-red-500/15 transition"
            >
              <Wrench className="w-3 h-3" /> REPAIR LINE_IDS
            </button>
            {onDismiss && (
              <button
                onClick={onDismiss}
                className="flex items-center gap-1 font-mono text-[10px] px-2 py-1 rounded text-white/40 hover:text-white/70 transition"
              >
                <X className="w-3 h-3" /> dismiss
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}