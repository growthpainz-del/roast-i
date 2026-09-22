import React from 'react';
import { BookOpen, Download, Radio, Volume2, AlertTriangle } from 'lucide-react';
import { exportReportPDF } from '@/lib/reportPdf';

// Today's dated snapshot — 2026-09-22. Separate from the Technical Manual on
// purpose: this is a point-in-time report of where the pipeline stands, while
// the manual carries the permanent architecture documentation.
const REPORT = {
  title: 'AI ROASTER — Status Report',
  subtitle: 'State of the system · 2026-09-22 · Intent → TikTok Roast · Growth pAInz Standard',
  footerLabel: 'AI ROASTER Status Report · 2026-09-22',
  filename: 'AI-Roaster-Status-Report-2026-09-22.pdf',
  sections: [
    {
      title: 'Pipeline State — Intent → TikTok Roast',
      icon: Radio,
      body: [
        { h: 'The chain today', p: 'DECLARE → AUDIO LOAD → VOCAL DAWgI → ROAST → ACT → SHARE → LIVE → LEARN is live end to end. Every stage writes append-only state, so any render can be diffed against the intent that produced it.' },
        { h: 'DECLARE', p: 'Two entry modes: the full Wizard (13-step declaration, cross-device draft persistence, auto-incrementing version labels on lock) and The Wash (fast intent restatement on an existing track). Prior-intent recovery uses fuzzy title matching, a dated/versioned pick-list, explicit confirmation to load, and a Declare Fresh Intent escape. DeclaredIntent is append-only; arch_id carries architecture lineage across renames and remixes.' },
        { h: 'AUDIO LOAD', p: 'Local file upload is the standing strategy — Suno share-page resolution is dead by policy (Cloudflare-walled pages, 403-restricted unsigned audio CDN). Upload guards carry a generous safety margin for device RAM variance. BPM is resolved per-render with the Essentia + kick cross-check (declared-deviation flag on low-confidence drift). A browser pre-scan proposes registry-matched candidate elements for artist confirmation — never auto-written into the lock map.' },
        { h: 'VOCAL DAWgI', p: 'Artist-pinned delivery anchors (never AI-generated), stable line_ids that survive text edits and inserts, timed-lyrics imports (.lrc/.srt), section pins, insert-at-playhead, integrity refusal + repair, and the anchored-only section-preserving Refresh Order. The PSDS timing audit tags every line with its onset source (authored > anchored > spectral > interpolated > predicted). Roasting without anchoring is allowed but the artist is explicitly notified first.' },
        { h: 'ROAST', p: 'roasterAnalysis scores the render against the locked intent with DSP-measured spectral data as ground truth (SPECTRAL_ANCHOR_ACTIVE). Collisions are clustered and evidence-gated; sanctioned collisions (artist rulings with provenance) are exempted; catalyst text is captured verbatim; the P6 output gate neutralizes unevidenced corrective phrases. Output: v2 Analysis schema with delta score, timing audit, DAWgI SRT, and the preserve-first ETP remix prompt pair. Every roast archives its full JSON to Drive with the link written back to the record.' },
        { h: 'SHARE', p: 'createShareLink mints a per-record share token; getSharedRoast serves the public /roast/:id view token-gated for anonymous readers. Funnel instrumentation: roast_requested (every roast entry, including external API calls), roast_completed, shared_roast_viewed.' },
        { h: 'LIVE', p: 'Public /LiveSubmit page, no login: TikTok viewers submit by handle (the handle is their submission ID across streams). The submitter\'s browser runs the same DSP pre-scan the trainer uses — auto_sample_results are measured, never invented. frenzySubmission stores and manages the queue; the Frenzy agent (ElevenLabs live conversation) works the queue via secret-authenticated tools: list_queue, update_intent, clear / mark_roasting / skip, set_result. All external tools authenticate against the shared secret via the static X-Roast-Secret header — Bearer is rejected. WhatsApp remains the out-of-app submission channel.' },
        { h: 'LEARN', p: 'AGTL gap detection logs every scoring miss, engineers a Suno test prompt, validates CLOSED / PARTIAL / PERSISTS (max 3 attempts before Suno-ceiling classification), and confirmed fixes ratify into protocol versions and the cause-effect library. The Master Phonetic Library grows toward its 700-entry target (PhoneticCoverage dashboard); clearance_status is the only freshness signal for phonetic audits. Weekly automations summarize analysis activity and cross-validate phonetics.' },
      ],
    },
    {
      title: 'Shipped & Verified Today (2026-09-22)',
      icon: Volume2,
      body: [
        { h: 'Streaming WAV decode', p: 'Large uncompressed WAV uploads no longer OOM the tab: the decode path now reads PCM WAVs chunk-by-chunk and resamples on the fly to the 22050 Hz scan rate, so the full-resolution buffer never exists in RAM. Every URL decode (roast scan, Vocal DAWgI, Co-Listen) gets it transparently; compressed formats keep the old path and the 25MB guard (WAVs are exempt up to a 400MB sanity ceiling). Verified live: a 30s stereo WAV loaded through the app\'s Library path decoded in 2 chunks to an exact 30.0s mono buffer, with the spectral scan and delivery graph rendering on it.' },
        { h: 'DAWgI tap/undo serialization', p: 'The write-path click-through flagged as not-yet-live-verified is now closed: with real audio loaded, a rapid tap-then-undo (both writes in flight) left the database at zero anchors with a clean set-then-remove audit trail — the undo landed after the tap, proving the serialized write queue holds under the exact race it was built for.' },
        { h: 'Spec-Sight Lab — SpecNo built in', p: 'The external SpecNo round-trip now has a native counterpart: a new Spec-Sight Lab page (SPECSIGHT tab) runs a full-rate scan — the whole spectrum, not the 11 kHz-capped band path — with real peak separation, so overlapping elements get their own distinct measured peaks instead of reporting the same shared one. Verified live: two overlapping low elements split correctly (80 Hz kept by kick, bass_glide separated to its distinct 140 Hz) and a 14 kHz air tone measured exactly. Results copy out as ready-to-ingest SpecNo JSON; the roast pipeline keeps its cross-app path until native parity is confirmed on real tracks.' },
        { h: 'What happened (Frenzy voice)', p: 'The custom-voice speech function (frenzySpeak) had been lost in an earlier revert — the app had silently fallen back to a generic speech voice. The function was rebuilt and Frenzy\'s voice layer re-pointed at it.' },
        { h: 'Function-level verification', p: 'Two direct tests returned 200 with real MP3 audio from the custom ElevenLabs voice: cold start ~47s, warm call ~4s — fast enough for live commentary. Both secrets (ELEVENLABS_API_KEY, FRENZY_VOICE_ID) confirmed valid.' },
        { h: 'Live room verification', p: 'End-to-end in a real Co-Listen room as host: an AI commentary comment landed in the feed, Frenzy went ON AIR speaking in her custom voice, finished the line, the room went quiet, and the console was clean. Test session and comments were cleaned up afterward.' },
        { h: 'Security posture', p: 'The ElevenLabs key and the voice ID never reach the browser — frenzySpeak proxies the TTS call server-side and returns generated audio only.' },
      ],
    },
    {
      title: 'Open Items',
      icon: AlertTriangle,
      body: [
        { h: 'Voice layer', p: 'Mute/unmute toggle responsiveness on the live stream still needs a manual on-device check.' },
        { h: 'Known issues carried forward', p: 'Timestamped commentary links failing to resume playback after seek; WAV-upload roasts occasionally falling back to LLM-only spectral data; Home page intent-load race causing occasional "Start a new roast" fallbacks; lock_map_provenance_check reading expected_fingerprint: null on records whose provenance stamp was dropped; Google Drive storage quota full (blocks new spreadsheet sync).' },
        { h: 'Next up', p: 'The insert-at-playhead gesture is the one DAWgI write-path click-through still pending a live verification, and the streaming decode deserves an on-device check at real upload sizes.' },
      ],
    },
  ],
};

export function exportTodaysReportPDF() {
  return exportReportPDF(REPORT);
}

export default function StatusReport() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-8 pb-28">
      <div className="flex items-center justify-between gap-3 mb-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded bg-[#00ff00]/10 border border-[#00ff00]/40 flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-[#00ff00]" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-mono font-bold text-[#00ff00]">STATUS REPORT</h1>
            <p className="text-[#00ff00]/50 font-mono text-[10px]">2026-09-22 · INTENT → TIKTOK ROAST · SNAPSHOT</p>
          </div>
        </div>
        <button
          onClick={exportTodaysReportPDF}
          className="flex items-center gap-1.5 px-3 py-2 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/30 transition-all shrink-0"
        >
          <Download className="w-3.5 h-3.5" /> PDF
        </button>
      </div>

      <div className="mb-6 p-3 bg-black/40 border border-[#00ff00]/20 rounded font-mono text-[11px] text-[#00ff00]/60 leading-relaxed">
        Today's dated snapshot of the full pipeline — from intent declaration all the way to live TikTok
        roasts. Separate from the Technical Manual by design: the manual carries the permanent
        architecture; this report carries where the system stands on this date.
      </div>

      <div className="space-y-4">
        {REPORT.sections.map((s, si) => {
          const Icon = s.icon;
          return (
            <div key={si} className="bg-black/40 border border-[#00ff00]/20 rounded p-4">
              <div className="flex items-center gap-2 mb-3">
                <Icon className="w-4 h-4 text-[#00ff00]" />
                <h2 className="font-mono text-sm font-bold text-[#00ff00]">{s.title}</h2>
              </div>
              <div className="space-y-3">
                {s.body.map((item, i) => (
                  <div key={i}>
                    <div className="font-mono text-xs font-bold text-[#00ff00]/90 mb-0.5">▸ {item.h}</div>
                    <p className="font-mono text-[11px] text-[#00ff00]/55 leading-relaxed pl-4">{item.p}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-8 p-3 bg-[#00ff00]/5 border border-[#00ff00]/20 rounded font-mono text-[10px] text-[#00ff00]/40 text-center">
        AI ROASTER · Growth pAInz Standard · Status Report 2026-09-22
      </div>
    </div>
  );
}