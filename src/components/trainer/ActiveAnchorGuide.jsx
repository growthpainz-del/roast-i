import React, { useMemo } from 'react';
import { MapPin, Clock, AlertTriangle } from 'lucide-react';

// Small visual guide showing the ACTIVE delivery anchors — the exact set that
// will feed the roast's delivery_prediction when the user commits. Rendered in
// the Vocal DAWgI settings (below the CandidateAnchorPicker) so the artist can
// confirm what's locked before committing to the roast. Read-only: this is a
// preview, not an editor (the graph is where anchors are pinned/removed).
function fmt(sec) {
  if (sec == null || Number.isNaN(sec)) return '--:--';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

// Resolve the text for a given line index, in trust order:
//   1. prediction.lines[idx].text (the delivery prediction — same split as the graph)
//   2. timed_lyrics[line_index].text (artist-authored .lrc/.srt import)
//   3. raw lyrics string split by newline (the source the prediction is built from)
// prediction is null until audio loads + the graph runs, so without the raw-lyrics
// fallback the guide would show "(no lyric text yet)" for every pinned line even
// though the intent carries lyrics — which is what users saw on the DAWgI page.
function buildLineLookup(prediction, lyrics, timedLyrics) {
  const byIdx = {};
  if (Array.isArray(prediction?.lines)) {
    prediction.lines.forEach((l, i) => { if (l?.text) byIdx[i] = l.text; });
  }
  if (Array.isArray(timedLyrics)) {
    timedLyrics.forEach(t => {
      const i = Number(t.line_index);
      if (!Number.isNaN(i) && t.text && byIdx[i] == null) byIdx[i] = t.text;
    });
  }
  if (typeof lyrics === 'string' && lyrics.trim()) {
    lyrics.split(/\r?\n/).forEach((text, i) => {
      if (text && byIdx[i] == null) byIdx[i] = text;
    });
  }
  return byIdx;
}

export default function ActiveAnchorGuide({ anchors, prediction, lyrics, timedLyrics }) {
  const { rows, outOfOrder } = useMemo(() => {
    const list = Array.isArray(anchors) ? anchors : [];
    const byIdx = buildLineLookup(prediction, lyrics, timedLyrics);
    const sorted = list
      .map(a => {
        const idx = Number(a.line_index);
        return {
          idx,
          time: a.anchored_start_sec,
          text: byIdx[idx] || '',
        };
      })
      .sort((a, b) => a.idx - b.idx);
    // Detect anchors whose pinned time breaks monotonic order vs the prior
    // pinned line — the "line N shows up way early" root cause. Each entry
    // names the offending line + its time + the prior line's time so the
    // artist knows exactly which pins to re-tap. Surfaced, not auto-fixed:
    // only the artist's ears know the real onset (artist-sovereign).
    const bad = [];
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].time < sorted[i - 1].time) {
        bad.push({
          idx: sorted[i].idx,
          time: sorted[i].time,
          prevIdx: sorted[i - 1].idx,
          prevTime: sorted[i - 1].time,
        });
      }
    }
    return { rows: sorted, outOfOrder: bad };
  }, [anchors, prediction, lyrics, timedLyrics]);

  const hasAnchors = rows.length > 0;

  return (
    <div className="mx-4 mt-2 px-3 py-2.5 bg-[#0b0e14] border border-[#d4ff00]/20 rounded">
      <div className="flex items-center gap-1.5 mb-2">
        <MapPin className="w-3.5 h-3.5 text-[#d4ff00]" />
        <span className="text-[#d4ff00] font-mono font-bold text-[10px] tracking-wider">ACTIVE ANCHORS · WHAT FEEDS THE ROAST</span>
        <span className="ml-auto text-white/40 font-mono text-[10px]">{rows.length} pinned</span>
      </div>

      {hasAnchors && outOfOrder.length > 0 && (
        <div className="mb-2 px-2 py-1.5 bg-red-500/10 border border-red-500/30 rounded">
          <div className="flex items-center gap-1.5 text-red-400 font-mono text-[10px] font-bold mb-1">
            <AlertTriangle className="w-3 h-3 shrink-0" />
            {outOfOrder.length} OUT-OF-ORDER PIN{outOfOrder.length > 1 ? 'S' : ''} — RE-PIN TO FIX
          </div>
          <ul className="space-y-0.5 max-h-28 overflow-y-auto pr-1">
            {outOfOrder.map(b => (
              <li key={b.idx} className="font-mono text-[10px] text-red-300/90">
                L{b.idx} @ {fmt(b.time)} earlier than L{b.prevIdx} @ {fmt(b.prevTime)}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!hasAnchors ? (
        <p className="font-mono text-[11px] text-white/45 leading-relaxed">
          No anchors pinned — bar-math estimates will feed the roast. Pin lines in the graph below to upgrade them to artist-anchored timing.
        </p>
      ) : (
        <ul className="space-y-1 max-h-44 overflow-y-auto pr-1">
          {rows.map(r => (
            <li key={r.idx} className="flex items-center gap-2 font-mono text-[11px]">
              <span className="text-[#d4ff00]/70 w-10 shrink-0">L{r.idx}</span>
              <Clock className="w-3 h-3 text-white/30 shrink-0" />
              <span className="text-white/80 w-14 shrink-0">{fmt(r.time)}</span>
              <span className="text-white/45 truncate">{r.text || '(no lyric text yet)'}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}