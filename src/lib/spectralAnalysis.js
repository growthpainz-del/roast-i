// Browser DSP for spectral analysis using Web Audio API (OfflineAudioContext).
// Pure logic functions are also exported for frontend timeline rendering.

const WINDOW_SECONDS = 0.250;
const COLLISION_THRESHOLD = 0.70;
const COLLISION_MIN_ELEMENTS = 3;

// ─── Browser-only DSP ─────────────────────────────────────────────────────────

// Render audio through a bandpass biquad filter and return PCM samples.
async function renderBandpass(audioBuffer, centerFreq, q) {
  const offlineCtx = new OfflineAudioContext(1, audioBuffer.length, audioBuffer.sampleRate);

  // Mix down to mono
  const monoBuf = offlineCtx.createBuffer(1, audioBuffer.length, audioBuffer.sampleRate);
  const monoData = monoBuf.getChannelData(0);
  for (let ch = 0; ch < audioBuffer.numberOfChannels; ch++) {
    const chanData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < chanData.length; i++) {
      monoData[i] += chanData[i] / audioBuffer.numberOfChannels;
    }
  }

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
  const n = pcmWindow.length;
  if (n < 4) return Math.round((lowHz + highHz) / 2);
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
  const lowBin = Math.max(Math.floor(lowHz / binWidth), 1);
  const highBin = Math.min(Math.ceil(highHz / binWidth), numBins - 1);
  let maxMag = 0, peakBin = lowBin;
  for (let b = lowBin; b <= highBin; b++) {
    const mag = Math.sqrt(re[b] * re[b] + im[b] * im[b]);
    if (mag > maxMag) { maxMag = mag; peakBin = b; }
  }
  return Math.round(peakBin * binWidth);
}

// Sample a single element: bandpass → window energy → peak detection → FFT peak Hz.
export async function autoSampleElement(audioBuffer, element, hzRange) {
  const [lowHz, highHz] = hzRange;
  const centerFreq = Math.max((lowHz + highHz) / 2, 1);
  const bandwidth = Math.max(highHz - lowHz, 1);
  const q = Math.max(centerFreq / bandwidth, 0.1);

  const pcmData = await renderBandpass(audioBuffer, centerFreq, q);
  const timeSeries = windowEnergy(pcmData, audioBuffer.sampleRate);

  const peak = Math.max(...timeSeries, 0);
  const peakIdx = timeSeries.indexOf(peak);
  const peakTimestamp = peakIdx * WINDOW_SECONDS;

  // Measure the actual dominant frequency at the peak-energy window via FFT
  // on the original mono signal (not the bandpass output, which is biased
  // toward the filter center). This gives a real spectral measurement that
  // varies with audio content.
  const windowSamples = Math.floor(audioBuffer.sampleRate * WINDOW_SECONDS);
  const peakStartSample = peakIdx * windowSamples;
  const peakPcm = getMonoWindow(audioBuffer, peakStartSample, windowSamples);
  const measuredPeakHz = measurePeakFrequency(peakPcm, audioBuffer.sampleRate, lowHz, highHz);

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

// Run autoSample for every element in the lock map.
export async function autoSample(audioBuffer, lockMap) {
  const results = [];
  for (const entry of lockMap) {
    const hz = entry.hz_range || entry.hzRange || [100, 500];
    const result = await autoSampleElement(audioBuffer, entry.element, hz);
    results.push(result);
  }
  return results;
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
  const arrayBuffer = await response.arrayBuffer();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx();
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
}

// ─── Pure logic (shared with backend function) ────────────────────────────────

export function detectCollisions(elementTimeSeries, threshold = COLLISION_THRESHOLD, windowSec = WINDOW_SECONDS) {
  const flags = [];
  if (!elementTimeSeries || elementTimeSeries.length === 0) return flags;
  const series = elementTimeSeries.map(e => e.time_series || []);
  const numWindows = Math.min(...series.map(s => s.length));
  if (numWindows === 0 || !isFinite(numWindows)) return flags;
  const peaks = series.map(s => Math.max(...s, 0));
  for (let t = 0; t < numWindows; t++) {
    const active = [];
    for (let i = 0; i < elementTimeSeries.length; i++) {
      if (peaks[i] > 0 && series[i][t] >= peaks[i] * threshold) {
        active.push(elementTimeSeries[i].element);
      }
    }
    if (active.length >= COLLISION_MIN_ELEMENTS) {
      flags.push({ timestamp: t * windowSec, window_index: t, elements: active });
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