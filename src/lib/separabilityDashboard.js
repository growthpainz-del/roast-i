// Separability dashboard aggregation — reads each roast's stored spectral scan
// (spectral_analysis.inseparable_pairs, or computes pairs from element time
// series on records roasted before the separability pipeline) and rolls them up
// across recent roasts: pairs per roast over time, most-clashing element pairs,
// and the shared frequency bands where those pairs live.
//
// Pure, DOM-free.

import { computeInseparablePairs } from './spectralSeparability';

export const CLASH_ZONES = [
  { label: 'Sub-bass', lo: 20, hi: 60 },
  { label: 'Low / bass', lo: 60, hi: 250 },
  { label: 'Low-mid', lo: 250, hi: 500 },
  { label: 'Mid', lo: 500, hi: 2000 },
  { label: 'High-mid', lo: 2000, hi: 6000 },
  { label: 'High / air', lo: 6000, hi: 20000 },
];

const norm = (n) => String(n || '').toLowerCase().trim();

// Range → [lo, hi] numbers. Accepts arrays and legacy strings like '30-250'.
export function parseHzRange(range) {
  if (Array.isArray(range)) {
    const [a, b] = range.map(Number);
    if (Number.isFinite(a) && Number.isFinite(b) && b > a) return [a, b];
    return null;
  }
  if (typeof range === 'string') {
    const nums = range.match(/\d+(?:\.\d+)?/g);
    if (nums && nums.length >= 2) {
      const a = parseFloat(nums[0]);
      const b = parseFloat(nums[1]);
      if (b > a) return [a, b];
    }
  }
  return null;
}

// Element name → declared Hz range for one roast. Prefers the spectral scan's
// own element ranges; falls back to the record's lock_map.
function rangesFor(analysis, spectral) {
  const map = {};
  for (const el of spectral?.elements || []) {
    const r = parseHzRange(el?.declared_range);
    if (r) map[norm(el.element)] = r;
  }
  if (!Object.keys(map).length) {
    for (const lm of analysis?.lock_map || []) {
      const r = parseHzRange(lm?.hz_range);
      if (r) map[norm(lm.element)] = r;
    }
  }
  return map;
}

// The band two elements share: [max(lo), min(hi)] when the declared ranges
// overlap; null when the ranges are disjoint (correlated via harmonics, no
// shared fundamental band).
function overlapBand(ranges, a, b) {
  const ra = ranges[norm(a)];
  const rb = ranges[norm(b)];
  if (!ra || !rb) return null;
  const lo = Math.max(ra[0], rb[0]);
  const hi = Math.min(ra[1], rb[1]);
  return hi > lo ? [lo, hi] : null;
}

// One roast record → its separability extract, or null when it carries no
// measured spectral scan. Stored pairs are authoritative; missing pairs are
// computed from the element time series only when the record kept them.
export function extractSeparability(analysis) {
  const spectral = analysis?.spectral_analysis;
  if (!spectral || !Array.isArray(spectral.elements) || spectral.elements.length === 0) return null;
  const stored = Array.isArray(spectral.inseparable_pairs) ? spectral.inseparable_pairs : null;
  const pairs = stored ?? computeInseparablePairs(spectral.elements);
  return {
    id: analysis.id,
    trackName: analysis.track_name || 'Untitled',
    date: analysis.created_date,
    source: spectral.source || 'local_dsp',
    pairs,
    ranges: rangesFor(analysis, spectral),
  };
}

const pairKey = (a, b) => [norm(a), norm(b)].sort().join(' × ');

export function aggregateSeparability(analyses) {
  const extracted = (analyses || []).map(extractSeparability).filter(Boolean);
  const timeline = [];
  const byPair = new Map();
  let withPairsCount = 0;

  for (const rec of extracted) {
    const seen = new Set();
    let pairCount = 0;
    for (const p of rec.pairs || []) {
      const [a, b] = p?.elements || [];
      if (!a || !b || norm(a) === norm(b)) continue;
      const k = pairKey(a, b);
      if (seen.has(k)) continue;
      seen.add(k);
      pairCount += 1;

      let stat = byPair.get(k);
      if (!stat) {
        stat = { key: k, elements: [a, b], occurrences: 0, correlations: [], tracks: [], bands: [] };
        byPair.set(k, stat);
      }
      stat.occurrences += 1;
      if (typeof p.correlation === 'number') stat.correlations.push(p.correlation);
      stat.tracks.push(rec.trackName);
      const band = overlapBand(rec.ranges, a, b);
      if (band) stat.bands.push(band);
    }
    if (pairCount > 0) withPairsCount += 1;
    timeline.push({ id: rec.id, track: rec.trackName, date: rec.date, pairCount });
  }

  timeline.sort((x, y) => new Date(x.date) - new Date(y.date));

  const pairStats = [...byPair.values()]
    .map((s) => {
      // The consistent shared band is the intersection across occurrences;
      // when occurrences disagree, widen to the union and mark it spread.
      const los = s.bands.map((b) => b[0]);
      const his = s.bands.map((b) => b[1]);
      let lo = los.length ? Math.max(...los) : null;
      let hi = his.length ? Math.min(...his) : null;
      if (lo != null && hi != null && !(hi > lo)) {
        lo = Math.min(...los);
        hi = Math.max(...his);
      }
      const band = lo != null && hi != null && hi > lo ? [lo, hi] : null;
      return {
        ...s,
        avgCorrelation: s.correlations.length
          ? s.correlations.reduce((a, b) => a + b, 0) / s.correlations.length
          : null,
        tracks: [...new Set(s.tracks)],
        band,
      };
    })
    .sort((a, b) => b.occurrences - a.occurrences);

  const zoneCounts = CLASH_ZONES.map((z) => ({ zone: z.label, lo: z.lo, hi: z.hi, occurrences: 0 }));
  for (const s of pairStats) {
    if (!s.band) continue;
    const mid = (s.band[0] + s.band[1]) / 2;
    const z = CLASH_ZONES.find((z) => mid >= z.lo && mid < z.hi);
    if (z) zoneCounts.find((c) => c.zone === z.label).occurrences += s.occurrences;
  }

  return {
    timeline,
    pairStats,
    zoneCounts,
    scannedCount: extracted.length,
    withPairsCount,
    totalOccurrences: pairStats.reduce((a, s) => a + s.occurrences, 0),
    topPair: pairStats[0] || null,
  };
}