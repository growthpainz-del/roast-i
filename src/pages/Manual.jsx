import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, ChevronDown, ChevronRight, Copy, Check } from 'lucide-react';

// ─── MANUAL DATA ─────────────────────────────────────────────────────────────
// Built from actual source code, not intended behavior.
// Last verified: June 2026 — PriorIntentPicker + v2 intent gate integration.

const SECTIONS = [
  {
    id: 'overview',
    title: 'What Is AI Roaster?',
    color: '#00ff00',
    content: [
      {
        heading: null,
        body: `AI Roaster is a psychoacoustic music production engineering suite built for Growth pAInz. It connects human creative intent with Suno AI generation through a structured declared-intent → scan → roast → remix pipeline.

The core problem it solves: Suno AI does not interpret lyrics or style prompts the way a human performer would. It collapses rhythms, ignores emotional staging, and hallucinates endings. AI Roaster gives you a systematic way to override that — via phonetic engineering, syllable math, delta-aware scoring, and protocol-tracked iterative improvement.`
      }
    ]
  },
  {
    id: 'intent_gate',
    title: 'The Intent Gate — How It Actually Works',
    color: '#00ffcc',
    content: [
      {
        heading: 'The Gate Logic (from DeclaredIntentForm.jsx)',
        body: `Every scan starts here. The gate renders in one of four states:

STATE 1 — PRIOR INTENT PICKER (new, added June 2026)
Triggered when: a trackName is available (passed from Home via the trackName prop).
What it does: queries the Analysis entity for records whose track_name fuzzy-matches the current track. Normalisation strips (Remastered), [v3], "remix", "v765" etc. before comparing — so "Taste" matches "Taste (Remastered) v765". Returns up to 50 records, filters to those with a declared_intent field populated, sorts newest-first.
You pick one from the dated list. An explicit CONFIRM button must be clicked before the intent loads — it never auto-picks. "NONE OF THESE — DECLARE FRESH INTENT" drops you to the entry gate.

STATE 2 — ENTRY GATE (IntentEntryGate.jsx)
Two mode buttons:
  • DECLARE INTENT → launches IntentWizard (12-step guided flow)
  • RUN THE WASH → launches TheWash (blind scan — paste style spec + lyrics, system reads cold)
Below both: a "manual form mode" link that skips to the raw form.

STATE 3 — WIZARD / WASH
IntentWizard: multi-step, persists draft to localStorage under key "intentWizard_draft". Guards against null sessionMode on state restore. Outputs a v2 declared_intent object.
TheWash: outputs the same v2 schema. If it includes _lyrics, Home.handleIntentSubmit() pipes _lyrics into pendingLyrics state.

STATE 4 — MANUAL FORM
Direct field editing. All fields shown (see Intent Fields below). JSON import modal also available.`
      },
      {
        heading: 'Intent Fields (declared_intent v2 schema)',
        body: `track_name — string, required before scan
genre — string, required before scan
subgenre — string, optional
bpm — number (40–300)
feel — enum: half-time | double-time | straight | swing | rubato | other. Default: half-time
emotional_target — string (free text)
emotional_stage — number | null (0–4+, null = not set)
energy_type — enum: euphoric | tension-based | melancholic | kinetic | ambient. Default: kinetic
vocal_style — string
phonetic_system — boolean, default true → activates [PHONETIC_PROTECT] in LLM prompt
arrangement_intent — string
ending_type — enum: cold_stop | bridge_fade | chorus_out | loop | soft_dissolve. Default: cold_stop
deviation_is_intentional — boolean, default true → activates [INTENTIONAL_ARCH]
anti_dynamics_bias_override — boolean, default false → activates [NO_DYN_FLAGS]
style_spec — string (full Suno style prompt)
lock_notes — object | null (free-form keyed notes, displayed if present)
_lyrics — internal-only field piped from TheWash into pendingLyrics`
      },
      {
        heading: 'After Intent Is Locked',
        body: `Home stores the intent in sessionStorage under "home_declaredIntent". intentLocked flips to true. The upload layer appears: UploadZone, SunoLinkInput, RemixIntakePanel, LyricsInput, DataVault, LiveSessionsWidget.

The "skip declared intent → go straight to upload (v1 mode)" link at the bottom bypasses the gate entirely by calling setIntentLocked(true) with no intent set — analysis still runs but with no declared intent context.`
      }
    ]
  },
  {
    id: 'scan_flow',
    title: 'The Scan Flow — Upload vs Suno Link',
    color: '#ccff00',
    content: [
      {
        heading: 'Track Name Resolution',
        body: `Both upload and Suno paths resolve track name the same way:
resolvedName = declaredIntent?.track_name || file.name (or trackName from Suno)

If declaredIntent.track_name is set, it always wins over the filename. This is intentional — you declared the track before uploading, so your declared name is canonical.`
      },
      {
        heading: 'Lyrics Resolution (both paths)',
        body: `Lyrics are resolved in priority order:
1. Explicit argument to handleUpload (e.g. pendingLyricsRef.current at call time)
2. pendingLyricsRef.current (set by LyricsInput component, persisted to sessionStorage)
3. declaredIntent._lyrics (piped in from TheWash)
4. null if none of the above

Lyrics are stored as analysisData.lyrics and saved to the Analysis entity. They are NOT extracted from the audio — you must supply them via LyricsInput or TheWash.`
      },
      {
        heading: 'LLM Analysis Call',
        body: `Both paths call base44.integrations.Core.InvokeLLM with:
• A structured prompt that leads with the declared intent context (buildIntentContext)
• response_json_schema from buildV2Schema()

The LLM is instructed to score against declared intent FIRST, flag deviations as delta_mismatch rather than production_issue, use stage-weighted language, and follow the Suno prompt builder rules for remix_prompt and remix_exclude.

The schema enforces these fields: commentary (array), metrics (object), detection (object), delta (object), overall_verdict (string), remix_prompt (string), remix_exclude (string).`
      },
      {
        heading: 'Post-Analysis Normalization',
        body: `After the LLM returns, Home applies these corrections before saving:

delta_score canonicalization:
  canonicalDeltaScore = result.delta?.delta_score ?? result.metrics?.delta_score ?? 0
  Both result.metrics.delta_score and result.delta.delta_score are forced to this value.

danceability + valence normalization (norm01):
  If value > 1, divide by 10. LLM sometimes returns 0–10 scale. Stored as 0–1.

phonetic_integrity:
  Force-set from declared intent, NOT from LLM: 'PROTECTED' if phonetic_system=true, 'STANDARD' otherwise.

phonetic_protect in delta:
  Force-set from !!declaredIntent?.phonetic_system. LLM cannot override this.

verdict string rewrite:
  "Delta score: X" inside the raw verdict is replaced with the canonical value.`
      },
      {
        heading: 'What Gets Saved',
        body: `Two entities are written per scan:

Analysis entity — fields: track_name, commentary, metrics, verdict, remix_prompt, remix_exclude, lyrics, delta, detection, declared_intent, schema_version ('v2'), is_remix (implicit from flag), original_analysis_id (if remix).

SessionLibrary entity — fields: session_type ('analysis'), track_name, session_date, user_name, analysis_id, report_data (full analysisData object).

BetaSession entity — fields: tester_email, tester_name, track_name, verdict, metrics.

sessionStorage.currentAnalysisId is set to the Analysis entity id for AGTL panel access.`
      },
      {
        heading: 'Cold Stop Tracking',
        body: `If declared ending_type is 'cold_stop', the system checks every commentary item for "fade" or "graceful" (case-insensitive). On detection: coldStopFailures counter increments (persisted in sessionStorage as 'rkz_coldstop_failures') and a SessionLibrary record is created tagged [COLD_STOP_FAIL #N]. After 3 consecutive failures, the LLM prompt gets a "triple-strength [end] signal" injection. Counter resets to 0 on a clean scan.`
      }
    ]
  },
  {
    id: 'results_panels',
    title: 'Results Screen — Every Panel',
    color: '#ff9900',
    content: [
      {
        heading: 'Left Column (2/4 width)',
        body: `AudioPlayer — shown only if uploadedFile.url is set. Exposes seekFunction to parent via onSeekReady, used by AnnotatedListenPanel timestamp links.

RoastDisplay — renders commentary array. Each item has: timestamp (seconds), message, type (analysis/roast/praise/technical/vibe_check), against_declared_intent (bool), flag_type (production_issue/delta_mismatch/intentional/praise).

DeltaScorePanel — renders delta and detection objects. delta.delta_score drives the score display. delta.deviation_classification (INTENTIONAL/UNINTENTIONAL/UNCLEAR) drives the label. delta_score 0 maps to "AS DECLARED" label.

VerdictRatingPanel — renders roastData.verdict string.

VersionHistoryPanel — loads prior Analysis records for the same track from the entity, shows deltas over time.

MudToMasterPanel / EvolutionAuditPanel / MarketextureHarvestPanel / EEEMMPanel — secondary audit panels.

LyricEditor — receives roastData.lyrics. "COPY FOR SUNO" button cleans the string (strips JSON escapes, normalizes newlines) without altering base data. Saves via onLyricsSaved which calls setRoastData(prev => ({ ...prev, lyrics })).

IntensityHeatmap — receives lyrics + BPM + densityProfile. BPM resolved from: metrics.declared_bpm → declared_intent.bpm → metrics.detected_bpm. densityProfile: 'rap' if genre includes 'rap', else 'standard'.

BeatTimelineView — same BPM + densityProfile inputs. 16-slot beat grid visualization across lyric lines.

TimingAuditPanel — same inputs + feel from declared_intent.feel. Inline lyric editing auto-syncs back to parent via onLyricsChange.

MasteryBreakdown — four scores derived from metrics: vocal (energy), pocket (danceability), health (valence), grit (1 - cringe_level/100). All normalized via norm01. If compareData is set (from BibleLog), shows two-column comparison.

RemixPrompt — shown only if remix_prompt exists AND this is NOT a remix (no originalData). Receives full analysisData including remix_exclude.

SideEffectReport — shown only if sideEffectReport is set (remix path only, from agtlEngine.score_remix).

ComparisonView + RevisionComparisonTable — shown only if originalData && isRemix && roastData.`
      },
      {
        heading: 'Right Column 1 (1/4 width)',
        body: `LyricArchitect — receives roasterData (full roastData), analysisId from sessionStorage, autoAuditChecks. Pre-populated from roastData.lyrics.

SongStructureVisualizer — renders section structure inferred from lyrics.

AnnotatedListenPanel — receives commentary array + currentTime + seekFunction. Playback-synced commentary display. onAmendPrompt appends to roastData.remix_prompt with a newline separator.`
      },
      {
        heading: 'Right Column 2 (1/4 width)',
        body: `ExportButton — downloads full roastData as JSON with filename pattern: {track_name}_analysis.json.

DataVault — saves roastData to SessionLibrary entity.

AGTLTestQueuePanel — receives currentAnalysisId, declaredIntent, metrics, commentary. Reads from AGTLTestQueue + AGTLGapLog entities. onGapsDetected is a console-only callback.

AGTLPatternReport — reads AGTLPatternRegistry entity.

AGTLProtocolLog — reads AGTLProtocolVersion entity, displays current ratified protocol.

MasteryCertificate — modal, toggled by showCertificate state.

ShareButtons — receives track_name and verdict string.

SUBMIT BETA REPORT — shown only if betaSessionId is set, opens BetaFeedbackModal.`
      }
    ]
  },
  {
    id: 'remix_flow',
    title: 'The Remix Flow',
    color: '#ff00cc',
    content: [
      {
        heading: 'Initiating a Remix',
        body: `After a scan completes, the [ UPLOAD REMIX ] button appears (shown only if roastData exists AND originalData is null).

Clicking it: setOriginalData(roastData) → setIsRemix(true) → setRoastData(null) → setUploadedFile(null). The home screen resets to upload mode with the previous result stored as originalData.

RemixIntakePanel also appears before upload when intentLocked is true. It fetches SessionLibrary and AGTLGapLog records to let you select a parent track and a gap to target. onRemixConfigured sets remixConfig state, which is passed to the agtlEngine call after the scan.`
      },
      {
        heading: 'Remix Scan Output',
        body: `After a remix scan, if originalData && isRemix, two additional calls fire:

analyzeRevisionSuccess function — receives { oldData: originalData, newData: analysisData }. Returns revisionComparison (with .comparison and .auto_audit_checks).

agtlEngine function (action: 'score_remix') — only fires if remixConfig.parentAnalysisId is set. Returns sideEffectReport.

Both are run in Promise.all. Results drive RevisionComparisonTable, ComparisonView, and SideEffectReport panels.`
      }
    ]
  },
  {
    id: 'session_controls',
    title: 'Session Controls — What Each Button Does',
    color: '#00ccff',
    content: [
      {
        heading: null,
        body: `[ NEW SCAN ] — Hard clear. Wipes all sessionStorage keys (home_roastData, home_uploadedFile, home_originalData, home_isRemix, home_pendingLyrics, home_betaSessionId, home_declaredIntent, home_remixConfig, currentAnalysisId). Resets all React state. Shows confirmation message for 3 seconds. Intent is cleared — next scan starts from the gate.

[ MAIN MENU ] — Softer reset. Calls handleReset(): clears roastData, error, uploadedFile, originalData, isRemix, pendingLyrics, betaSessionId, declaredIntent, intentLocked. Does NOT clear sessionStorage — data still there if you navigate back.

[ UPLOAD REMIX ] — Promotes current roastData to originalData and enters remix mode. Shown only post-scan before originalData is set.

[ ADJUST + RESCAN ] — Sets intentLocked(false) + clears roastData + uploadedFile + error. Declared intent is preserved. Returns you to the intent form pre-populated with the prior intent, then upload zone after re-locking. Shown only post-scan.

[ EDIT ] (intent locked bar) — Sets intentLocked(false). Returns to intent form with initialIntent pre-populated.`
      }
    ]
  },
  {
    id: 'agtl',
    title: 'AGTL — How the Protocol System Works',
    color: '#ffcc00',
    content: [
      {
        heading: 'Entities',
        body: `AGTLGapLog — one record per detected gap. Fields: gap_type, severity (P1/P2/P3), field, description, analysis_id, track_name, declared_intent_snapshot, test_prompt, status (queued/submitted/closed/partial/persists/suno_ceiling), attempt_number (max 3), before_score, after_score, fix_tag, ratified (bool), session_id.

AGTLTestQueue — generated test prompts. Fields: gap_log_id, track_name, gap_type, severity, test_prompt, archi_message, status (pending/submitted/validated), attempt_number, validation_result (CLOSED/PARTIAL/PERSISTS), submitted_url, session_id.

AGTLPatternRegistry — aggregate stats per gap_type. Fields: gap_type, occurrence_count, closed_count, persists_count, top_fix_tag, is_suno_ceiling (bool), severity, emotional_stage_distribution, last_seen, sessions_contributed.

AGTLCauseEffectLibrary — fix_tag → side effect map. Fields: fix_tag, target_gap_type, positive_side_effects (array), negative_side_effects (array), confidence_score (0–100), confirmed_on (array of analysis IDs), compensating_tag, archi_summary.

AGTLProtocolVersion — version history of the R'kZ protocol. Fields: version, version_number, amendment_description, evidence, contributing_scan_ids, gap_type_resolved, fix_tag_added, ratified_at, ratified_by, is_current (bool).`
      },
      {
        heading: 'Gap Lifecycle',
        body: `1. AGTLTestQueuePanel detects gaps from the current scan's metrics + commentary against declared intent.
2. Gaps are written to AGTLGapLog (status: queued) and AGTLTestQueue (status: pending).
3. AGTLPatternRegistry is updated with occurrence counts.
4. You submit a Suno test URL against the test_prompt.
5. Validation scan runs against the same track → gap status updates to CLOSED / PARTIAL / PERSISTS.
6. At 3 PERSISTS: status becomes suno_ceiling, is_suno_ceiling flag set in PatternRegistry.
7. Successful fix_tags are logged to AGTLCauseEffectLibrary with side effects observed.
8. Human-ratified fixes become new AGTLProtocolVersion records (is_current: true).`
      },
      {
        heading: 'Gap Severity',
        body: `P1 — blocks scoring (structural failure against declared intent)
P2 — delta mismatch (genre/BPM/energy divergence from declared)
P3 — Suno behavioral (AI renderer limitation, not a composition error)`
      }
    ]
  },
  {
    id: 'entities',
    title: 'Entity Reference — All Database Tables',
    color: '#ff4444',
    content: [
      {
        heading: 'Analysis',
        body: `Primary scan output. Fields: track_name, commentary (array of timestamped objects), metrics (object with declared_bpm, detected_bpm, energy_level, danceability, valence, loudness, delta_score, phonetic_integrity, intentional_deviation_score), verdict (string), remix_prompt (string), remix_exclude (string), lyrics (string), delta (object), detection (object), declared_intent (object — full v2 intent snapshot), schema_version ('v2'), is_remix (bool), original_analysis_id (string).

Built-in fields (auto): id, created_date, updated_date, created_by_id.`
      },
      {
        heading: 'SessionLibrary',
        body: `Session history log. Fields: session_type ('analysis' or 'colisten'), track_name, session_date (ISO datetime), user_name, analysis_id (ref to Analysis), colisten_session_id (ref to Session), report_data (full object).`
      },
      {
        heading: 'MasterPhoneticLibrary',
        body: `Cross-project phonetic override database. Fields: input_word, phonetic_override (required), source_type (vowel_spell/staccato_lock/custom/soul_harvest), source_name, use_case, sonic_effect, score (1–10), bpm_context, project_name.`
      },
      {
        heading: 'ArchitectProject',
        body: `Saved Forge projects. Fields: project_name (required), project_data (full architect state JSON), arch_id (slug), sub_genre, bpm, mood.`
      },
      {
        heading: 'Session (CoListen)',
        body: `Listening room. Fields: track_name (required), track_url (required), artist_name, is_active (bool), listener_count, current_playback_position (seconds), is_playing (bool), host_user (email), ai_personality (brutal/sarcastic/positive_troll/technical).`
      },
      {
        heading: 'Comment',
        body: `Session comments/reactions. Fields: session_id (required), message (required), user_name, timestamp (seconds), is_reaction (bool), reaction_type (fire/heart/mind_blown/vibe/mid/trash), is_ai_commentary (bool), commentary_type (analysis/roast/praise/technical/vibe_check).`
      },
      {
        heading: 'BetaSession',
        body: `Beta tester log. Fields: track_name (required), tester_email, tester_name, verdict, metrics (object), feedback_notes, feedback_rating (1–5), report_sent (bool).`
      }
    ]
  },
  {
    id: 'phonetics',
    title: 'Phonetic Engineering — The Technical Layer',
    color: '#ccff00',
    content: [
      {
        heading: 'Syllable Counting (countBaseSyllables in syllableMath.js)',
        body: `Priority order:
1. CMUdict lexicon lookup (utils/cmudictLexicon.js) — high-frequency lyric and web-corpus words with exact syllable counts. Covers apostrophe contractions (don't, I'm, etc.) and common lyric coinages.
2. Prompt-tag stripping — anything in square brackets [like this] is stripped before counting.
3. Three-stage suffix stripping: -tion/-sion → 1 syllable; -ed after consonant → drops; -es/-e silent endings → drops.
4. Vowel-group counting (fallback for coined/phonetic words not in lexicon).

Apostrophes have a dual effect by design: they reduce syllable count (contraction) AND add phonetic friction (glottal stop signal). This is documented as intentional in the source.`
      },
      {
        heading: 'Timing Audit (timingAudit in syllableMath.js)',
        body: `Base capacity = BPM / 60 × 4 beats per bar × 16 slots per bar.
Capacity flexes per line based on genre density profile ('rap' vs 'standard') and feel (half-time halves the effective grid).
Lines are flagged: TIGHT (near capacity), OVER (exceeds), UNDER (too sparse), or OK.
The 16-slot grid resolution is a constant — beat grid always uses 16 subdivisions per bar regardless of density profile.`
      },
      {
        heading: 'Phonetic Friction (phoneticFriction)',
        body: `Friction sources detected via regex on each word:
• Adjacent consonant clusters (e.g. "str", "nch", "tch") — weight 0.3 per cluster match
• Contractions (apostrophes) — add friction signal even as they reduce syllable count
• Staccato markers (mid-word hyphen breaks like "lih-tel") — add friction, prevent double-count of trailing hyphens
• Front-loaded mixed-case stress (e.g. "sMACK") — detected by capital after lowercase pattern
Normalised to 0–1 per line. Open known issue: padding-word dilution can reduce friction score for genuinely dense lines.`
      },
      {
        heading: 'The Machete Rule',
        body: `Never exceed 3.2 syllables per beat. Beyond this threshold, the AI renderer starts rushing and delivery collapses. When a line is over capacity, the fix directive is MACHETE_CUT — remove filler words until under threshold.
MANIC_OVERRIDE (declared_intent: emotional_stage ≤ 1 AND phonetic_system: true) suspends automatic Machete Rule triggers — dense lines go to HUMAN_REVIEW instead.`
      }
    ]
  },
  {
    id: 'forge',
    title: 'The Forge (Architect Page) — Tool Reference',
    color: '#ff9900',
    content: [
      {
        heading: 'DNA Registry',
        body: `Pre-built project architectures loaded from dnaRegistryData.js + dnaRegistryData2.js (split for size). Clicking LOAD on any entry populates the full Forge state: BPM, sub-genre, phonetic locks (brand tag, staccato locks, vowel spells), sections, lyrics, and banned word list. This is the fastest path to a working architecture.`
      },
      {
        heading: 'Phonetic DNA Panel',
        body: `Defines the project's phonetic engineering layer:
• Brand Tag — 3-syllable signature phrase injected into every prompt
• Staccato Locks — words that must be delivered with a hard stop / percussive clip
• Vowel Spells — word → phonetic override dictionary (e.g. "little" → "lih-tel")
• Hook Extension — closing payoff phrase

All entries sync to MasterPhoneticLibrary entity via the syncPhoneticEntry backend function. Score, use_case (CHOP/FLOW/PUNCH/MELODIC/BREATH/TEXTURE), sonic_effect, and bpm_context are stored per entry.`
      },
      {
        heading: 'Arrangement Builder',
        body: `Section-by-section song structure. Each section: type (verse/chorus/bridge/etc.), label, energy description, vocal style note, production tags. Sections map directly to Suno's [Verse], [Chorus] prompt tags in the generated output.`
      },
      {
        heading: 'Catalyst Interceptor',
        body: `Banned word enforcement. If any banned words appear in the current lyrics, the GENERATE PROMPT button locks. Each banned word has a Socratic reason explaining why it breaks the architecture. Output of a clean pass appends [CATALYST_CLEARED] to remix_prompt. A skipped pass appends [CATALYST_CHECK_REQUIRED].`
      },
      {
        heading: 'Legit File Export',
        body: `Final export pipeline. Strips metadata noise, enforces phonetic whitelist, outputs clean JSON pseudo-prompt and Suno-ready lyrics. Generates a Technical Audit Log (PHONO-SCBT-187) with replacement counts, case integrity checks, and rev history. The cleanLegitFile backend function handles the server-side cleanse pass.`
      },
      {
        heading: 'ARCHI Console (GeminiConsole)',
        body: `Floating AI agent in the Forge. Powered by the geminiConsole backend function (GEMINI_API_KEY required). Plain-language commands patch project state directly. AUTO REPAIR mode audits and patches the entire state in one call.`
      },
      {
        heading: 'LyricArchitect (post-scan)',
        body: `Also available on the Home results screen (right column). Receives full roastData and auto-populates from roastData.lyrics. Manages a vaulting workflow with mandatory audit checkboxes before export. Outputs to ArchitectProject entity via generateManifest backend function.`
      }
    ]
  },
  {
    id: 'scoring',
    title: 'Scoring Reference — What the Numbers Mean',
    color: '#00ff00',
    content: [
      {
        heading: 'Delta Score',
        body: `0 → deviation_classification: INTENTIONAL → displayed as "AS DECLARED"
Low positive → small intentional deviations from declared genre/BPM baseline
High → significant unintentional divergence from declared intent

The canonical delta_score is always read from delta.delta_score. metrics.delta_score is force-synced to match. The LLM cannot override the canonical value set by the ingestion normalization.`
      },
      {
        heading: 'Detection Confidence',
        body: `high — classifier confident, genre and BPM match declared
medium — some divergence, classifier uncertain
low — classifier struggling, likely very unconventional
unconventional_architecture — triggered when: BPM diverges >10 from declared, genre diverges, or conflicting classifiers detected`
      },
      {
        heading: 'Mastery Breakdown (4 scores)',
        body: `vocal → norm01(metrics.energy) × 100
pocket → norm01(metrics.danceability) × 100
health → norm01(metrics.valence) × 100
grit → (1 − metrics.cringe_level / 100) × 100

norm01: if value > 1, divide by 10 (handles LLM returning 0–10 scale). All clamped to 0–100.`
      },
      {
        heading: 'Flag Types',
        body: `production_issue — actual production problem contradicting declared intent. against_declared_intent: true.
delta_mismatch — detection diverges from declared genre/BPM baseline. against_declared_intent: true (because it's flagged), but the deviation is expected by design.
intentional — the system detected something but the declared intent covers it (phonetic_system, deviation_is_intentional, anti_dynamics_bias_override). against_declared_intent: false.
praise — positive commentary. against_declared_intent: false.`
      }
    ]
  },
  {
    id: 'tips',
    title: 'Operational Rules — Verified Against Code',
    color: '#ff4444',
    content: [
      {
        heading: null,
        body: `DO declare intent before upload. Without it, the LLM has no declared baseline to score against — it scores against genre conventions instead, which is less useful and more adversarial.

DO use the Prior Intent Picker when it shows up. It's reading from the actual Analysis entity — those are your real prior sessions, not a cache. The date matters: "Taste (Remastered) v765" from 2026-04-07 and "Taste" from 2026-05-12 may have completely different intent objects.

DO always confirm manually before loading a prior intent. The system never auto-picks. The confirmation step exists because the same title can have different vocal personas, BPMs, and stage targets across sessions.

DO set ending_type: cold_stop if you're using cold stop doctrine. The system tracks failures across sessions (rkz_coldstop_failures in sessionStorage) and escalates the LLM signal after 3 consecutive failures.

DO use [NEW SCAN] to hard-clear between unrelated sessions. [MAIN MENU] is softer — it clears UI state but not sessionStorage.

DO export via ExportButton or DataVault — they write the complete analysisData object including declared_intent, delta, detection, remix_exclude. Copy-pasting from panels gives you partial data.

DON'T rely on the Lyric Editor's auto-extraction for syllable counts — it does not extract lyrics from audio. Lyrics must come from LyricsInput, TheWash, or declared_intent._lyrics.

DON'T skip the Catalyst Interceptor cleanse pass in the Forge. A pass that outputs [CATALYST_CHECK_REQUIRED] means the remix_prompt went to Suno unchecked.

DON'T use anti_dynamics_bias_override unless the architecture genuinely calls for it. It suppresses a full class of production flags — if the dynamics genuinely are a problem, you won't hear about it.

DON'T use the 💩 SPECTRAL_ANCHOR unless your style_spec intentionally includes it. It suppresses all mix polish suggestions and appends [SPECTRAL_ANCHOR] to the remix prompt. Intentional for Dark Appalachian Folk-Noir. Destructive for everything else.`
      }
    ]
  },
  {
    id: 'timing_phonetics_inventory',
    title: 'Timing Audit & Phonetics Inventory (2026-08-01)',
    color: '#ffaa00',
    content: [
      {
        heading: 'Audit date & version',
        body: `AUDIT RUN: 2026-08-01 (local: America/Toronto, Sat 17:55)
MANUAL SECTION: v2.1-aug01 · first inserted into Operator Manual v2.1
SOURCE DOC: src/docs/AUDIT_TIMING_PHONETICS_2026-08-01.md (full source-cited inventory)
VERIFIED AGAINST: live codebase at audit time — syllableMath.js, phoneticsEngine.js, LyricEditor.jsx, LyricsTab.jsx, TimingAuditPanel.jsx, BeatTimelineView.jsx, RhythmGridPlot.jsx, DialTab.jsx, phoneticRoasterData.js, PhoneticsTab.jsx
SCOPE: timing-audit + phonetics systems only. Excludes AGTL, SpectralIngest, Catalyst, and Co-Listen paths.

This is an inventory section, not an operational rule. It documents what EXISTS in the code as of the audit date so the PSDS build has a known starting point. Re-run the audit and bump the version stamp when the cited line numbers / findings drift.`
      },
      {
        heading: 'Two separate timing audits',
        body: `There are TWO independent timing-audit implementations with different output shapes, feeding different UIs. They are not cross-referenced and share no code.

1) syllableMath.timingAudit (syllableMath.js:204) — powers the "TIMING AUDIT v2" panel (TimingAuditPanel.jsx + BeatTimelineView + RhythmGridPlot). It has severity bands (green/amber/red) and flags (LOCKED/TIGHT/LOOSE/SPILLOVER/DEAD ZONE) but NO pacing ladder and NO time positions. Per-line output: { idx, n, raw, text, syllables, capacity, barsForThis, delta, band, flag, prescription, intentional }. Prescription is a single string — "ACCELERATE + BREAK (Machete)" for delta>0, "DECELERATE + BOND" for delta<0.

2) phoneticsEngine.timingAuditV2 (phoneticsEngine.js:165, via buildPhoneticsReport:227) — powers the PHONETICS tab (PhoneticsTab.jsx). It has the 4-rung pacing ladder (normal/tight/hyphen/drawn_out) and the metrics (Pocket Locks, Stressed Lines, Friction Flags) but also NO time positions. Per-line output: { lineIndex, text, syllableCount, targetSyllables, delta, pacing, stress, frictionScore, pocketScore, flags }.`
      },
      {
        heading: 'No time positions anywhere',
        body: `Both audits are purely ordinal/structural. No seconds, no bar-and-beat-convertible-to-seconds.

syllableMath has line order (n), bars-per-line (barsForThis), and syllable count — none carry a time anchor. The author explicitly marked onset/time placement as "future anchor work" at syllableMath.js:243: "Grid resolution (16 slots) is kept separately for onset placement (future anchor work)."

phoneticsEngine computes secondsPerLine (line 169) but DISCARDS it — it is not in the returned per-line object. secondsPerBeat and secondsPerLine are computed and unused.

This is the critical PSDS input: the prediction layer has no time axis.`
      },
      {
        heading: 'Pacing is per-word internally, per-line in output',
        body: `detectPacing (phoneticsEngine.js:19) runs per word, parsing separators directly from the text:
  • ellipsis (… or ...) → drawn_out
  • internal hyphen → hyphen
  • internal apostrophe → tight (with a common-contraction whitelist that demotes it's/don't/can't/etc back to normal)
  • else → normal

analyzeLinePhonetics (line 93) rolls up to a per-line DOMINANT rung (most-restrictive wins). The per-word pacing array is computed internally (wordAnalysis, line 101) but NOT exposed in the returned output — only the dominant line-level rung survives.

Pacing distribution (the "normal: 49 · tight: 11 · hyphen: 2 · drawn out: 0" line) counts per-line dominant rungs. Computed fresh each render inside useMemo. Never persisted.`
      },
      {
        heading: 'Metrics meanings',
        body: `POCKET LOCKS (phoneticsEngine:204) = lines where pocketScore >= 8. pocketScore = max(0, 10 - abs(delta)) against targetSyllables = round((bpm/90)*12). A pocket lock = a line within ~2 syllables of the BPM-scaled target.

STRESSED LINES (line 207) = lines where stress !== 'none' — i.e. mixed-case capitalization was detected by detectStress (line 54).

FRICTION FLAGS (line 203) = MISLEADING NAME. It counts lines with OVER_SYLLABLED or STRESS_PACING_CONFLICT flags — NOT lines where the consonant-cluster frictionScore is high. frictionScore is computed and displayed per-line but does not contribute to this summary count.

Δ DRIFT ribbon (BeatTimelineView) = a per-line delta sparkline, NOT cumulative. Each bar is one content line's delta from syllableMath.timingAudit. Positive bars point up (overflow), negative point down (dead zone), zero line = capacity match.`
      },
      {
        heading: 'APPLY FIXES — three buttons, mixed wiring',
        body: `LyricEditor APPLY FIXES (LyricEditor.jsx:271) — WIRED. handleApplySuggestions applies suggestion.original→replacement string substitutions on the lyric text, rewriting the locked string. ⚠️ NO phonetic-protect guard: if any suggestion pair is a respelling "correction" it will normalize a deliberate respelling — a violation risk. Do not use until the suggestion source is confirmed phonetic-safe.

LyricsTab APPLY FIXES (LyricsTab.jsx:130) — DEAD STUB. No onClick handler. Renders only when commentary mentions "arrangement" or "structure". Clicking does nothing.

TimingAuditPanel — NO APPLY FIXES button. Editing is inline: click a line's text → input → commitEdit → onLyricsChange.`
      },
      {
        heading: 'VAULT LYRICS and COPY FOR SUNO',
        body: `Both wired, both safe (preservation-only).

VAULT LYRICS — two instances:
  • LyricEditor (LyricEditor.jsx:293): handleSave → onLyricsSaved(lyrics), pushes to parent.
  • LyricsTab (LyricsTab.jsx:134): handleVaultLyrics → Analysis.update(currentId, { lyrics }). Persists to the entity.
Both vault the lyric STRING only — no audit data is saved.

COPY FOR SUNO — two instances:
  • LyricsTab CopyForSunoBox (LyricsTab.jsx:32): cleanForSuno + clipboard.
  • LyricEditor (LyricEditor.jsx:282): cleanLyricsForSuno + clipboard.
Both clean (strip JSON wrappers, convert literal \\n, collapse 3+ blank lines, trim) and preserve bracket tags, parentheticals, and ALL phonetic spellings byte-for-byte.`
      },
      {
        heading: 'PHONETICS tab is isolated',
        body: `PhoneticsTab displays buildPhoneticsReport output — input is lyrics + BPM ONLY.

It never reads MasterPhoneticLibrary (the MPL entity or the phoneticRoasterData.js MPL table).
It never reads the syllableMath timing audit.
It is NOT connected to the [PHONETIC_HANDOFF] commentary flow — those live in Analysis.commentary / phonetic_handoffs, a separate path routed to PendingRuling / onCommentPhoneticAudit.

All syllable counts come from syllableMath.lineWeight (CMUdict + heuristic), not from the MPL.`
      },
      {
        heading: 'Flags are display-only',
        body: `APOSTROPHE_AMB — defined in phoneticsEngine.js:38 (detectPacing) and pushed at line 198 (timingAuditV2). Fires on internal apostrophes that are not common contractions. Screenshot examples (Brew'zens, an'hour, Hardt'oo, sumhardt'two, what'in, knee'dz) all match — coined phonetic spellings with internal apostrophes.

UNDER_SYLLABLED — defined at phoneticsEngine.js:181,197. Fires when delta < -4 against the BPM-scaled target.

Neither feeds the roast prompt (analysisEngine.js doesn't read phoneticsEngine output), the onCommentPhoneticAudit backend (which reads commentary text), or the SuggestionEngine. Both are computed fresh each render and discarded. Display-only.`
      },
      {
        heading: 'Three pacing/severity systems',
        body: `1) Standalone dial — PACING_RUNGS (phoneticRoasterData.js:227): 4 rungs with separator chars (NORMAL ·, TIGHT empty, HYPHEN -, DRAWN_OUT —). User-selected. Consumed by DialTab.jsx + respell().

2) PhoneticsTab — detectPacing (phoneticsEngine.js:19): 4 rungs derived from text separators (apostrophe/hyphen/ellipsis). Detection-only.

3) TimingAuditPanel — severityBand (syllableMath.js:153): a 3-band severity scale (green/amber/red) from delta magnitude. Unrelated to pacing.

#1 and #2 are conceptually aligned (same 4 rungs, same fastest→slowest order) but are SEPARATE CODE with no shared constant — they could drift. The separator characters differ (#1 uses ·/empty/-/—; #2 detects apostrophe/hyphen/ellipsis). #3 is unrelated.`
      },
      {
        heading: 'Stress/emphasis dial is standalone-only',
        body: `The two-axis dial (stress position × emphasis) exists ONLY in DialTab.jsx (the SVG drag pad), backed by phoneticRoasterData.respell (line 271).

The Roaster side — detectStress (phoneticsEngine.js:54) — READS existing capitalization in the lyric text to detect which syllable carries a capital. It has NO dial input and no way to SET stress/emphasis. Detection-only vs authoring-only; the two are not connected.`
      },
      {
        heading: 'Nothing is persisted',
        body: `Neither timing audit is saved to Analysis or DeclaredIntent. Both are computed live in useMemo from the lyric string + BPM. Only the lyric string itself is vaulted (Analysis.lyrics).

No field on either entity stores timing-audit or phonetics-report output (verified against both schemas). Every render recomputes from scratch.`
      },
      {
        heading: 'PSDS implication',
        body: `PSDS (Phonetic Style Delivery Signature) — checking whether declared phonetic spellings actually produce their predicted acoustic effect in the measured vocal energy curve — is "build the prediction layer first," NOT "compare two existing datasets."

The raw ingredients exist (BPM→seconds conversion, per-word pacing detection, syllable counts, separator-based rung inference) but they are not assembled into a time-positioned per-word prediction. To compare predicted spelling-driven pacing against measured vocal energy, PSDS must:
  1. Surface per-word pacing — currently computed in wordAnalysis then discarded (only dominant rung returned).
  2. Build the time-position layer — currently absent entirely. secondsPerLine is computed and thrown away; syllableMath has no onset placement.

Full source-cited inventory: src/docs/AUDIT_TIMING_PHONETICS_2026-08-01.md`
      }
    ]
  }
];

// ─── COMPONENT ────────────────────────────────────────────────────────────────

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = (e) => {
    e.stopPropagation();
    const plain = text.replace(/\*\*(.*?)\*\*/g, '$1');
    navigator.clipboard.writeText(plain);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1 font-mono text-[9px] text-white/30 hover:text-white/60 transition-all px-2 py-1 rounded border border-white/10 hover:border-white/20"
    >
      {copied ? <Check className="w-3 h-3 text-[#00ff00]" /> : <Copy className="w-3 h-3" />}
      {copied ? 'COPIED' : 'COPY'}
    </button>
  );
}

function SectionBlock({ section, isOpen, onToggle }) {
  const allText = section.content.map(b => `${b.heading ? b.heading + '\n' : ''}${b.body}`).join('\n\n');
  return (
    <div className="border border-[#00ff00]/20 rounded-lg overflow-hidden bg-black/40">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-white/5 transition-all"
      >
        <span className="font-mono font-bold text-white text-sm tracking-wider" style={{ color: section.color }}>
          {section.title}
        </span>
        <div className="flex items-center gap-3">
          <CopyButton text={allText} />
          {isOpen
            ? <ChevronDown className="w-4 h-4 text-white/30" />
            : <ChevronRight className="w-4 h-4 text-white/30" />
          }
        </div>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-[#00ff00]/10"
          >
            <div className="px-5 py-5 space-y-6">
              {section.content.map((block, i) => (
                <div key={i} className="space-y-2">
                  {block.heading && (
                    <p className="font-mono text-[10px] font-bold tracking-widest uppercase" style={{ color: section.color }}>
                      ▸ {block.heading}
                    </p>
                  )}
                  <div className="font-mono text-[11px] text-white/60 leading-relaxed whitespace-pre-line">
                    {block.body}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Manual() {
  const [openSections, setOpenSections] = useState({ overview: true, intent_gate: true });
  const toggle = (id) => setOpenSections(prev => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="relative z-10 container mx-auto px-4 py-8 max-w-3xl">

        {/* Header */}
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#00ff00]/30 bg-[#00ff00]/5 mb-4">
            <BookOpen className="w-3.5 h-3.5 text-[#00ff00]/70" />
            <span className="font-mono text-[10px] text-[#00ff00]/70 tracking-widest uppercase">Growth pAInz · AI Roaster</span>
          </div>
          <h1 className="font-mono font-black text-3xl text-[#00ff00] mb-2 tracking-wide">[ OPERATOR MANUAL ]</h1>
          <p className="font-mono text-[11px] text-white/30">v2.1 — Built from actual source code. Verified June 2026.</p>
          <p className="font-mono text-[10px] text-white/20 mt-1">Entity names, field names, and gate logic reflect the live codebase — not intended behavior.</p>
        </div>

        {/* Quick nav */}
        <div className="flex flex-wrap gap-2 mb-6 justify-center">
          {SECTIONS.map(s => (
            <button
              key={s.id}
              onClick={() => {
                setOpenSections(prev => ({ ...prev, [s.id]: true }));
                setTimeout(() => document.getElementById(`section-${s.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
              }}
              className="font-mono text-[9px] px-2.5 py-1 rounded border border-white/10 text-white/40 hover:text-white/70 hover:border-white/20 transition-all tracking-widest uppercase"
            >
              {s.title.split('—')[0].split('(')[0].trim().substring(0, 20)}
            </button>
          ))}
        </div>

        {/* Sections */}
        <div className="space-y-3">
          {SECTIONS.map(section => (
            <div key={section.id} id={`section-${section.id}`}>
              <SectionBlock
                section={section}
                isOpen={!!openSections[section.id]}
                onToggle={() => toggle(section.id)}
              />
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="mt-10 text-center border-t border-[#00ff00]/10 pt-6 space-y-1">
          <p className="font-mono text-[9px] text-white/20 tracking-widest">GROWTH pAInz · PROPRIETARY ASSET · PHONO-SCBT-187</p>
          <p className="font-mono text-[9px] text-white/15">AI ROASTER OPERATOR MANUAL v2.1 · Built from source, not description</p>
        </div>
      </div>
    </div>
  );
}