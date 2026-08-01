# Audit: Timing Audit + Phonetics Functions

**Date:** 2026-08-01
**Scope:** Investigation only — no code changes. Ground-truth inventory of the
timing audit, phonetics tab, flags, apply-fixes buttons, and dial ladder, to
determine what exists for PSDS (Phonetic Style Delivery Signature) to build on.

---

## CRITICAL FINDING — There are TWO separate timing audits

Before answering the per-part questions, the single most important fact:

There are **two independent timing-audit implementations** with **different
output shapes**, living in different files, feeding different UIs:

| # | Function | File:line | Used by | Has pacing ladder? | Has time positions? |
|---|----------|-----------|---------|--------------------|--------------------|
| 1 | `timingAudit` | `src/utils/syllableMath.js:204` | TimingAuditPanel, BeatTimelineView, RhythmGridPlot | NO (severity bands) | NO |
| 2 | `timingAuditV2` | `src/utils/phoneticsEngine.js:165` (via `buildPhoneticsReport:227`) | PhoneticsTab | YES (4 rungs) | NO (seconds computed but discarded) |

The UI labeled **"TIMING AUDIT v2"** (TimingAuditPanel.jsx) runs
`syllableMath.timingAudit` — implementation #1.
The **PHONETICS tab** runs `phoneticsEngine.timingAuditV2` — implementation #2.
They are not cross-referenced and do not share code.

---

## PART 1 — The Timing Audit (the "TIMING AUDIT v2" panel)

### 1a. Where it lives and what it exports

**File:** `src/utils/syllableMath.js`, function `timingAudit` (line 204).

**Complete returned structure** (syllableMath.js:251-280):

```js
{
  lines: [
    // For each input line, one of three shapes:
    // 1) Section header line:
    { idx, raw, isHeader: true, section: "<tag-lowercase>" }
    // 2) Empty line:
    { idx, raw, isEmpty: true }
    // 3) Content line (the per-line audit entry):
    {
      idx,            // raw line index in the full lyrics array
      n,              // 1-based ordinal among content lines only
      raw,            // original line text (including [prompt tags])
      text,           // lyric-only text ([prompt tags] stripped)
      syllables,      // integer — rounded lineWeight(text)
      capacity,       // integer — syllableCapacityPerBar(bpm,density) × barsForThis
      barsForThis,    // 1 or 2 (from barsPerLineOverrides[idx] ?? barsPerLineDefault)
      delta,          // syllables - capacity
      band,           // 'green' | 'amber' | 'red'  (severityBand)
      flag,           // 'LOCKED' | 'TIGHT' | 'LOOSE' | 'SPILLOVER' | 'DEAD ZONE'
      prescription,   // string | null (ACCELERATE+BREAK or DECELERATE+BOND)
      intentional,    // false (always; UI mutates locally, not persisted)
      isHeader: false,
      isEmpty: false,
    }
  ],
  summary: {
    locked,      // count of band==='green' content lines
    amber,       // count of band==='amber' content lines
    spillover,   // count of flag==='SPILLOVER'
    deadZone,    // count of flag==='DEAD ZONE'
    worst_line,  // content-line .n with largest |delta|, or null
    total,       // content-line count
  }
}
```

Helper exports in the same file: `slotsPerBar` (137), `lineCapacity` (145),
`severityBand` (153), `prescriptionFor` (163), `syllableCapacityPerBar` (182).

### 1b. Per-line data — what's actually computed

For each content line (syllableMath.js:251-266), the audit carries:

| Field the user asked about | Present? | Source / notes |
|---|---|---|
| syllable count | ✅ | `line.syllables` = `Math.round(lineWeight(lyricOnly))` (line 246) |
| bar index / bar position | ❌ | No global bar index. `barsForThis` is "how many bars this line occupies" (1 or 2), not "which bar". Lines are ordinal only (`n`). |
| slot count | ✅ partial | `capacity` = total slot capacity for the line. **Which slots are filled: NO** — syllables are placed left-to-right in the UI; there is no slot→syllable map. |
| pacing classification (normal/tight/hyphen/drawn out) | ❌ | `syllableMath.timingAudit` has NO pacing ladder. It computes severity bands (green/amber/red) and flags (LOCKED/TIGHT/LOOSE/SPILLOVER/DEAD ZONE). The pacing ladder lives only in `phoneticsEngine` (see Part 1c). |
| state (locked/tight/loose/overflow/dead zone) | ✅ | `line.flag` (LOCKED/TIGHT/LOOSE/SPILLOVER/DEAD ZONE) derived from `severityBand(delta)` (line 153-158). |
| delta value (+7, +4, -3) | ✅ | `line.delta = syllables - capacity` (line 247). |
| flags (UNDER_SYLLABLED, APOSTROPHE_AMB) | ❌ here | Those flags are in `phoneticsEngine.timingAuditV2`, NOT in `syllableMath.timingAudit`. The `flag` field here is the severity label string. |
| suggested fix string + grammar axes | ✅ partial | `line.prescription` (line 249): either `"ACCELERATE + BREAK (Machete) — compress syllables, drop weak fillers"` (delta>0) or `"DECELERATE + BOND — elongate key words or add a syllable"` (delta<0) or `null` (delta=0). The only grammar axis named is Machete (compress) vs Bond (elongate). No other axes. |

**MOST IMPORTANT QUESTION — time position:**

**NO. Purely ordinal/structural, no time anchor.** No seconds, no
bar-and-beat-convertible-to-seconds. The audit knows line order (`n`),
bars-per-line (`barsForThis`), and syllable count — none of which carry a
time position. The author explicitly flagged time/onset placement as future
work at `syllableMath.js:243`:

> "Grid resolution (16 slots) is kept separately for onset placement
> (future anchor work)"

So onset/time placement is acknowledged-but-unimplemented.

### 1c. Pacing distribution

The `normal: 49 · tight: 11 · hyphen: 2 · drawn out: 0` line in the UI comes
from the **PhoneticsTab**, not the TimingAuditPanel.

- **Where:** `phoneticsEngine.detectPacing` (`src/utils/phoneticsEngine.js:19-41`).
  It parses the **separators directly from the word text**:
  - ellipsis (`…` or `...`) → `drawn_out`
  - internal hyphen → `hyphen`
  - internal apostrophe → `tight` (with a common-contraction whitelist at line 34
    that demotes `it's/don't/can't/...` back to `normal`)
  - else → `normal`
- **Granularity:** Per-word. `analyzeLinePhonetics` (line 93-135) runs
  `detectPacing` on each word, then rolls up to a per-line **dominant** pacing
  (most-restrictive rung wins, line 110-112). The pacing distribution shown in
  the UI counts **per-line dominant pacing** (`pacingDist`, line 205-206).
  Per-word pacing is computed internally (`wordAnalysis`, line 101-106) but is
  **NOT exposed in the returned output** — `analyzeLinePhonetics` returns only
  the dominant rung, not the per-word array.
- **Stored?** No. Computed fresh each render inside `PhoneticsTab`'s `useMemo`
  (`PhoneticsTab.jsx:45-48`). Not persisted to any entity.

### 1d. Metrics (POCKET LOCKS 14, STRESSED LINES 1, FRICTION FLAGS 0, Δ DRIFT)

These all come from `phoneticsEngine.timingAuditV2`'s summary
(`phoneticsEngine.js:209-219`), surfaced in `PhoneticsTab.jsx:61-64` — **not**
from the TimingAuditPanel.

- **POCKET LOCKS** (`summary.totalPocketLocks`, line 204): count of lines where
  `pocketScore >= 8`. `pocketScore = Math.max(0, 10 - Math.abs(delta))` (line 193)
  where `delta = syllableCount - targetSyllables` and `targetSyllables =
  Math.round((bpm / 90) * 12)` (line 173). So a pocket lock = a line whose
  syllable count is within ~2 of the BPM-scaled target.
- **STRESSED LINES** (`summary.stressedLines`, line 207): count of lines where
  `stress !== 'none'` — i.e. mixed-case capitalization was detected by
  `detectStress` (`phoneticsEngine.js:54-88`).
- **FRICTION FLAGS** (`summary.totalFrictionFlags`, line 203): **misleading
  name.** It counts lines with an `OVER_SYLLABLED` or `STRESS_PACING_CONFLICT`
  flag — NOT lines where `frictionScore` is high. `frictionScore`
  (consonant-cluster density, `calcFriction` line 140-153) is computed and
  displayed per-line but does NOT contribute to this summary count.
- **Δ DRIFT ribbon** (BeatTimelineView, `BeatTimelineView.jsx:160-209`): NOT
  cumulative. It is a per-line sparkline of `line.delta` values from
  `syllableMath.timingAudit` (line 73: `contentLines.map(l => l.delta)`). Each
  bar = one content line's delta; positive bars point up (overflow side),
  negative point down (dead-zone side). Zero line = capacity match. So it is a
  per-line delta visualization, not a running cumulative drift.

### 1e. Is the audit output persisted?

**No.** Neither timing audit is saved to the Analysis record or the
DeclaredIntent.

- `TimingAuditPanel` computes `timingAudit(...)` in a `useMemo`
  (`TimingAuditPanel.jsx:59-62`) purely from `localLyrics` + `bpm` + control
  state. No DB write.
- `PhoneticsTab` computes `buildPhoneticsReport(...)` in a `useMemo`
  (`PhoneticsTab.jsx:45-48`). No DB write.
- The only thing persisted is the **lyrics string itself** (`Analysis.lyrics`),
  via the VAULT LYRICS buttons (Part 2). The audit results are recomputed live
  every render from the lyric text + BPM.

No field on `Analysis` or `DeclaredIntent` stores timing-audit or
phonetics-report output (confirmed against both schemas).

---

## PART 2 — APPLY FIXES / VAULT LYRICS / COPY FOR SUNO

There are **three** `[ APPLY FIXES ]` buttons across the Lyrics tab area, with
different wiring:

### `[ APPLY FIXES ]` — LyricEditor (WIRED, ⚠️ rewrites lyrics)

`src/components/roast/LyricEditor.jsx:271-280`. Handler:
`handleApplySuggestions` (line 128-139).

- **Wired:** yes. Only renders when `suggestions.length > 0`.
- **What it does:** for each suggestion, it does a global string replace of
  `suggestion.original` → `suggestion.replacement` on the lyric text
  (line 131-136), then `setLyrics(updated)`.
- **Does it modify the locked lyric string?** YES — it rewrites the in-editor
  lyric text. The change is pushed to the parent via `onLyricsSaved` only when
  the user clicks `[ VAULT LYRICS ]` (handleSave, line 146-150).
- **⚠️ PHONETIC VIOLATION RISK:** This applies arbitrary `original →
  replacement` substitutions. If any suggestion's pair is a phonetic
  respelling "correction" (e.g. `Brew'zens` → `Brewsons`), this WILL normalize
  a deliberate respelling — violating the standing rule that deliberate
  respellings must never be normalized. The suggestions come from the
  `SuggestionEngine` component (passed in as props from the parent). Whether
  any suggestion currently targets respellings depends on what SuggestionEngine
  emits; the button itself has no phonetic-protect guard. **This button should
  not be used until the suggestion source is confirmed phonetic-safe, or a
  phonetic-protect guard is added.**

### `[ APPLY FIXES ]` — LyricsTab (DEAD stub)

`src/components/analyze/LyricsTab.jsx:130-133`.

- **Wired:** NO. No `onClick` handler at all. Pure `<button>` with text
  "APPLY FIXES".
- Only renders when `hasArrangementFlags` is true (line 82-84: commentary
  contains the word "arrangement" or "structure").
- **Dead.** Clicking it does nothing.

### TimingAuditPanel — no APPLY FIXES button

`TimingAuditPanel.jsx` has **no** APPLY FIXES button. Editing happens inline:
click a line's text → input → `commitEdit` (line 71-82) → `onLyricsChange`.

### `[ VAULT LYRICS ]` (WIRED, two instances)

1. **LyricEditor** (`LyricEditor.jsx:293-303`): `handleSave` (line 146-150)
   calls `onLyricsSaved(lyrics)`. Pushes the lyric string to the parent.
2. **LyricsTab** (`LyricsTab.jsx:134-138`): `handleVaultLyrics` (line 86-97)
   calls `base44.entities.Analysis.update(currentId, { lyrics })`. Persists
   the lyric string to the Analysis record.

Both vault the **lyric string only** — no audit data, no phonetics report.

### `COPY FOR SUNO` (WIRED, two instances)

1. **LyricsTab CopyForSunoBox** (`LyricsTab.jsx:32-57`): `cleanForSuno`
   (line 17-30) then `navigator.clipboard.writeText`. Transformation: strip
   JSON-wrapper leaks, convert literal `\n` to newlines, collapse 3+ blank
   lines to 1, trim. **Preserves bracket tags, parentheticals, and ALL
   phonetic spellings byte-for-byte.**
2. **LyricEditor** (`LyricEditor.jsx:282-292`): `handleCopyForSuno` (line 96-101)
   uses `cleanLyricsForSuno` (line 6-29) — same transformation, same
   phonetic-preserving behavior, slightly different implementation.

Both are wired and safe (preservation-only transforms, no mutation of
spellings).

---

## PART 3 — The PHONETICS tab

**File:** `src/components/analyze/PhoneticsTab.jsx`.

- **Displays:** summary cards (Friction Flags, Pocket Locks, Stressed Lines,
  Lines Analyzed), a pacing distribution bar, and a per-line table (line text,
  syllable count, pacing, stress, friction bar, pocket bar, flags).
- **Data source:** `buildPhoneticsReport(lyrics, bpm)` from
  `src/utils/phoneticsEngine.js:227`, which is a thin wrapper over
  `timingAuditV2` (line 165). Input is **the lyrics string + BPM only**.
- **Does it read MasterPhoneticLibrary?** NO. It never touches the
  MasterPhoneticLibrary entity or the MPL table in `phoneticRoasterData.js`.
  All syllable counts come from `syllableMath.lineWeight` (CMUdict + heuristic),
  not from the MPL.
- **Connected to `[PHONETIC_HANDOFF]` commentary?** NO — completely separate.
  The `[PHONETIC_HANDOFF]` comments live in `Analysis.commentary` /
  `Analysis.phonetic_handoffs`. `PhoneticsTab` never reads commentary or the
  Analysis record; it only reads `lyrics` + `bpm` from the roast data snapshot.
  The handoff flow (roast LLM emitting `[PHONETIC_HANDOFF]` →
  `phonetic_handoffs` array → PendingRuling / onCommentPhoneticAudit) has no
  connection to this tab.

---

## PART 4 — Flags

### `APOSTROPHE_AMB`

- **Defined:** `src/utils/phoneticsEngine.js`.
  - `detectPacing` (line 32-38): an internal apostrophe that is not in the
    common-contraction whitelist (line 34) returns
    `{ rung: 'tight', flag: 'apostrophe_ambiguity' }`.
  - `timingAuditV2` (line 198): pushes `APOSTROPHE_AMB: <words>` into the
    line's `flags` array.
  - `buildLineFlags` (line 155-160): pushes
    `APOSTROPHE_AMBIGUITY: <words>` (different label string) — this path is
    used by `analyzeLinePhonetics` but **not** by the `timingAuditV2` output
    that PhoneticsTab displays.
- **Triggers on:** any internal apostrophe in a word that isn't a common
  English contraction. The screenshot's examples (`Brew'zens`, `an'hour`,
  `Hardt'oo`, `sumhardt'two`, `what'in`, `knee'dz`) all match: coined
  phonetic spellings with internal apostrophes, none in the whitelist.
- **Feeds anything downstream?** NO. Display-only in PhoneticsTab. It is not
  read by `analysisEngine.js` (roast prompt), not by the
  `onCommentPhoneticAudit` backend function (which reads commentary text, not
  phonetics-engine flags), and not by `SuggestionEngine`.

### `UNDER_SYLLABLED`

- **Defined:** `src/utils/phoneticsEngine.js:181,197`.
  - `isUnder = delta < -4` (line 181), where `delta = syllableCount -
    targetSyllables` and `targetSyllables = Math.round((bpm / 90) * 12)`
    (line 173).
  - Pushed into `flags` at line 197.
- **Triggers on:** a line whose syllable count is more than 4 below the
  BPM-scaled target.
- **Feeds anything downstream?** NO. Display-only in PhoneticsTab. Same as
  above — not read by roast prompt, phonetic audit backend, or suggestions.

Both flags are computed fresh each render and discarded. Neither is
persisted.

---

## PART 5 — The dial values / pacing ladder

### Same ladder definition, or separate copies?

**Separate copies.** There are three related-but-independent systems:

1. **Standalone dial tool** — `PACING_RUNGS` in
   `src/utils/phoneticRoasterData.js:227-232`:
   ```js
   [ { key:"NORMAL", sep:"·" }, { key:"TIGHT", sep:"" },
     { key:"HYPHEN", sep:"-" }, { key:"DRAWN_OUT", sep:"—" } ]
   ```
   Consumed by `DialTab.jsx` (line 18, 100). User selects a rung; `respell`
   (line 271-280) joins syllables with the rung's separator.

2. **PhoneticsTab / Roaster** — `detectPacing` in
   `src/utils/phoneticsEngine.js:19-41`. Derives the rung from the word's text:
   ellipsis→drawn_out, hyphen→hyphen, apostrophe→tight, else normal. Same four
   rungs, same order, **different implementation** (text parsing vs user
   selection).

3. **TimingAuditPanel** — `severityBand` in `src/utils/syllableMath.js:153`.
   Not a pacing ladder at all — a 3-band severity scale (green/amber/red) from
   delta magnitude. Unrelated to the pacing rungs.

### Are #1 and #2 in sync?

Conceptually aligned (same four rungs, same fastest→slowest order), but
**they are separate code and could drift.** Specifically:
- The **order** matches (normal→tight→hyphen→drawn_out) in both.
- The **detection logic** differs: #1 is user-chosen, #2 parses text
  separators.
- The **separator characters** differ: #1 uses `·` / `""` / `-` / `—`;
  #2 detects apostrophe / hyphen / ellipsis. So a "tight" word in #2
  (apostrophe) would be respelled with no separator in #1 — consistent in
  intent, but the apostrophe-in-text and empty-separator-in-dial are not the
  same literal.
- There is no shared constant. If someone reorders or renames a rung in one
  file, the other will not follow.

### Is the stress/emphasis dial logic present in the Roaster?

**NO.** The two-axis dial (stress position × emphasis) exists **only** in the
standalone `DialTab.jsx` (the SVG drag pad, line 78-92) backed by
`phoneticRoasterData.respell` (line 271-280).

The Roaster side (`phoneticsEngine.detectStress`, line 54-88) **reads**
existing capitalization in the lyric text to detect which syllable carries a
capital — but it has **no dial input** and no way to *set* stress/emphasis.
It is detection-only; the dial is authoring-only. They are not connected.

---

## Why this matters for PSDS

The two answers that determine PSDS's shape:

1. **Does the prediction include time positions?**
   **NO.** Both timing audits are purely ordinal/structural. `syllableMath.timingAudit`
   has line order + bars-per-line + syllable count, no seconds.
   `phoneticsEngine.timingAuditV2` computes `secondsPerLine` (line 169) but
   **discards it** — it is not in the returned per-line object (line 184-200).
   To compare predicted pacing against a measured vocal energy curve, PSDS
   must first build the time-position layer (BPM → seconds-per-bar →
   per-line / per-word onset windows).

2. **Is the pacing classification per-word or per-line?**
   **Per-word internally, per-line in the output.** `detectPacing` runs per
   word (`phoneticsEngine.js:101-106`), but `analyzeLinePhonetics` returns
   only the **dominant** line-level rung (line 110-112) — the per-word pacing
   array is computed and thrown away. To compare predicted vs measured pacing
   at word granularity, PSDS must surface the per-word pacing (and add
   per-word time positions).

**Verdict:** PSDS is **"build the prediction layer first,"** not "compare two
existing datasets." The raw ingredients exist (BPM→seconds conversion,
per-word pacing detection, syllable counts, separator-based rung inference)
but they are not assembled into a time-positioned per-word prediction. The
two existing audits each cover part of the need but neither exposes both
per-word pacing AND time positions, and they are split across two files with
no shared prediction object.