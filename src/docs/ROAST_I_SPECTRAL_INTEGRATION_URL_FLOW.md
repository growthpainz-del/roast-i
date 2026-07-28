# RoAst-I → SpectralAnalyze Integration (URL-Based Flow)

**Decision:** Use URL-based upload as the primary path for real tracks. `audio_data` (base64) remains as a fallback for short test clips only.

## Why

Base64-embedding a 50MB+ WAV inside a function call isn't the right production pattern — real memory cost per call is ~100MB raw + ~133MB base64 + JSON overhead, just to build one request. Standard HTTP file upload via `UploadFile` handles this natively with no JSON-embedding overhead.

## Primary Flow (URL-based)

```
┌─────────────────────────────────────────────────────────┐
│  Frontend (RoAst-I)                                     │
│                                                         │
│  1. User selects WAV file                                │
│  2. UploadFile({ file: wavFile })  →  file_url          │
│  3. spectralAnalyze({ audio_source: file_url, ... })    │
└─────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│  spectralAnalyze (backend function)                     │
│                                                         │
│  1. Fetch audio from audio_source URL (server-side)     │
│  2. Decode to PCM                                       │
│  3. Run DSP spectral analysis (FFT, bandpass, energy)   │
│  4. Return spectral_analysis elements[]                 │
└─────────────────────────────────────────────────────────┘
```

### Frontend snippet (RoAst-I side)

```javascript
import { base44 } from '@/api/base44Client';

async function analyzeTrackSpectral(wavFile, trackId, sunoLink) {
  // Step 1: Upload the WAV via standard file upload
  const { file_url } = await base44.integrations.Core.UploadFile({
    file: wavFile,
  });

  // Step 2: Pass the URL to spectralAnalyze — it fetches server-side
  const result = await base44.functions.invoke('spectralAnalyze', {
    audio_source: file_url,
    track_id: trackId,
    suno_link: sunoLink || null,
  });

  // result.elements = [{ element, declared_range, measured_peak_hz,
  //                       measured_energy, within_lock, note }]
  return result;
}
```

### Key points

- **No `save_wav` / `pull_wav` round-trip** through the SpecNo app's Drive folder — upload once, pass the URL, done.
- **`audio_source` is already the existing parameter** on `spectralAnalyze` — no new code needed on the function side.
- **`UploadFile` is a built-in Base44 integration** — normal HTTP file transfer, handles large files gracefully.

## Fallback: `audio_data` (base64) — short clips only

```javascript
// ONLY for short test clips or edge cases where a full upload flow isn't practical
const result = await base44.functions.invoke('spectralAnalyze', {
  audio_data: base64EncodedWav,  // < 5MB recommended
  track_id: trackId,
});
```

**Do NOT use `audio_data` for full-length production tracks.** The base64 encoding inflates memory by ~133% and the JSON payload ceiling will reject anything over the function call size limit.

## Net effect on RoAst-I integration

| Before (base64 round-trip) | After (URL-based) |
|---|---|
| Read WAV → base64 encode → JSON embed → function call → decode → analyze | Upload WAV → pass URL → function fetches URL → analyze |
| ~100MB raw + ~133MB base64 + JSON overhead per call | Standard HTTP upload, no JSON overhead |
| Requires `save_wav`/`pull_wav` through Drive folder | No Drive round-trip at all |
| Hits payload ceiling on large tracks | No ceiling — URL is a string |