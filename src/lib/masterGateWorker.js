// Master Gate measurement worker — runs the BS.1770 / true-peak / silence
// pass off the main thread so the page stays interactive while a master
// grinds through the 4x oversampling loop.
//
// Receives { channels: [Float32Array, …], rate } (transferred PCM), posts
// { type: 'progress', pct, stage } updates and a final
// { type: 'result', result } | { type: 'error', message }.

import { measurePCM } from '@/lib/masterGateCore';

self.onmessage = (e) => {
  const { channels, rate } = e.data || {};
  try {
    const result = measurePCM(channels, rate, (pct, stage) =>
      self.postMessage({ type: 'progress', pct, stage })
    );
    self.postMessage({ type: 'result', result });
  } catch (err) {
    self.postMessage({ type: 'error', message: err?.message || String(err) });
  }
};