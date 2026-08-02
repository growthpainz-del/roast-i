// Caption generation from a delivery prediction.
//
// Mirrors the lock-map range_status gate: consumers must skip lines still
// flagged 'estimated' (bar-math extrapolation — could be seconds off) just
// as the collision layer refuses to act on range_status:'estimate'. Only
// 'anchored' and 'interpolated' lines ship to SRT/VTT by default.
//
// Line end = next line's predicted_start_sec, capped at maxLineDurationSec so
// a caption doesn't hang on screen through a long instrumental gap. The last
// line ends at start + maxLineDurationSec.

const DEFAULT_MAX_LINE_DURATION_SEC = 8;

export function usableForCaptions(status) {
  return status === 'anchored' || status === 'interpolated';
}

// Build caption cues from a delivery prediction.
//   prediction             — result of buildDeliveryPrediction (.lines with
//                           predicted_start_sec, predicted_end_sec, text,
//                           confidence_status)
//   options.maxLineDurationSec — cap so a line doesn't hang through a gap
//   options.includeEstimated    — if true, estimated lines are included but
//                                 flagged usable:false. Default false (skip).
export function buildCaptions(prediction, options = {}) {
  if (!prediction || !Array.isArray(prediction.lines) || prediction.lines.length === 0) {
    return { cues: [], skipped: 0, total: 0 };
  }
  const maxDur = options.maxLineDurationSec ?? DEFAULT_MAX_LINE_DURATION_SEC;
  const includeEstimated = !!options.includeEstimated;
  const lines = [...prediction.lines].sort(
    (a, b) => (a.predicted_start_sec ?? 0) - (b.predicted_start_sec ?? 0)
  );
  const total = lines.length;

  const cues = [];
  let skipped = 0;
  const dropped = []; // lines excluded with reason — surfaced so a missing line
                      // is reported, not silently gone (e.g. an estimated line
                      // skipped because the next line is anchored but this one
                      // isn't, or a line with no finite predicted onset).
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const status = l.confidence_status || 'estimated';
    const usable = usableForCaptions(status);
    if (!usable && !includeEstimated) {
      skipped++;
      dropped.push({ line_index: l.line_index, text: l.text, reason: 'estimated_excluded' });
      continue;
    }
    const start = l.predicted_start_sec;
    if (start == null || !isFinite(start)) {
      skipped++;
      dropped.push({ line_index: l.line_index, text: l.text, reason: 'no_onset' });
      continue;
    }
    const nextStart = (i + 1 < lines.length
      && lines[i + 1].predicted_start_sec != null
      && isFinite(lines[i + 1].predicted_start_sec))
      ? lines[i + 1].predicted_start_sec : null;
    // End preference: the line's own predicted_end_sec (per-line duration)
    // first; fall back to the next line's onset; then to max duration. Then
    // ALWAYS clamp to the next line's start so a cue can never overrun the
    // next one (overlap stacked/dropped one line in some players). Cap last.
    let end;
    if (l.predicted_end_sec != null && isFinite(l.predicted_end_sec) && l.predicted_end_sec > start) {
      end = l.predicted_end_sec;
    } else {
      end = nextStart != null ? nextStart : start + maxDur;
    }
    if (end - start > maxDur) end = start + maxDur;
    if (nextStart != null && end > nextStart) end = nextStart;
    if (end <= start) end = start + 0.4; // minimum visible duration
    cues.push({
      index: cues.length,
      line_index: l.line_index,
      start,
      end,
      text: String(l.text || ''),
      confidence_status: status,
      usable,
    });
  }
  return { cues, skipped, total, dropped };
}

// HH:MM:SS,mmm (SRT)  or  HH:MM:SS.mmm (VTT)
function formatTimestamp(totalSeconds, sep) {
  let t = totalSeconds;
  if (t == null || !isFinite(t) || t < 0) t = 0;
  const ms = Math.round(t * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const milli = ms % 1000;
  const pad = (n, w) => String(n).padStart(w, '0');
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}${sep}${pad(milli, 3)}`;
}

function escapeText(text) {
  return String(text || '').replace(/\r/g, '');
}

export function toSRT(captions) {
  const cues = captions.cues || [];
  return cues
    .map((c, i) => `${i + 1}\n${formatTimestamp(c.start, ',')} --> ${formatTimestamp(c.end, ',')}\n${escapeText(c.text)}\n`)
    .join('\n');
}

export function toVTT(captions) {
  const cues = captions.cues || [];
  const body = cues
    .map((c) => `${formatTimestamp(c.start, '.')} --> ${formatTimestamp(c.end, '.')}\n${escapeText(c.text)}\n`)
    .join('\n');
  return `WEBVTT\n\n${body}`;
}

// Active cue for a playhead time — the line whose [start, end) contains t.
// Used by the live caption bar. usableOnly filters out estimated cues so the
// bar never shows a misleading line (same rule as the export default).
export function activeCueAt(captions, t, usableOnly = true) {
  if (!captions || !Array.isArray(captions.cues)) return null;
  for (const c of captions.cues) {
    if (usableOnly && !c.usable) continue;
    if (t >= c.start && t < c.end) return c;
  }
  return null;
}

export function downloadCaptions(content, filename, mime) {
  const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}