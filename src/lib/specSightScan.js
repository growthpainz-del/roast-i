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
//
// Output speaks the SpecNo element shape ({element, declared_range,
// measured_peak_hz, measured_energy, within_lock, note} plus time_series and
// peak_timestamp), so results can be consumed by ingestSpectralAnalysis
// exactly like a SpecNo pull. Collisions use the same ≥70%-of-own-peak
// co-occurrence definition SpecNo's own detectCollisions uses.
//
// Memory: PCM is the only full-size allocation (mono at source rate —
// ~10MB/minute). Frames are analyzed streaming over that one buffer; peak
// histograms and 250ms windows are the only accumulators.

import { streamWavOrCollect } from '@/lib/streamingWavDecode';
import { ZONES } from '@/lib/spectralAnalysis';

const FFT_SIZE = 4096;
const HOP = 1024;
const WINDOW_SEC = 0.25;
const PEAK_FRAME_FLOOR = 0.01; // ignore spectral peaks below this fraction of the frame max
const SHARED_TOL_HZ = 25;      // peaks closer than this across elements = same physical peak
const DISTINCT_MIN_HZ = 30;    // a separated element must claim a peak at least this far from the winner's
const COLLISION_SELF_RATIO = 0.70; // SpecNo doctrine: co-occurrence at >=70% of own peak
const PRESENCE_FLOOR_RATIO = 0.05; // element must hold this much of the loudest element's mean energy to collide
const HIST_BIN_HZ = 10;

// ── FFT (iterative radix-2, precomputed tables) ─────────────────────────────
function makeFFT(n) {
  const levels = Math.log2(n) | 0;
  const cosTable = new Float32Array(n / 2);
  const sinTable = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cosTable[i] = Math.cos((2 * Math.PI * i) / n);
    sinTable[i] = Math.sin((2 * Math.PI * i) / n);
  }
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < levels; b++) r = (r << 1) | ((i >>> b) & 1);
    rev[i] = r;
  }
  return function fft(re, im) {
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) {
        let t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    for (let size = 2; size <= n; size *= 2) {
      const half = size / 2;
      const step = n / size;
      for (let i = 0; i < n; i += size) {
        for (let j = i, k = 0; j < i + half; j++, k += step) {
          const l = j + half;
          const tre = re[l] * cosTable[k] + im[l] * sinTable[k];
          const tim = -re[l] * sinTable[k] + im[l] * cosTable[k];
          re[l] = re[j] - tre;
          im[l] = im[j] - tim;
          re[j] += tre;
          im[j] += tim;
        }
      }
    }
  };
}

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

// ── Mode helper for per-element separation bookkeeping ──────────────────────
function topTally(map) {
  let best = null;
  for (const [key, count] of map) {
    if (!best || count > best.count) best = { key, count };
  }
  return best;
}

// ── The scan ────────────────────────────────────────────────────────────────
export async function runSpecSightScan({ audioUrl, lockMap, onProgress } = {}) {
  if (!audioUrl) throw new Error('audioUrl is required');
  const elements = normalizeLockMap(lockMap);
  const { data, rate, via } = await loadMonoNative(audioUrl);

  const fft = makeFFT(FFT_SIZE);
  const re = new Float32Array(FFT_SIZE);
  const im = new Float32Array(FFT_SIZE);
  const mags = new Float32Array(FFT_SIZE / 2 + 1);
  const hann = new Float32Array(FFT_SIZE);
  for (let i = 0; i < FFT_SIZE; i++) hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)));
  const hzPerBin = rate / FFT_SIZE;
  const bins = mags.length;
  const nyquist = rate / 2;

  // Per-element accumulators
  const acc = elements.map((el) => ({
    el,
    hist: new Float32Array(Math.ceil(nyquist / HIST_BIN_HZ) + 2),
    frameEnergySum: 0,
    frames: 0,
    strongest: null, // { hz, mag, time }
    separatedFrom: new Map(), // winner element name -> frames
    sharedWith: new Map(),     // winner element name -> frames
    separatedHz: null,
    sharedHz: null,
  }));
  const zoneAcc = ZONES.map((z) => ({ z, sum: 0, frames: 0 }));
  const winSums = elements.map(() => []);
  const zoneWinSums = ZONES.map(() => []);

  const frameCount = data.length >= FFT_SIZE
    ? Math.floor((data.length - FFT_SIZE) / HOP) + 1
    : 1;

  for (let f = 0; f < frameCount; f++) {
    const start = f * HOP;
    for (let i = 0; i < FFT_SIZE; i++) {
      const s = start + i < data.length ? data[start + i] : 0;
      re[i] = s * hann[i];
      im[i] = 0;
    }
    fft(re, im);

    let frameMax = 0;
    for (let b = 0; b < bins; b++) {
      const m = Math.sqrt(re[b] * re[b] + im[b] * im[b]);
      mags[b] = m;
      if (m > frameMax) frameMax = m;
    }
    const frameTime = (start + FFT_SIZE / 2) / rate;
    const wIdx = Math.floor(frameTime / WINDOW_SEC);
    const floor = frameMax * PEAK_FRAME_FLOOR;

    // Spectral peaks: local maxima over ±2 bins, above the frame floor,
    // strongest-first (cap keeps attribution cheap on dense spectra).
    const peaks = [];
    for (let b = 2; b < bins - 2 && peaks.length < 40; b++) {
      const hz = b * hzPerBin;
      if (hz < 15 || hz > nyquist - 5) continue;
      const m = mags[b];
      if (m < floor) continue;
      if (m > mags[b - 1] && m >= mags[b + 1] && m > mags[b - 2] && m >= mags[b + 2]) peaks.push({ hz, mag: m });
    }
    peaks.sort((a, b) => b.mag - a.mag);

    // Per-frame attribution + separation
    const chosen = acc.map((a) => {
      let best = null;
      for (const p of peaks) {
        if (p.hz >= a.el.lo && p.hz <= a.el.hi) { best = p; break; }
      }
      return { a, best };
    });
    for (let i = 0; i < chosen.length; i++) {
      const ci = chosen[i];
      if (!ci.best) continue;
      for (let j = i + 1; j < chosen.length; j++) {
        const cj = chosen[j];
        if (!cj.best) continue;
        if (Math.abs(ci.best.hz - cj.best.hz) >= SHARED_TOL_HZ) continue;
        // Same physical peak claimed by two elements — the range whose center
        // is closer keeps it; the other looks for a DISTINCT in-band peak.
        const di = Math.abs(ci.a.el.center - ci.best.hz);
        const dj = Math.abs(cj.a.el.center - cj.best.hz);
        const loser = di <= dj ? cj : ci;
        const winner = di <= dj ? ci : cj;
        const sharedHz = winner.best.hz;
        let alt = null;
        for (const p of peaks) {
          if (p.hz >= loser.a.el.lo && p.hz <= loser.a.el.hi && Math.abs(p.hz - sharedHz) >= DISTINCT_MIN_HZ) { alt = p; break; }
        }
        if (alt) {
          loser.best = alt;
          loser.a.separatedFrom.set(winner.a.el.element, (loser.a.separatedFrom.get(winner.a.el.element) || 0) + 1);
          loser.a.separatedHz = sharedHz;
        } else {
          loser.a.sharedWith.set(winner.a.el.element, (loser.a.sharedWith.get(winner.a.el.element) || 0) + 1);
          loser.a.sharedHz = sharedHz;
        }
      }
    }

    // Accumulate: peak histograms, band energies, zone energies, windows
    for (const c of chosen) {
      const { a, best } = c;
      let bandSum = 0;
      let bandCount = 0;
      const bLo = Math.max(1, Math.ceil(a.el.lo / hzPerBin));
      const bHi = Math.min(bins - 1, Math.floor(a.el.hi / hzPerBin));
      for (let b = bLo; b <= bHi; b++) { bandSum += mags[b]; bandCount++; }
      const bandEnergy = bandCount > 0 ? bandSum / bandCount : 0;
      a.frameEnergySum += bandEnergy;
      a.frames++;
      const ws = winSums[elements.indexOf(a.el)];
      if (ws[wIdx] === undefined) ws[wIdx] = { sum: 0, n: 0 };
      ws[wIdx].sum += bandEnergy;
      ws[wIdx].n++;
      if (best) {
        a.hist[Math.min(a.hist.length - 1, Math.max(0, Math.round(best.hz / HIST_BIN_HZ)))] += best.mag;
        if (!a.strongest || best.mag > a.strongest.mag) a.strongest = { hz: best.hz, mag: best.mag, time: frameTime };
      }
    }
    for (const za of zoneAcc) {
      let sum = 0, n = 0;
      const bLo = Math.max(1, Math.ceil(za.z.min / hzPerBin));
      const bHi = Math.min(bins - 1, Math.floor(za.z.max / hzPerBin));
      for (let b = bLo; b <= bHi; b++) { sum += mags[b]; n++; }
      const e = n > 0 ? sum / n : 0;
      za.sum += e;
      za.frames++;
      const zw = zoneWinSums[ZONES.indexOf(za.z)];
      if (zw[wIdx] === undefined) zw[wIdx] = { sum: 0, n: 0 };
      zw[wIdx].sum += e;
      zw[wIdx].n++;
    }

    if (onProgress && f % 128 === 127) {
      onProgress(f + 1, frameCount);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  if (onProgress) onProgress(frameCount, frameCount);

  // ── Aggregate: normalize energies, resolve measured peaks, notes ──
  const meanEnergies = acc.map((a) => (a.frames > 0 ? a.frameEnergySum / a.frames : 0));
  const maxMean = Math.max(...meanEnergies, 0);
  const windowCount = Math.max(1, Math.ceil((data.length / rate) / WINDOW_SEC));
  const elWindows = winSums.map((ws, i) => {
    const arr = new Array(windowCount).fill(0);
    ws.forEach((w, idx) => { if (w && w.n > 0) arr[idx] = w.sum / w.n; });
    const max = Math.max(...arr, 0);
    return arr.map((v) => (max > 0 ? v / max : 0));
  });
  const zoneWindows = zoneWinSums.map((zw) => {
    const arr = new Array(windowCount).fill(0);
    zw.forEach((w, idx) => { if (w && w.n > 0) arr[idx] = w.sum / w.n; });
    const max = Math.max(...arr, 0);
    return arr.map((v) => (max > 0 ? v / max : 0));
  });

  const outElements = acc.map((a, i) => {
    // Measured peak: magnitude-weighted histogram argmax, refined by a
    // weighted centroid over the neighboring bins (sub-10Hz precision).
    let peakHz = null;
    let histMax = -1;
    for (let b = 0; b < a.hist.length; b++) {
      if (a.hist[b] > histMax) { histMax = a.hist[b]; peakHz = b * HIST_BIN_HZ; }
    }
    if (histMax <= 0) {
      peakHz = null;
    } else {
      const c = Math.round(peakHz / HIST_BIN_HZ);
      let wsum = 0, hsum = 0;
      for (let b = c - 1; b <= c + 1; b++) {
        if (b < 0 || b >= a.hist.length || a.hist[b] <= 0) continue;
        wsum += a.hist[b];
        hsum += a.hist[b] * b * HIST_BIN_HZ;
      }
      if (wsum > 0) peakHz = hsum / wsum;
    }
    const withinLock = peakHz !== null && peakHz >= a.el.lo && peakHz <= a.el.hi;
    const parts = [];
    const sepTop = topTally(a.separatedFrom);
    if (sepTop) parts.push(`peak separated from a shared ${a.separatedHz != null ? a.separatedHz.toFixed(0) : '?'}Hz region also claimed by ${sepTop.key} (${sepTop.count} frames)`);
    const sharedTop = topTally(a.sharedWith);
    if (sharedTop) parts.push(`no distinct in-band peak found in ${sharedTop.count} frames — shares the ${a.sharedHz != null ? a.sharedHz.toFixed(0) : '?'}Hz region with ${sharedTop.key}`);
    if (peakHz === null) parts.push('no in-band spectral peaks above floor in this render — element inaudible');
    return {
      element: a.el.element,
      declared_range: [a.el.lo, a.el.hi],
      measured_peak_hz: peakHz !== null ? Math.round(peakHz * 10) / 10 : null,
      measured_energy: maxMean > 0 ? Math.round((meanEnergies[i] / maxMean) * 1000) / 1000 : 0,
      within_lock: withinLock,
      peak_timestamp: a.strongest ? Math.round(a.strongest.time * 10) / 10 : null,
      time_series: elWindows[i],
      note: parts.join(' · '),
    };
  });

  // ── Collisions: co-occurrence at >=70% of each element's own peak window ──
  const ownMaxWin = elWindows.map((w) => Math.max(...w, 0));
  const activeByWindow = [];
  for (let w = 0; w < windowCount; w++) {
    const active = [];
    outElements.forEach((el, i) => {
      if (el.measured_energy <= 0) return;
      if (meanEnergies[i] < PRESENCE_FLOOR_RATIO * maxMean) return;
      if (ownMaxWin[i] > 0 && elWindows[i][w] >= COLLISION_SELF_RATIO * ownMaxWin[i]) active.push(el.element);
    });
    activeByWindow.push(active);
  }
  const collisions = [];
  let cw = -1;
  for (let w = 0; w < windowCount; w++) {
    if (activeByWindow[w].length >= 2) {
      if (cw >= 0 && collisions[cw].end_sec >= w * WINDOW_SEC) {
        collisions[cw].end_sec = (w + 1) * WINDOW_SEC;
        for (const n of activeByWindow[w]) if (!collisions[cw].elements.includes(n)) collisions[cw].elements.push(n);
      } else {
        collisions.push({ start_sec: Math.round(w * WINDOW_SEC * 10) / 10, end_sec: Math.round((w + 1) * WINDOW_SEC * 10) / 10, elements: [...activeByWindow[w]] });
        cw = collisions.length - 1;
      }
    }
  }

  return {
    engine: 'spec-sight-native-v1',
    elements: outElements,
    zones: ZONES.map((z, i) => ({ zone: z.key, hz_range: [z.min, z.max], time_series: zoneWindows[i] })),
    collisions,
    scan_info: {
      engine: 'spec-sight-native-v1',
      sample_rate: rate,
      duration_sec: Math.round((data.length / rate) * 10) / 10,
      frames: frameCount,
      fft_size: FFT_SIZE,
      hz_per_bin: Math.round(hzPerBin * 100) / 100,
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
  };
}