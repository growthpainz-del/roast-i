// Browser DSP for spectral analysis using Web Audio API (OfflineAudioContext).
// Pure logic functions are also exported for frontend timeline rendering.
// build: 2026-07-31 — bin-clamp fix (ceil(min)/floor(max)) confirmed in source;
// this marker forces a fresh content-hashed bundle so cached pre-fix chunks bust.
import { streamWavOrCollect } from '@/lib/streamingWavDecode';
import { computeInseparablePairs, separableActive } from '@/lib/spectralSeparability';

const WINDOW_SECONDS = 0.250;
const COLLISION_THRESHOLD = 0.70;
const COLLISION_MIN_ELEMENTS = 3;

// ─── Browser-only DSP ─────────────────────────────────────────────────────────

// Scan-rate decode context: pinned to 22050 Hz, the rate autoSample's
// downsampleMono would produce anyway. Decoding directly at this rate keeps
// the decoded PCM at ~1/4 the size of a full-rate stereo decode (a 4-minute
// track drops from ~92MB+ of float32 to ~21MB) — the transient allocation
// peak that was killing the tab during MP3 uploads. Browsers resample inside
// decodeAudioData when the context carries an explicit sampleRate; engines
// that reject the option fall back to a default-rate context (the scan then
// downsamples as before).
const SCAN_SAMPLE_RATE = 22050;
export function createScanAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  try {
    return new AudioCtx({ sampleRate: SCAN_SAMPLE_RATE });
  } catch (_) {
    return new AudioCtx();
  }
}

// Mix an AudioBuffer down to mono Float32Array. Computed ONCE in autoSample and
// shared across all element renders — avoids re-mixing the full track per element.
function mixToMono(audioBuffer) {
  const numCh = audioBuffer.numberOfChannels;
  const length = audioBuffer.length;
  const out = new Float32Array(length);
  for (let ch = 0; ch < numCh; ch++) {
    const data = audioBuffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      out[i] += data[i] / numCh;
    }
  }
  return out;
}

// Downsample a mono Float32Array to a lower sample rate via OfflineAudioContext.
// Large WAVs (4+ min / 40MB+) make 5 sequential full-length bandpass renders OOM
// or hang the tab — rendering at 22050 Hz halves memory and render time with no
// loss for elements below 11 kHz (vocals, bass, mids). Skipped when already low-rate.
async function downsampleMono(monoData, srcRate, targetRate = 22050) {
  if (!monoData || srcRate <= targetRate) return { data: monoData, rate: srcRate };
  const outLen = Math.max(1, Math.floor(monoData.length * targetRate / srcRate));
  const offlineCtx = new OfflineAudioContext(1, outLen, targetRate);
  const inBuf = offlineCtx.createBuffer(1, monoData.length, srcRate);
  inBuf.getChannelData(0).set(monoData);
  const src = offlineCtx.createBufferSource();
  src.buffer = inBuf;
  src.connect(offlineCtx.destination);
  src.start(0);
  const rendered = await offlineCtx.startRendering();
  return { data: rendered.getChannelData(0), rate: targetRate };
}

// Render pre-mixed mono PCM through a bandpass filter and return filtered PCM.
// Uses copyToChannel to avoid re-mixing per element.
async function renderBandpass(monoData, sampleRate, centerFreq, q) {
  const offlineCtx = new OfflineAudioContext(1, monoData.length, sampleRate);
  const monoBuf = offlineCtx.createBuffer(1, monoData.length, sampleRate);
  monoBuf.getChannelData(0).set(monoData);

  const source = offlineCtx.createBufferSource();
  source.buffer = monoBuf;

  const filter = offlineCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = centerFreq;
  filter.Q.value = q;

  source.connect(filter);
  filter.connect(offlineCtx.destination);
  source.start(0);

  const rendered = await offlineCtx.startRendering();
  return rendered.getChannelData(0);
}

// Compute RMS energy in fixed-size windows from PCM data.
function windowEnergy(pcmData, sampleRate, windowSec = WINDOW_SECONDS) {
  const windowSize = Math.floor(sampleRate * windowSec);
  const numWindows = Math.floor(pcmData.length / windowSize);
  const energy = new Float32Array(numWindows);
  for (let i = 0; i < numWindows; i++) {
    let sum = 0;
    const start = i * windowSize;
    for (let j = 0; j < windowSize; j++) {
      const s = pcmData[start + j];
      sum += s * s;
    }
    energy[i] = Math.sqrt(sum / windowSize);
  }
  return Array.from(energy);
}

// Extract mono PCM samples for a given sample range from an AudioBuffer.
function getMonoWindow(audioBuffer, startSample, length) {
  const out = new Float32Array(length);
  const numCh = audioBuffer.numberOfChannels;
  for (let ch = 0; ch < numCh; ch++) {
    const data = audioBuffer.getChannelData(ch);
    const end = Math.min(startSample + length, data.length);
    for (let i = 0; i < end - startSample; i++) {
      out[i] += data[startSample + i] / numCh;
    }
  }
  return out;
}

// In-place radix-2 Cooley–Tukey FFT. re/im must be same length (power of 2).
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len;
    const wRe = Math.cos(ang), wIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let curRe = 1, curIm = 0;
      const half = len >> 1;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j], uIm = im[i + j];
        const vRe = re[i + j + half] * curRe - im[i + j + half] * curIm;
        const vIm = re[i + j + half] * curIm + im[i + j + half] * curRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const newRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = newRe;
      }
    }
  }
}

// Find the dominant frequency within [lowHz, highHz] from a mono PCM window.
// Applies a Hann window, zero-pads to next power of 2, runs FFT, returns the
// frequency bin with the highest magnitude inside the declared range.
function measurePeakFrequency(pcmWindow, sampleRate, lowHz, highHz) {
  // Guard: invalid or degenerate ranges ([0,0], low>=high) produce a collapsed
  // search window (lowBin=1, highBin=0) where the loop never runs and every
  // element returns the same default bin — the "all peaks identical" bug.
  if (!Number.isFinite(lowHz) || !Number.isFinite(highHz) || lowHz <= 0 || highHz <= lowHz) return null;
  const n = pcmWindow.length;
  if (n < 4) return null;
  const paddedLen = 1 << Math.ceil(Math.log2(n));
  const re = new Float32Array(paddedLen);
  const im = new Float32Array(paddedLen);
  for (let i = 0; i < n; i++) {
    const hann = 0.5 * (1 - Math.cos(2 * Math.PI * i / Math.max(n - 1, 1)));
    re[i] = pcmWindow[i] * hann;
  }
  fft(re, im);
  const numBins = paddedLen >> 1;
  const binWidth = sampleRate / paddedLen;
  // Clamp bins INSIDE the declared band (ceil the floor, floor the ceiling).
  // floor(low) + ceil(high) widens past the band edges and lets a neighboring
  // band's dominant peak leak in — the "peak outside its own range" collapse
  // bug that stamps one bin onto every element whose range touches it.
  const lowBin = Math.max(Math.ceil(lowHz / binWidth), 1);
  const highBin = Math.min(Math.floor(highHz / binWidth), numBins - 1);
  const searchHi = Math.max(highBin, lowBin);
  let maxMag = 0, peakBin = lowBin;
  for (let b = lowBin; b <= searchHi; b++) {
    const mag = Math.sqrt(re[b] * re[b] + im[b] * im[b]);
    if (mag > maxMag) { maxMag = mag; peakBin = b; }
  }
  return Math.round(peakBin * binWidth);
}

// Sample a single element: bandpass → window energy → peak detection → FFT peak Hz.
export async function autoSampleElement(audioBuffer, element, hzRange, monoData = null, sampleRate = null) {
  const [lowHz, highHz] = hzRange;

  // Guard: [0,0] or degenerate ranges (low>=high) can't be bandpass-filtered or
  // FFT-searched meaningfully. Without this, every element with [0,0] gets the
  // same garbage peak (bandpass at 1Hz, FFT search window collapses to 1 bin).
  const rangeValid = Number.isFinite(lowHz) && Number.isFinite(highHz) && lowHz > 0 && highHz > lowHz;
  if (!rangeValid) {
    return {
      element,
      time_series: [],
      peak_timestamp: 0,
      declared_range: [lowHz, highHz],
      measured_peak_hz: null,
      measured_energy: 0,
      within_lock: false,
      invalid_range: true,
    };
  }

  const sr = sampleRate || audioBuffer.sampleRate;
  const mono = monoData || mixToMono(audioBuffer);

  const centerFreq = Math.max((lowHz + highHz) / 2, 1);
  const bandwidth = Math.max(highHz - lowHz, 1);
  const q = Math.max(centerFreq / bandwidth, 0.1);

  const pcmData = await renderBandpass(mono, sr, centerFreq, q);
  const timeSeries = windowEnergy(pcmData, sr);

  const peak = Math.max(...timeSeries, 0);
  const peakIdx = timeSeries.indexOf(peak);
  const peakTimestamp = peakIdx * WINDOW_SECONDS;

  // Measure peak frequency from the BANDPASS-FILTERED signal, not the raw mix.
  // The bandpass filter isolates this element's frequency range. Running FFT on
  // the raw mix instead finds the single loudest bin in the whole render and
  // stamps it onto every element whose declared range contains it — causing
  // false collisions (confirmed across 3 runs, 2026-07-14).
  // The bandpass output is NOT biased toward the filter center: the filter
  // attenuates frequencies away from center but does not create energy there,
  // so the spectral peak of the filtered signal reflects the element's true
  // dominant frequency within its declared range.
  const windowSamples = Math.floor(sr * WINDOW_SECONDS);
  const peakStartSample = peakIdx * windowSamples;
  const peakPcm = pcmData.slice(peakStartSample, peakStartSample + windowSamples);
  const measuredPeakHz = measurePeakFrequency(peakPcm, sr, lowHz, highHz);

  return {
    element,
    time_series: timeSeries,
    peak_timestamp: parseFloat(peakTimestamp.toFixed(2)),
    declared_range: [lowHz, highHz],
    measured_peak_hz: measuredPeakHz,
    measured_energy: parseFloat(peak.toFixed(3)),
    within_lock: true,
  };
}

// ─── MODULE 2: DUPLICATE_PEAK_GUARD ─────────────────────────────────────────
// Post-sampling pass: detect elements sharing identical measured_peak_hz across
// non-identical declared ranges. These are ingest artifacts (observed: 4-way collapse
// at 2713Hz, kick=sub_bass at 59/59 across runs) that produce false buried-element
// flags and false spectral locks.
//
// Severity:
//   "artifact_likely" — declared ranges barely overlap (<50% of shared_band threshold)
//   "review"          — ranges substantially overlap (shared-band neighbors)
//
// Warnings are ADVISORY only — never auto-corrected. specno-sourced data
// (source: spectrogram_trainer) still reports warnings but is NOT excluded from
// production flags (canary use — SpecNo has never triggered this).

export function detectSharedPeaks(elements, source) {
  if (!Array.isArray(elements) || elements.length < 2) return [];

  // Group elements by their measured_peak_hz value
  const byPeak = {};
  for (const el of elements) {
    if (typeof el.measured_peak_hz !== 'number') continue;
    const key = el.measured_peak_hz;
    if (!byPeak[key]) byPeak[key] = [];
    byPeak[key].push(el);
  }

  const warnings = [];
  for (const [hz, group] of Object.entries(byPeak)) {
    if (group.length < 2) continue;

    // Skip groups where ALL elements have identical declared ranges
    // (same element declared twice — already handled by dedup elsewhere)
    const firstRange = JSON.stringify(group[0].declared_range);
    if (group.every(e => JSON.stringify(e.declared_range) === firstRange)) continue;

    // Compute severity: check range overlap for each pair
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i].declared_range;
        const b = group[j].declared_range;
        let severity = 'artifact_likely';
        if (Array.isArray(a) && Array.isArray(b) && a.length >= 2 && b.length >= 2) {
          const overlapMin = Math.max(a[0], b[0]);
          const overlapMax = Math.min(a[1], b[1]);
          if (overlapMax > overlapMin) {
            const overlapWidth = overlapMax - overlapMin;
            const smallerWidth = Math.min(a[1] - a[0], b[1] - b[0]);
            const ratio = smallerWidth > 0 ? overlapWidth / smallerWidth : 0;
            if (ratio >= SHARED_BAND_OVERLAP_THRESHOLD) severity = 'review';
          }
        }
        warnings.push({
          hz: Number(hz),
          shared_with: group.map(e => e.element),
          severity,
          is_specno: source === 'specno',
        });
      }
    }
  }

  // Deduplicate: one warning per unique element
  const seenElements = new Set();
  const deduped = [];
  for (const w of warnings) {
    for (const el of w.shared_with) {
      if (!seenElements.has(el)) {
        seenElements.add(el);
        deduped.push({ element: el, ...w });
      }
    }
  }
  return deduped;
}

// Attach shared_peak_warning to each element result that triggered a shared-peak hit.
// Elements from specno source still receive the warning but are NOT excluded from
// production flags. local_dsp elements with a warning are flagged as untrustworthy.
function applySharedPeakWarnings(results, source) {
  const warnings = detectSharedPeaks(results, source);
  if (warnings.length === 0) return results;
  const warningMap = {};
  for (const w of warnings) warningMap[w.element] = w;
  return results.map(r => {
    const w = warningMap[r.element];
    if (!w) return r;
    return { ...r, shared_peak_warning: { shared_with: w.shared_with, hz: w.hz, severity: w.severity } };
  });
}

// Run autoSample for every element in the lock map.
// Mixes to mono ONCE (expensive) then renders elements sequentially to avoid
// allocating multiple full-length OfflineAudioContext buffers simultaneously —
// that caused tab crashes on large WAV files (12 parallel contexts × 30MB+ each).
export async function autoSample(audioBuffer, lockMap, source) {
  const fullMono = mixToMono(audioBuffer);
  const sr = audioBuffer.sampleRate;
  // Downsample once before the element loop so 5 bandpass renders run at half
  // length/memory — the difference between completing and OOM-crashing on a
  // 4-minute / 40MB+ WAV. Original full-rate buffer stays referenced by
  // autoSampleElement only when monoData is null (not the case here).
  const { data: monoData, rate: effectiveSr } = await downsampleMono(fullMono, sr);
  const results = [];
  for (const entry of lockMap) {
    const hz = entry.hz_range || entry.hzRange || [0, 0];
    const result = await autoSampleElement(audioBuffer, entry.element, hz, monoData, effectiveSr);
    results.push(result);
  }
  const warned = applySharedPeakWarnings(results, source);
  // SEPARABILITY (Spec-Sight parity): Pearson r between every element pair's
  // time series — pairs at r >= 0.9 are stored on the result as
  // inseparable_pairs so every consumer can suppress collision/burial/crowding
  // claims between them. Attached to the returned array; producers that
  // serialize (buildLockMapAnalysis, fan pre-scan saves) read it explicitly.
  warned.inseparable_pairs = computeInseparablePairs(warned);
  return warned;
}

// Decode an audio file URL into an AudioBuffer.
// Throws classified errors so the caller can distinguish failure modes:
// - 'NETWORK/CORS' — fetch itself threw (CORS block, DNS, timeout, offline).
// - 'HTTP_<status>' — server responded with an error status (404, 403, etc.).
//   Previously a 404 returned an HTML body that failed at decodeAudioData,
//   disguising the real cause as a generic decode error.
// - 'DECODE' — fetch + status OK, but the bytes aren't decodable audio.
export async function decodeAudioFromUrl(url) {
  let response;
  try {
    response = await fetch(url);
  } catch (networkErr) {
    // fetch() throws on network failure / CORS block / DNS / timeout — no response at all.
    const msg = networkErr?.message || String(networkErr);
    const corsHint = /fetch|network|cors|failed to fetch/i.test(msg) ? ' (likely CORS block or unreachable host)' : '';
    const err = new Error(`AUDIO_FETCH_NETWORK: ${msg}${corsHint} — url=${String(url).slice(0, 120)}`);
    err.code = 'NETWORK/CORS';
    err.cause = networkErr;
    throw err;
  }
  if (!response.ok) {
    const err = new Error(`AUDIO_FETCH_HTTP_${response.status}: ${response.statusText || 'error'} — url=${String(url).slice(0, 120)}`);
    err.code = `HTTP_${response.status}`;
    throw err;
  }
  const decodeArrayBuffer = async (arrayBuffer) => {
    const ctx = createScanAudioContext();
    try {
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      return audioBuffer;
    } catch (decodeErr) {
      const err = new Error(`AUDIO_DECODE_FAILED: ${decodeErr?.message || decodeErr} — url=${String(url).slice(0, 120)} (${arrayBuffer.byteLength} bytes received, likely not raw audio)`);
      err.code = 'DECODE';
      err.cause = decodeErr;
      throw err;
    } finally {
      ctx.close();
    }
  };
  // STREAMING WAV PATH (2026-09-22): uncompressed PCM WAVs — the format whose
  // full-rate decode OOM-killed tabs on large uploads — decode chunk-by-chunk
  // into the scan-rate mono buffer; the full-resolution decode never exists in
  // RAM. Non-WAV payloads come back as a complete ArrayBuffer and take the
  // exact same decodeAudioData path as before.
  if (response.body && typeof response.body.getReader === 'function') {
    const { wav, fallback } = await streamWavOrCollect(response);
    if (wav) return wav;
    return decodeArrayBuffer(fallback);
  }
  return decodeArrayBuffer(await response.arrayBuffer());
}

// Decode an audio URL, falling back to a server-side proxy when the browser
// blocks the direct fetch (Brave Shields / CORS). `invokeProxy(url)` must call
// the proxySunoAudio backend function and return its { data: { audio_base64,
// content_type, byte_length } } envelope. Only NETWORK/CORS failures are
// rescued — HTTP 404 and decode errors are re-thrown unchanged so genuine
// failures aren't masked.
export async function decodeAudioWithProxyRescue(url, invokeProxy) {
  try {
    return await decodeAudioFromUrl(url);
  } catch (err) {
    if (err?.code !== 'NETWORK/CORS') throw err;
    const proxyRes = await invokeProxy(url);
    const data = proxyRes?.data ?? proxyRes;
    const audioB64 = data?.audio_base64;
    if (!audioB64) throw err;
    const binStr = atob(audioB64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    const ctx = createScanAudioContext();
    try {
      return await ctx.decodeAudioData(bytes.buffer);
    } finally {
      ctx.close();
    }
  }
}

// ─── Pure logic (shared with backend function) ────────────────────────────────

export function detectCollisions(elementTimeSeries, threshold = COLLISION_THRESHOLD, windowSec = WINDOW_SECONDS, inseparablePairs) {
  const flags = [];
  if (!elementTimeSeries || elementTimeSeries.length === 0) return flags;
  const series = elementTimeSeries.map(e => e.time_series || []);
  const numWindows = Math.min(...series.map(s => s.length));
  if (numWindows === 0 || !isFinite(numWindows)) return flags;
  // SEPARABILITY: an incoming result may already carry inseparable_pairs
  // (Spec-Sight Lab export) — an ARRAY argument is authoritative and is
  // never recomputed; undefined means compute from these same series.
  const insep = Array.isArray(inseparablePairs) ? inseparablePairs : computeInseparablePairs(elementTimeSeries);
  const peaks = series.map(s => Math.max(...s, 0));
  for (let t = 0; t < numWindows; t++) {
    const active = [];
    for (let i = 0; i < elementTimeSeries.length; i++) {
      if (peaks[i] > 0 && series[i][t] >= peaks[i] * threshold) {
        const elemName = elementTimeSeries[i].element;
        // Deduplicate — duplicate lock map entries must not inflate the
        // active-element count or push the same element twice.
        if (!active.includes(elemName)) active.push(elemName);
      }
    }
    // Co-occurrence between inseparable elements (r >= 0.9) is the same
    // energy blob measured twice — both members drop out; only separable
    // co-active elements can make a collision flag.
    const separable = separableActive(active, insep);
    if (separable.length >= COLLISION_MIN_ELEMENTS) {
      flags.push({ timestamp: t * windowSec, window_index: t, elements: separable });
    }
  }
  return flags;
}

export function clusterCollisions(flags, gapThreshold = 1.0) {
  if (flags.length === 0) return [];
  const clusters = [];
  let cur = {
    start: flags[0].timestamp,
    end: flags[0].timestamp,
    elements: new Set(flags[0].elements),
    flag_count: 1,
  };
  for (let i = 1; i < flags.length; i++) {
    if (flags[i].timestamp - cur.end <= gapThreshold) {
      cur.end = flags[i].timestamp;
      cur.flag_count++;
      flags[i].elements.forEach(e => cur.elements.add(e));
    } else {
      clusters.push({
        start: parseFloat(cur.start.toFixed(2)),
        end: parseFloat(cur.end.toFixed(2)),
        elements: [...cur.elements],
        flag_count: cur.flag_count,
      });
      cur = {
        start: flags[i].timestamp,
        end: flags[i].timestamp,
        elements: new Set(flags[i].elements),
        flag_count: 1,
      };
    }
  }
  clusters.push({
    start: parseFloat(cur.start.toFixed(2)),
    end: parseFloat(cur.end.toFixed(2)),
    elements: [...cur.elements],
    flag_count: cur.flag_count,
  });
  return clusters;
}

// ─── Analysis Utilities (from BUILD_MANUAL §B2–B5) ───────────────────────────

// 7 standard frequency zones for zone-level analysis.
export const ZONES = [
  { key: 'sub_bass', hz_range: '20-60',       min: 20,    max: 60 },
  { key: 'bass',     hz_range: '60-250',      min: 60,    max: 250 },
  { key: 'low_mid',  hz_range: '250-800',     min: 250,   max: 800 },
  { key: 'mid',      hz_range: '800-2000',    min: 800,   max: 2000 },
  { key: 'hi_mid',   hz_range: '2000-5000',   min: 2000,  max: 5000 },
  { key: 'presence', hz_range: '5000-10000',  min: 5000,  max: 10000 },
  { key: 'air',      hz_range: '10000-20000', min: 10000, max: 20000 },
];

// Default element → frequency range mapping for common audio elements.
export const LOCK_MAP = {
  sub_bass:    [20, 80],
  bass:        [80, 250],
  kick:        [60, 100],
  snare:       [150, 250],
  clap:        [1000, 2500],
  hi_hat:      [8000, 16000],
  vocals:      [300, 3400],
  vocal_lead:  [300, 3400],
  vocal_harmony: [300, 3400],
  reverb_tail: [500, 8000],
  air:         [12000, 20000],
  pad:         [200, 2000],
  lead:        [800, 5000],
  synth:       [200, 5000],
  '808':       [30, 120],
  guitar:      [200, 5000],
  piano:       [100, 5000],
  strings:     [200, 8000],
  fx:          [100, 20000],
};

// Case-insensitive lock lookup with partial match.
// Returns { element, hz_range } or null.
export function lookupLock(tag) {
  if (!tag) return null;
  const t = String(tag).toLowerCase().replace(/[\s-]+/g, '_');
  for (const [key, range] of Object.entries(LOCK_MAP)) {
    const k = key.replace(/[\s-]+/g, '_');
    if (k === t || (k.length >= 4 && t.includes(k)) || (t.length >= 4 && k.includes(t))) {
      return { element: key, hz_range: range };
    }
  }
  return null;
}

// Map a frequency range to an HSL color (warm=low, cool=high).
export function elementColor(declaredRangeHz) {
  const [min, max] = Array.isArray(declaredRangeHz) ? declaredRangeHz : [0, 0];
  const midpoint = (min + max) / 2;
  const logMin = Math.log10(40);
  const logMax = Math.log10(12000);
  const logMid = Math.log10(Math.max(40, midpoint));
  const t = (logMid - logMin) / (logMax - logMin);
  const hue = 270 * Math.max(0, Math.min(1, t));
  return `hsl(${hue}, 70%, 55%)`;
}

// Parse a lock map from various JSON formats (6 accepted shapes per BUILD_MANUAL §B3).
// Returns { lockMap, trackId, sunoLink, parsed }.
export function parseLockMapJSON(jsonString) {
  if (Array.isArray(jsonString)) {
    return { lockMap: jsonString, trackId: null, sunoLink: null, parsed: jsonString };
  }
  let parsed = jsonString;
  if (typeof jsonString === 'string') {
    try { parsed = JSON.parse(jsonString); } catch (_) { return { lockMap: [], trackId: null, sunoLink: null, parsed: null }; }
  }
  if (!parsed || typeof parsed !== 'object') return { lockMap: [], trackId: null, sunoLink: null, parsed: null };

  // Format 1: { lock_map: [...] }
  if (Array.isArray(parsed.lock_map)) {
    return { lockMap: parsed.lock_map, trackId: parsed.track_id || null, sunoLink: parsed.suno_link || null, parsed };
  }
  // Format 2: { elements: [...] }
  if (Array.isArray(parsed.elements)) {
    return { lockMap: parsed.elements, trackId: parsed.track_id || null, sunoLink: parsed.suno_link || null, parsed };
  }
  // Format 3: { roaster: { lock_map: [...] } }
  if (parsed.roaster?.lock_map && Array.isArray(parsed.roaster.lock_map)) {
    return { lockMap: parsed.roaster.lock_map, trackId: parsed.roaster.track_id || null, sunoLink: parsed.roaster.suno_link || null, parsed };
  }
  // Format 4: { spectral_analysis: { elements: [...] } }
  if (parsed.spectral_analysis?.elements && Array.isArray(parsed.spectral_analysis.elements)) {
    return { lockMap: parsed.spectral_analysis.elements, trackId: parsed.spectral_analysis.track_id || null, sunoLink: parsed.spectral_analysis.suno_link || null, parsed };
  }
  // Format 5: { analysis: { declared_intent: { style_spec: "trap hat, 808..." } } }
  if (parsed.analysis?.declared_intent?.style_spec) {
    const styleSpec = parsed.analysis.declared_intent.style_spec;
    const lm = parseStyleSpecToLockMap(styleSpec);
    return { lockMap: lm, trackId: parsed.analysis.declared_intent.track_name || null, sunoLink: null, parsed };
  }
  // Format 6: plain array
  if (Array.isArray(parsed)) {
    return { lockMap: parsed, trackId: null, sunoLink: null, parsed };
  }
  return { lockMap: [], trackId: null, sunoLink: null, parsed };
}

// Parse a comma-separated style_spec into a lock map array using LOCK_MAP defaults.
function parseStyleSpecToLockMap(styleSpec) {
  if (!styleSpec || typeof styleSpec !== 'string') return [];
  const tokens = styleSpec.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
  const lockMap = [];
  const seen = new Set();
  for (const token of tokens) {
    const match = lookupLock(token);
    if (match && !seen.has(match.element)) {
      seen.add(match.element);
      lockMap.push({ element: match.element, hz_range: match.hz_range });
    }
  }
  return lockMap;
}

// Extract intent metadata (emotional_arc, arrangement_intent, etc.) from a parsed intent object.
export function extractIntentMetadata(parsed) {
  if (!parsed) return {};
  const intent = parsed.declared_intent || parsed.analysis?.declared_intent || parsed;
  return {
    emotional_arc: intent.emotional_arc || [],
    arrangement_intent: intent.arrangement_intent || '',
    style_spec: intent.style_spec || '',
    ending_type: intent.ending_type || '',
    genre: intent.genre || '',
    subgenre: intent.subgenre || '',
    structure_notes: intent.structure_notes || intent.arrangement_intent || '',
  };
}

// Build a lock-map-driven spectral analysis export payload (BUILD_MANUAL §C schema).
// Includes full time_series for each element, collision_flags, and clusters.
export function buildLockMapAnalysis({ trackName, lockMap, autoSampleResults, collisionFlags, clusters, sunoLink }) {
  return {
    source: 'local_dsp',
    track_id: trackName,
    track_name: trackName,
    suno_link: sunoLink || null,
    elements: (autoSampleResults || []).map(r => ({
      element: r.element,
      declared_range: Array.isArray(r.declared_range) ? r.declared_range : [0, 0],
      measured_peak_hz: r.measured_peak_hz ?? null,
      measured_energy: parseFloat((r.measured_energy || 0).toFixed(3)),
      within_lock: r.within_lock !== false,
      sample_timestamp: r.peak_timestamp ?? null,
      confidence: r.confidence ?? null,
      time_series: r.time_series || [],
    })),
    collision_flags: collisionFlags || [],
    clusters: clusters || [],
    // SEPARABILITY: stored on the spectral export so every downstream
    // consumer (spectralCollisionAnalysis, live gating, roast display) can
    // suppress pairwise claims without recomputing. Uses the pairs autoSample
    // attached when present; else derives from these raw results.
    inseparable_pairs: (Array.isArray(autoSampleResults) && Array.isArray(autoSampleResults.inseparable_pairs))
      ? autoSampleResults.inseparable_pairs
      : computeInseparablePairs(autoSampleResults || []),
    // Report UNIQUE collision events (clusters), not raw 250ms window flags.
    // A single 2-second collision produces 8 raw flags — reporting those as
    // "8 collisions" inflates the count and reads as doubled to the artist.
    // The raw flag count is kept as a diagnostic field for audit purposes.
    collision_count: (clusters || []).length,
    raw_flag_count: (collisionFlags || []).length,
    analyzed_at: new Date().toISOString(),
  };
}

// Compute live zone-level energy from an AnalyserNode (for real-time spectral feedback).
// Returns [{ zone, hz_range, energy }] where energy is 0-1 normalized.
export function computeZones(analyser) {
  if (!analyser) return [];
  const data = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(data);
  const sr = analyser.context.sampleRate;
  const binWidth = sr / analyser.fftSize;
  return ZONES.map(zone => {
    // Clamp bins INSIDE the declared band (ceil the floor, floor the ceiling)
    // — floor(min) + ceil(max) widens past the band edges and lets a neighboring
    // band's peak leak in (the "peak outside its own range" collapse bug).
    const minBin = Math.max(0, Math.ceil(zone.min / binWidth));
    const maxBin = Math.min(data.length - 1, Math.floor(zone.max / binWidth));
    let sum = 0, count = 0;
    for (let b = minBin; b <= maxBin; b++) { sum += data[b]; count++; }
    const energy = count > 0 ? (sum / count) / 255 : 0;
    return { zone: zone.key, hz_range: zone.hz_range, energy: parseFloat(energy.toFixed(3)) };
  });
}

// Measure peak frequency and energy in a specific frequency range from an AnalyserNode.
export function measureRange(analyser, hzRange) {
  if (!analyser || !Array.isArray(hzRange)) return { peak_hz: 0, energy: 0 };
  const [minHz, maxHz] = hzRange;
  const data = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(data);
  const sr = analyser.context.sampleRate;
  const binWidth = sr / analyser.fftSize;
  // Clamp bins INSIDE the declared band (ceil the floor, floor the ceiling)
  // — floor(min) + ceil(max) widens past the band edges and lets a neighboring
  // band's peak leak in (the "peak outside its own range" collapse bug).
  const minBin = Math.max(0, Math.ceil(minHz / binWidth));
  const maxBin = Math.min(data.length - 1, Math.floor(maxHz / binWidth));
  const searchHi = Math.max(maxBin, minBin);
  let maxVal = 0, peakBin = minBin, sum = 0, count = 0;
  for (let b = minBin; b <= searchHi; b++) {
    if (data[b] > maxVal) { maxVal = data[b]; peakBin = b; }
    sum += data[b]; count++;
  }
  return {
    peak_hz: Math.round(peakBin * binWidth),
    energy: parseFloat(((sum / Math.max(count, 1)) / 255).toFixed(3)),
  };
}

// Unified shared-band overlap threshold — must match roasterAnalysis/entry.ts.
// When two elements' declared ranges overlap by this fraction of the smaller
// range, they share a band by design. Pick one number, name it once, use it
// everywhere. Silent per-file constants are how the 70%-threshold class of bug starts.
export const SHARED_BAND_OVERLAP_THRESHOLD = 0.50;

// Detect multiple elements occupying the same frequency zone (zone-based conflict detection).
// Returns [{ zone, elements: [...] }] where 2+ elements share overlapping ranges
// at or above SHARED_BAND_OVERLAP_THRESHOLD.
export function detectConflicts(elements) {
  if (!elements || elements.length < 2) return [];
  const conflicts = [];
  for (let i = 0; i < elements.length; i++) {
    for (let j = i + 1; j < elements.length; j++) {
      const a = elements[i].hz_range || elements[i].declared_range || [];
      const b = elements[j].hz_range || elements[j].declared_range || [];
      if (!Array.isArray(a) || !Array.isArray(b) || a.length < 2 || b.length < 2) continue;
      // Use the same overlap-ratio check as the roasterAnalysis backend gate.
      const overlapMin = Math.max(a[0], b[0]);
      const overlapMax = Math.min(a[1], b[1]);
      if (overlapMax > overlapMin) {
        const overlapWidth = overlapMax - overlapMin;
        const smallerWidth = Math.min(a[1] - a[0], b[1] - b[0]);
        const ratio = smallerWidth > 0 ? overlapWidth / smallerWidth : 0;
        if (ratio < SHARED_BAND_OVERLAP_THRESHOLD) continue;
        const zoneKey = ZONES.find(z => z.min <= overlapMin && z.max >= overlapMax)?.key || 'overlap';
        conflicts.push({
          zone: zoneKey,
          elements: [elements[i].element, elements[j].element],
          overlap_hz: [overlapMin, overlapMax],
        });
      }
    }
  }
  return conflicts;
}

// ─── LMC-v1: Lock Map Calibration reliability (banner-first) ────────────────
// Assess whether collision counts derived from this lock_map can be trusted.
// Collision counts from `estimate`-status ranges are flagged unreliable — that's
// the 114-vs-28 gap: estimate bands are pre-scan guesses, not measured peaks, so
// collisions counted against them carry no measurement authority. Legacy entries
// missing range_status are treated as estimate (migration stance, consistent with
// the catalyst_check backfill). `reliable` is true only when every range is at
// least calibrated (locked implies calibrated). Banner surfaces when unreliable
// AND collisions exist.
export function assessLockMapReliability(lockMap) {
  if (!Array.isArray(lockMap) || lockMap.length === 0) {
    return { total: 0, estimates: 0, calibrated: 0, locked: 0, reliable: true };
  }
  let estimates = 0, calibrated = 0, locked = 0;
  for (const e of lockMap) {
    const s = e?.range_status;
    if (s === 'locked') locked++;
    else if (s === 'calibrated') calibrated++;
    else estimates++; // missing or 'estimate' → treated as estimate
  }
  return {
    total: lockMap.length,
    estimates,
    calibrated,
    locked,
    reliable: estimates === 0,
  };
}