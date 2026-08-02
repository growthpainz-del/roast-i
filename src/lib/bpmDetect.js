// Essentia.js measured-BPM detection for the Roaster.
//
// The LLM's detected_bpm is a guess. Essentia's RhythmExtractor2013 runs on the
// full decoded mono signal and returns a measured tempo (same estimator used in
// MIR research — far more accurate on syncopated/dub material than JS onset
// counters). The scan flow calls detectBpm(audioBuffer) and stores the result on
// the spectral snapshot; the roast handler then overrides metrics.detected_bpm
// with the measurement so the Roaster scores against a real tempo, and the
// Vocal DAWgI graph uses it for delivery timing when the artist skipped a BPM.
//
// The ~10MB WASM is lazy-loaded on first scan so the initial bundle stays light,
// and a load failure degrades gracefully (returns bpm:null → the roast falls
// back to the LLM's detected_bpm, no build/runtime break).

let essentiaInstance = null;
let loadPromise = null;
let lastLoadError = null;

async function loadEssentia() {
  if (essentiaInstance) return essentiaInstance;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    try {
      const mod = await import('essentia.js');
      const Essentia = mod.Essentia || mod.default?.Essentia;
      let WASM = mod.EssentiaWASM || mod.default?.EssentiaWASM;
      if (!Essentia || !WASM) throw new Error('Essentia/WASM exports not found in essentia.js');
      // EssentiaWASM may be a factory returning a promise (web/ESM build) or a
      // ready emscripten module (UMD/CJS). Handle both — a build mismatch here
      // was silently disabling detection (returned null with no reason).
      if (typeof WASM === 'function') {
        try { WASM = await WASM(); } catch (_) { /* already a module instance */ }
      }
      essentiaInstance = new Essentia(WASM);
      lastLoadError = null;
      return essentiaInstance;
    } catch (err) {
      lastLoadError = { phase: 'load_failed', message: err?.message || String(err) };
      console.warn('[bpmDetect] Essentia.js failed to load — BPM detection disabled:', lastLoadError.message);
      return null;
    }
    // NOTE: loadPromise is intentionally NOT cleared in finally. Clearing it
    // mid-flight let a concurrent caller start a duplicate load and, on failure,
    // overwrite lastLoadError. The cached instance (or null) short-circuits the
    // next call once the first load settles.
  })();
  return loadPromise;
}

function mixToMonoFloat32(audioBuffer) {
  const numCh = audioBuffer.numberOfChannels;
  const length = audioBuffer.length;
  const out = new Float32Array(length);
  for (let ch = 0; ch < numCh; ch++) {
    const data = audioBuffer.getChannelData(ch);
    for (let i = 0; i < length; i++) out[i] += data[i] / numCh;
  }
  return out;
}

// Returns { bpm: number|null, confidence: number|null }. bpm is null when
// Essentia is unavailable or detection produces nothing usable — callers must
// treat null as "no measurement, keep the existing detected_bpm".
// Returns { bpm, confidence, error }. error is null on success, or
// { phase: 'load_failed' | 'detection_failed' | 'no_input', message } so callers
// can tell a WASM load failure from a detection failure — the cross-check note
// surfaces the actual reason instead of a generic "unavailable".
export async function detectBpm(audioBuffer) {
  if (!audioBuffer) return { bpm: null, confidence: null, error: { phase: 'no_input', message: 'no audio buffer' } };
  const essentia = await loadEssentia();
  if (!essentia) {
    return { bpm: null, confidence: null, error: lastLoadError || { phase: 'load_failed', message: 'unknown' } };
  }
  let vector = null;
  try {
    const mono = mixToMonoFloat32(audioBuffer);
    // Essentia's JS binding needs its own VectorFloat, not a plain Float32Array.
    vector = essentia.arrayToVector(mono);
    const result = essentia.RhythmExtractor2013(vector);
    const bpm = Math.round(result.bpm);
    const confidence = typeof result.confidence === 'number' ? result.confidence : null;
    return { bpm: bpm > 0 ? bpm : null, confidence, error: null };
  } catch (err) {
    const msg = err?.message || String(err);
    console.warn('[bpmDetect] RhythmExtractor2013 failed:', msg);
    return { bpm: null, confidence: null, error: { phase: 'detection_failed', message: msg } };
  } finally {
    // Free the emscripten allocation so repeated scans don't leak WASM memory.
    try { vector?.delete?.(); } catch (_) {}
  }
}