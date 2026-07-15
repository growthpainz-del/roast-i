import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { jsPDF } from 'jspdf';
import {
  BookOpen, ScanLine, Waves, Database, Cpu, GitBranch, Mic2,
  ListMusic, Radio, FlaskConical, Shield, Zap, ChevronDown, Terminal, Music, Download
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
    title: '5. SPECTRAL — Ground Truth Ingest',
    body: [
      { h: 'DSP-measured vs LLM-estimated', p: 'The Spectral Ingest page accepts real DSP measurements from a spectrogram trainer. Each element carries a declared frequency range, a measured peak Hz, a measured energy, and a within_lock boolean.' },
      { h: 'Spectral anchor', p: 'When real spectral data is ingested, SPECTRAL_ANCHOR_ACTIVE is forced true. This suppresses LLM-estimated frequency commentary — measured data always wins over guessed data.' },
      { h: 'Buried-vocal detection', p: 'An element within its lock range but with measured energy below 0.30 is flagged as buried in the mix — a production issue the LLM cannot detect from audio alone.' },
      { h: 'Frequency lock map', p: 'A root-level lock_map is derived from the declared style_spec. Standard ranges: sub-bass (20–80Hz), bass (80–250Hz), kick (60–100Hz), vocals (300–3400Hz), hi-hats (8–16kHz), air (12–20kHz), and more.' },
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
      { h: 'Catalyst interceptor', p: 'Banned words are blocked from remix prompts. The catalyst_status must read CLEARED before a prompt is finalized.' },
      { h: 'Cold-stop tracking', p: 'Tracks declaring a cold stop but detected with a fade are automatically logged as cold-stop failures for protocol review.' },
    ],
  },
];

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
    const titleLines = doc.splitTextToSize(s.title, maxW);
    doc.text(titleLines, margin, y);
    y += titleLines.length * 16 + 4;

    s.body.forEach((item) => {
      // Sub-heading
      ensureSpace(20);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(40, 40, 40);
      doc.text(`> ${item.h}`, margin, y);
      y += 14;
      // Body
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(70, 70, 70);
      const bodyLines = doc.splitTextToSize(item.p, maxW);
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