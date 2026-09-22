// Spec-Sight analysis worker — runs the full-rate FFT loop off the main
// thread so a scan never freezes the page or stutters audio playback.
// Receives { data, rate, elements } (PCM + normalized lock map), posts
// { type: 'progress' } updates and a final { type: 'result' | 'error' }.

import { analyzePCM } from '@/lib/specSightAnalyzeCore';

self.onmessage = async (e) => {
  const { data, rate, elements } = e.data || {};
  try {
    const result = await analyzePCM({
      data,
      rate,
      elements,
      onProgress: (f, total) => self.postMessage({ type: 'progress', frames: f, total }),
    });
    self.postMessage({ type: 'result', result });
  } catch (err) {
    self.postMessage({ type: 'error', message: err?.message || String(err) });
  }
};