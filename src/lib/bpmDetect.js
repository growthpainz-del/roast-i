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

async function loadEssentia() {
  if (essentiaInstance) return essentiaInstance;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    try {
      const mod = await import('essentia.js');
      const Essentia = mod.Essentia;
      const EssentiaWASM = mod.EssentiaWASM;
      if (!Essentia || !EssentiaWASM) throw new Error('Essentia exports missing');
      essentiaInstance = new Essentia(EssentiaWASM);
      return essentiaInstance;
    } catch (err) {
      console.warn('[bpmDetect] Essentia.js failed to load — BPM detection disabled:', err.message);
      return null;
    } finally {
      loadPromise = null;
    }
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
export async function detectBpm(audioBuffer) {
  const essentia = await loadEssentia();
  if (!essentia) return { bpm: null, confidence: null };
  try {
    const mono = mixToMonoFloat32(audioBuffer);
    // Essentia's JS binding needs its own VectorFloat, not a plain Float32Array.
    const sigVec = essentia.arrayToVector(mono);
    const result = essentia.RhythmExtractor2013(sigVec);
    const bpm = Math.round(result.bpm);
    const confidence = typeof result.confidence === 'number' ? result.confidence : null;
    return { bpm: bpm > 0 ? bpm : null, confidence };
  } catch (err) {
    console.warn('[bpmDetect] RhythmExtractor2013 failed:', err.message);
    return { bpm: null, confidence: null };
  }
}