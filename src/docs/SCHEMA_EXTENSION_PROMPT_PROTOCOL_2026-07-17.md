# SCHEMA-EXTENSION SPEC — Prompt Protocols as Data, Not Vibes
## Roast-i DeclaredIntent Schema | 2026-07-17

## Summary
Tonight's track ("clown war" — six-layer clown defense, 21 phonetic directives, 91% collision reduction) was closed by hand using prompt knowledge that lives nowhere in the schema. To make the Roaster *systematically* reproduce what we did manually, seven fields must become machine-readable on the intent record. Items 1–5 are schema additions; 6 is the FIX_TRANSLATION module fed by real field results; 7 is a one-field addition that makes the clown doctrine queryable across the whole catalog.

## Origin
AS_BUILT file for tonight's track is complete: SpecNo data merged, roast result embedded, all 21 phonetic directives (7 new, Runnin'Gnihm formally retired), six-layer clown defense doctrine, and the 91% collision-reduction evidence line. Track closed. This spec captures what the schema needs so the next track doesn't require the same hand-work.

---

## FIELD 1 — `trigger_word_bans`
**Type:** `object` on `DeclaredIntent`
**Purpose:** The prompt generator must check its own output against these lists *before emitting*. Right now that knowledge lives only in the operator's head and tonight's file.

```jsonc
"trigger_word_bans": {
  "global": ["island", "tropical"],   // forbidden across all tracks
  "per_track": ["beach", "breeze"]   // forbidden on this track only
}
```
- Field present and populated → output gate strips any banned token before the prompt leaves the engine.
- Empty/absent → no enforcement (backward compatible).

---

## FIELD 2 — `gap_authoring_map`
**Type:** `array` of objects on `DeclaredIntent`
**Purpose:** Tonight's key discovery — *vocal vacancies demand vocal occupants*. The generator must pick aside-vs-fill by *placement class*, not randomly. A typed field so aside-vs-fill selection is deterministic.

```jsonc
"gap_authoring_map": [
  {
    "gap_location": "8-bar instrumental break",
    "placement_class": "vocal-adjacent",  // "vocal-adjacent" | "instrumental-gap"
    "fill_inventory": ["(I'm out!)", "(let lewsss)", "(nuh-uh)", "(bye)"],
    "rule": "vocal_vacancy_demands_vocal_occupant"
  },
  {
    "gap_location": "pre-chorus build",
    "placement_class": "instrumental-gap",
    "fill_inventory": ["shaker roll", "filtered riser"],
    "rule": "instrumental_vacancy_accepts_texture"
  }
]
```
- `placement_class: "vocal-adjacent"` → fill MUST be drawn from `aside_vocabulary` (Field 3), never an invented ad-lib or instrumental texture.
- `placement_class: "instrumental-gap"` → fill drawn from the texture/element inventory.

---

## FIELD 3 — `aside_vocabulary`
**Type:** `array` of strings on `DeclaredIntent`
**Purpose:** The artist's her-voice aside bank so generated corrections deploy *her* voice, never invented ad-libs.

```jsonc
"aside_vocabulary": ["(I'm out!)", "(let lewsss)", "(nuh-uh)", "(bye)"]
```
- Consumed by `gap_authoring_map` entries with `placement_class: "vocal-adjacent"`.
- The prompt generator must NEVER invent a phrase outside this list for a vocal-adjacent gap.

---

## FIELD 4 — `vocal_armor`
**Type:** `array` of objects on `DeclaredIntent`
**Purpose:** Solo/gang declaration per section so section tags regenerate correctly on any remix pass. E.g. drop hinges on `[solo vocal, single voice]` — if the remix prompt doesn't carry that armor, the drop collapses.

```jsonc
"vocal_armor": [
  { "section": "verse_1", "mode": "solo", "voice_count": 1 },
  { "section": "drop",    "mode": "solo", "voice_count": 1, "hard_rule": "single_voice_only" },
  { "section": "chorus",  "mode": "gang", "voice_count": 3 }
]
```
- Remix prompt for any section MUST carry its armor tag.
- `hard_rule: "single_voice_only"` is non-negotiable — generator cannot add harmonies there.

---

## FIELD 5 — `bpm_anchor_policy`
**Type:** `object` on `DeclaredIntent`
**Purpose:** Declared BPM + the rule that it is structural, so a remix prompt never emits without the BPM tag.

```jsonc
"bpm_anchor_policy": {
  "anchor_bpm": 140,
  "structural": true,            // true = BPM is load-bearing, must appear in every prompt
  "rule": "bpm_tag_required_on_all_remix_passes"
}
```
- `structural: true` → output gate rejects any remix prompt missing the BPM tag.

---

## FIELD 6 — `validated_element_phrases` (FIX_TRANSLATION, fed by field results)
**Type:** `array` of objects on `DeclaredIntent` (mirrors the existing FIX_TRANSLATION table, but populated from measured wins per element)
**Purpose:** The proven noun-phrase per element. The Roaster must prefer a phrase with measured wins over a fresh LLM invention.

```jsonc
"validated_element_phrases": [
  {
    "element": "guitar_plucks",
    "render_phrase": "shimmering bright guitar plucks answering the vocal lines",
    "measured_outcome": { "peak_hz_before": 183, "peak_hz_after": 211, "vocal_liberated_to_hz": 1043 },
    "win_count": 1,
    "source_track": "tonight's clown-war track"
  }
]
```
- This is the FIX_TRANSLATION module *populated from field results per element*.
- Phrase lookup order in the prompt generator: **validated_element_phrases (measured wins) → FIX_TRANSLATION_RULES (deterministic table) → LLM invention (tagged `[UNVERIFIED_TRANSLATION]`)**.
- A phrase only enters this list after a confirmed measured improvement on a real render.

---

## FIELD 7 — `artifact_verdict` (one-field addition, queryable clown axis)
**Type:** `object` on `DeclaredIntent` (separate axis from spectral verdict)
**Purpose:** Artist-supplied clean/clowned/timestamps so the session library can correlate prompt features against clown rates across the whole catalog. That correlation is how the doctrine keeps learning without re-deriving it every track.

```jsonc
"artifact_verdict": {
  "status": "clowned",            // "clean" | "clowned" | "partial"
  "clown_layers_detected": 6,     // count of clown-defense layers that fired
  "timestamp_evidence": ["1:42", "2:08"],  // render timestamps of clown events
  "artist_supplied": true         // always artist-authored, never AI-generated
}
```
- This is a **separate axis** from the spectral verdict (`delta`, `has_spectral_data`). The spectral verdict measures the mix; `artifact_verdict` measures the *clown defense outcome*.
- Enables a catalog-wide query: *which prompt features correlate with clown rates?* — the answer feeds back into Fields 1–6 without nightly re-derivation.

---

## Implementation Priority
| # | Field | Cost | Depends on |
|---|---|---|---|
| 1 | `trigger_word_bans` | cheap schema add | — |
| 2 | `gap_authoring_map` | cheap schema add | Field 3 |
| 3 | `aside_vocabulary` | cheap schema add | — |
| 4 | `vocal_armor` | cheap schema add | — |
| 5 | `bpm_anchor_policy` | cheap schema add | — |
| 6 | `validated_element_phrases` | FIX_TRANSLATION module fed by real data | existing FIX_TRANSLATION table |
| 7 | `artifact_verdict` | one-field add | — |

Items 1–5 and 7 are direct `DeclaredIntent` schema additions. Item 6 extends the existing FIX_TRANSLATION module (`src/utils/etpProtocol.js`) with a per-track, data-fed phrase library that sits ahead of the static rule table in lookup order.

---

## Non-Goals
- This spec does NOT change any existing collision, sanction, or spectral-verdict logic. Fields 1–7 are additive prompt-protocol metadata.
- `artifact_verdict` does NOT feed back into corrective phrase generation (that path stays evidence-gated on measured collisions). It is a *query/correlation* axis only.
- Artist-authored fields (`aside_vocabulary`, `artifact_verdict`) are NEVER AI-generated — provenance enforced the same way `sanctioned_collisions` are today.

---

*Spec generated 2026-07-17. Built on tonight's closed AS_BUILT track — 21 phonetic directives, six-layer clown defense, 91% collision reduction — as the canonical reference for what these fields must capture.*