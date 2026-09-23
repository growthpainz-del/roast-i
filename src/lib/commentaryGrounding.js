// Grounds Co-Listen AI commentary in MEASURED audio, so a comment stamped at
// 1:10 describes what the track actually does at 1:10 instead of a guess.
//
// Two sources:
//  1. The fan's pre-submit scan (LiveSubmission.auto_sample_results) — per-zone
//     energy in 250ms windows over the WHOLE track, so we can describe the
//     moments listeners are ABOUT to hear.
//  2. The room's live analyser readings (1 per second) — only the past is known,
//     so these describe what JUST played.

const SCAN_WINDOW_SEC = 0.25;

const fmt = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const pct = (v) => Math.round(Math.max(0, Math.min(1, v)) * 100);

// Upcoming windows from the scan. Energies are normalized per element against
// that element's own loudest moment in the track (100 = its peak), which makes
// build-ups, drops and drop-outs visible regardless of absolute level.
export function describeUpcomingFromScan(scanResults, fromSec, spanSec = 50, stepSec = 10) {
  if (!Array.isArray(scanResults) || scanResults.length === 0) return null;
  const elements = scanResults
    .filter((r) => Array.isArray(r.time_series) && r.time_series.length > 0)
    .map((r) => ({ name: r.element, series: r.time_series, max: Math.max(...r.time_series, 1e-9) }));
  if (elements.length === 0) return null;

  const trackLen = elements[0].series.length * SCAN_WINDOW_SEC;
  const lines = [];
  for (let start = fromSec; start < Math.min(fromSec + spanSec, trackLen); start += stepSec) {
    const end = Math.min(start + stepSec, trackLen);
    const a = Math.floor(start / SCAN_WINDOW_SEC);
    const b = Math.max(a + 1, Math.floor(end / SCAN_WINDOW_SEC));
    const parts = elements.map((el) => {
      const slice = el.series.slice(a, b);
      const avg = slice.length ? slice.reduce((x, y) => x + y, 0) / slice.length : 0;
      return `${el.name} ${pct(avg / el.max)}`;
    });
    lines.push(`${fmt(start)}–${fmt(end)} (offset ${Math.round(start - fromSec)}s): ${parts.join(', ')}`);
  }
  return lines.length ? { lines, trackLen } : null;
}

// Last N seconds of live analyser readings, averaged into 5s chunks.
// history: [{ t, zones: [{ zone, energy }] }] with one entry per second.
export function describeRecentLive(history, nowSec, lookbackSec = 20, chunkSec = 5) {
  const recent = (history || []).filter((h) => h.t <= nowSec && h.t > nowSec - lookbackSec);
  if (recent.length === 0) return null;
  const lines = [];
  for (let start = nowSec - lookbackSec; start < nowSec; start += chunkSec) {
    const chunk = recent.filter((h) => h.t > start && h.t <= start + chunkSec);
    if (chunk.length === 0) continue;
    const sums = {};
    for (const h of chunk) for (const z of h.zones) sums[z.zone] = (sums[z.zone] || 0) + z.energy;
    const parts = Object.entries(sums).map(([zone, s]) => `${zone} ${pct(s / chunk.length)}`);
    lines.push(`${fmt(Math.max(0, start))}–${fmt(start + chunkSec)}: ${parts.join(', ')}`);
  }
  return lines.length ? lines : null;
}
