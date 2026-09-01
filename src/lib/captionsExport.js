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
  // extrapolated = projected from a real anchor (before-first / after-last) —
  // ships with a flag. estimated = pure bar-math, no anchor behind it — excluded
  // by default. Keeping these distinct is the whole point of the tiering.
  return status === 'anchored' || status === 'interpolated' || status === 'extrapolated';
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
    return { cues: [], skipped: 0, total: 0, audit: [], flagged: [] };
  }
  const maxDur = options.maxLineDurationSec ?? DEFAULT_MAX_LINE_DURATION_SEC;
  const includeEstimated = !!options.includeEstimated;
  const lines = [...prediction.lines].sort(
    (a, b) => (a.predicted_start_sec ?? 0) - (b.predicted_start_sec ?? 0)
  );
  const total = lines.length;

  const cues = [];
  let skipped = 0;
  const audit = []; // every line NOT shipped is recorded here with a reason —
                    // nothing is silently dropped. Estimated lines (bar-math
                    // only, no anchor behind them) stay excluded by default;
                    // extrapolated lines (projected from a real anchor) ship
                    // and are listed in `flagged` so the report can call them
                    // out for an ear spot-check.
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const status = l.confidence_status || 'estimated';
    const usable = usableForCaptions(status);
    if (!usable && !includeEstimated) {
      skipped++;
      audit.push({ line_id: l.line_id ?? null, line_index: l.line_index, text: l.text, status, reason: status === 'estimated' ? 'estimated_excluded' : 'not_included' });
      continue;
    }
    const start = l.predicted_start_sec;
    if (start == null || !isFinite(start)) {
      skipped++;
      audit.push({ line_id: l.line_id ?? null, line_index: l.line_index, text: l.text, status, reason: 'no_onset' });
      continue;
    }
    let end;
    if (l.predicted_end_sec != null && isFinite(l.predicted_end_sec) && l.predicted_end_sec > start) {
      end = l.predicted_end_sec;
    } else {
      end = start + maxDur;
    }
    if (end - start > maxDur) end = start + maxDur;
    if (end <= start) end = start + 0.4; // minimum visible duration
    cues.push({
      index: cues.length,
      line_id: l.line_id ?? null,
      line_index: l.line_index,
      start,
      end,
      text: String(l.text || ''),
      confidence_status: status,
      usable,
    });
  }

  // Overlap clamp — end time is ALWAYS min(start + cap, next_cue_start).
  // Clamping against the next *shipped* cue (not the next line in the input)
  // kills every overlap case: a skipped/no-onset line between two included
  // cues used to leave no reference and the cue overran the next included
  // cue (cues 3/4, 13/14, 14/15 stacked in some players).
  for (let i = 0; i < cues.length; i++) {
    const nextCueStart = (i + 1 < cues.length) ? cues[i + 1].start : null;
    if (nextCueStart != null && cues[i].end > nextCueStart) {
      cues[i].end = nextCueStart;
    }
    if (cues[i].end <= cues[i].start) {
      cues[i].end = cues[i].start + 0.4;
    }
  }

  // Extrapolated cues ship but are the spot-check list — surface them so the
  // report can name the 2-3 lines worth verifying by ear (same discipline as
  // the audit: never lose the information, flag it).
  const flagged = cues
    .filter(c => c.confidence_status === 'extrapolated')
    .map(c => ({ line_id: c.line_id ?? null, line_index: c.line_index, text: c.text, start: c.start }));

  return { cues, skipped, total, audit, flagged };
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

// ── SRT IMPORT (reverse of toSRT) ──────────────────────────────────────────
// Parse an .srt string into cues [{ start, end, text }]. Tolerant of blank
// lines, CRLF, and index numbers; only the timestamp + text block matter.
export function parseSRT(text) {
  const cues = [];
  const blocks = String(text || '').replace(/\r/g, '').split(/\n\s*\n/);
  for (const block of blocks) {
    const lines = block.split('\n').filter((l) => l.trim().length > 0);
    if (lines.length < 2) continue;
    const tsIdx = lines.findIndex((l) => l.includes('-->'));
    if (tsIdx < 0) continue;
    const m = lines[tsIdx].match(/(\d{2}:\d{2}:\d{2})[,.](\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2})[,.](\d{3})/);
    if (!m) continue;
    const start = tsToSec(m[1], m[2]);
    const end = tsToSec(m[3], m[4]);
    const cueText = lines.slice(tsIdx + 1).join(' ').trim();
    if (!cueText) continue;
    cues.push({ start, end, text: cueText });
  }
  return cues;
}
function tsToSec(hms, ms) {
  const [h, m, s] = hms.split(':').map(Number);
  return h * 3600 + m * 60 + s + (Number(ms) || 0) / 1000;
}
function normText(t) {
  return String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
}
// Match parsed SRT cues to a delivery prediction's lyric lines by text, so an
// SRT exported with "estimated excluded" (fewer cues than lines) still re-locks
// the right lines instead of ordinal-guessing and shifting every anchor. Each
// cue anchors the line whose text matches (exact, then substring); cues with no
// match are returned as unmatched so the panel can show them instead of silent
// misalignment. Returns { anchors, matched, unmatched }.
export function anchorsFromSrtCues(cues, prediction) {
  const lines = (prediction && Array.isArray(prediction.lines)) ? prediction.lines : [];
  const used = new Set();
  const matched = [];
  const unmatched = [];
  for (const cue of cues) {
    const ct = normText(cue.text);
    if (!ct) { unmatched.push({ cue, reason: 'empty' }); continue; }
    let line = null;
    for (const l of lines) {
      if (used.has(l.line_index)) continue;
      if (normText(l.text) === ct) { line = l; break; }
    }
    if (!line) {
      for (const l of lines) {
        if (used.has(l.line_index)) continue;
        const lt = normText(l.text);
        if (lt && (lt.includes(ct) || ct.includes(lt))) { line = l; break; }
      }
    }
    if (line) {
      used.add(line.line_index);
      matched.push({
        line_index: line.line_index,
        line_id: line.line_id ?? null,
        anchored_start_sec: Math.round(cue.start * 100) / 100,
        cue_text: cue.text,
      });
    } else {
      unmatched.push({ cue, reason: 'no_lyric_match' });
    }
  }
  return { matched, unmatched };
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