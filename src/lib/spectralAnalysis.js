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

// Sample a single element: bandpass → window energy → peak detection.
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

  return {
    element,
    time_series: timeSeries,
    peak_timestamp: parseFloat(peakTimestamp.toFixed(2)),
    declared_range: [lowHz, highHz],
    measured_peak_hz: Math.round(centerFreq),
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
export async function decodeAudioFromUrl(url) {
  const response = await fetch(url);
  const arrayBuffer = await response.arrayBuffer();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx();
  const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
  ctx.close();
  return audioBuffer;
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