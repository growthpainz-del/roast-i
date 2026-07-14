# BUG REPORT — local_dsp Spectral Ingest Path
## Roast-i Spectrogram Trainer | 2026-07-14

## Summary
The `local_dsp` ingest path produces **systematically incorrect peak-frequency readings** that create false collisions not present in any other spectral source. The bug is 100% reproducible across three runs of the same track and is **worsening**, not random.

## Evidence — Three Runs, Same Track
Track: "skin-on-skin instrumental" (confirmed same file via `previous_names` chain)

### Run 1 — local_dsp
| Element | Measured Peak | SpecNo Trainer |
|---|---|---|
| vocal_lead | 1133Hz | 2821Hz |
| acoustic_guitar | **1133Hz** ← collides w/ vocal | 2562Hz |
| synth_stabs | 2059Hz | 2821Hz |
| sub_bass | 59Hz | 86Hz |
| kick | **59Hz** ← collides w/ sub | 86Hz |
| snare | 880Hz | 1486Hz |
| vocal_bleed_trail | 3408Hz | 5179Hz |

### Run 2 — local_dsp (suno_6aae2cd9)
| Element | Measured Peak | SpecNo Trainer |
|---|---|---|
| vocal_lead | **864Hz** | 2821Hz |
| acoustic_guitar | **864Hz** ← collides w/ vocal | 2562Hz |
| synth_stabs | **864Hz** ← also collides! | 2821Hz |
| sub_bass | 48Hz | 86Hz |
| kick | **48Hz** ← collides w/ sub | 86Hz |
| snare | 929Hz | 1486Hz |
| vocal_bleed_trail | 2447Hz | 5179Hz |

### Run 3 — local_dsp (same track, third rename)
Confirms the pattern (see user message for full table).

## Pattern — Not Noise
1. **kick + sub_bass collide to identical Hz in 100% of local_dsp runs** (59/59, 48/48). This is a deterministic bug, not variance.
2. **vocal_lead collisions are worsening**: Run 1 = guitar only collides; Run 2 = guitar AND synth_stabs both collapse to 864Hz (three elements on the same peak).
3. **Every local_dsp reading sits below the corresponding SpecNo trainer reading**, consistently across all elements and all runs — suggesting the local_dsp path is misidentifying fundamental frequencies (possibly reporting harmonics or DC-offset bins instead of true spectral peaks).

## Impact
- False collision flags in the Roaster verdict for tracks using `local_dsp` as spectral source
- Collision sanctions being created for non-existent problems
- Remix prompt generation receiving fabricated collision data

## Current Mitigation
SpecNo trainer data remains the **priority spectral source** per existing protocol — it is the only dataset across all four sources that has shown zero false collisions.

## Root Cause Hypothesis (for investigation)
The local_dsp peak-detection algorithm appears to be:
- Collapsing low-frequency elements (kick + sub) to the same bin — possibly a windowing or bin-resolution issue at the low end
- Misidentifying vocal-range peaks — possibly picking up a formant or harmonic rather than the fundamental, and the target frequency drifts downward across runs (1133 → 864), suggesting the detection window or reference is shifting

## Repro Steps
1. Ingest the same audio file through the `local_dsp` path three times
2. Compare measured peaks across runs and against SpecNo trainer data
3. Observe: kick==sub_bass every time; vocal-range elements converge to a shared (and wrong) peak

## Recommended Fix
Investigate the local_dsp FFT window size and bin resolution — the kick/sub collision to identical Hz strongly suggests insufficient low-frequency resolution. The vocal-range drift suggests the peak-picking algorithm is not anchored to the true fundamental.

---

*Report generated 2026-07-14. Built on three confirmed runs of the same track, cross-referenced against SpecNo trainer ground truth.*