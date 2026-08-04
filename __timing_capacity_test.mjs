import { buildTimingAudit } from '@/lib/timingAudit.js';

// Mirrors real Fly Daddy data: two lines whose spectral onset compresses the
// real singing window to a fraction of the nominal bar slot.
const deliveryPrediction = {
  bars_per_line: 1,
  lines: [
    {
      line_index: 0,
      text: "Slowww it down, feel the rush",
      syllable_count: 7,
      capacity: 9,
      predicted_start_sec: 0,
      predicted_end_sec: 1.714,
      confidence_status: 'estimated',
    },
    {
      line_index: 3,
      text: "ray sing blood, annnecstatic pulse",
      syllable_count: 10,
      capacity: 9,
      predicted_start_sec: 5.143,
      predicted_end_sec: 6.857,
      confidence_status: 'estimated',
    },
    {
      // anchored line: start/end stay pinned to the (already-anchor-adjusted)
      // bar window regardless of spectral data -> ratio must stay exactly 1,
      // i.e. the fix must be a strict no-op here.
      line_index: 9,
      text: "Gave me wings",
      syllable_count: 3,
      capacity: 9,
      predicted_start_sec: 15.429,
      predicted_end_sec: 17.143,
      confidence_status: 'anchored',
    },
  ],
};

// 30 x 0.25s buckets = 7.5s of coverage, enough for lines 0 and 3's windows.
// Peak at bucket 6 (1.5s) for line 0, bucket 26 (6.5s) for line 3 -- matches
// the actual measured onsets seen in the real Fly Daddy analysis.
const ts = new Array(30).fill(0.01);
ts[6] = 0.9;
ts[26] = 0.9;

const spectralAnalysis = {
  source: 'specno',
  elements: [{ element: 'lead_vocal', time_series: ts }],
};

const intent = { timed_lyrics: [], delivery_anchors: [] };

const audit = buildTimingAudit({ intent, deliveryPrediction, spectralAnalysis, bpm: 140 });

// Second run: no spectral data at all, and no anchors -> pure 'predicted'
// source, ratio must also be a no-op (start/end == predicted_start/end).
const deliveryPredictionPredictedOnly = {
  bars_per_line: 1,
  lines: [{ ...deliveryPrediction.lines[2], confidence_status: 'estimated' }],
};
const auditPredicted = buildTimingAudit({
  intent,
  deliveryPrediction: deliveryPredictionPredictedOnly,
  spectralAnalysis: null,
  bpm: 140,
});

console.log(JSON.stringify(audit.lines, null, 2));
console.log(JSON.stringify(auditPredicted.lines, null, 2));

const l0 = audit.lines.find(l => l.line_index === 0);
const l3 = audit.lines.find(l => l.line_index === 3);
const l9 = audit.lines.find(l => l.line_index === 9);
const lPred = auditPredicted.lines[0];

const checks = [
  ['line0 source spectral', l0.source === 'spectral'],
  ['line0 start_sec == 1.5 (measured onset)', l0.start_sec === 1.5],
  ['line0 capacity_nominal preserved == 9', l0.capacity_nominal === 9],
  ['line0 capacity recomputed to 1 (window compressed to ~12%)', l0.capacity === 1],
  ['line0 delta == 6 (7 - 1)', l0.delta === 6],
  ['line0 flag == OVERFLOW (was incorrectly FIT before fix)', l0.flag === 'OVERFLOW'],

  ['line3 source spectral', l3.source === 'spectral'],
  ['line3 start_sec == 6.5 (measured onset)', l3.start_sec === 6.5],
  ['line3 capacity recomputed to 2 (window compressed to ~21%)', l3.capacity === 2],
  ['line3 delta == 8 (10 - 2)', l3.delta === 8],
  ['line3 flag == OVERFLOW (was incorrectly FIT before fix)', l3.flag === 'OVERFLOW'],

  ['line9 source anchored', l9.source === 'anchored'],
  ['line9 capacity UNCHANGED == 9 (anchored window untouched, strict no-op)', l9.capacity === 9],
  ['line9 capacity_nominal == capacity', l9.capacity_nominal === l9.capacity],
  ['line9 delta == -6 (unchanged)', l9.delta === -6],
  ['line9 flag == DEAD ZONE (unchanged)', l9.flag === 'DEAD ZONE'],

  ['predicted-only source == predicted', lPred.source === 'predicted'],
  ['predicted-only capacity UNCHANGED == 9 (no-op)', lPred.capacity === 9],
  ['predicted-only capacity_nominal == capacity', lPred.capacity_nominal === lPred.capacity],
  ['predicted-only flag == DEAD ZONE (unchanged)', lPred.flag === 'DEAD ZONE'],
];

let failed = 0;
for (const [name, pass] of checks) {
  console.log(`${pass ? 'PASS' : 'FAIL'} — ${name}`);
  if (!pass) failed++;
}
console.log(failed === 0 ? `\nALL ${checks.length} CHECKS PASSED` : `\n${failed} CHECK(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
