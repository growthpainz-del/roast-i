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
// RoAst-I scan flow — URL-based (primary path)

// 1. Upload the WAV using Base44's standard file upload
//    (this is the normal frontend upload flow, not a custom function)
const { file_url } = await base44.integrations.UploadFile({
  file: wavFile  // the WAV file object from your upload UI
});

// 2. Validate the intent has what spectralAnalyze needs before calling
if (!track.declared_intent?.lock_map?.length) {
  // fail fast — matches the "no fabrication" rule from the original spec
  throw new Error(`No lock_map for ${track.track_name} — populate intent before scanning`);
}

// 3. Call spectralAnalyze with the URL, not raw audio data
const response = await specnoApp.functions.invoke("spectralAnalyze", {
  track_id: track.track_name,
  audio_source: file_url,       // <-- URL-based, no base64
  lock_map: track.declared_intent.lock_map,
  declared_bpm: track.declared_intent.bpm,
});

// 4. Store the result
if (response.analysis_complete) {
  track.analysis.spectral_analysis = response;
  track.analysis.has_spectral_data = true;
} else {
  track.analysis.has_spectral_data = false;
  track.analysis.lock_map_warning = "Spectral analysis unavailable — proceeding with lyric/BPM only";
  // never fabricate element energies to fill the gap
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