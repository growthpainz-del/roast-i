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

import { separableActive } from './spectralSeparability';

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
  // The fan's pre-submit scan runs at a 22,050 Hz scan rate, so it can't hear
  // anything above ~11 kHz: "air"/top zones read as silence even when they're
  // full. Drop them so Frenzy never claims "no air" from a blind spot.
  const SCAN_NYQUIST_HZ = 11025;
  const blindAbove = (r) => {
    const lo = Array.isArray(r.declared_range) ? Number(r.declared_range[0]) : NaN;
    if (Number.isFinite(lo)) return lo >= SCAN_NYQUIST_HZ * 0.9;
    return /\b(air|brilliance|ultra)\b/i.test(String(r.element || ''));
  };
  const elements = scanResults
    .filter((r) => Array.isArray(r.time_series) && r.time_series.length > 0 && !blindAbove(r))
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

// ── Spec-Sight (preferred) ─────────────────────────────────────────────────────────
// A full Spec-Sight scan of the room's track against its lock map: every
// lock-map INSTRUMENT measured in 250ms windows with per-frame peak separation,
// plus SpecNo collisions (co-occurrence at >=70% of each element's own peak).
// Gives Frenzy instrument names, level judgments, timed events to react to,
// and honest uncertainty where instruments share frequency ground.

const SS_WIN = 0.25;

function rangeOverlap(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return 0;
  const lo = Math.max(a[0], b[0]);
  const hi = Math.min(a[1], b[1]);
  if (hi <= lo) return 0;
  const smaller = Math.min(a[1] - a[0], b[1] - b[0]) || 1;
  return (hi - lo) / smaller;
}

// Pairs of lock-map elements whose declared ranges overlap by >= half of the
// narrower one — isolation between them is unreliable, so Frenzy hedges.
export function overlappingPairs(elements) {
  const pairs = [];
  for (let i = 0; i < elements.length; i++) {
    for (let j = i + 1; j < elements.length; j++) {
      if (rangeOverlap(elements[i].declared_range, elements[j].declared_range) >= 0.5) {
        pairs.push([elements[i].element, elements[j].element]);
      }
    }
  }
  return pairs;
}

// reliableElements (optional Set of lowercase element names): issue fuel is
// withheld for estimate-range instruments — "dominating the mix" events and
// collisions involving them never reach the LLM. Their level readouts still
// show: describing what they're doing is fine, claiming issues is not.
export function describeFromSpecSight(scan, fromSec, spanSec = 40, stepSec = 20, reliableElements = null) {
  const reliableOk = (name) => !reliableElements || reliableElements.has(String(name || '').toLowerCase());
  const els = (scan?.elements || []).filter(
    (e) => Array.isArray(e.time_series) && e.time_series.length > 0 && (e.measured_energy || 0) > 0
  );
  if (els.length === 0) return null;
  // Saved scans carry their own window length (queue-time lab scans and the
  // room's slim saves are 1s windows; live in-browser scans are 250ms).
  // Legacy slim saves without the field all came from the ×4 downsample — 1s.
  const win = Number(scan?.window_sec) > 0
    ? Number(scan.window_sec)
    : scan?.source === 'spec_sight_live_room' ? 1 : SS_WIN;
  const trackLen = els[0].time_series.length * win;
  const endSec = Math.min(fromSec + spanSec, trackLen);
  if (endSec <= fromSec) return null;

  // 1-second averages. own = relative to that element's own loudest moment;
  // mix = own × its overall loudness vs the loudest element → rough share of the mix.
  const perSec = (el, s) => {
    const a = Math.floor(s / win);
    const slice = el.time_series.slice(a, a + Math.max(1, Math.round(1 / win)));
    return slice.length ? slice.reduce((x, y) => x + y, 0) / slice.length : 0;
  };

  const lines = [];
  for (let start = fromSec; start < endSec; start += stepSec) {
    const end = Math.min(start + stepSec, endSec);
    const parts = els.map((el) => {
      let own = 0;
      let n = 0;
      for (let s = start; s < end; s += 1) { own += perSec(el, s); n++; }
      own = n ? own / n : 0;
      return `${el.element} ${pct(own)} (mix ${pct(own * el.measured_energy)})`;
    });
    lines.push(`${fmt(start)}–${fmt(end)} (offset ${Math.round(start - fromSec)}s): ${parts.join(', ')}`);
  }

  // Timed events: entrances, drop-outs, hits, and one instrument dominating the mix.
  const events = [];
  for (let s = Math.max(1, Math.floor(fromSec)); s < endSec; s++) {
    const shares = els.map((el) => perSec(el, s) * el.measured_energy);
    els.forEach((el, i) => {
      const prev = perSec(el, s - 1);
      const now = perSec(el, s);
      if (prev <= 0.15 && now >= 0.5) events.push({ t: s, element: el.element, kind: 'comes in', mag: now - prev });
      else if (prev >= 0.5 && now <= 0.15) events.push({ t: s, element: el.element, kind: 'drops out', mag: prev - now });
      else if (now >= 0.85 && now - prev >= 0.3) events.push({ t: s, element: el.element, kind: 'hits hard', mag: now - prev });
      const others = shares.filter((_, k) => k !== i);
      const nextBest = others.length ? Math.max(...others) : 0;
      if (reliableOk(el.element) && shares[i] >= 0.7 && shares[i] > nextBest * 1.8) {
        events.push({ t: s, element: el.element, kind: 'dominating the mix', mag: shares[i] - nextBest });
      }
    });
  }

  const insep = Array.isArray(scan?.inseparable_pairs) ? scan.inseparable_pairs : [];
  const collisions = (scan.collisions || [])
    .filter((c) => c.end_sec > fromSec && c.start_sec < endSec && (c.end_sec - c.start_sec) >= 0.75)
    .filter((c) => (c.elements || []).every((e) => reliableOk(e)))
    // SEPARABILITY: an incoming result's collisions may still name inseparable
    // elements — strip both members of each pair and drop collisions with
    // fewer than 2 separable survivors left to describe.
    .map((c) => ({ ...c, elements: separableActive(c.elements || [], insep) }))
    .filter((c) => (c.elements || []).length >= 2)
    .map((c) => ({ t: Math.max(fromSec, Math.floor(c.start_sec)), elements: c.elements, len: c.end_sec - c.start_sec }));

  // Keep the strongest few, at least 3s apart, so reactions don't pile up.
  const picked = [];
  for (const e of [...events].sort((a, b) => b.mag - a.mag)) {
    if (picked.some((p) => Math.abs(p.t - e.t) < 3)) continue;
    picked.push(e);
    if (picked.length >= 5) break;
  }
  picked.sort((a, b) => a.t - b.t);

  return {
    lines,
    events: picked.map((e) => `${fmt(e.t)} (offset ${e.t - fromSec}s): ${e.element} ${e.kind}`),
    collisions: collisions
      .slice(0, 4)
      .map((c) => `${fmt(c.t)} (offset ${c.t - fromSec}s): ${c.elements.join(' + ')} peaking together for ${c.len.toFixed(1)}s`),
    // " & " not " / " — element names like "808 / bass" contain slashes.
    overlaps: overlappingPairs(els).map(([a, b]) => `${a} & ${b}`),
    elementNames: els.map((e) => e.element),
  };
}