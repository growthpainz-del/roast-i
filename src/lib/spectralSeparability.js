// Spectral separability — the check Spec-Sight Lab ships, brought to every
// spectral producer/consumer in this app.
//
// Two elements whose 250ms energy time series correlate at Pearson r >= 0.9
// are INSEPARABLE: they rise and fall as one blob (overlapping filters on the
// same physical content — e.g. an "808 / bass" and "drums" bandpass pair, or
// "vocals" and "guitar / keys" sharing mid content). Collision, burial and
// crowding claims BETWEEN such a pair are measurement artifacts, not mix
// problems, so every producer stores:
//
//   inseparable_pairs: [{ elements: [a, b], correlation }]   // r, 2 decimals
//
// …and every consumer suppresses pairwise claims between them. When an
// incoming result already carries inseparable_pairs (Spec-Sight Lab export),
// consumers use them — never recompute.
//
// Pure, DOM-free — safe in Web Workers (specSightScanWorker) and the browser.

export const INSEPARABLE_R_THRESHOLD = 0.9;

// Pearson correlation of two equal-length series. Zero-variance series carry
// no co-movement information → 0 (a silent pair is never "inseparable
// evidence"; with no peaks there is nothing to claim anyway).
export function pearsonR(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return 0;
  const n = Math.min(a.length, b.length);
  if (n < 2) return 0;
  let sa = 0, sb = 0;
  for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; }
  const ma = sa / n;
  const mb = sb / n;
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) {
    const xa = a[i] - ma;
    const xb = b[i] - mb;
    num += xa * xb;
    da += xa * xa;
    db += xb * xb;
  }
  if (da <= 0 || db <= 0) return 0;
  return num / Math.sqrt(da * db);
}

// Two stored time series → two aligned numeric arrays. Fresh scans hold plain
// numbers (aligned by index); saved/exported scans hold {timestamp, energy}
// objects, which must be aligned by TIMESTAMP — element series can differ in
// length (e.g. 622 vs 618 windows), and index alignment drifts them out of
// step, silently dropping real pairs. Non-finite values are skipped.
const tsVal = (p) => (typeof p === 'number' ? p : Number(p?.energy));
const hasTs = (s) => s.some((p) => p && typeof p === 'object' && p.timestamp != null);
export function alignedSeries(a, b) {
  const xs = [];
  const ys = [];
  if (hasTs(a) && hasTs(b)) {
    const mb = new Map();
    for (const p of b) if (p && p.timestamp != null) mb.set(Number(p.timestamp), tsVal(p));
    for (const p of a) {
      if (!p || p.timestamp == null) continue;
      const t = Number(p.timestamp);
      if (!mb.has(t)) continue;
      const x = tsVal(p);
      const y = mb.get(t);
      if (Number.isFinite(x) && Number.isFinite(y)) { xs.push(x); ys.push(y); }
    }
  } else {
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) {
      const x = tsVal(a[i]);
      const y = tsVal(b[i]);
      if (Number.isFinite(x) && Number.isFinite(y)) { xs.push(x); ys.push(y); }
    }
  }
  return [xs, ys];
}

// Every pair of elements (with usable time series) whose correlation rounds
// to >= threshold. Correlations rounded to 2 decimals — the same shape
// Spec-Sight Lab returns.
export function computeInseparablePairs(elements, threshold = INSEPARABLE_R_THRESHOLD) {
  const list = (elements || []).filter(
    (e) => e && e.element && Array.isArray(e.time_series) && e.time_series.length > 1
  );
  const pairs = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const [xs, ys] = alignedSeries(list[i].time_series, list[j].time_series);
      const r = Math.round(pearsonR(xs, ys) * 100) / 100;
      if (r >= threshold) {
        pairs.push({ elements: [list[i].element, list[j].element], correlation: r });
      }
    }
  }
  return pairs;
}

const nameKey = (n) => String(n || '').toLowerCase().trim();

// True when a and b are an inseparable pair (order-insensitive).
export function isInseparable(pairs, a, b) {
  if (!Array.isArray(pairs) || pairs.length === 0 || !a || !b) return false;
  const ka = nameKey(a);
  const kb = nameKey(b);
  if (ka === kb) return false;
  return pairs.some((p) => {
    const [x, y] = p?.elements || [];
    return (nameKey(x) === ka && nameKey(y) === kb) || (nameKey(x) === kb && nameKey(y) === ka);
  });
}

// From a co-active element list, remove every element that is inseparable
// from another element IN THE SAME list — both members of each inseparable
// pair drop out, because co-occurrence between them is the artifact. The
// survivors are the separable co-occurrences a collision claim can name.
export function separableActive(names, pairs) {
  const list = names || [];
  return list.filter((n) => !list.some((m) => m !== n && isInseparable(pairs, n, m)));
}

// How many distinct correlation-groups a list of element names falls into
// (union-find over the inseparable pairs). Five elements that are really two
// blobs count as TWO, not five — the honest crowd count.
export function distinctGroupCount(names, pairs) {
  const list = (names || []).map(nameKey).filter(Boolean);
  if (!Array.isArray(pairs) || pairs.length === 0) return new Set(list).size;
  const parent = {};
  const find = (x) => {
    while (parent[x] !== undefined && parent[x] !== x) x = parent[x];
    return x;
  };
  const union = (x, y) => {
    const rx = find(x), ry = find(y);
    if (rx !== ry) parent[ry] = rx;
  };
  for (const n of list) parent[n] = n;
  for (const p of pairs) {
    const [x, y] = (p?.elements || []).map(nameKey).filter(Boolean);
    if (x && y && parent[x] !== undefined && parent[y] !== undefined) union(x, y);
  }
  return new Set(list.map(find)).size;
}

// ── Declared-range fallback ──────────────────────────────────────────────────
// Spec-Sight Lab AUDIO scans return peaks and energies but no readings over
// time (verified 2026-09-26 on a full 2:46 WAV), so co-movement can't be
// measured: the saved scan carries no usable series and no computed pairs.
// Until the lab ships series, consumers fall back to the declared ranges —
// when two elements' declared hz_ranges overlap by >= 50% of the narrower
// range, treat them as inseparable: no collision, burial or crowding claim
// between instruments the scan can't tell apart.

export const RANGE_OVERLAP_INSEPARABLE = 0.5;

// Overlap of ranges a and b as a fraction of the NARROWER range (0-1).
export function rangeOverlapRatio(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return 0;
  const lo = Math.max(Number(a[0]), Number(b[0]));
  const hi = Math.min(Number(a[1]), Number(b[1]));
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) return 0;
  const narrower = Math.min(Number(a[1]) - Number(a[0]), Number(b[1]) - Number(b[0]));
  return narrower > 0 ? (hi - lo) / narrower : 0;
}

// Pairs treated inseparable by declared-range overlap alone.
export function rangeOverlapPairs(elements, threshold = RANGE_OVERLAP_INSEPARABLE) {
  const list = (elements || []).filter(
    (e) => e && e.element && Array.isArray(e.declared_range)
  );
  const pairs = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (rangeOverlapRatio(list[i].declared_range, list[j].declared_range) >= threshold) {
        pairs.push({ elements: [list[i].element, list[j].element], correlation: null, basis: 'range_overlap' });
      }
    }
  }
  return pairs;
}

// The pairs a scan consumer should honor, in trust order:
//  1. the scan's own pairs (the lab's, or computed from series at save time)
//     — used as-is whenever present; measured evidence always wins;
//  2. when the scan has usable readings over time, its (possibly empty) pair
//     list IS the measured verdict — never overridden by the fallback;
//  3. a scan with NO usable readings and NO pairs falls back to declared-range
//     overlap, so a peak-and-energy-only scan can't back a pairwise claim
//     between two instruments it cannot separate.
export function effectiveInseparablePairs(scan) {
  const measured = Array.isArray(scan?.inseparable_pairs) ? scan.inseparable_pairs : [];
  if (measured.length > 0) return measured;
  const elements = Array.isArray(scan?.elements) ? scan.elements : [];
  const hasUsableSeries = elements.some(
    (e) => Array.isArray(e?.time_series) && e.time_series.length > 1
  );
  if (hasUsableSeries) return [];
  return rangeOverlapPairs(elements);
}