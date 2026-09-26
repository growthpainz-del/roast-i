// Spectral separability — backend twin of src/lib/spectralSeparability.js,
// for Deno backend functions (roasterAnalysis computes + suppresses with the
// SAME semantics the browser engines use). Kept in base44/shared so every
// function imports one implementation. The browser twin is a verbatim port —
// keep both in step.
//
// Two elements whose 250ms energy time series correlate at Pearson r >= 0.9
// are INSEPARABLE: they rise and fall as one blob. Collision, burial and
// crowding claims BETWEEN such a pair are measurement artifacts, not mix
// problems. Producers store inseparable_pairs:
//   [{ elements: [a, b], correlation }]  // r, 2 decimals
// Consumers use incoming pairs when present — never recompute.

export const INSEPARABLE_R_THRESHOLD = 0.9;

export function pearsonR(a: number[], b: number[]): number {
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

interface ElementLike {
  element?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  time_series?: any[];
}

// Two stored time series -> two aligned numeric arrays. Fresh scans hold plain
// numbers (aligned by index); saved/exported scans hold {timestamp, energy}
// objects, which must be aligned by TIMESTAMP -- element series can differ in
// length (e.g. 622 vs 618 windows), and index alignment drifts them out of
// step, silently dropping real pairs. Non-finite values are skipped.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const tsVal = (p: any): number => (typeof p === 'number' ? p : Number(p?.energy));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const hasTs = (s: any[]): boolean => s.some((p) => p && typeof p === 'object' && p.timestamp != null);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function alignedSeries(a: any[], b: any[]): [number[], number[]] {
  const xs: number[] = [];
  const ys: number[] = [];
  if (hasTs(a) && hasTs(b)) {
    const mb = new Map<number, number>();
    for (const p of b) if (p && p.timestamp != null) mb.set(Number(p.timestamp), tsVal(p));
    for (const p of a) {
      if (!p || p.timestamp == null) continue;
      const t = Number(p.timestamp);
      if (!mb.has(t)) continue;
      const x = tsVal(p);
      const y = mb.get(t) as number;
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

interface InseparablePair {
  elements: [string, string] | string[];
  correlation: number;
}

export function computeInseparablePairs(
  elements: ElementLike[],
  threshold: number = INSEPARABLE_R_THRESHOLD
): InseparablePair[] {
  const list = (elements || []).filter(
    (e) => e && e.element && Array.isArray(e.time_series) && e.time_series.length > 1
  );
  const pairs: InseparablePair[] = [];
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const [xs, ys] = alignedSeries(list[i].time_series!, list[j].time_series!);
      const r = Math.round(pearsonR(xs, ys) * 100) / 100;
      if (r >= threshold) {
        pairs.push({ elements: [list[i].element!, list[j].element!], correlation: r });
      }
    }
  }
  return pairs;
}

const nameKey = (n: unknown): string => String(n || '').toLowerCase().trim();

export function isInseparable(pairs: InseparablePair[] | null | undefined, a: unknown, b: unknown): boolean {
  if (!Array.isArray(pairs) || pairs.length === 0 || !a || !b) return false;
  const ka = nameKey(a);
  const kb = nameKey(b);
  if (ka === kb) return false;
  return pairs.some((p) => {
    const [x, y] = p?.elements || [];
    return (nameKey(x) === ka && nameKey(y) === kb) || (nameKey(x) === kb && nameKey(y) === ka);
  });
}

// From a co-active element list, remove every element inseparable from
// another element IN THE SAME list — both members of each pair drop out.
export function separableActive(names: string[], pairs: InseparablePair[] | null | undefined): string[] {
  const list = names || [];
  return list.filter((n) => !list.some((m) => m !== n && isInseparable(pairs, n, m)));
}

// How many distinct correlation-groups the names fall into (union-find).
export function distinctGroupCount(names: string[], pairs: InseparablePair[] | null | undefined): number {
  const list = (names || []).map(nameKey).filter(Boolean);
  if (!Array.isArray(pairs) || pairs.length === 0) return new Set(list).size;
  const parent: Record<string, string> = {};
  const find = (x: string): string => {
    while (parent[x] !== undefined && parent[x] !== x) x = parent[x];
    return x;
  };
  const union = (x: string, y: string) => {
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