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