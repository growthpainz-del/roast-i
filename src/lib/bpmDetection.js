// Essentia.js (WASM) ML tempo extraction. Lazy-loaded so the WASM never enters
// the main bundle; a load/runtime failure returns null (graceful — the LLM's
// detected_bpm + the artist's declared bpm remain the fallbacks).
//
// ML-based tempo holds up on syncopated/swung/off-beat material where pure
// onset detectors lock onto the wrong transients. It runs on the same decoded
// AudioBuffer the spectral scan already produces — no new backend, no external
// API dependency.
//
// PROPOSE-NEVER-AUTO-WRITE: the result is a PROPOSAL. The artist confirms (or
// picks ½/2× to resolve the well-known half/double-time octave ambiguity) and
// THAT confirmation writes declaredIntent.bpm. The measurement never
// overwrites the declared value on its own — same boundary as proposed_range
// on hz_range, because the whole PSDS prediction layer's onsets are derived
// from BPM and a half/double error would shift every line by 2x.

let _essentia = null;
let _loadFailed = false;

// 2026-08-10: every roast for weeks has shown Essentia failing with
// "Failed to fetch dynamically imported module" — either the pre-bundled JS
// chunk (.vite/deps/essentia__js_dist_essentia-wasm__web__js.js?v=...) or the
// .wasm asset itself (essentia-wasm.web.wasm?import&url). Checked the actual
// dist files and Vite's pre-bundled deps cache directly: both exist and are
// correctly built by the optimizeDeps.include fix in vite.config.js. That
// rules out a broken config — this is a STALE CHUNK HASH: the preview sandbox
// gets redeployed/restarted, Vite regenerates .vite/deps with a new ?v= hash,
// but a browser tab that was already open keeps requesting the OLD hash,
// which 404s until a hard reload. Vite's own HMR normally auto-reloads the
// page when it detects this ("Outdated Optimize Dep"), but that signal
// apparently isn't reaching the client in this sandboxed preview context, so
// the failure just sits there silently, every session, forever, instead of
// self-healing.
//
// Fix: detect this exact failure signature and force ONE full reload per
// browser session (sessionStorage-gated so a genuinely broken environment
// doesn't reload-loop). The reload picks up the current chunk hashes and the
// next getEssentia() call should succeed.
const STALE_CHUNK_RELOAD_KEY = 'essentia_stale_chunk_reload_attempted';

function isStaleChunkError(e) {
  const msg = String(e?.message || e || '');
  return /Failed to fetch dynamically imported module/i.test(msg)
    || /importing a module script failed/i.test(msg)
    || (/essentia/i.test(msg) && /wasm/i.test(msg) && /import/i.test(msg));
}

async function getEssentia() {
  if (_essentia) return _essentia;
  if (_loadFailed) return null;
  try {
    const mod = await import('essentia.js');
    const Essentia = mod.Essentia || mod.default?.Essentia || mod.default;
    let WASM = mod.EssentiaWASM || mod.default?.EssentiaWASM;
    if (!Essentia || !WASM) throw new Error('Essentia/WASM exports not found');
    // EssentiaWASM may be a factory returning a promise (web build) or a ready
    // emscripten module (esm build). Handle both so a build mismatch doesn't
    // silently disable detection.
    if (typeof WASM === 'function') {
      try { WASM = await WASM(); } catch (_) { /* already a module */ }
    }
    _essentia = new Essentia(WASM);
    return _essentia;
  } catch (e) {
    if (isStaleChunkError(e) && typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
      const alreadyTried = sessionStorage.getItem(STALE_CHUNK_RELOAD_KEY) === '1';
      if (!alreadyTried) {
        console.warn('[bpmDetection] stale chunk hash detected — reloading once to pick up the current Vite deps cache:', e?.message || e);
        sessionStorage.setItem(STALE_CHUNK_RELOAD_KEY, '1');
        window.location.reload();
        // Reload is async from the caller's perspective; return null for THIS
        // call so it fails gracefully to the kick-periodicity fallback while
        // the reload is in flight.
        _loadFailed = true;
        return null;
      }
      console.warn('[bpmDetection] stale chunk hash persisted after reload — treating as a genuine failure, not retrying again this session:', e?.message || e);
    } else {
      console.warn('[bpmDetection] essentia.js failed to load — BPM detection disabled:', e?.message || e);
    }
    _loadFailed = true;
    return null;
  }
}

// 16kHz mono is plenty for tempo extraction and keeps the WASM fast on long
// tracks (RhythmExtractor2013 is CPU-heavy at full sample rate).
const TARGET_SR = 16000;

function downsample(mono, srcRate, dstRate) {
  if (srcRate === dstRate) return mono;
  const ratio = srcRate / dstRate;
  const outLen = Math.floor(mono.length / ratio);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) out[i] = mono[Math.floor(i * ratio)];
  return out;
}

// Detect BPM from a decoded AudioBuffer. Returns { bpm, candidates, source }
// or null on any failure (never throws — callers treat null as "use fallback").
export async function detectBpm(audioBuffer) {
  if (!audioBuffer) return null;
  const essentia = await getEssentia();
  if (!essentia) return null;
  try {
    const numCh = audioBuffer.numberOfChannels;
    const len = audioBuffer.length;
    const mono = new Float32Array(len);
    for (let ch = 0; ch < numCh; ch++) {
      const d = audioBuffer.getChannelData(ch);
      for (let i = 0; i < len; i++) mono[i] += d[i] / numCh;
    }
    const ds = downsample(mono, audioBuffer.sampleRate, TARGET_SR);
    let bpm = null;
    let vector = null;
    try {
      vector = essentia.arrayToVector(ds);
      const res = essentia.RhythmExtractor2013(vector);
      bpm = res?.bpm;
    } finally {
      // Free WASM memory — essentia.js vectors are emscripten allocations.
      try { vector?.delete?.(); } catch (_) {}
    }
    if (bpm == null || !isFinite(bpm)) return null;
    const base = Math.round(bpm);
    if (base <= 0) return null;
    return {
      bpm: base,
      candidates: [
        { multiplier: 0.5, bpm: Math.round(base / 2), label: '½' },
        { multiplier: 1, bpm: base, label: '1×' },
        { multiplier: 2, bpm: base * 2, label: '2×' },
      ],
      source: 'essentia_rhythm_extractor',
    };
  } catch (e) {
    console.warn('[bpmDetection] rhythm extraction failed:', e?.message || e);
    return null;
  }
}