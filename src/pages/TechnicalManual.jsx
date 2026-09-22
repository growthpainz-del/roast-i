import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { jsPDF } from 'jspdf';
import {
  BookOpen, ScanLine, Waves, Database, Cpu, GitBranch, Mic2,
  ListMusic, Radio, FlaskConical, Shield, Zap, ChevronDown, Terminal, Music, Download,
  BookMarked, Bug, Activity, FileText
} from 'lucide-react';

const SECTIONS = [
  {
    id: 'overview',
    icon: BookOpen,
    title: '1. Platform Overview',
    body: [
      { h: 'What it is', p: 'AI ROASTER is a production-grade critique and intent-fidelity platform for AI-generated music (Suno / Udio). It scores a rendered track against a user-declared intent, surfaces engineering flaws, generates surgical remix prompts, and learns from every scan via a self-amending protocol engine (AGTL).' },
      { h: 'Core thesis', p: 'Every track is measured against what the producer INTENDED, not a generic genre baseline. Deviation is classified as intentional or unintentional, and the system only flags gaps that violate the declared intent.' },
      { h: 'Tech stack', p: 'React + Vite + Tailwind frontend. Base44 BaaS backend (auth, entities, serverless Deno functions, LLM integrations). Realtime entity subscriptions. Cross-device draft persistence via the database.' },
    ],
  },
  {
    id: 'architecture',
    icon: Cpu,
    title: '2. System Architecture',
    body: [
      { h: 'Three-stage pipeline', p: 'The core workflow is DECLARE → ANALYZE → ACT. Declare locks the intent. Analyze runs the LLM roast + DSP spectral ingest. Act generates remix prompts and feeds results back into the learning loop.' },
      { h: 'Data layer', p: '18+ entities store everything: Analysis (roast results), DeclaredIntent (locked goals), SessionLibrary (resumable sessions), AGTL* entities (the learning system), MarketextureSignature / ArchitectureManifest (phonetic DNA vaults), and more.' },
      { h: 'Function layer', p: '20 serverless Deno functions handle LLM calls, Suno link resolution, spectral ingest, bulk processing, AGTL gap detection, manifest generation, and weekly automations. Functions run server-side and are invoked via the Base44 SDK.' },
      { h: 'Frontend layer', p: 'A 5-tab persistent layout (HOME, SCAN, SPECTRAL, LIBRARY, VAULT) with framer-motion transitions. Specialized pages for Architect, Bulk Analysis, Co-Listen, Battle, Frequency Guide, AGTL Dashboard, and Beta Admin.' },
    ],
  },
  {
    id: 'declare',
    icon: Terminal,
    title: '3. DECLARE — Intent Wizard',
    body: [
      { h: 'Purpose', p: 'Captures the producer\'s full intent before any analysis runs. This is the scoring baseline — without it, the roast has nothing to measure against.' },
      { h: '13-step guided flow', p: 'Track name → genre → subgenre/vibe → BPM (or skip for detection) → rhythmic feel → emotional arc → flavor tags → vocal style → phonetic system flag → arrangement intent → ending type → style spec (Suno prompt) → lyrics.' },
      { h: 'Cross-device draft persistence', p: 'Drafts auto-save to the DeclaredIntent entity (is_draft: true) with a 1.2s debounce, plus an instant localStorage cache. On wizard open, the latest incomplete draft is restored from the database — so you can start on one device and finish on another.' },
      { h: 'Lock & confirm', p: 'On confirm, the draft converts to a locked intent (is_current: true, is_draft: false) and is persisted as the scoring baseline for the upcoming analysis.' },
    ],
  },
  {
    id: 'analyze',
    icon: ScanLine,
    title: '4. ANALYZE — The Roast Engine',
    body: [
      { h: 'LLM roast', p: 'The track (Suno link or upload) is sent to the LLM with the declared intent injected as context. The LLM returns structured JSON: timestamped commentary, audio metrics, a delta score, detection confidence, and an overall verdict.' },
      { h: 'V2 analysis schema', p: 'Every analysis is normalized to a v2 schema: commentary (timestamped, typed, flagged), metrics (BPM, energy, danceability, valence, loudness, delta_score), detection block, delta block (deviation classification + spectral anchor + phonetic protect), remix_prompt, and remix_exclude.' },
      { h: 'Commentary flags', p: 'Each commentary entry is typed (roast / analysis / praise / technical / vibe_check) and flagged (production_issue / delta_mismatch / intentional / praise). Flags marked against_declared_intent drive the gap detection system.' },
      { h: '6-tab analyze interface', p: 'ROAST (commentary feed) · METRICS (audio grid) · DELTA (deviation score) · SPECTRAL (lock-map checklist) · PHONETICS (syllable-math rhythm audit) · LYRICS (inline editor).' },
    ],
  },
  {
    id: 'spectral',
    icon: Waves,
    title: '5. SPECTRAL — Real-Time Ground Truth Ingest',
    body: [
      { h: 'Dual-mode ingestion', p: 'Spectral data is ingested via two paths: (1) manual DSP entry from the Spectral Ingest page (post-facto spectrogram trainer upload), and (2) real-time stream interception in the Co-Listen module via a continuous-feed Web Audio API AnalyserNode that maps audio buffers to the Analysis entity live during playback.' },
      { h: 'Real-time AnalyserNode', p: 'The Co-Listen room taps the audio element through a MediaElementSource → AnalyserNode → destination chain. FFT is 2048-point (fftSize 2048, so 1024 bins, about 23.4 Hz per bin at 48 kHz) with 0.7 smoothing. Zone-level energy and element-level peak/energy measurements are sampled every 250ms and key-framed to the backend every 5 seconds via ingestSpectralAnalysis.' },
      { h: 'Spectral anchor', p: 'When real spectral data is ingested, SPECTRAL_ANCHOR_ACTIVE is forced true. In Co-Listen, this activates dynamically during the listening session — the anchor goes live the moment playback starts, not after a manual upload.' },
      { h: 'Live buried-vocal detection', p: 'An element within its lock range but with measured energy below 0.30 is flagged as buried in the mix. In real-time mode, these flags fire instantly as red-flag pop-up toasts (e.g. "Buried vocal: lead energy 0.18 below 0.30 at 1:23") — no waiting for a full roast pass.' },
      { h: 'Live mud detection', p: 'The low-mid zone (250–800Hz) is monitored continuously. When energy exceeds 0.75 saturation, a "Mud Detected" toast fires at the exact timestamp — allowing the producer to catch mix congestion during the first listen.' },
      { h: 'Live spectral overlay', p: 'A 7-bar frequency spectrum (sub-bass through air) paints directly onto the Co-Listen waveform as the song plays. Each bar is colored by frequency register (purple=sub-bass → pink=air) and height tracks real-time zone energy. A CORS guard detects cross-origin audio that blocks FFT access and shows a fallback message.' },
      { h: 'Frequency lock map', p: 'A root-level lock_map is derived from the declared style_spec. Standard ranges: sub-bass (20–80Hz), bass (80–250Hz), kick (60–100Hz), vocals (300–3400Hz), hi-hats (8–16kHz), air (12–20kHz), and more. In Co-Listen, the lock map is resolved automatically from the track\'s DeclaredIntent or Analysis record on session join.' },
    ],
  },
  {
    id: 'phonetics',
    icon: Mic2,
    title: '6. PHONETICS — Syllable-Math Engine',
    body: [
      { h: 'Syllable counting', p: 'A hybrid system combines an inline CMUdict lexicon lookup with a regex fallback (three-stage suffix stripping: tion/sion, ed-after-consonant, es/e-suffix). Bracketed prompt text is ignored during lyric analysis.' },
      { h: 'Timing audit', p: 'Each lyric line is audited against a 16-slot beat grid at the track\'s BPM. Capacity flexes per-line based on BPM and density-profile genre tags. Lines are flagged as FIT, OVERFLOW, or DEAD ZONE.' },
      { h: 'Machete Rule', p: 'Any line exceeding 3.2 syllables/beat is flagged for elision or trimming. This is the core density guardrail against AI-generated vocal clutter.' },
      { h: 'Phonetic protect', p: 'When a custom phonetic spelling system is declared, the system preserves those spellings and suppresses commentary that flags them as errors. Phonetic overrides are sonic law, not typos.' },
    ],
  },
  {
    id: 'remix',
    icon: GitBranch,
    title: '7. ACT — Remix & Chain-Break',
    body: [
      { h: 'Remix prompt generation', p: 'Prompts lead with genre tags, then rhythm / groove / vocal character / atmosphere. Negative styling terms are output as a separate remix_exclude field — never inside the positive prompt. No stackable reverb or granular texture cues in the positive prompt.' },
      { h: 'Cut the Mud protocol', p: 'Roast observations are translated into surgical engineering commands (high-pass at 100Hz, sidechained sub-bass, surgical 3-second stops, triple-tracked vocals) rather than generic adjectives like "punchy" or "clean".' },
      { h: 'Remix chain-break', p: 'Every remix is anchored to its original source via origin_reference (original_analysis_id, original_bpm, original_feel, original_ending_type, chain_depth). BPM is locked to the original. Chain depth > 2 triggers a drift warning.' },
      { h: 'Remix scoring', p: 'The AGTL engine scores each remix against its parent: field deltas (BPM, energy, vocal presence, rhythmic pocket, freq health, commercial grit), net delta movement (0–100), and gap result (CLOSED / PARTIAL / PERSISTS / OVERCORRECTED).' },
    ],
  },
  {
    id: 'agtl',
    icon: FlaskConical,
    title: '8. AGTL — Autonomous Gap Tracking & Learning',
    body: [
      { h: 'The learning loop', p: 'AGTL is a self-amending protocol. Every scan runs 8 gap detectors (cold_stop_failure, manic_override_missed, bpm_delta_error, delta_score_negative, phonetic_protect_flagged, emotional_stage_mismatch, catalyst_not_cleared, mud_shimmer_suppressed).' },
      { h: 'Gap lifecycle', p: 'Detected gap → logged (AGTLGapLog) → test prompt engineered → queued (AGTLTestQueue) → submitted to Suno → validated (CLOSED / PARTIAL / PERSISTS). Max 3 attempts per gap before classification as a Suno ceiling.' },
      { h: 'Pattern registry', p: 'AGTLPatternRegistry tracks occurrence / closed / persists counts per gap type, the top fix tag, and whether it\'s a confirmed Suno behavioral limitation. AGTLCauseEffectLibrary logs positive and negative side effects of each fix tag.' },
      { h: 'Protocol ratification', p: 'When a fix is confirmed, it can be ratified into a new AGTLProtocolVersion (e.g. R\'kZ v1.1). The old version is marked non-current. This is how the roasting protocol evolves from real evidence, not guesswork.' },
    ],
  },
  {
    id: 'architect',
    icon: Music,
    title: '9. ARCHITECT — Production Studio',
    body: [
      { h: 'Purpose', p: 'A full production workspace for building tracks from scratch: project state, BPM, mood, vocal persona, sub-genre, phonetic DNA, and a section-by-section arrangement builder.' },
      { h: 'SuperAgent pipeline', p: 'A 5-step autonomous LLM pipeline: PROJECT AUDIT → PHONETIC DNA INJECTION → ARRANGEMENT BUILD → LYRIC MACHETE AUDIT → FINAL LOCK. Each step returns a JSON patch applied to the project state.' },
      { h: 'Phonetic DNA', p: 'Brand tags, staccato locks, vowel spells, and hook extensions are generated per sub-genre and BPM. The PHONO-SCBT-187 override map (little → lih-tel, ADHD → Eighty H Deeee, etc.) is enforced as absolute sonic law.' },
      { h: 'Style transfer', p: 'A reference track (URL or text) is analyzed via Gemini to extract its stylistic DNA and generate a copy-ready Suno prompt that replicates the style.' },
    ],
  },
  {
    id: 'functions',
    icon: Zap,
    title: '10. Backend Functions Reference',
    body: [
      { h: 'generateAIResponse', p: 'Live Co-Listen AI DJ. Generates in-character chat responses (brutal / sarcastic / positive_troll / technical) based on recent session comments and playback timestamp.' },
      { h: 'roasterProtocolV3', p: 'The "Cut the Mud" protocol. Translates roast flaws into engineering directives and Suno-compatible fix tags. Outputs audio engine directives and a syllable audit.' },
      { h: 'agtlEngine', p: 'The AGTL brain. Actions: run_gap_detection, validate_gap, ratify_amendment, generate_pattern_report, score_remix. Drives the entire learning loop.' },
      { h: 'ingestSpectralAnalysis', p: 'Accepts DSP spectral measurements, writes them to the Analysis entity, suppresses conflicting LLM commentary, and generates spectral flags (frequency miss / buried vocal).' },
      { h: 'processBulkQueue', p: 'Processes pending BulkQueueItems (5 per run). Calls the LLM, normalizes to v2 schema, creates Analysis + SessionLibrary + BetaSession records, and tracks cold-stop failures.' },
      { h: 'resolveSunoLink', p: 'Follows Suno URL redirects and extracts the song UUID, returning a direct CDN audio URL for playback.' },
      { h: 'superAgent', p: 'The Architect autonomous pipeline. Runs one of 5 production steps and returns a JSON patch to apply to the project state.' },
      { h: 'styleTransfer', p: 'Gemini-powered reference track analysis. Extracts genre, sub-genre, mood, BPM, vocal style, and generates a copy-ready Suno prompt.' },
      { h: 'generateManifest', p: 'Builds a vaulted session manifest from an Analysis: lyrical data, technical fixes (Mud Cleaner, BPM Lock), metrics, verdict, and hybrid classification.' },
      { h: 'vaultSession', p: 'Vaults an Architecture\'s swagger rating and last-sync timestamp to the cloud registry.' },
      { h: 'Frenzy & live stack', p: 'frenzySubmission — public TikTok submission queue API (anonymous submit + status lookup by handle; secret-authenticated queue management: list_queue, update_intent, clear, mark_roasting, skip, set_result). frenzyLookup — read-only intent lookup for the Frenzy agent, whitelisted response fields only. frenzySpeak — ElevenLabs TTS proxy for Frenzy\'s custom voice; the API key and voice ID live in secrets, the browser only receives the generated audio. createShareLink / getSharedRoast — token-gated public roast sharing. All Frenzy / ElevenLabs webhook tools authenticate against SPECNO_SHARED_SECRET via the static X-Roast-Secret header (Bearer auth is rejected by the endpoint).' },
      { h: 'Automations', p: 'weeklyAnalysisSummary, weeklyPhoneticValidation, onCommentPhoneticAudit, syncArchitectProjectsToLibrary, syncPhoneticEntry — scheduled and entity-triggered automations that keep the system self-maintaining.' },
    ],
  },
  {
    id: 'pages',
    icon: ListMusic,
    title: '11. Page & Navigation Map',
    body: [
      { h: 'TrackList (landing)', p: 'Recent roasts list. Resume any session or start a fresh scan. The app\'s default landing page.' },
      { h: 'Home (SCAN)', p: 'The three-stage Declare → Analyze → Act workflow. Houses the intent wizard, roast display, metrics, spectral checklist, phonetics audit, lyric editor, and remix prompt generator.' },
      { h: 'SpectralIngest', p: 'DSP spectral measurement input. Accepts element-level frequency and energy data and writes ground truth to the Analysis entity.' },
      { h: 'SessionLibrary (LIBRARY)', p: 'Full session history with filtering. All analysis and co-listen sessions are archived here with downloadable report data.' },
      { h: 'VaultViewer (VAULT)', p: 'The phonetic DNA vault. Master Phonetic Library, Cause-Effect Library, Energy Curvature player, and Architecture Manifests.' },
      { h: 'Architect', p: 'Full production studio with SuperAgent pipeline, arrangement builder, phonetic DNA, and project vault.' },
      { h: 'BulkAnalysis', p: 'Batch intent JSON upload. Queues many tracks for unattended processing via processBulkQueue.' },
      { h: 'CoListen', p: 'Real-time synchronized listening rooms with live AI DJ commentary and reaction feed.' },
      { h: 'Battle', p: 'Head-to-head track comparison with personality-driven roasts and cringe waveform visualization.' },
      { h: 'FrequencyGuide', p: 'Master frequency table, roaster rules, prompt word map, and frequency spectrum reference.' },
      { h: 'AGTLDashboard', p: 'The learning system dashboard: gap logs, test queue, pattern registry, protocol versions, and cause-effect library.' },
      { h: 'BetaAdmin', p: 'Beta tester management, feedback collection, and email report dispatch.' },
      { h: 'LiveSubmit (public)', p: 'No-login TikTok Live submission page served outside the auth gate: handle-based submission with a browser-side DSP pre-scan, embedded Frenzy voice chat (ElevenLabs), and a status checker keyed on the TikTok handle.' },
      { h: 'VocalDawgi', p: 'The Vocal DAWgI delivery graph: tap-to-anchor timing, inline per-line editing, insert-at-playhead, section pins, per-render candidate anchor sets, and captions/SRT export.' },
    ],
  },
  {
    id: 'safeguards',
    icon: Shield,
    title: '12. Safeguards & Doctrine',
    body: [
      { h: 'Intent fidelity', p: 'The declared intent is the single source of truth. Deviation is only flagged when it violates intent — never against a generic genre norm. Intentional deviation is respected, not penalized.' },
      { h: 'Spectral anchor supremacy', p: 'When DSP-measured spectral data exists, it overrides LLM-estimated frequency commentary. Measured data always wins. The SPECTRAL_ANCHOR_ACTIVE flag is forced true on ingest.' },
      { h: 'Phonetic protect', p: 'Custom phonetic spellings are preserved across all analysis and remix operations. The system never "corrects" them back to standard spelling.' },
      { h: 'Remix chain-break', p: 'Origin tracking, BPM locking, and chain-depth warnings prevent drift across remix-of-remix generations. The original source is always the chain root.' },
      { h: 'Banned-word gate', p: 'Banned words are blocked from remix prompts. The catalyst_status must read CLEARED before a prompt is finalized.' },
      { h: 'Cold-stop tracking', p: 'Tracks declaring a cold stop but detected with a fade are automatically logged as cold-stop failures for protocol review.' },
      { h: 'Deviation classification derives from measured deltas only', p: 'The deviation_classification field (INTENTIONAL / UNINTENTIONAL) is derived exclusively from measured spectral and metric deltas. LLM commentary tone — roast, praise, analysis — can never flip the classification. The classification is a data-driven outcome, not a tone-driven opinion.' },
      { h: 'Artist ruling is final', p: 'When deviation_is_intentional: true exists on the DeclaredIntent, the classification cannot be forced to UNINTENTIONAL for the ruled aspects. The artist ruling is sovereign — once a deviation is marked intentional, the system respects it across all subsequent passes and remixes. No downstream layer may override an artist ruling.' },
      { h: 'Phonetic content is read-only to the Roaster', p: 'The Roaster never judges or corrects phonetic respellings. When phonetic content is encountered in commentary analysis, the entry is tagged [PHONETIC_HANDOFF] and deferred to the Phonetic Super Agent. The Roaster has no phonetic authority — respellings are sonic law, not typos, and are preserved verbatim.' },
      { h: 'queue_rerender is a suggestion flag only', p: 'The queue_rerender flag is a suggestion to the producer, never an automatic action. The system never auto-submits a rerender. The producer reviews the suggestion and decides whether to act on it.' },
    ],
  },
  {
    id: 'closed_loop',
    icon: Radio,
    title: '13. Closed-Loop Roaster Architecture',
    body: [
      { h: 'The feedback cycle', p: 'The roaster is a closed-loop system: DECLARE (lock intent) → ANALYZE (LLM roast + DSP spectral ingest) → ACT (remix prompts + engineering directives) → LEARN (AGTL gap detection + pattern ratification) → RE-DECLARE (next render carries ratified rules). Every pass feeds measured data back into the Permanent Registry, so each subsequent scan is scored against an ever-richer ground-truth baseline.' },
      { h: 'Permanent Registry', p: 'Four deterministic layers live in source code (freqData.jsx), not the LLM: VALIDATED_POCKETS (element-to-Hz ranges confirmed on real renders), ELEMENT_BEHAVIOR_RULES (if-then gating logic per element family), RATIFIED_ENGINEERING_DIRECTIVES (rule_id, logic, engineering_action, calibration_offset per instrument), and RATIFIED_GROUND_TRUTH (per-instrument benchmark captures with measured peak Hz, energy, confidence, and attestation logs). The roaster reads these to gate burial/production flags with zero LLM interpretation.' },
      { h: 'Active Draft vs Permanent Registry', p: 'New DAW-GI rules start as Active Draft entries on the DeclaredIntent entity (engineering_directives block) and travel with the intent JSON. Once confirmed across renders, they migrate to the Permanent Registry in freqData.jsx. This bifurcation ensures untested rules never gate production flags, and confirmed rules never depend on session state.' },
      { h: 'Spectral feedback path', p: 'The Spectrogram Trainer sends DSP-measured element data (declared_range, measured_peak_hz, measured_energy, within_lock, time_series, attestation_log) to the ingestSpectralAnalysis function. This writes to the Analysis entity, forces SPECTRAL_ANCHOR_ACTIVE true, and suppresses conflicting LLM-estimated frequency commentary. Measured data always wins over guessed data — and the ratified pocket/ground-truth entries are derived from these captures.' },
      { h: 'Sanction system', p: 'Artist rulings on intentional collisions are persisted to DeclaredIntent.sanctioned_collisions with full provenance (ruled_by, ruled_at, ruled_on_render, rationale, ruled_via). The sanctionFilter module applies a unified bidirectional-subset token match across all corrective phrase sources, exempting sanctioned collisions from prompt generation. Sanctions are per-ruling, never per-track — and never auto-generated by the LLM.' },
      { h: 'P6 output gate', p: 'A post-generation validation layer inspects the LLM output (not the input) for unevidenced corrective phrases. Phrases that do not cite a measured failure are neutralized to a preserve-block rather than stripped — this prevents R1 coverage violations while still blocking cheapening directives. The P6 status (RAN/SKIPPED + reason) is visible on-screen for real-time diagnostic transparency.' },
      { h: 'Catalyst interceptor', p: 'Artist intent is captured verbatim via the catalyst flow — never interpreted or paraphrased by the LLM. Catalyst-origin rulings route to PendingRuling entities for human confirmation before being written to sanctioned_collisions. Annotations never enter render-bound fields; they route exclusively to a deterministic Sanction/Notes workflow.' },
      { h: 'Remix chain integrity', p: 'Every remix is anchored to its original source via origin_reference (original_analysis_id, original_bpm, original_feel, original_ending_type, chain_depth). BPM is locked to the original. Chain depth > 2 triggers a drift warning. The AGTL engine scores each remix against its parent: field deltas, net delta movement, and gap result (CLOSED / PARTIAL / PERSISTS / OVERCORRECTED). Confirmed fixes ratify into AGTLPatternRegistry and AGTLProtocolVersion.' },
    ],
  },
  {
    id: 'bugfixes',
    icon: Shield,
    title: '14. Recent Bug Fixes & Resolved Issues',
    body: [
      { h: 'Vocal range normalization', p: 'Fixed: normalizing vocal ranges using the same peak-derived effective range as maskers risked under-detecting burial in 2–5kHz consonant-clarity zones. Replaced with a direct peak-multiplied gate that prevents under-detection on quiet verses.' },
      { h: 'Silent null returns', p: 'Fixed: silent null returns in range parsing caused silent data loss. Switched to logging warnings instead, so parsing failures are always visible in the console.' },
      { h: 'Geometric overlap_intentional flags', p: 'Fixed: wiring geometric "overlap_intentional" flags into sanction checks treated auto-computed flags as artist rulings, causing false-positive exemptions. Removed auto-computation — sanctions now originate exclusively from user-triggered "Rule Intentional" actions.' },
      { h: 'CROWD_COUNT_MUD threshold', p: 'Fixed: raising CROWD_COUNT_MUD to fix false positives scaled the threshold with track density, penalizing complex arrangements. Reverted to a fixed threshold that does not penalize arrangement complexity.' },
      { h: 'Legacy commentary path', p: 'Fixed: the legacy commentary path for corrective phrases bypassed the collision layer, causing unevidenced/cheapening directives. Moved to an evidence-gated architecture where all phrases must cite measured findings.' },
      { h: 'Input-only sanction gating', p: 'Fixed: gating sanctions on input only failed because the LLM invented unevidenced phrases in the output. Replaced with post-generation output validation (the P6 gate) that inspects the actual generated text.' },
      { h: 'Strip-on-gate P6 logic', p: 'Fixed: fully removing corrective directives on P6 gate failure caused R1 coverage violations. Replaced with neutralization-to-preserve-block, which blocks the cheapening phrase while preserving coverage structure.' },
      { h: 'Preset theory for MIX FIX', p: 'Confirmed dead: preset-based mix fix logic produced stale suggestions. Replaced with active measured findings — the system now reads real spectral data from the current render only.' },
      { h: 'Fragile Analysis.get(track_name)', p: 'Fixed: using the track name as an ID caused persistence failures when render filenames differed from wizard-side track names. Replaced with explicit analysis_id passage throughout the pipeline.' },
      { h: 'Silent .catch(() => {})', p: 'Fixed: silent catches on background functions masked failures entirely. Replaced with console.error logging so background function errors are always surfaced.' },
      { h: 'Collision visualization', p: 'Fixed: standard linear collision visualization did not represent the frequency register of collision bands accurately. Replaced with full-height translucent collision bands tied to frequency-register color logic.' },
      { h: 'Inferential catalyst flow', p: 'Fixed: attempting to interpret artist intent via LLM resulted in fabrication. Replaced with deterministic verbatim capture — the catalyst text is stored untouched by any interpretation layer.' },
      { h: 'Caller-supplied intent metadata', p: 'Fixed: caller-supplied intent metadata in the roaster was a source of stale-data mismatch. Replaced with database-first sourcing — the roaster always reads the latest DeclaredIntent from the entity, never from session state.' },
      { h: 'is_current filtering', p: 'Fixed: filtering DeclaredIntent by is_current: true excluded sanctions on previous records that were not migrated, causing sanction-less roast feedback. Reverted to include all sanctions across all intent versions for the track.' },
      { h: 'Exact-match track name queries', p: 'Fixed: exact-match queries for track names failed because render filenames and wizard-side track names differ. Switched to variant union queries that match across all known name variants.' },
      { h: 'Google Sheets API errors', p: 'Fixed: direct Google Sheets API create calls via the Sheets v4 endpoint encountered consistent permission errors with shared scope. Switched to Drive API file creation for the syncAnalysisToSheets automation.' },
      { h: 'SRT timestamp parsing (timingAudit.js)', p: 'Fixed: the .lrc/.srt import parser only understood a 2-segment MM:SS,mmm timestamp shape. Real .srt exports always use 3-segment HH:MM:SS,mmm (hours included even when "00"), so every timestamp was silently misread — e.g. 00:00:18,780 parsed as 0 seconds. Replaced with a generic colon-split parser (rightmost segment = seconds, working outward through minutes/hours) and switched SRT-vs-LRC detection from a rigid digit-pattern regex to the presence of a literal "-->" arrow. Verified against a real uploaded .srt file, live in the running app.' },
      { h: 'JSON-import field whitelist (IntentFileUploader.jsx)', p: 'Fixed: the direct-to-database "Attach to Track" import path used an explicit field whitelist that omitted timed_lyrics, delivery_anchors, anchor_history, candidate_anchors, arrangement_structure, and emotional_stage — silently dropping them from any imported JSON even when present in the file. delivery_anchors was affected before this session\'s work began; timed_lyrics inherited the same gap on arrival. The whitelist and the shared recoverIntent normalizer both now carry all six fields through.' },
      { h: 'Stale FIT/OVERFLOW/DEAD ZONE flags after onset substitution (timingAudit.js)', p: 'Fixed: buildTimingAudit swapped in the authored/spectral start_sec and end_sec but kept the syllable capacity, delta, and flag exactly as computed by the bar-math prediction — so a line whose measured onset landed well inside its nominal bar slot (compressing the real singing window to a fraction of the bar) still read as FIT. Confirmed on a real roast: a 10-syllable line predicted at 1.7s got a spectral onset that left only 0.36s of real singing room, yet was still flagged FIT. capacity is now scaled by how much of the nominal bar window the measured window actually covers (capacity_nominal is preserved alongside it for reference); anchored/interpolated/predicted lines are an exact no-op since their start/end never move off the bar-math window. Verified with 20 assertions covering compressed, expanded, and unchanged windows.' },
      { h: 'Firmer roast-prompt rules for timing_audit (buildTimingAuditContextBlock)', p: 'Hardened: the ROLE guidance injected ahead of the per-line timing audit was descriptive ("treat as informative") rather than directive, leaving room for the roast LLM to editorialize on unmeasured lines or miscite the grid. Rewrote it as six numbered MUST/MUST NOT rules: only authored/anchored/spectral lines may be roasted as real delivery issues; predicted lines can never be called a timing mistake; interpolated is flavor only; when capacity was rescaled (capNote present), the roast must call out the squeezed window itself, not the untouched nominal cap; OVERFLOW/DEAD ZONE call-outs must cite real numbers; and when two flagged lines compete for a joke, the higher-trust source wins. Per-line rows now also surface window_sec and capacity_nominal whenever the effective capacity was rescaled, so the LLM has the real numbers to cite instead of inferring them.' },
      { h: 'BPM cross-check declared-deviation flag (kickBpmCrossCheck.js)', p: 'Fixed: the Essentia+kick BPM cross-check only flagged a kick-derived tempo outside the absolute 50-200 band (sanity_flag: out_of_range). When Essentia\'s WASM failed to load and the kick-only fallback auto-filled a tempo that drifted ~30% from the declared BPM, sanity_flag stayed null and the gap went unnoticed. Added a declared_deviation flag: when a LOW-CONFIDENCE detected primary drifts more than 10 BPM from the artist\'s declared BPM, sanity_flag flips to declared_deviation. The threshold is absolute BPM (not a percentage) to match the existing "BPM diverges >10" convention used by the unconventional_architecture trigger. DOCTRINE GATE: BPM is a structural anchor, not a roast reference, so the flag is suppressed for the high-confidence match status (Essentia AND kick-derived agree) — a confident measurement disagreeing with declared is the artist\'s anchor holding against a good read, not a fallback failure. It fires only on kick_only (Essentia may have failed to load), essentia_only (no kick/808/sub_bass element in the lock map to cross-check), and half_double (detectors landed an octave apart). The BpmConfirmBar warning copy branches on status so each low-confidence path gets its correct cause instead of a blanket "Essentia may have failed" that would misdiagnose essentia_only and half_double. Verified by running the verbatim deployed finalizeSanity text against nine doctrine cases; a real scan-triggered path is not exercised in the preview browser because Essentia\'s WASM does not load there (the kick_only scenario the fix targets).' },
      { h: 'archiveRoastToDrive silently discarded its own result (archiveRoastToDrive/entry.ts)', p: 'Fixed: the function already uploaded every roast\'s full JSON to GrowthpAInz/Roaster/Roasts/ on Drive and computed a drive_link, but only returned that link in the function response — it never wrote it back to the Analysis record. Every archived roast had a real file on Drive with no way to find it from the record itself. Added an Analysis.update() call after a successful upload, writing drive_link, drive_file_id, and drive_archived_at; wrapped in its own try/catch so a Drive-upload success is never discarded just because the follow-up write hiccups (surfaced via analysis_updated in the response, not swallowed). backfillRoastsToDrive patched the same way for historical records — including ones that already had a Drive file but no link, not just newly-archived ones.' },
      { h: 'delivery_anchors dropped on cold load (Home.jsx mount-restore whitelist)', p: 'Fixed: the "restore last locked intent on mount" effect reconstructed the intent object from an explicit field whitelist that never included delivery_anchors, anchor_history, candidate_anchors, timed_lyrics, arrangement_structure, or emotional_stage. A fresh page load (no cached session intent) silently dropped all Vocal DAWgI alignment work before a roast ever saw it — confirmed live: 25+ real graph-tap anchors on the DB record scored as zero on the resulting roast. Same field-drop bug family as the IntentFileUploader whitelist (see above), independently occurring in a second code path. Added the six missing fields to the whitelist object.' },
      { h: 'delivery_anchors stale on warm cache (Home.jsx DB-sync effect)', p: 'Fixed: the existing "sync lock_map from DB" effect only synced lock_map, and only fired once per intent id (dependency array was [declaredIntent?._intent_id] — did not re-fire on navigating away to Vocal DAWgI and back with the same intent still cached). Aligning anchors, returning to an already-loaded Home session, and re-roasting would score against the stale pre-alignment snapshot even though the DB record was current. Extended the same effect to also sync delivery_anchors/anchor_history/candidate_anchors/timed_lyrics/arrangement_structure/emotional_stage by comparing anchor count, and added stage to the dependency array so it re-checks every time the analyze stage is re-entered, not just once per intent load.' },
      { h: 'Essentia permanently stuck on stale Vite chunk hash (bpmDetection.js)', p: 'Diagnosed and self-healed: every roast for weeks showed Essentia failing to load with "Failed to fetch dynamically imported module" (either the pre-bundled JS chunk or the .wasm asset itself). Verified directly against the sandbox filesystem that the dist files and Vite\'s pre-bundled deps cache are both correctly built — ruling out a broken optimizeDeps config. Root cause: the preview sandbox redeploys/restarts, Vite regenerates .vite/deps with a new ?v= hash, but a browser tab that was already open keeps requesting the OLD hash, which 404s until a hard reload. Vite\'s own HMR "Outdated Optimize Dep" auto-reload signal was not reaching the client in this sandboxed context, so the failure just sat there indefinitely instead of self-healing. Fix: getEssentia() now detects this exact failure signature and forces one automatic full page reload per session (sessionStorage-gated to prevent a reload loop if the environment is genuinely broken). Confirmed working on a subsequent roast: essentiaBpm populated correctly instead of the load-failure fallback.' },
      { h: 'Intent Gate search was dead code + dropped fields on load (IntentGate.jsx)', p: 'Fixed two bugs in the same component. (1) The search filter\'s predicate ended in \'|| true\', which made fuzzyMatch\'s result get computed and then unconditionally discarded — search never actually filtered anything, it just showed whatever came back from a fixed 20-record fetch regardless of what was typed. Combined with the 20-record cap, any track more than ~20 records back was unreachable through this screen no matter the search term. Replaced with a real controlled search input and a working substring filter against a raised 200-record fetch. (2) handleConfirm (the actual "load this intent" action) used the same explicit-whitelist pattern as the Home.jsx mount-restore bug — it dropped lock_map, suno_link, delivery_anchors, anchor_history, candidate_anchors, timed_lyrics, arrangement_structure, sanctioned_collisions, status, and audit_summary on every load. Loading a track through this screen — the normal path for resuming an existing intent — silently stripped its spectral element map and audio source link every time. Added all missing fields to the confirm payload.' },
      { h: 'IntensityHeatmap ran a fully disconnected timing calculation (IntensityHeatmap.jsx)', p: 'Fixed: the heatmap under the Lyrics section imported timingAudit from utils/syllableMath — a separate implementation from lib/timingAudit.js, which is what actually powers delivery_prediction and the real timing_audit shown elsewhere in the roast. The syllableMath version only ever computes synthetic bar-math from lyrics + declared BPM; it has no knowledge of Vocal DAWgI delivery_anchors. No matter how much alignment work was done, the heatmap kept showing the same synthetic estimate. Added an optional realLines prop (fed from roastData.timing_audit.lines) that the component prefers when present, normalizing the real per-line shape (line_index/text/capacity/delta/flag/source) into the older synthetic shape HeatRow already expects, with a visible "anchored/measured" vs "estimated (no anchors yet)" badge so the mode is never ambiguous. First patch attempt left a dangling reference to the removed lines variable in the render loop (would have crashed the component on open) — caught by the artist during testing and corrected in a follow-up patch; second version verified via a full-file re-read before shipping.' },
      { h: 'lock_map_provenance never stamped on directly-written intents', p: 'Diagnosed: lock_map_provenance_check reads unverified: true whenever a lock_map was written directly to the database (via API/tooling) rather than through DeclareWizard\'s own lock-time auto-stamp fallback — the direct-write path has no equivalent stamping step. Confirmed the fingerprint algorithm (normalize style_spec into pipe-joined lowercase tokens, djb2 hash) and manually computed/wrote matching stamps for two tracks whose lock_maps were built this way, source: "manual" rather than "derived" to keep the provenance honest about how it was produced. Standing practice going forward: any lock_map created or heavily edited outside the wizard needs its provenance stamped in the same operation, not left to accumulate as a second gap.' },
      { h: 'suno_link silently mislabeled by stale intent-JSON fallback (roasterAnalysis, spectralAnalyze)', p: 'Fixed (2026-08-20): resolvedSunoLink fell back to whatever suno_link was embedded in a pasted lock_map/intent JSON when the analysis request itself didn\'t include an explicit link — conflating "the reference render this DeclaredIntent was originally written against" with "the actual audio being analyzed right now." A WAV upload with no explicit suno_link silently inherited a stale link from unrelated pasted context, mislabeling the output. Fixed in both roasterAnalysis and spectralAnalyze: resolvedSunoLink now only ever comes from an explicit suno_link in the request; the intent JSON\'s own link surfaces separately as declared_intent_reference_link, clearly not the analyzed source. HeadlessAnalysisPanel got a dedicated Suno-link input plus a tied/untied badge on results so the mislabeling can\'t recur silently from the UI side either.' },
      { h: 'Lock-map structural advisory — redundant role naming and generic-zone stacking (spectralAnalyze)', p: 'Added (2026-08-20): comparing collision-report outcomes across 12+ historical spectral files (Drive corpus) showed collision count tracks weakly with element COUNT and strongly with two specific declaration anti-patterns — multiple elements naming the same functional role (e.g. kick_808 + sub_bass_glide + sub_bass + bass all declared separately produced 10-11 real collision reports on one track), and stacking the generic 7-zone fallback (bass/low_mid/mid/hi_mid/presence/air) alongside specific named instruments (adjacent generic zones bleed at their shared boundary almost by definition — see the presence/air "Sibilance Clash" on Remarkable). Built a deterministic buildLockMapAdvisory check, computed pre-measurement from the declared lock_map\'s own numbers, surfaced as lock_map_advisory in the response and as a visible warning box in HeadlessAnalysisPanel — never blocks, warnings only. Also added a genuine pre-render mode: calling spectralAnalyze with a lock_map and no audio at all now returns the structural advisory alone instead of erroring, so a bad declaration can be caught before ever submitting to Suno. CAUGHT AND FIXED A REAL FALSE POSITIVE the same day: the initial 70%-overlap-only threshold flagged Still Here\'s own clean drums/guitar/vocal/air template at 95-100% overlap on 3 of 4 pairs, despite that exact template measuring only 2 minor Low-severity collisions on real audio. Root cause: wide functional buckets overlap by design (drums and guitar sharing midrange isn\'t a mistake) — declared-range overlap on wide buckets doesn\'t predict actual collision the way it does on narrow ones. Fix: gate on the NARROWER of the two spans specifically (not both spans), verified against both directions — the false positive now correctly clears (narrowest span in any Still Here pair is 2350Hz, well over the 1200Hz gate) while the original true-positive guitar-family collisions (acoustic_guitar_fingerpicking bleeding into palm_muted_guitar\'s narrow 750Hz span) still correctly trigger.' },
      { h: 'lock_map accumulation via non-idempotent auto-suggest and confirm (freqSuggest.js, LockMapBuilder.jsx)', p: 'Fixed: two append points grew the STORED lock_map without true dedup, while getRawLockMapForIntent deduped by element name at READ time — masking the growth in the spectral scan while the underlying record kept accumulating. (1) autoSuggestLockMap\'s existing-element dedup checked exact lowercase element-NAME match only, with zero check against existing hz_range values; combined with LockMapBuilder\'s remount-scoped useRef guard resetting on every step re-entry, a manually renamed or synonym-drifted element got re-suggested and re-appended on every revisit. (2) confirmCandidate (tapping a pre-scan chip) had no dedup check at all — any overlapping candidate was a guaranteed duplicate. Fixed by making the suggestion merge idempotent rather than trying to harden the remount guard: both functions now check range-overlap (>=50% shared span) against existing elements, not just name equality, so re-running against an unchanged style_spec converges to zero new suggestions regardless of remount count.' },
      { h: 'Duplicate is_current DeclaredIntent records from arch_id-scoped demotion gap (DeclareWizard.jsx)', p: 'Fixed: lineageQuery() prefers arch_id when draft.arch_id is set, falling back to track_name only when arch_id is absent. The final-lock demotion step ("only one current version at a time") used this same helper — correct for records that consistently carry arch_id, but any record created before arch_id rollout has arch_id: null. Once a session\'s draft.arch_id is set, the demotion query becomes {arch_id: "<slug>", is_current: true}, which silently excludes null-arch_id legacy records from being retired. They stay is_current: true indefinitely while a new record is created also is_current: true — two "current" versions of the same track that diverge independently from that point. Reproduced live: a pre-arch_id intent record and a freshly-locked record for the same track_name were both is_current: true simultaneously, with the older one carrying stale style_spec text the newer one had already corrected. Fixed by demoting with an explicit $or across both arch_id and track_name whenever draft.arch_id is set, rather than one or the other.' },
      { h: 'Architect page had zero auto-persistence (Architect.jsx)', p: 'Fixed: the full production blueprint (lyrics, BPM, mood, phonetic DNA, arrangement) lived only in a single component useState. The two ProjectVault buttons (Save to DB / Save to local draft) were the ONLY paths to persistence, both manual — navigating away (e.g. to Track List) unmounts the component and any unsaved work is gone permanently, with nothing to recover from. A real session lost in-progress lyric patches this way. Added a debounced (1.5s) localStorage autosave on every state change, plus automatic recovery on next mount with a visible "RECOVERED UNSAVED WORK" banner so a restore is never silent. This is a safety net underneath the existing manual save buttons, not a replacement — Save to DB / Save Draft remain the real "keep this" action; autosave only prevents total loss of work in between.' },
      { h: 'Out-of-order async writes on rapid tap/undo sequences (VocalDawgiGraph.jsx, persistAnchors)', p: 'Fixed (2026-08-31): persistAnchors updated local anchors state synchronously but fired its DeclaredIntent.update() write with no coordination against any other in-flight write from the same graph. A fast mis-tap-then-undo sequence — the artist’s own reported symptom, reproduced by code inspection rather than a live repro — fires two independent async writes; network responses are not guaranteed to resolve in call order, so the mis-tap’s write could land in the database AFTER the undo’s corrective write, silently reverting the correction while the UI kept showing the fixed state. The desync was invisible until a later reload or roast read the stale DB value. Fixed by serializing every write from this graph (APPLY, UNDO, removeAnchor) through a single promise chain (writeQueueRef) so writes are guaranteed to land in invocation order regardless of individual response timing — no UI-disabling flicker, the artist can keep tapping/undoing freely and each write simply waits its turn. VERIFIED 2026-09-22 by a live click-through against a real audio-loaded intent: tapped line 0 (APPLY → UI showed 1 anchor), immediately UNDO with both writes still in flight, then read the database record directly — delivery_anchors resolved to [] with anchor_history [set@0, remove@0], proving the undo write landed after the tap write regardless of response timing. The insert-at-playhead gesture remains the one write-path click-through still pending this standard (Refresh Order was verified earlier — see §18).' },
      { h: 'declared_exclusions — checkable "X opposes Y" arrangement rules (DeclaredIntent schema, analysisEngine.js, SpecNo checkDeclaredExclusions)', p: 'Added (2026-08-31): arrangement_intent was always free-text prose ("cello opposes vocals and kick, never overlapping") that nothing could actually check against — a declared rule with no enforcement path. Added a new structured DeclaredIntent.declared_exclusions field: an array of {elements: [name, name], rule} pairs naming lock_map elements that must never be simultaneously loud together. Wired into RoAst-I’s real roast pipeline (applySpectralOverrides in analysisEngine.js) via checkDeclaredExclusionViolations, which cross-references the pairs against real per-element time-series from a SpecNo-verified scan (isSpecno-gated, same partial-gate rule as burial/frequency-miss flags) using the identical ≥"70% of own peak" co-occurrence definition SpecNo’s own detectCollisions uses, so a violation means the same thing in both places. Violations surface as ordinary roast commentary tagged [EXCLUSION_VIOLATION], sanction-checked the same way any other spectral flag is (an artist ruling on that specific pairing resolves it to intentional). A parallel, UI-facing version (suggestRangeFixes-adjacent) was also added to SpecNo’s own Roaster tab and Annotation Trainer’s Tap Lock Audit — that surface is a separate, secondary tool from RoAst-I’s own built-in Roaster and does not feed the real pipeline; declared_exclusions checking only affects actual roast commentary via the analysisEngine.js path described above.' },
      { h: 'lyrics_version_history + inline per-line lyric editing on the Vocal DAWgI graph (deliveryPrediction.js, anchorPersistence.js, VocalDawgiGraph.jsx)', p: 'Added (2026-08-31): DeclaredIntent gained an append-only lyrics_version_history field (mirrors the existing anchor_history pattern — never trimmed, only appended to), snapshotting the PREVIOUS lyrics value before any overwrite so a version-label bump can no longer silently erase intermediate lyric states the way it previously could (reconstructed after the fact for one real track this session from conversation history, since no snapshot existed to recover it from). Two write paths now feed this history with distinct source tags: roast_vault_lyrics (the existing roast-session lyric editor, which previously wrote to Analysis.lyrics only and never touched the live DeclaredIntent.lyrics at all — also fixed this session) and dawgi_graph_line_edit (new: the Vocal DAWgI graph’s per-line anchor labels are now inline-editable via a pencil icon; edits accumulate locally as a dirty-line map and only persist when SYNC LYRICS is explicitly pressed, reconstructing the full raw lyrics string by mapping each edited line’s parsed line_index back to its exact raw-line position — section headers, blank lines, and every untouched line are left byte-for-byte identical). Both paths resolve the write target the same way anchor persistence does (arch_id-first, track_name-fallback, is_current + non-draft), so an edit made right after a version bump still lands on the live record rather than a stale cached id.' },
      { h: 'Full-rate WAV decode OOM → streaming chunked decode-and-downsample (streamingWavDecode.js, spectralAnalysis.js, UploadZone.jsx)', p: 'Shipped (2026-09-22): decodeAudioData materializes the ENTIRE decoded track in RAM before any downsampling runs, so a large uncompressed WAV upload blew the tab\'s memory ceiling — a silent OS-level tab death no catch could field, previously only guarded by the 25MB upload cap. Added a streaming decoder for the one format that actually OOMs: uncompressed PCM WAV (int 8/16/24/32-bit and float32, including WAVE_FORMAT_EXTENSIBLE). The response body is read chunk-by-chunk, converted to mono, and resampled to the 22050 Hz scan rate through a stateful windowed-sinc resampler (33-tap Blackman-windowed kernel, 512 fractional phases, unity DC gain, exact output positions — no drift at chunk boundaries) — so the only full-size allocation that ever exists is the final scan-rate mono buffer, the same buffer the old pipeline produced only AFTER a full-rate decode several times its size. Wired into decodeAudioFromUrl so every URL decode path (roast scan, Vocal DAWgI loader, Co-Listen) gets it transparently; non-WAV payloads are handed back as a complete ArrayBuffer and take the exact previous decodeAudioData path. UploadZone now exempts WAVs from the 25MB guard (400MB sanity ceiling) since they stream; compressed formats keep the guard. Verified live: a 30s stereo 44.1k WAV (2 decode chunks) loaded through the Vocal DAWgI Library path decoded to mono 22050 Hz at exactly 30.0s with the full-rate buffer never materialized, and the spectral scan + delivery graph rendered on the streamed buffer.' },
      { h: 'Spec-Sight Lab — SpecNo built in: full-rate scan + real peak separation (specSightScan.js, SpecSightLab.jsx, streamingWavDecode.js native-rate mode)', p: 'Added (2026-09-22): the reason every authoritative measurement was outsourced to the external Spec-Sight-Lab (SpecNo) app was that the in-browser scan measures band energy inside each element\'s declared range at the 22050 Hz scan rate and reports the band\'s peak — overlapping elements report the SAME peak (the shared-peak artifact, only ever detected, never resolved), and anything above 11 kHz (hi-hats, air) is invisible below the scan rate\'s Nyquist. The native Spec-Sight engine closes both gaps: it decodes at the SOURCE rate (the streaming WAV path gained a native-rate mode) and runs a 4096-point FFT over the full spectrum; per frame, spectral peaks are extracted with local-max prominence and ATTRIBUTED to elements — when two elements\' ranges claim the same physical peak, the element whose range center is closer keeps it and the other claims its best DISTINCT in-band peak (≥30 Hz away), so separation happens at measurement time, not as a post-hoc artifact flag. Output speaks the SpecNo element shape (element, declared_range, measured_peak_hz, measured_energy, within_lock, note — plus time_series and peak_timestamp), with measured energy normalized to the loudest element and collisions computed with the same ≥70%-of-own-peak co-occurrence definition SpecNo\'s own detectCollisions uses. Lives on the /SpecSightLab page (SPECSIGHT tab): upload or paste audio, scan against a track\'s lock map or the 7 standard zones, review separated peaks / zone energy / collisions, and copy a ready-to-ingest SpecNo JSON (source: \'specno\', engine: \'spec-sight-native-v1\' tagged so provenance stays distinguishable). VERIFIED live with a synthetic track: kick [60-130Hz] and bass_glide [55-200Hz] both claimed an 80 Hz tone — the engine kept 80 Hz with kick and separated bass_glide to its distinct 140 Hz peak (427 frames, separation note recorded), and a 14 kHz air tone was measured exactly — invisible to the old 11 kHz-capped scan path. The roast pipeline still routes through the SpecNo cross-app call; native-results parity on real tracks is the gate before that path switches.' },
      { h: 'Position-based line_index drift on lyric inserts/edits → stable line_id architecture (deliveryPrediction.js, anchorPersistence.js, VocalDawgiGraph.jsx)', p: 'Fixed (2026-08-31): every delivery-anchor consumer (Active Anchor Guide, candidate picker, timed-lyrics / caption export, audit trail) keyed off the positional line_index into parseLines(lyrics). An insert-at-playhead or a text edit shifted the parsed-line order, so every anchor below the edit silently pointed at the wrong line — the classic synchronization-drift bug. Replaced positional identity with a stable per-line line_id (Option B): DeclaredIntent.line_ids is a parallel array to parseLines(lyrics), assigned once and persisted, stable across rebuilds regardless of what a line\'s text becomes. Every write path that touches `lyrics` now updates `line_ids` in the SAME call (atomic — the two fields can never be written separately or they desync, same bug class as piano lingering in style_spec after lock_map removal). A load-time length check fires a loud warning on mismatch, never silent truncation. Legacy anchors minted before the migration carry line_index only and are matched via a line_index fallback (transition-tolerant, same rule as lock-map proposed_range). See §18 for the full mechanics: line_ids, insert-at-playhead, integrity refusal + repair, and Refresh Order.' },
    ],
  },
  {
    id: 'vocabulary',
    icon: BookMarked,
    title: '15. Engineering Vocabulary Standard',
    body: [
      { h: 'Why this mapping exists', p: 'This manual is the definitive Growth pAInz architectural standard. By codifying the logic into this document, the platform has moved from conversational AI to a deterministic production pipeline. All internal documentation, code comments, and debugging logs must use the system engineering terms below — not LLM jargon — to maintain architectural precision.' },
      { h: 'Prompt Building → Specification Authoring', p: 'The act of assembling context for the roaster is Specification Authoring. The system does not prompt — it authors a specification against declared intent and measured ground truth.' },
      { h: 'Instruction / Prompt → Engineering Directive', p: 'A rule passed to the roaster is an Engineering Directive. This includes DAW-GI rules, behavior rules, and ratified protocol amendments. Engineering Directives are deterministic, evidence-gated, and traceable to their source (Active Draft or Permanent Registry).' },
      { h: 'Suno/Udio Prompt → Suno Style Spec', p: 'The output string sent to the generation platform is a Suno Style Spec. It is composed from genre tags, flavor tags, vocal style, and ratified engineering directives — never from ad-hoc descriptive language.' },
      { h: 'Fixing/Updating → AGTL Protocol Amendment', p: 'When a gap is closed and the fix is confirmed, it does not patch — it undergoes AGTL Protocol Amendment. The amendment is ratified into a new AGTLProtocolVersion, and the old version is marked non-current. This is how the protocol evolves from evidence.' },
      { h: 'AI Roast / Analysis → Analysis Schema Normalization', p: 'The output of the analyze phase is not an AI roast — it is Analysis Schema Normalization. Raw commentary, metrics, and spectral data are normalized to the v2 Analysis schema (commentary, metrics, delta, detection, declared_intent, remix_prompt, remix_exclude, spectral_analysis).' },
      { h: 'AI Hallucinations → Delta Mismatch / Intentional Deviation', p: 'When the generated output deviates from declared intent, it is not a hallucination — it is a Delta Mismatch (unintentional, flagged for correction) or an Intentional Deviation (artist-ruled, sanctioned in sanctioned_collisions). The system classifies which one it is using measured evidence, never LLM self-assessment.' },
      { h: 'User/Model Interaction → Intent-Fidelity Protocol', p: 'The exchange between the producer and the system is the Intent-Fidelity Protocol. The producer declares intent; the system measures fidelity to that intent; deviations are classified; rulings are captured verbatim via the catalyst flow. This is a protocol, not a conversation.' },
    ],
  },
  {
    id: 'qa_protocol',
    icon: Bug,
    title: '16. QA Debugging Protocol — Four Focal Systems',
    body: [
      { h: 'Overview', p: 'During the QA/debugging phase, four systems from this manual are the focal points. Each has a defined bug signature, a root-cause function, and a deterministic fix path. When debugging a Deno function, perform a Protocol Audit against this section to locate where the deviation occurs.' },
      { h: 'Focal 1 — Spectral Anchor Supremacy (root function: ingestSpectralAnalysis)', p: 'The hierarchy of truth: DSP-measured data overrides LLM-estimated data, always. Bug signature: the roaster flags mud where there is none, or misses buried vocals that DSP data would catch. Root cause: SPECTRAL_ANCHOR_ACTIVE is not forced true when real spectral ingest data is present, so LLM-estimated frequency commentary is not suppressed. Fix: verify that ingestSpectralAnalysis forces SPECTRAL_ANCHOR_ACTIVE = true on every write path where spectral_analysis is attached to the Analysis entity. If the flag is absent, LLM guesses are treated as ground truth — which violates the hierarchy.' },
      { h: 'Focal 2 — The Machete Rule / Syllable-Math Engine (root function: superAgent)', p: 'The core density guardrail for vocal clarity. Bug signature: vocals are cluttered or mushy in the generated output. Root cause: the Syllable-Math Engine is not correctly applying the Machete Rule (>3.2 syllables/beat triggers elision/trimming flag). Fix: audit the PHONETIC DNA INJECTION step in the superAgent pipeline. Ensure the regex fallback (three-stage suffix stripping: tion/sion, ed-after-consonant, es/e-suffix) runs BEFORE the audit grid calculates FIT / OVERFLOW / DEAD ZONE status. If the suffix stripping runs after the grid calculation, syllable counts are inflated and OVERFLOW flags fire incorrectly — or worse, the grid never fires at all.' },
      { h: 'Focal 3 — AGTL Gap Lifecycle (root function: agtlEngine)', p: 'The brain of the platform. Bug signature: the system forgets why it fixed a specific problem — the same gap reappears on subsequent renders without a ratified fix. Root cause: AGTLPatternRegistry is not persisting correctly, or the max-3-attempts threshold is not being enforced before classifying a gap as a Suno ceiling. Fix: verify that AGTLTestQueue logs exactly 3 attempts before status transitions to suno_ceiling. If the app keeps trying to fix the same 44Hz frequency bleed without ratifying a protocol amendment, the loop is broken — check that confirmed fixes call ratify_amendment on the agtlEngine, which creates a new AGTLProtocolVersion and marks the prior version non-current. A gap without a ratified amendment is a gap the system will re-detect forever.' },
      { h: 'Focal 4 — Intent Record Continuity (root pattern: explicit field whitelists + is_current forking)', p: 'Added 2026-08-11 after this bug family independently recurred in five separate locations in one session: IntentFileUploader.jsx, Home.jsx (mount-restore), IntentGate.jsx (confirm-load), and the DeclareWizard.jsx demotion query. Bug signature: alignment work (delivery_anchors), lock_map, or suno_link that was definitely saved to the database reads as absent/zero on the next roast, OR two DeclaredIntent records for the same track both read is_current: true with diverging data. Root causes, two variants: (a) a code path reconstructs the intent object field-by-field via an explicit whitelist rather than spreading the source record — any field added to the schema after the whitelist was written is silently dropped on every pass through that path, with no error, no warning. (b) A demotion/versioning step scopes its "retire the prior current record" query by a field (arch_id) that not all historical records carry, silently excluding legacy records from being retired when a new one is created current. Fix: NEVER reconstruct an intent object field-by-field from a named list — spread the source record (...priorRecord) and overlay only the fields actually changing, so new schema fields are never silently excluded by construction. For any query that demotes/retires prior is_current records, scope it by $or across every identity field the record set might use (track_name AND arch_id, not either/or) — a field that most records carry is not a safe sole filter for a destructive-adjacent operation. When debugging: pull the record straight from the entity by id and diff it against what the UI displays; if they disagree, check for a second is_current record for the same track_name before assuming the record itself is wrong.' },
      { h: 'Protocol Audit procedure', p: 'When a bug is reported: (1) identify which of the four focal systems the symptom maps to; (2) read the root-cause function; (3) trace the data path against the manual\'s defined hierarchy (DSP > LLM, Machete > density, ratification > retry, spread > whitelist); (4) locate where the deviation occurs; (5) apply the deterministic fix defined in this section. Never apply a speculative fix — every fix must trace to a measured failure documented in this protocol.' },
    ],
  },
  {
    id: 'timing_phonetics_inventory',
    icon: BookMarked,
    title: '17. Timing Audit & Phonetics Inventory',
    body: [
      { h: 'Two separate timing audits', p: 'There are two independent timing-audit implementations with different output shapes, feeding different UIs. syllableMath.timingAudit (syllableMath.js:204) powers the "TIMING AUDIT v2" panel — it has severity bands (green/amber/red) but NO pacing ladder and NO time positions. phoneticsEngine.timingAuditV2 (phoneticsEngine.js:165, via buildPhoneticsReport:227) powers the PHONETICS tab — it has the 4-rung pacing ladder (normal/tight/hyphen/drawn_out) but also NO time positions. They are not cross-referenced and share no code.' },
      { h: 'No time positions anywhere', p: 'Both audits are purely ordinal/structural. No seconds, no bar-and-beat-convertible-to-seconds. syllableMath has line order + bars-per-line + syllable count; the author explicitly marked onset/time placement as "future anchor work" (syllableMath.js:243). phoneticsEngine computes secondsPerLine then discards it — it is not in the returned per-line object. Neither audit carries a time anchor.' },
      { h: 'Pacing is per-word internally, per-line in output', p: 'detectPacing (phoneticsEngine.js:19) runs per word, parsing separators directly from the text (ellipsis→drawn_out, hyphen→hyphen, apostrophe→tight with a contraction whitelist, else normal). analyzeLinePhonetics rolls up to a per-line dominant rung (most-restrictive wins). The per-word pacing array is computed internally but NOT exposed in the returned output — only the dominant line-level rung survives. Pacing distribution counts per-line dominant rungs, computed fresh each render and never persisted.' },
      { h: 'Metrics meanings', p: 'POCKET LOCKS (phoneticsEngine:204) = lines where pocketScore >= 8, where pocketScore = max(0, 10 - abs(delta)) against a BPM-scaled target. STRESSED LINES (line 207) = lines where mixed-case capitalization was detected. FRICTION FLAGS (line 203) is a misleading name — it counts lines with OVER_SYLLABLED or STRESS_PACING_CONFLICT flags, NOT lines where the consonant-cluster frictionScore is high. The Δ DRIFT ribbon (BeatTimelineView) is a per-line delta sparkline, not cumulative — each bar is one content line\'s delta from syllableMath.timingAudit.' },
      { h: 'APPLY FIXES — three buttons, mixed wiring', p: 'The LyricEditor APPLY FIXES (LyricEditor.jsx:271) is wired: handleApplySuggestions applies suggestion.original→replacement string substitutions on the lyric text, rewriting the locked string. It has NO phonetic-protect guard, so if any suggestion pair is a respelling "correction" it will normalize a deliberate respelling — a violation risk. The LyricsTab APPLY FIXES (LyricsTab.jsx:130) is a dead stub with no onClick, rendered only when commentary mentions "arrangement" or "structure". TimingAuditPanel has no APPLY FIXES button — editing is inline click-to-edit only.' },
      { h: 'VAULT LYRICS and COPY FOR SUNO', p: 'Both are wired and safe. VAULT LYRICS (LyricEditor + LyricsTab) persists the lyric STRING to Analysis.lyrics — no audit data is saved. COPY FOR SUNO (LyricsTab CopyForSunoBox + LyricEditor) cleans the text (strips JSON wrappers, converts literal \\n, collapses blank lines) and copies to clipboard, preserving bracket tags and ALL phonetic spellings byte-for-byte.' },
      { h: 'PHONETICS tab is isolated', p: 'PhoneticsTab displays buildPhoneticsReport output (lyrics + BPM only). It never reads MasterPhoneticLibrary, never reads the syllableMath timing audit, and is not connected to the [PHONETIC_HANDOFF] commentary flow (those live in Analysis.commentary / phonetic_handoffs, a separate path).' },
      { h: 'Flags are display-only', p: 'APOSTROPHE_AMB (phoneticsEngine.js:38) fires on internal apostrophes that are not common contractions — the screenshot\'s Brew\'zens, an\'hour, Hardt\'oo all match. UNDER_SYLLABLED (line 197) fires when delta < -4 against the BPM-scaled target. Neither feeds the roast prompt, the onCommentPhoneticAudit backend, or the SuggestionEngine. Both are computed fresh each render and discarded.' },
      { h: 'Three pacing/severity systems', p: 'The standalone dial uses PACING_RUNGS (phoneticRoasterData.js:227) — 4 rungs with separator chars (·/empty/-/—). The PhoneticsTab uses detectPacing (phoneticsEngine.js:19) — 4 rungs derived from text separators. The TimingAuditPanel uses severityBand (syllableMath.js:153) — a 3-band severity scale unrelated to pacing. The dial and phoneticsEngine ladders are conceptually aligned (same 4 rungs, same order) but are separate code with no shared constant — they could drift.' },
      { h: 'Intensity Heatmap — lives in the SPECTRAL tab, edited from the separate LYRICS tab (IntensityHeatmap.jsx, Home.jsx:2063)', p: 'Corrected 2026-08-11: the heatmap renders at the bottom of the SPECTRAL tab (analyzeTab === \'spectral\'), below SpectralBadge, SpectralBarGraph, SpectralChecklist, PendingRulingCard, and CollisionSanctionPanel — not inside the LYRICS tab. The two tabs are not visually adjacent; the connection between them is purely through shared roastData.lyrics state in Home.jsx, not page position. Editing text in LyricEditor\'s textarea (LYRICS tab) and clicking VAULT LYRICS fires onLyricsSaved(lyrics), which LyricsTab passes up as setRoastData(prev => ({...prev, lyrics})) (Home.jsx:2076). Since IntensityHeatmap (SPECTRAL tab) reads lyrics={roastData?.lyrics} and its per-line friction/looseness scoring is a useMemo keyed on that same value, switching to the SPECTRAL tab after a LYRICS-tab save shows the heatmap already recomputed — crowding (phonetic friction: hard consonant clusters, apostrophe slurs, staccato markers) and dead-air (rhythm looseness: negative timing delta) repainted for every line, no re-roast required. Each flagged line can be clicked to toggle a green INTENTIONAL mark, overriding its heat color and label.' },
      { h: 'The re-verify loop only applies pre-anchor — real anchored data freezes at roast time', p: 'IMPORTANT LIMITATION, verified directly against the component: once a roast has produced real Vocal DAWgI anchor data, IntensityHeatmap prefers realLines (sourced from roastData.timing_audit.lines) over its own synthetic recomputation. Those lines carry their OWN .text and timing captured at roast time — editing and saving lyrics afterward updates roastData.lyrics, but does NOT update timing_audit.lines, so the heatmap keeps showing the prior roast\'s frozen per-line text and timing under the "anchored/measured" badge, now potentially out of sync with what you just edited. The live edit-save-reverify loop is fully live only in synthetic mode (before the track has anchored timing, or on a track that has never been aligned) — once anchored, a fresh roast is required to get the heatmap re-verifying against your latest lyric edits with real timing rather than a stale snapshot.' },
      { h: 'INTENTIONAL marks are session-local, not persisted', p: 'Confirmed via source read: the intentional state is a plain useState({}) inside IntensityHeatmap, keyed by line index, with no write call to DeclaredIntent or Analysis anywhere in the component. Marks made in one session do not survive a page reload or a new roast — there is no field on either entity storing them. This is a real gap if the intent is for these marks to persist across sessions the way sanctioned_collisions does for spectral collisions; currently it does not.' },
      { h: 'Stress/emphasis dial is standalone-only', p: 'The two-axis dial (stress position × emphasis) exists only in DialTab.jsx, backed by phoneticRoasterData.respell. The Roaster side (detectStress) READS existing capitalization to detect which syllable carries a capital — it has no dial input and no way to SET stress. Detection-only vs authoring-only; the two are not connected.' },
      { h: 'Nothing is persisted', p: 'Neither timing audit is saved to Analysis or DeclaredIntent. Both are computed live in useMemo from the lyric string + BPM. Only the lyric string itself is vaulted. No field on either entity stores timing-audit or phonetics-report output.' },
      { h: 'PSDS implication', p: 'PSD (Phonetic Style Delivery Signature) is "build the prediction layer first," not "compare two existing datasets." The raw ingredients exist (BPM→seconds conversion, per-word pacing detection, syllable counts, separator-based rung inference) but they are not assembled into a time-positioned per-word prediction. To compare predicted spelling-driven pacing against measured vocal energy, PSDS must surface per-word pacing (currently discarded) and build the time-position layer (currently absent) before any comparison can run. STATUS UPDATE: this has since been built — see §18. deliveryPrediction.js now assembles the time-positioned per-word prediction (predicted_onset_sec, predicted_duration_sec, predicted_signature per word), and timingAudit.js is the comparison layer this note describes, cross-referencing predicted timing against authored / anchored / spectral-measured onsets.' },
    ],
  },
  {
    id: 'psds_timing_audit',
    icon: Radio,
    title: '18. PSDS Timing Audit & Delivery Anchors',
    body: [
      { h: 'What this section supersedes', p: 'Section 17 flagged that no comparison layer existed between predicted and measured/anchored timing, and that nothing was persisted. That specific gap is now closed by a third, separate pipeline (src/lib/timingAudit.js) — distinct from the two audits inventoried in §17, which remain exactly as documented there (unpersisted, no time positions).' },
      { h: 'timed_lyrics field (DeclaredIntent)', p: 'A new array field holding per-line synced timing: {line_index, text, start_sec, end_sec}. Authored via a paste/import .lrc or .srt block in the wizard\'s lyrics step (TimedLyricsInput component). When present, this is the field\'s value verbatim — the artist\'s declared truth. When absent, the roast resolves an effective value from the delivery_prediction snapshot at roast time (never written back, so authored vs. predicted stays distinguishable in the source tag).' },
      { h: 'delivery_anchors and confidence_status', p: 'delivery_anchors (line_index, anchored_start_sec) are artist-pinned graph-tap timestamps from the Vocal DAWgI graph. buildDeliveryPrediction (src/lib/deliveryPrediction.js) applies them and tags every line\'s confidence_status: anchored (this exact line pinned), interpolated (linearly derived between two real anchors), extrapolated (bar-math spacing outward from the nearest anchor), or estimated (no anchor at all). This status previously fed only the live delivery-prediction display — it was not consumed by any downstream comparison until timingAudit.js.' },
      { h: 'timing_audit — the comparison layer (src/lib/timingAudit.js)', p: 'Computed BEFORE the roast LLM call, persisted on Analysis.timing_audit, and injected into the roast prompt via buildIntentContext. Per line it resolves an onset SOURCE in trust order — authored (timed_lyrics, pasted verbatim) > anchored (delivery_anchors pinned this line, never AI-generated) > spectral (SpecNo-measured vocal onset; local_dsp is not authoritative, same rule as peaks elsewhere) > interpolated (bounded between two real anchors but not directly measured for this line) > predicted (bar-math, no anchor or measurement at all) — plus a SYLLABLE GRID check (16-slot beat-grid capacity at declared BPM, flagged FIT / OVERFLOW / DEAD ZONE). The source tag lets roast commentary distinguish measured drift (authored / anchored / spectral) from estimated drift (interpolated / predicted), so a bar-math gap is never miscast as a production issue.' },
      { h: 'Spectral onset derivation', p: 'deriveSpectralVocalOnsets finds the vocal element\'s time_series in the spectral scan and, for each line\'s predicted window, takes the 250ms bucket with peak energy as the measured onset. Gated to source === \'specno\' only — local_dsp vocal-energy timing is not treated as authoritative, mirroring the existing local_dsp-vs-SpecNo peak-Hz distrust rule.' },
      { h: 'Two JSON import paths, different fidelity', p: 'ImportIntentPanel (Tracks page "Import Intent") routes through the DeclareWizard review step (fromIntent/buildIntent), so timed_lyrics and delivery_anchors survive intact. IntentFileUploader ("Attach to Track" on Intent History / Session Library) writes directly to the DeclaredIntent entity via its own explicit field whitelist — this previously omitted timed_lyrics, delivery_anchors, anchor_history, candidate_anchors, arrangement_structure, and emotional_stage, silently dropping them on import even though delivery_anchors already existed as a schema field. Fixed: both the whitelist and the shared recoverIntent normalizer now carry all of these through.' },
      { h: 'Verified end-to-end', p: 'Confirmed live in the running app, not just read from source: filled the wizard through to the lyrics step, pasted a real .srt block, and TimedLyricsInput correctly parsed and locked 3 timed lines with accurate start/end seconds. Sandbox unit tests (49 assertions) additionally covered .lrc/.srt parsing, the anchored/interpolated/spectral/predicted priority order, authored-overrides-anchor precedence, and null-safety when BPM or lyrics are absent.' },
      { h: 'line_ids — stable per-line identity (Option B)', p: 'Added (2026-08-31): DeclaredIntent.line_ids is a parallel array to parseLines(lyrics) — assigned once, persisted, and stable across inserts, deletes, text edits, and reorders regardless of what a line\'s text becomes. delivery_anchors, anchor_history, and candidate_anchors all carry a line_id (legacy entries minted before the migration carry line_index only and are matched via a line_index fallback). Atomic-write rule: every write path that touches `lyrics` must update `line_ids` in the SAME call — only insert-at-playhead (mint) and delete-line (remove) manage this array; SYNC LYRICS rewrites existing line text in place without changing count and is a pure consumer. A load-time length check (line_ids.length !== parseLines(lyrics).length) fires a loud warning, never silent truncation.' },
      { h: 'Insert-at-playhead', p: 'A new lyric line can be inserted immediately after the line nearest the audio playhead directly from the Vocal DAWgI graph. insertLineAtPlayhead mints a fresh line_id (guaranteed unique against the existing array), splices both the raw lyrics string and the line_ids array in the SAME call (atomic at the data level; persistLyricLineInsert writes both fields in one entity update), and maps the new line into the correct raw split(\'\\n\') position so section headers and stage-direction lines stay in place. The new line is auto-selected for anchoring/editing. A monotonicity guard refuses to apply an anchor that would place a line out of sequential order against existing pins.' },
      { h: 'line_ids integrity refusal + repair', p: 'When line_ids and parseLines(lyrics) have mismatched lengths (a prior write desynced the two fields), insert-at-playhead and Refresh Order REFUSE rather than minting ids against a broken array — the system never guesses on a desync. A LineIdsIntegrityBanner surfaces the mismatch with the exact expected vs. actual counts and a one-click REPAIR action that regenerates line_ids from the current lyric order and re-keys any pinned anchors by their line_id, so a corrupted record is recoverable without silent data loss.' },
      { h: 'Refresh Order — section-preserving, anchored-only reorder', p: 'Added (2026-08-31): a bounded fix for a bounded problem — lines tapped out of sequence (line 5 pinned at 10s, line 2 at 20s) get put back into time order. Two hard rules, both consequences of the project\'s "system proposes, artist confirms; nothing acts on an estimate alone" doctrine. (1) UNANCHORED LINES NEVER MOVE: a line with no pin stays in its exact original position, because sorting unanchored lines by predicted_start_sec would move them based on a bar-math ESTIMATE (confidence_status \'estimated\', the lowest tier) — the same inference-for-fact bug the line-id content-matching already rejected. Only the anchored slots reorder; the anchored lines, sorted by pinned time, fill those same slots in order. (2) SECTIONS NEVER REORDER: a chorus line pinned early stays in the chorus, so arrangement_structure / gap_authoring_map section identity is never corrupted; groups (consecutive same-section lines) are reordered independently and stay in their original order. persistRefreshOrder writes lyrics + line_ids + re-keyed delivery_anchors atomically; anchors keep their line_id and pinned time, only line_index moves to the new position. anchor_history is not touched (Refresh Order changes line positions, not pinned times — no set/remove event to audit). Refuses on a line_ids/lyrics mismatch; "already in order" is a detected no-op (no write). Verified end-to-end with a real audio-loaded click-through: out-of-order pins across two sections plus an early-pinned chorus line — verse re-sorted by time with the unanchored middle line untouched, the chorus line stayed in the chorus (did not jump ahead of the verse), line_ids permuted in parallel, anchors re-keyed; a second click reported "already in order" with no write.' },
    ],
  },
  {
    id: 'pipeline_state',
    icon: Activity,
    title: '19. State of the System — Intent → TikTok Roast (2026-09-22)',
    body: [
      { h: 'The chain, end to end', p: 'Snapshot of the full production pipeline as of 2026-09-22 (a dated copy of this state lives on the Status Report page, /StatusReport): DECLARE (Wizard / Wash intent entry) → AUDIO LOAD (local upload, per-render BPM, pre-scan) → VOCAL DAWgI (artist-sovereign anchoring) → ROAST (DSP-anchored, intent-scored analysis) → ACT (preserve-first ETP remix prompts) → SHARE (token-gated public roast links) → LIVE (TikTok submission queue + Frenzy voice agent on stream) → LEARN (AGTL gap detection, registries, weekly automations). Every stage writes append-only state, so any render can be diffed against the intent that produced it.' },
      { h: 'Intent declaration — Wizard & The Wash', p: 'Two entry modes: the full Wizard (13-step declaration, cross-device draft persistence, auto-incrementing version labels on lock) and The Wash (fast restatement on an existing track). Prior-intent recovery uses fuzzy title matching, shows a dated/versioned pick-list, requires explicit confirmation to load, and always offers a Declare Fresh Intent escape. DeclaredIntent is append-only — every lock is a new version; arch_id carries architecture lineage across renames, version bumps, and remixes.' },
      { h: 'Audio load', p: 'Suno share-page resolution is dead by policy (Cloudflare-walled pages, 403-restricted unsigned audio CDN) — the standing strategy is local file upload via QuickUpload or the Wizard. Upload guards carry a generous safety margin for device RAM variance; BPM is resolved per-render rather than chain-root locked; and a browser pre-scan proposes candidate elements (registry-matched against the Master Frequency Table lookup order) that the artist confirms — proposals are never auto-written into lock_map. Large WAV uploads no longer hit the size guard: the streaming decoder (§14) chunks uncompressed PCM WAVs into the scan-rate buffer without a full-rate decode ever existing in RAM; only compressed formats retain the 25MB guard.' },
      { h: 'Vocal DAWgI — the timing layer', p: 'The artist anchors delivery on the Vocal DAWgI graph: tap-to-pin delivery_anchors (never AI-generated), stable line_ids that survive text edits and inserts, timed_lyrics (.lrc/.srt) imports, section pins, insert-at-playhead, integrity refusal + repair, and the section-preserving anchored-only Refresh Order. The PSDS timing audit tags every line with its onset source (authored > anchored > spectral > interpolated > predicted) so the roast distinguishes measured drift from estimated drift. Roasting without DAWgI anchoring is allowed, but the artist is explicitly notified first.' },
      { h: 'The roast', p: 'roasterAnalysis scores the render against the locked intent with DSP-measured spectral data as ground truth (SPECTRAL_ANCHOR_ACTIVE). Collisions are clustered and evidence-gated; sanctioned collisions (artist rulings with full provenance) are exempted from corrective output; the catalyst flow captures artist intent verbatim; the P6 output gate neutralizes unevidenced corrective phrases into preserve-blocks. Output is the v2 Analysis schema: delta score, timestamped commentary, timing_audit, dawgi_srt, and the preserve-first ETP remix prompt pair (etp_remix_prompt + etp_remix_exclude). Every roast archives its full JSON to Drive with the drive_link written back to the record.' },
      { h: 'Sharing & telemetry', p: 'createShareLink mints a per-record share_token and getSharedRoast serves the public /roast/:id view — anonymous reads are token-gated. The marketing funnel is instrumented at its conversion points: roast_requested fires at the entry of every roast request (including external API/secret calls), roast_completed fires when the verdict is persisted, shared_roast_viewed fires when a shared roast loads. KPIs: weekly roast sessions and shared roast links clicked.' },
      { h: 'Live TikTok pipeline', p: 'LiveSubmit is a public, no-login page: TikTok viewers submit by handle (normalized, no leading @) — the handle is their submission ID across streams, no account required. The submitter\'s browser runs the same DSP pre-scan the trainer uses (auto_sample_results are measured, never invented) before upload, and frenzySubmission stores the queued record server-side. On stream, the Frenzy agent (ElevenLabs live conversation) manages the queue through secret-authenticated tools: list_queue, update_intent (locks intent live with the artist), clear / mark_roasting / skip, set_result (publishes the roast share link). WhatsApp remains the out-of-app submission channel for artist-led flows. All external tools authenticate against SPECNO_SHARED_SECRET via the static X-Roast-Secret header — Bearer is rejected.' },
      { h: 'Frenzy voice layer', p: 'In the Co-Listen room, AI commentary is spoken aloud: comments are queued, converted to speech by the frenzySpeak function (Frenzy\'s custom ElevenLabs voice; the API key and voice ID stay server-side in secrets, the browser receives generated audio only), and played while the underlying track ducks to 25% so her voice always cuts through. Muting stops the current speech and clears the queue. Verified end-to-end 2026-09-22 in a live room: comment → ON AIR → speech completed → zero errors.' },
      { h: 'The learning loop, current posture', p: 'AGTL gap detection logs every scoring miss with a generated Suno test prompt, validates CLOSED / PARTIAL / PERSISTS (max 3 attempts before Suno-ceiling classification), and confirmed fixes ratify into AGTLProtocolVersion and the cause-effect library. The Master Phonetic Library grows toward its 700-entry target (PhoneticCoverage dashboard); phonetic audit rulings are confirmed by the artist via onCommentPhoneticAudit (clearance_status is the only freshness signal). Weekly automations summarize analysis activity and cross-validate phonetics.' },
    ],
  },
];

const pdfSafe = (s) => String(s)
  .replace(/→/g, '->').replace(/Δ/g, 'Delta')
  .replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/≠/g, '!=')
  .replace(/[^\x00-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, '?');

export function exportPDF() {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxW = pageW - margin * 2;
  let y = margin;

  const ensureSpace = (h) => {
    if (y + h > pageH - margin) { doc.addPage(); y = margin; }
  };

  // Title block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(0, 0, 0);
  doc.text('AI ROASTER — Technical Manual', margin, y);
  y += 24;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  doc.text('Production & Intent-Fidelity Platform  ·  Growth pAInz Standard  ·  R\'kZ Protocol', margin, y);
  y += 16;
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, y, margin + maxW, y);
  y += 18;

  SECTIONS.forEach((s) => {
    // Section title
    ensureSpace(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(20, 20, 20);
    const titleLines = doc.splitTextToSize(pdfSafe(s.title), maxW);
    doc.text(titleLines, margin, y);
    y += titleLines.length * 16 + 4;

    s.body.forEach((item) => {
      // Sub-heading
      ensureSpace(20);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(40, 40, 40);
      const headLines = doc.splitTextToSize(pdfSafe(`> ${item.h}`), maxW);
      ensureSpace(headLines.length * 12 + 8);
      doc.text(headLines, margin, y);
      y += headLines.length * 12 + 2;
      // Body
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(70, 70, 70);
      const bodyLines = doc.splitTextToSize(pdfSafe(item.p), maxW);
      bodyLines.forEach((line) => {
        ensureSpace(12);
        doc.text(line, margin, y);
        y += 12;
      });
      y += 6;
    });
    y += 8;
  });

  // Footer on every page
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.text(`AI ROASTER Technical Manual  ·  Page ${i} of ${pageCount}`, margin, pageH - 20);
  }

  doc.save('AI-Roaster-Technical-Manual.pdf');
}

export default function TechnicalManual() {
  const [openId, setOpenId] = useState('overview');

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 pb-28">
      <div className="flex items-center justify-between gap-3 mb-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded bg-[#00ff00]/10 border border-[#00ff00]/40 flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-[#00ff00]" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-mono font-bold text-[#00ff00]">TECHNICAL MANUAL</h1>
            <p className="text-[#00ff00]/50 font-mono text-[10px]">AI ROASTER · Production & Intent-Fidelity Platform</p>
          </div>
        </div>
        <Link
          to="/StatusReport"
          className="flex items-center gap-1.5 px-3 py-2 bg-transparent border border-[#00ff00]/30 text-[#00ff00]/70 hover:text-[#00ff00] hover:border-[#00ff00]/50 font-mono text-xs rounded transition-all shrink-0"
        >
          <FileText className="w-3.5 h-3.5" /> TODAY'S REPORT
        </Link>
        <button onClick={exportPDF} className="flex items-center gap-1.5 px-3 py-2 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/30 transition-all shrink-0">
          <Download className="w-3.5 h-3.5" /> PDF
        </button>
      </div>

      <div className="mb-6 p-3 bg-black/40 border border-[#00ff00]/20 rounded font-mono text-[11px] text-[#00ff00]/60 leading-relaxed">
        A presentation-ready reference covering the platform architecture, the Declare → Analyze → Act pipeline, the spectral and phonetics engines, the AGTL learning system, and all backend functions.
      </div>

      <div className="space-y-2">
        {SECTIONS.map((s) => {
          const Icon = s.icon;
          const open = openId === s.id;
          return (
            <div key={s.id} className="bg-black/40 border border-[#00ff00]/20 rounded overflow-hidden">
              <button
                onClick={() => setOpenId(open ? null : s.id)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[#00ff00]/5 transition-colors"
              >
                <Icon className={`w-4 h-4 shrink-0 ${open ? 'text-[#00ff00]' : 'text-[#00ff00]/50'}`} />
                <span className={`font-mono text-sm flex-1 ${open ? 'text-[#00ff00]' : 'text-[#00ff00]/70'}`}>{s.title}</span>
                <ChevronDown className={`w-4 h-4 text-[#00ff00]/40 transition-transform ${open ? 'rotate-180' : ''}`} />
              </button>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-4 pt-1 space-y-3">
                      {s.body.map((item, i) => (
                        <div key={i}>
                          <div className="font-mono text-xs font-bold text-[#00ff00]/90 mb-0.5">▸ {item.h}</div>
                          <p className="font-mono text-[11px] text-[#00ff00]/55 leading-relaxed pl-4">{item.p}</p>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      <div className="mt-8 p-3 bg-[#00ff00]/5 border border-[#00ff00]/20 rounded font-mono text-[10px] text-[#00ff00]/40 text-center">
        AI ROASTER · Growth pAInz Standard · R'kZ Protocol · {new Date().getFullYear()}
      </div>
    </div>
  );
}