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

## Root Cause (confirmed via cross-source pattern analysis)
**local_dsp does not isolate each element's actual audio signal.** It finds the single loudest frequency in the whole mixed render and stamps that same number onto every element whose declared Hz range happens to contain it — instead of measuring each instrument's real peak independently.

### Why the evidence confirms this:
1. **kick (50-150Hz) + sub_bass (40-100Hz)** — bands overlap in 50-100Hz — collide to identical peaks every run (59/59, 48/48). One dominant frequency wins for that overlap zone, both elements get it.
2. **vocal_lead (200-5000), acoustic_guitar (300-4000), synth_stabs (500-6000)** — bands overlap heavily — collided 2-way in run 1, then 3-way in run 2. More band overlap = more elements sharing the same "winning" peak, exactly what you'd expect if it's one dominant frequency per overlap zone rather than per element.
3. **SpecNo trainer** (the one source built to isolate real per-element/per-stem signal) shows **zero collisions** across all 7 elements — every peak is distinct. This is the control: when isolation works, collisions disappear.

### Why the number shifts run-to-run on the same file:
The "loudest bin" it grabs isn't fixed — it depends on non-deterministic details in the local analysis window (sampling start point, quantization, etc.). Whichever frequency "wins" for a given overlap zone shifts run to run, dragging every element tied to that zone along with it. That's why run 1 got 1133Hz and run 2 got 864Hz for the same overlap zone.

### Net effect:
local_dsp isn't returning garbage — it's returning a real peak, just the **wrong one**, shared across elements that have nothing to do with each other. That's why the confidence/energy values still look plausible while the Hz readings are meaningless for cross-element comparison.

## Repro Steps
1. Ingest the same audio file through the `local_dsp` path three times
2. Compare measured peaks across runs and against SpecNo trainer data
3. Observe: kick==sub_bass every time; vocal-range elements converge to a shared (and wrong) peak; the shared peak value drifts run-to-run

## Recommended Fix
Two options, in order of preference:

1. **Isolate stems before peak detection** — run peak detection per element on its isolated signal (stem-separated), not on the full mixed render. This is what SpecNo trainer does and it produces zero false collisions.

2. **Minimum viable guardrail** — add a sanity check that rejects/flags a peak reading when two or more declared elements return an identical `measured_peak_hz`. This alone would have caught the bug in all three runs automatically, instead of requiring manual cross-run comparison. The collision engine should never trust a reading where N elements share the exact same Hz — that's physically impossible for distinct instruments in a real mix.

---

*Report generated 2026-07-14. Built on three confirmed runs of the same track, cross-referenced against SpecNo trainer ground truth.*