// Streaming WAV decode — the OOM fix for large uncompressed uploads.
//
// decodeAudioData materializes the ENTIRE decoded track in RAM before any
// downsampling can run, so a multi-minute uncompressed WAV (tens of MB of raw
// PCM, several times that decoded) blows the tab's memory ceiling — a silent
// OS-level tab death, not a catchable exception. This module replaces that
// path for the one format that actually OOMs: uncompressed PCM WAV. The
// payload is read chunk-by-chunk (a response.body reader), converted to mono,
// and resampled to the 22050 Hz scan rate through a stateful windowed-sinc
// resampler — so the only full-size allocation that ever exists is the final
// scan-rate mono buffer (~21MB for a 4-minute track), the same buffer the
// previous pipeline only produced AFTER a full-rate decode several times its
// size. Compressed formats (MP3/FLAC/M4A) keep the existing decodeAudioData
// path — they are ~1/10 the size and cannot be parsed without a real decoder.

export const STREAM_SCAN_RATE = 22050;

// Header accumulation limit — a WAV whose fmt/data chunks are spread over more
// than this many bytes is treated as unsupported (fallback decode). Real WAV
// headers finish well within 4KB; this only guards against pathological files.
const HEADER_DECIDE_LIMIT = 64 * 1024;

function concatBytes(a, b) {
  const out = new Uint8Array(a.byteLength + b.byteLength);
  out.set(a, 0);
  out.set(b, a.byteLength);
  return out;
}

function mergeChunks(chunks, totalLen) {
  const out = new Uint8Array(totalLen);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.byteLength; }
  return out;
}

// ── WAV header parsing ────────────────────────────────────────────────────────
// Returns one of:
//   null            — definitely not a WAV (RIFF/WAVE magic missing)
//   { truncated }   — valid so far but fmt/data chunks not both found yet
//   { unsupported } — a WAV, but not a format this module streams
//   meta object     — streamable: { audioFormat, channels, sampleRate,
//                     bitsPerSample, dataStart, dataSize }
export function parseWavHeader(bytes) {
  if (!bytes || bytes.byteLength < 12) return { truncated: true };
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (o, n) => {
    let s = '';
    for (let i = 0; i < n; i++) s += String.fromCharCode(dv.getUint8(o + i));
    return s;
  };
  if (ascii(0, 4) !== 'RIFF' || ascii(8, 4) !== 'WAVE') return null;

  // Walk RIFF chunks to find 'fmt ' and 'data'. Chunks are word-aligned (odd
  // sizes carry one pad byte), and data can legitimately precede fmt.
  let off = 12;
  let fmt = null;
  let dataStart = -1;
  let dataSize = 0;
  while (off + 8 <= bytes.byteLength) {
    const id = ascii(off, 4);
    const size = dv.getUint32(off + 4, true);
    if (id === 'fmt ' && off + 8 + 16 <= bytes.byteLength) {
      let audioFormat = dv.getUint16(off + 8, true);
      // WAVE_FORMAT_EXTENSIBLE (0xFFFE) carries the real format in the
      // SubFormat GUID's first two bytes (PCM = 1, IEEE float = 3).
      if (audioFormat === 0xFFFE && size >= 40 && off + 8 + 26 <= bytes.byteLength) {
        audioFormat = dv.getUint16(off + 8 + 24, true);
      }
      fmt = {
        audioFormat,
        channels: dv.getUint16(off + 10, true),
        sampleRate: dv.getUint32(off + 12, true),
        bitsPerSample: dv.getUint16(off + 22, true),
      };
    } else if (id === 'data') {
      dataStart = off + 8;
      dataSize = size;
    }
    if (fmt && dataStart >= 0) break;
    off += 8 + size + (size & 1);
  }
  if (!fmt || dataStart < 0) {
    // fmt or data chunk not seen within the bytes provided — could still be a
    // valid WAV whose header spans more bytes than we have read so far.
    return { truncated: true };
  }
  const isInt = fmt.audioFormat === 1 && [8, 16, 24, 32].includes(fmt.bitsPerSample);
  const isFloat = fmt.audioFormat === 3 && fmt.bitsPerSample === 32;
  if (!isInt && !isFloat) return { unsupported: true };
  if (!fmt.sampleRate || !fmt.channels) return { unsupported: true };
  return { ...fmt, dataStart, dataSize };
}

// ── Stateful windowed-sinc resampler ─────────────────────────────────────────
// Exact output length and sample positions regardless of how the source
// arrives: output n sits at source position n*ratio, estimated from the 33
// source samples around it with a Blackman-windowed sinc kernel (anti-aliased
// by the normalized cutoff fc = min(dst/src, 1)). Kernel taps are precomputed
// per fractional phase (512 phases) and normalized to unity DC gain, so the
// energy measurements downstream see the same signal the full-rate pipeline
// would have produced after its own resample-to-scan-rate step.
const TAPS_HALF = 16;
const PHASES = 512;

function buildKernelTable(fc) {
  const taps = 2 * TAPS_HALF + 1;
  const table = new Float32Array(PHASES * taps);
  const sinc = (x) => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
  for (let p = 0; p < PHASES; p++) {
    const frac = (p + 0.5) / PHASES;
    const row = p * taps;
    let sum = 0;
    for (let k = -TAPS_HALF; k <= TAPS_HALF; k++) {
      const u = frac - k;
      const w = 0.42 + 0.5 * Math.cos((Math.PI * u) / (TAPS_HALF + 1)) + 0.08 * Math.cos((2 * Math.PI * u) / (TAPS_HALF + 1));
      const c = fc * sinc(fc * u) * w;
      table[row + k + TAPS_HALF] = c;
      sum += c;
    }
    if (sum !== 0) for (let t = 0; t < taps; t++) table[row + t] /= sum;
  }
  return table;
}

function createResampler(srcRate, dstRate) {
  const ratio = srcRate / dstRate;
  const taps = 2 * TAPS_HALF + 1;
  const kernel = buildKernelTable(Math.min(1 / ratio, 1));
  const EMPTY = new Float32Array(0);
  let pending = EMPTY;   // unconsumed source samples
  let pendingStart = 0;  // cumulative source index of pending[0]
  let nextOut = 0;       // output samples produced so far
  const outBlocks = [];
  let outBlock = new Float32Array(1 << 16);
  let outPos = 0;
  let totalOut = 0;

  const pushOut = (v) => {
    if (outPos >= outBlock.length) {
      outBlocks.push(outBlock);
      outBlock = new Float32Array(1 << 16);
      outPos = 0;
    }
    outBlock[outPos++] = v;
    totalOut++;
  };

  const produce = () => {
    const availEnd = pendingStart + pending.length;
    for (;;) {
      const t = nextOut * ratio;
      const i0 = Math.floor(t);
      if (i0 + TAPS_HALF + 1 > availEnd) break;
      const frac = t - i0;
      const phase = Math.min(PHASES - 1, Math.floor(frac * PHASES));
      const row = phase * taps;
      const idx = i0 - TAPS_HALF - pendingStart;
      let sum = 0;
      if (idx < 0) {
        // kernel reaches before the stream head — zero-pad (first few outputs only)
        for (let k = 0; k < taps; k++) {
          const s = idx + k;
          sum += (s >= 0 ? pending[s] : 0) * kernel[row + k];
        }
      } else {
        for (let k = 0; k < taps; k++) sum += pending[idx + k] * kernel[row + k];
      }
      pushOut(sum);
      nextOut++;
    }
    // Drop source samples no future output can reach.
    const safeUpTo = Math.floor(nextOut * ratio) - TAPS_HALF;
    if (safeUpTo > pendingStart) {
      const drop = safeUpTo - pendingStart;
      pending = drop >= pending.length ? EMPTY : pending.subarray(drop);
      pendingStart = safeUpTo;
    }
  };

  return {
    push(monoChunk) {
      if (!monoChunk || !monoChunk.length) return;
      if (pending.length === 0) {
        // Take ownership (convertFrames hands us a fresh array). pendingStart
        // already holds the cumulative index this chunk starts at — produce()
        // advanced it exactly to the next unconsumed source sample.
        pending = monoChunk;
      } else {
        const merged = new Float32Array(pending.length + monoChunk.length);
        merged.set(pending);
        merged.set(monoChunk, pending.length);
        pending = merged;
      }
      produce();
    },
    flush() {
      // Outputs whose kernel support runs past EOF — zero-pad the tail so the
      // output length and positions stay exact to the end of the signal.
      for (;;) {
        const t = nextOut * ratio;
        const i0 = Math.floor(t);
        if (i0 - TAPS_HALF >= pendingStart + pending.length) break;
        const frac = t - i0;
        const phase = Math.min(PHASES - 1, Math.floor(frac * PHASES));
        const row = phase * taps;
        const idx = i0 - TAPS_HALF - pendingStart;
        let sum = 0;
        for (let k = 0; k < taps; k++) {
          const s = idx + k;
          sum += (s >= 0 && s < pending.length ? pending[s] : 0) * kernel[row + k];
        }
        pushOut(sum);
        nextOut++;
      }
    },
    collect() {
      const out = new Float32Array(totalOut);
      let o = 0;
      for (const b of outBlocks) { out.set(b, o); o += b.length; }
      out.set(outBlock.subarray(0, outPos), o);
      return out;
    },
  };
}

// ── Chunk conversion ─────────────────────────────────────────────────────────
// Convert one frame-aligned byte window to mono Float32, averaging channels
// exactly like the existing mixToMono downstream (out[i] += data[i] / numCh).
function convertFrames(bytes, frames, meta) {
  const { bitsPerSample: bits, channels: ch, audioFormat } = meta;
  const bytesPerSample = bits / 8;
  const frameBytes = bytesPerSample * ch;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const mono = new Float32Array(frames);
  if (bits === 16) {
    for (let f = 0; f < frames; f++) {
      let acc = 0;
      const base = f * frameBytes;
      for (let c = 0; c < ch; c++) acc += dv.getInt16(base + c * 2, true);
      mono[f] = acc / (ch * 32768);
    }
  } else if (bits === 32) {
    if (audioFormat === 3) {
      for (let f = 0; f < frames; f++) {
        let acc = 0;
        const base = f * frameBytes;
        for (let c = 0; c < ch; c++) acc += dv.getFloat32(base + c * 4, true);
        mono[f] = acc / ch;
      }
    } else {
      for (let f = 0; f < frames; f++) {
        let acc = 0;
        const base = f * frameBytes;
        for (let c = 0; c < ch; c++) acc += dv.getInt32(base + c * 4, true);
        mono[f] = acc / (ch * 2147483648);
      }
    }
  } else if (bits === 24) {
    for (let f = 0; f < frames; f++) {
      let acc = 0;
      const base = f * frameBytes;
      for (let c = 0; c < ch; c++) {
        const o = base + c * 3;
        const v = dv.getUint8(o) | (dv.getUint8(o + 1) << 8) | (dv.getUint8(o + 2) << 16);
        acc += (v & 0x800000) ? (v - 0x1000000) : v; // sign-extend 24-bit
      }
      mono[f] = acc / (ch * 8388608);
    }
  } else if (bits === 8) {
    for (let f = 0; f < frames; f++) {
      let acc = 0;
      const base = f * frameBytes;
      for (let c = 0; c < ch; c++) acc += dv.getUint8(base + c) - 128;
      mono[f] = acc / (ch * 128);
    }
  }
  return mono;
}

// Decode a frame byte stream into mono PCM. getNextChunk resolves consecutive
// Uint8Arrays or null at EOF. skipBytes drops the leading header region
// (everything before the data chunk payload) so callers can feed the stream
// from byte 0 — including bytes already read for header sniffing. targetRate
// selects the output rate: STREAM_SCAN_RATE (default, the roast-scan path) or
// 'native' / the source rate itself (the Spec-Sight full-scan path — keeps
// the full spectrum, incl. hi-hats/air above 11kHz, measurable).
async function decodeWavStream(meta, getNextChunk, { skipBytes = 0, onProgress, targetRate = STREAM_SCAN_RATE } = {}) {
  const native = targetRate === 'native' || targetRate === meta.sampleRate;
  const resampler = native ? null : createResampler(meta.sampleRate, targetRate);
  const outBlocks = [];
  let outLen = 0;
  const accumulate = (mono) => {
    if (mono && mono.length) { outBlocks.push(mono); outLen += mono.length; }
  };
  const bytesPerFrame = (meta.bitsPerSample / 8) * meta.channels;
  let leftover = new Uint8Array(0);
  let toSkip = skipBytes;
  let totalBytes = 0;
  for (;;) {
    const chunk = await getNextChunk();
    if (!chunk || chunk.byteLength === 0) break;
    totalBytes += chunk.byteLength;
    let buf = chunk;
    if (toSkip > 0) {
      if (chunk.byteLength <= toSkip) { toSkip -= chunk.byteLength; continue; }
      buf = chunk.subarray(toSkip);
      toSkip = 0;
    }
    const view = leftover.byteLength ? concatBytes(leftover, buf) : buf;
    const frames = Math.floor(view.byteLength / bytesPerFrame);
    if (frames > 0) {
      const mono = convertFrames(view, frames, meta);
      if (resampler) resampler.push(mono); else accumulate(mono);
    }
    const consumed = frames * bytesPerFrame;
    // A trailing partial frame is not decodable audio — hold it for the next
    // chunk (leftover) rather than dropping it.
    leftover = consumed >= view.byteLength ? new Uint8Array(0) : view.slice(consumed);
    if (onProgress) onProgress(totalBytes);
  }
  if (resampler) {
    resampler.flush();
    return resampler.collect();
  }
  const out = new Float32Array(outLen);
  let o = 0;
  for (const b of outBlocks) { out.set(b, o); o += b.length; }
  return out;
}

function makeAudioBuffer(pcm, sampleRate = STREAM_SCAN_RATE) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  try {
    ctx = new AudioCtx({ sampleRate });
  } catch (_) {
    ctx = new AudioCtx();
  }
  try {
    const buf = ctx.createBuffer(1, Math.max(pcm.length, 1), sampleRate);
    if (pcm.length) buf.getChannelData(0).set(pcm);
    return buf;
  } finally {
    ctx.close();
  }
}

// ── Public entry: response → streamed WAV AudioBuffer | fallback ArrayBuffer ──
// Reads response.body incrementally. When the payload is a supported
// uncompressed PCM WAV, decodes it streaming into a mono scan-rate AudioBuffer
// and returns { wav }. Otherwise returns { fallback } — the COMPLETE response
// bytes as one ArrayBuffer (everything read during sniffing plus the rest),
// so the caller's existing decodeAudioData path works unchanged on a body it
// can no longer call arrayBuffer() on. nativeRate: true decodes a WAV at its
// SOURCE rate instead of the scan rate — the Spec-Sight full-scan path.
export async function streamWavOrCollect(response, { onProgress, nativeRate } = {}) {
  const reader = response.body.getReader();
  const chunks = [];
  let chunksLen = 0;

  const readAllIntoFallback = async () => {
    for (;;) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      chunksLen += value.byteLength;
    }
    return mergeChunks(chunks, chunksLen).buffer;
  };

  // 1) Accumulate bytes until the header is decidable.
  let meta = null;
  let buffered = null;
  for (;;) {
    const { done, value } = await reader.read();
    if (done || !value) {
      // Stream ended before a streamable WAV header appeared — hand back
      // whatever arrived (possibly empty) for the standard decode path.
      return { fallback: mergeChunks(chunks, chunksLen).buffer };
    }
    chunks.push(value);
    chunksLen += value.byteLength;
    const parsed = parseWavHeader(mergeChunks(chunks, chunksLen));
    if (parsed === null) return { fallback: await readAllIntoFallback() };
    if (parsed.truncated) {
      if (chunksLen > HEADER_DECIDE_LIMIT) return { fallback: await readAllIntoFallback() };
      continue;
    }
    if (parsed.unsupported) return { fallback: await readAllIntoFallback() };
    meta = parsed;
    buffered = mergeChunks(chunks, chunksLen); // bytes 0..N read so far (header incl.)
    break;
  }

  // 2) Stream the rest through the chunk decoder. The sniffed prefix is the
  //    first chunk; skipBytes makes the decoder jump past the header region
  //    inside it. On any mid-stream failure the body is consumed, so the only
  //    honest outcome is a DECODE error — never a silent partial buffer.
  const getNextChunk = (() => {
    let prefixDone = false;
    return async () => {
      if (!prefixDone) { prefixDone = true; return buffered; }
      const { done, value } = await reader.read();
      return done || !value ? null : value;
    };
  })();
  try {
    const outRate = nativeRate ? meta.sampleRate : STREAM_SCAN_RATE;
    const pcm = await decodeWavStream(meta, getNextChunk, {
      skipBytes: meta.dataStart,
      onProgress,
      targetRate: outRate,
    });
    console.log(
      `[streamingWav] decoded PCM WAV (fmt ${meta.audioFormat}/${meta.bitsPerSample}bit ` +
      `${meta.channels}ch @${meta.sampleRate}Hz) → mono ${outRate}Hz, ` +
      `${pcm.length} samples (~${(pcm.length / outRate).toFixed(1)}s) — full-rate decode never materialized`
    );
    return { wav: makeAudioBuffer(pcm, outRate) };
  } catch (e) {
    const err = new Error(`AUDIO_DECODE_FAILED (streaming WAV): ${e?.message || e}`);
    err.code = 'DECODE';
    err.cause = e;
    throw err;
  }
}