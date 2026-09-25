// Master Gate engine — main-thread orchestrator for the browser mastering
// pass. Decodes the dropped export at its native sample rate, reads the file
// header before decoding (format / rate / bit depth are lost after decode),
// then hands the PCM to masterGateWorker.js for measurement.
//
// No backend, no ffmpeg: the mastered file never leaves the artist's machine.

import { parseAudioFileHeader } from '@/lib/masterGateFileHeader';

function runMeasureWorker(channels, rate, onProgress) {
  return new Promise((resolve, reject) => {
    let worker;
    try {
      worker = new Worker(new URL('./masterGateWorker.js', import.meta.url), { type: 'module' });
    } catch (e) {
      reject(e);
      return;
    }
    let settled = false;
    const settle = (fn, arg) => {
      if (settled) return;
      settled = true;
      worker.terminate();
      fn(arg);
    };
    worker.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.type === 'progress') {
        onProgress?.(m.pct, m.stage);
        return;
      }
      if (m.type === 'result') settle(resolve, m.result);
      else if (m.type === 'error') settle(reject, new Error(m.message || 'Master Gate worker failed'));
    };
    worker.onerror = (ev) => settle(reject, new Error(ev?.message || 'Master Gate worker failed'));
    // Transfer the channel buffers — the main thread keeps no second copy.
    worker.postMessage(
      { channels, rate },
      channels.map((c) => c.buffer)
    );
  });
}

export async function runMasterGate({ file, onProgress } = {}) {
  if (!file) throw new Error('Drop a mastered audio file first.');
  onProgress?.(0.02, 'Reading file header…');
  const raw = await file.arrayBuffer();
  const header = parseAudioFileHeader(raw, file.name);

  onProgress?.(0.05, 'Decoding audio…');
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let ctx;
  try {
    // Decode at the file's native rate so loudness is measured at the rate
    // the upload will actually carry (no resampling artifacts).
    ctx = header.sample_rate ? new AudioCtx({ sampleRate: header.sample_rate }) : new AudioCtx();
  } catch (_) {
    ctx = new AudioCtx();
  }
  let decoded;
  try {
    decoded = await ctx.decodeAudioData(raw.slice(0));
  } finally {
    try {
      ctx.close();
    } catch (_) {}
  }
  if (!decoded?.length) throw new Error('The file decoded to no audio — check it plays.');

  const nCh = decoded.numberOfChannels;
  const channels = [];
  for (let c = 0; c < nCh; c++) channels.push(new Float32Array(decoded.getChannelData(c)));

  const measurements = await runMeasureWorker(channels, decoded.sampleRate, (pct, stage) =>
    onProgress?.(0.08 + 0.9 * (pct ?? 0), stage)
  );

  return {
    source_file: {
      name: file.name,
      format: header.format,
      lossy: !!header.lossy,
      sample_rate: decoded.sampleRate,
      bit_depth: header.bit_depth,
      channels: nCh,
      duration_sec: Math.round(decoded.duration * 100) / 100,
    },
    ...measurements,
  };
}