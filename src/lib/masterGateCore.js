// Master Gate measurement core — ITU-R BS.1770-4 integrated loudness,
// EBU Tech 3342 loudness range, 4x-oversampled true peak, full-scale clipping
// and silence/gap detection, computed on PCM channel data inside a Web
// Worker (masterGateWorker.js) so the page never freezes.
//
// Pure functions, no DOM — importable from both the worker and the main
// thread. Accuracy target: within ±0.3 LU / ±0.3 dB of ffmpeg
// ebur128=peak=true on the reference masters.

export const CLIP_FS = 0.9999;
const ABS_GATE_LUFS = -70;
const INTEGRATED_REL_GATE_LU = 10;
const LRA_REL_GATE_LU = 20;
const LRA_WIN_SEC = 3;
const ST_HOP_SEC = 0.1;

const lufsOf = (power) => -0.691 + 10 * Math.log10(Math.max(power, 1e-15));

// ── K-weighting (BS.1770-4) ──────────────────────────────────────────────────
// Stage 1: high shelf ≈ +4 dB at 1682 Hz; Stage 2: high-pass ≈ 38 Hz.
// Biquad coefficients are derived per sample rate with the RBJ cookbook
// formulas and the spec's analog-prototype constants (the same approach
// libebur128 uses for arbitrary rates).

export function kWeightFilters(rate) {
  // high shelf
  const A = Math.pow(10, 3.99984385397 / 40);
  const w0 = (2 * Math.PI * 1681.974450955533) / rate;
  const cw = Math.cos(w0);
  const alphaS = Math.sin(w0) / (2 * 0.7071752369554196);
  const sqA = Math.sqrt(A);
  const a0s = (A + 1) - (A - 1) * cw + 2 * sqA * alphaS;
  const shelf = {
    b0: (A * ((A + 1) + (A - 1) * cw + 2 * sqA * alphaS)) / a0s,
    b1: (-2 * A * ((A - 1) + (A + 1) * cw)) / a0s,
    b2: (A * ((A + 1) + (A - 1) * cw - 2 * sqA * alphaS)) / a0s,
    a1: (2 * ((A - 1) - (A + 1) * cw)) / a0s,
    a2: ((A + 1) - (A - 1) * cw - 2 * sqA * alphaS) / a0s,
  };
  // high pass
  const wh = (2 * Math.PI * 38.13547087602444) / rate;
  const chp = Math.cos(wh);
  const alphaH = Math.sin(wh) / (2 * 0.5003270373238773);
  const a0h = 1 + alphaH;
  const hp = {
    b0: ((1 + chp) / 2) / a0h,
    b1: (-(1 + chp)) / a0h,
    b2: ((1 + chp) / 2) / a0h,
    a1: (-2 * chp) / a0h,
    a2: (1 - alphaH) / a0h,
  };
  return [shelf, hp];
}

// In-place biquad (direct form 1) — the worker owns its channel buffers and
// only needs the filtered signal, so no extra full-size allocation happens.
function biquadInPlace(x, f) {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const x0 = x[i];
    const y0 = f.b0 * x0 + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
    x[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
}

export function kWeightInPlace(x, rate) {
  const [shelf, hp] = kWeightFilters(rate);
  biquadInPlace(x, shelf);
  biquadInPlace(x, hp);
}

// ── Integrated loudness (BS.1770-4) ──────────────────────────────────────────
// 400 ms blocks, 75% overlap (100 ms hop), channel weights 1.0. Absolute
// gate at -70 LUFS, then relative gate at (gated mean - 10 LU).

export function integratedLoudness(channels, rate) {
  const blockLen = Math.round(0.4 * rate);
  const hop = Math.round(0.1 * rate);
  const total = channels[0]?.length || 0;
  if (!total) return -Infinity;
  const absZ = Math.pow(10, (ABS_GATE_LUFS + 0.691) / 10);
  const powers = [];
  if (total <= blockLen) {
    let sum = 0;
    for (const ch of channels) for (let i = 0; i < total; i++) sum += ch[i] * ch[i];
    powers.push(sum / total);
  } else {
    for (let s = 0; s + blockLen <= total; s += hop) {
      let sum = 0;
      for (const ch of channels) {
        for (let i = s; i < s + blockLen; i++) {
          const v = ch[i];
          sum += v * v;
        }
      }
      powers.push(sum / blockLen);
    }
  }
  const gated1 = powers.filter((z) => z > absZ);
  if (!gated1.length) return ABS_GATE_LUFS;
  const mean1 = gated1.reduce((a, b) => a + b, 0) / gated1.length;
  const relZ = mean1 / Math.pow(10, INTEGRATED_REL_GATE_LU / 10);
  const gated2 = powers.filter((z) => z > absZ && z > relZ);
  const pool = gated2.length ? gated2 : gated1;
  return lufsOf(pool.reduce((a, b) => a + b, 0) / pool.length);
}

// ── Short-term series (3 s windows, 100 ms hop) ─────────────────────────────

export function shortTermSeries(channels, rate) {
  const winLen = Math.round(LRA_WIN_SEC * rate);
  const hop = Math.round(ST_HOP_SEC * rate);
  const total = channels[0]?.length || 0;
  if (total < winLen) return [];
  // Prefix sums of per-sample squared energy summed across channels — each
  // short-term window is then an O(1) subtraction instead of a 3 s re-scan.
  const prefix = new Float64Array(total + 1);
  for (const ch of channels) {
    for (let i = 0; i < total; i++) {
      const v = ch[i];
      prefix[i + 1] += v * v;
    }
  }
  for (let i = 1; i <= total; i++) prefix[i] += prefix[i - 1];
  const out = [];
  for (let s = 0; s + winLen <= total; s += hop) {
    out.push(lufsOf((prefix[s + winLen] - prefix[s]) / winLen));
  }
  return out;
}

// ── Loudness range (EBU Tech 3342) ──────────────────────────────────────────
// Absolute gate -70 LUFS, relative gate integrated-20 LU, LRA = 95th − 10th
// percentile of the surviving short-term values.

export function loudnessRange(shortTerm, integratedLufs) {
  const absOk = shortTerm.filter((v) => v > ABS_GATE_LUFS);
  if (!absOk.length) return { lra_lu: 0, short_term_max_lufs: ABS_GATE_LUFS };
  const rel = (isFinite(integratedLufs) ? integratedLufs : ABS_GATE_LUFS) - LRA_REL_GATE_LU;
  const pool = absOk.filter((v) => v > rel);
  const use = pool.length >= 2 ? pool : absOk;
  const sorted = [...use].sort((a, b) => a - b);
  const n = sorted.length;
  const p10 = sorted[Math.round(0.10 * (n - 1))];
  const p95 = sorted[Math.round(0.95 * (n - 1))];
  return {
    lra_lu: Math.max(0, p95 - p10),
    short_term_max_lufs: sorted[n - 1],
  };
}

// ── True peak (4x oversampling) ─────────────────────────────────────────────
// 4-phase, 12-tap polyphase FIR (windowed-sinc, Blackman) — the 48-tap 4x
// oversampler per BS.1770 Annex 2. Streaming per phase: only the running max
// is kept, so no 4x-rate buffer is ever allocated.

function phaseTaps(p) {
  const taps = new Float64Array(12);
  for (let j = 0; j < 12; j++) {
    const d = 5 - j + p / 4; // distance from the output time to tap input position
    const s = Math.abs(d) < 1e-12 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d);
    const w = 0.42 - 0.5 * Math.cos((2 * Math.PI * j) / 11) + 0.08 * Math.cos((4 * Math.PI * j) / 11);
    taps[j] = s * w;
  }
  return taps;
}

export function truePeak(channels, onPhaseDone) {
  const phases = [phaseTaps(0), phaseTaps(1), phaseTaps(2), phaseTaps(3)];
  let max = 0;
  let done = 0;
  const totalPasses = channels.length * 4;
  for (const ch of channels) {
    const len = ch.length;
    for (let p = 0; p < 4; p++) {
      const t = phases[p];
      const inner = len - 11;
      for (let n = 5; n < inner; n++) {
        // hot path: no bounds checks — n-5 .. n+6 always in range
        const lo = n - 5;
        const a0 = t[0] * ch[lo];
        const a1 = t[1] * ch[lo + 1];
        const a2 = t[2] * ch[lo + 2];
        const a3 = t[3] * ch[lo + 3];
        const a4 = t[4] * ch[lo + 4];
        const a5 = t[5] * ch[lo + 5];
        const a6 = t[6] * ch[lo + 6];
        const a7 = t[7] * ch[lo + 7];
        const a8 = t[8] * ch[lo + 8];
        const a9 = t[9] * ch[lo + 9];
        const a10 = t[10] * ch[lo + 10];
        const a11 = t[11] * ch[lo + 11];
        const acc = a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + a8 + a9 + a10 + a11;
        const a = acc < 0 ? -acc : acc;
        if (a > max) max = a;
      }
      // edges (first/last 11 samples) with bounds-checked taps
      const edge = (n) => {
        let acc = 0;
        for (let j = 0; j < 12; j++) {
          const idx = n - 5 + j;
          if (idx >= 0 && idx < len) acc += t[j] * ch[idx];
        }
        const a = acc < 0 ? -acc : acc;
        if (a > max) max = a;
      };
      for (let n = 0; n < 5 && n < len; n++) edge(n);
      for (let n = Math.max(0, inner); n < len; n++) edge(n);
      if (onPhaseDone) onPhaseDone(++done / totalPasses);
    }
  }
  return 20 * Math.log10(Math.max(max, 1e-15));
}

// ── Clipping (per channel) ──────────────────────────────────────────────────
// Full-scale = |sample| ≥ 0.9999 FS. Tracks the total count, the longest
// consecutive run and the timestamps (seconds) of the first clip in each run.

export function measureClipping(channels, rate, maxTimestamps = 50) {
  let clipped = 0;
  let longest = 0;
  const timestamps = [];
  for (const ch of channels) {
    let run = 0;
    for (let i = 0; i < ch.length; i++) {
      const v = ch[i] < 0 ? -ch[i] : ch[i];
      if (v >= CLIP_FS) {
        clipped++;
        run++;
        if (run === 1 && timestamps.length < maxTimestamps) timestamps.push(i / rate);
        if (run > longest) longest = run;
      } else {
        run = 0;
      }
    }
  }
  return { clipped_samples: clipped, longest_clip_run: longest, clip_timestamps: timestamps };
}

// ── Silence: head, tail, mid-track gaps (50 ms RMS frames) ──────────────────

export function measureSilence(channels, rate) {
  const frameLen = Math.max(1, Math.round(0.05 * rate));
  const total = channels[0]?.length || 0;
  const nFrames = Math.floor(total / frameLen);
  const nCh = channels.length;
  const duration = total / rate;
  const dB = new Float64Array(nFrames);
  for (let f = 0; f < nFrames; f++) {
    let sum = 0;
    const s = f * frameLen;
    for (let c = 0; c < nCh; c++) {
      const ch = channels[c];
      for (let i = s; i < s + frameLen; i++) {
        const v = ch[i];
        sum += v * v;
      }
    }
    const rms = Math.sqrt(sum / (frameLen * nCh));
    dB[f] = 20 * Math.log10(Math.max(rms, 1e-12));
  }
  let headIdx = -1;
  let lastIdx = -1;
  for (let f = 0; f < nFrames; f++) if (dB[f] > -60) { headIdx = f; break; }
  for (let f = nFrames - 1; f >= 0; f--) if (dB[f] > -60) { lastIdx = f; break; }

  const headSec = headIdx >= 0 ? headIdx * 0.05 : duration;
  const deadAir = lastIdx >= 0 ? duration - (lastIdx + 1) * 0.05 : duration;

  // Gaps: runs of ≥0.5 s (10 frames) below -45 dBFS strictly between the head
  // and the last audible frame — trailing quiet is tail dead air, not a gap.
  const gaps = [];
  if (headIdx >= 0 && lastIdx >= headIdx) {
    let runStart = -1;
    for (let f = headIdx; f <= lastIdx; f++) {
      if (dB[f] <= -45) {
        if (runStart < 0) runStart = f;
      } else if (runStart >= 0) {
        if ((f - runStart) * 0.05 >= 0.5) {
          gaps.push({
            start_sec: runStart * 0.05,
            end_sec: f * 0.05,
            duration_sec: (f - runStart) * 0.05,
          });
        }
        runStart = -1;
      }
    }
  }

  return {
    head_sec: headSec,
    // decays below -60 dBFS → true; last frame still above -60 → cut off mid-decay → false
    tail_decay_ok: lastIdx < 0 || deadAir > 0,
    tail_dead_air_sec: Math.max(0, deadAir),
    gaps,
  };
}

// ── Full pass ───────────────────────────────────────────────────────────────
// Order matters: every raw-signal measurement (sample peak, clipping, true
// peak, silence) runs BEFORE the K-weighting pass, which transforms the
// channel buffers in place for the loudness measurements.

export function measurePCM(channels, rate, onProgress) {
  if (!channels?.length || !channels[0]?.length) throw new Error('No PCM to measure');
  const report = (pct, stage) => onProgress?.(pct, stage);

  report(0.02, 'Measuring clipping…');
  const clip = measureClipping(channels, rate);
  let samplePeak = 0;
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) {
      const v = ch[i] < 0 ? -ch[i] : ch[i];
      if (v > samplePeak) samplePeak = v;
    }
  }
  report(0.05, 'Estimating true peak (4x oversampling)…');
  const tp = truePeak(channels, (frac) => report(0.05 + 0.7 * frac, 'Estimating true peak (4x oversampling)…'));
  report(0.76, 'Scanning silence and gaps…');
  const silence = measureSilence(channels, rate);
  report(0.8, 'K-weighting for loudness…');
  for (const ch of channels) kWeightInPlace(ch, rate);
  const integrated = integratedLoudness(channels, rate);
  report(0.9, 'Loudness range…');
  const st = shortTermSeries(channels, rate);
  const { lra_lu, short_term_max_lufs } = loudnessRange(st, integrated);
  report(1, 'Done');

  return {
    loudness: {
      integrated_lufs: integrated,
      lra_lu,
      short_term_max_lufs,
    },
    peaks: {
      true_peak_dbtp: tp,
      sample_peak_dbfs: 20 * Math.log10(Math.max(samplePeak, 1e-15)),
      clipped_samples: clip.clipped_samples,
      longest_clip_run: clip.longest_clip_run,
      clip_timestamps: clip.clip_timestamps,
    },
    silence,
  };
}