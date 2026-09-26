// Spec-Sight engine — SpecNo, built in.
//
// The roast scan path (autoSample) measures each element's band energy inside
// its declared range at the 22050 Hz scan rate and reports the band's peak —
// so overlapping elements report the SAME peak (the shared-peak artifact the
// scan only detects, never resolves), and anything above 11 kHz (hi-hats, air)
// is invisible below the scan rate's Nyquist. That gap is why every
// authoritative measurement was outsourced to the external Spec-Sight-Lab
// (SpecNo) app. This engine brings the SpecNo capability native:
//
//   FULL SCAN   — decodes at the SOURCE rate (streaming for WAVs), so the
//                 whole spectrum up to Nyquist is measured, and the 7 standard
//                 zones are scanned whether or not an element is declared.
//   REAL PEAK   — per FFT frame, spectral peaks are extracted with local-max
//   SEPARATION    prominence and ATTRIBUTED to elements; when two elements'
//                 ranges claim the same physical peak, the element whose range
//                 center is closer keeps it and the other element claims its
//                 best DISTINCT in-band peak — separation happens at
//                 measurement time, not as a post-hoc artifact flag.
//   OFF-THREAD  — the frame loop runs in a Web Worker (specSightScanWorker),
//                 so the page stays interactive and audio keeps playing while a
//                 scan grinds through thousands of FFTs. If workers are
//                 unavailable, an in-thread fallback yields between batches.
//
// Output speaks the SpecNo element shape ({element, declared_range,
// measured_peak_hz, measured_energy, within_lock, note} plus time_series and
// peak_timestamp), so results can be consumed by ingestSpectralAnalysis
// exactly like a SpecNo pull. Collisions use the same ≥70%-of-own-peak
// co-occurrence definition SpecNo's own detectCollisions uses.
//
// Memory: PCM is the only full-size allocation (mono at source rate —
// ~10MB/minute). Frames are analyzed streaming over that one buffer in the
// worker; peak histograms and 250ms windows are the only accumulators.

import { streamWavOrCollect } from '@/lib/streamingWavDecode';
import { ZONES } from '@/lib/spectralAnalysis';
import { analyzePCM, FFT_SIZE } from '@/lib/specSightAnalyzeCore';
import { computeInseparablePairs } from '@/lib/spectralSeparability';

// ── Audio load: mono PCM at the SOURCE rate ──────────────────────────────────
async function loadMonoNative(url) {
  let response;
  try {
    response = await fetch(url);
  } catch (e) {
    throw new Error(`AUDIO_FETCH_NETWORK: ${e?.message || e}`);
  }
  if (!response.ok) throw new Error(`AUDIO_FETCH_HTTP_${response.status}`);
  if (response.body && typeof response.body.getReader === 'function') {
    const res = await streamWavOrCollect(response, { nativeRate: true });
    if (res.wav) return { data: res.wav.getChannelData(0), rate: res.wav.sampleRate, via: 'streaming_wav_native' };
    return decodeFallback(res.fallback);
  }
  return decodeFallback(await response.arrayBuffer());
}

async function decodeFallback(arrayBuffer) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const buf = await ctx.decodeAudioData(arrayBuffer);
    const out = new Float32Array(buf.length);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < out.length; i++) out[i] += d[i] / buf.numberOfChannels;
    }
    return { data: out, rate: buf.sampleRate, via: 'decode_audio_data' };
  } finally {
    ctx.close();
  }
}

// ── Lock map normalization ───────────────────────────────────────────────────
export function normalizeLockMap(lockMap) {
  const list = Array.isArray(lockMap) ? lockMap : [];
  const out = [];
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const name = entry.element || entry.name;
    if (!name) continue;
    let range = entry.hz_range || entry.hzRange || entry.range;
    if (typeof range === 'string') {
      const nums = range.match(/\d+(?:\.\d+)?/g);
      range = nums && nums.length >= 2 ? [parseFloat(nums[0]), parseFloat(nums[1])] : null;
    }
    if (!Array.isArray(range) || range.length < 2 || !isFinite(range[0]) || !isFinite(range[1])) continue;
    const lo = Math.min(range[0], range[1]);
    const hi = Math.max(range[0], range[1]);
    out.push({ element: String(name), lo, hi, center: (lo + hi) / 2 });
  }
  if (out.length > 0) return out;
  return ZONES.map((z) => ({ element: z.key, lo: z.min, hi: z.max, center: (z.min + z.max) / 2 }));
}

// ── Worker orchestration ─────────────────────────────────────────────────────
function runAnalysisWorker(data, rate, elements, onProgress) {
  return new Promise((resolve, reject) => {
    let worker;
    try {
      worker = new Worker(new URL('./specSightScanWorker.js', import.meta.url), { type: 'module' });
    } catch (e) {
      reject(e);
      return;
    }
    let settled = false;
    worker.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.type === 'progress') {
        if (onProgress) onProgress(m.frames, m.total);
        return;
      }
      if (settled) return;
      settled = true;
      worker.terminate();
      if (m.type === 'result') resolve(m.result);
      else reject(new Error(m.message || 'spec-sight worker failed'));
    };
    worker.onerror = (ev) => {
      if (settled) return;
      settled = true;
      worker.terminate();
      reject(new Error(ev?.message || 'spec-sight worker failed'));
    };
    // Structured clone (not transfer) — the main thread keeps its PCM copy so
    // the in-thread fallback can still run if the worker fails mid-scan.
    worker.postMessage({ data, rate, elements });
  });
}

// ── The scan ────────────────────────────────────────────────────────────────
export async function runSpecSightScan({ audioUrl, lockMap, onProgress } = {}) {
  if (!audioUrl) throw new Error('audioUrl is required');
  const elements = normalizeLockMap(lockMap);
  const { data, rate, via } = await loadMonoNative(audioUrl);

  let core;
  try {
    core = await runAnalysisWorker(data, rate, elements, onProgress);
  } catch (e) {
    // Worker unavailable or failed — analyze in-thread, yielding between
    // batches so the page keeps responding instead of hard-freezing.
    core = await analyzePCM({
      data,
      rate,
      elements,
      onProgress: async (f, total) => {
        if (onProgress) onProgress(f, total);
        await new Promise((r) => setTimeout(r, 0));
      },
    });
  }

  return {
    engine: 'spec-sight-native-v1',
    elements: core.elements,
    zones: core.zones,
    collisions: core.collisions,
    // SEPARABILITY: computed in the analysis core; when the core already
    // returned pairs (or an incoming result carries them), use them — never
    // recompute.
    inseparable_pairs: Array.isArray(core.inseparable_pairs)
      ? core.inseparable_pairs
      : computeInseparablePairs(core.elements),
    scan_info: {
      engine: 'spec-sight-native-v1',
      sample_rate: rate,
      duration_sec: core.durationSec,
      frames: core.frames,
      fft_size: FFT_SIZE,
      hz_per_bin: core.hzPerBin,
      decoded_via: via,
      energy_normalization: 'relative to the loudest element (1.00)',
      scanned_at: new Date().toISOString(),
    },
  };
}

// SpecNo ingest shape — the exact payload ingestSpectralAnalysis validates.
export function toSpecnoIngestPayload(scan, trackId) {
  return {
    source: 'specno',
    track_id: trackId,
    elements: scan.elements.map((el) => ({
      element: el.element,
      declared_range: el.declared_range,
      measured_peak_hz: el.measured_peak_hz,
      measured_energy: el.measured_energy,
      within_lock: el.within_lock,
      note: `Spec-Sight native (${scan.scan_info.engine}, ${scan.scan_info.sample_rate}Hz full-rate scan): ${el.note || 'peak separated per-frame attribution'}`,
    })),
    engine: scan.scan_info.engine,
    scan_info: scan.scan_info,
    // Separability travels with the payload so the ingest stores the pairs the
    // scan measured — consumers then honor them without recomputing.
    ...(Array.isArray(scan.inseparable_pairs) ? { inseparable_pairs: scan.inseparable_pairs } : {}),
  };
}