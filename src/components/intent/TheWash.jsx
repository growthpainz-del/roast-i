import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Waves, X, AlertTriangle, ChevronRight } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import IntentReviewScreen from './IntentReviewScreen';

const WASH_STORAGE_KEY = 'washDraftState';

function saveDraft(state) {
  try { localStorage.setItem(WASH_STORAGE_KEY, JSON.stringify(state)); } catch {}
}

function loadDraft() {
  try {
    const raw = localStorage.getItem(WASH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export default function TheWash({ onComplete, onCancel }) {
  const draft = loadDraft();
  const [styleSpec, setStyleSpec] = useState(draft?.styleSpec || '');
  const [lyrics, setLyrics] = useState(draft?.lyrics || '');
  const [isScanning, setIsScanning] = useState(false);
  const [washResult, setWashResult] = useState(draft?.washResult || null);
  const [proposedIntent, setProposedIntent] = useState(draft?.proposedIntent || null);
  const [warnings, setWarnings] = useState([]);
  const [error, setError] = useState(null);

  const persist = (patch) => {
    const next = { styleSpec, lyrics, washResult, proposedIntent, ...patch };
    saveDraft(next);
  };

  const handleStyleSpec = (v) => { setStyleSpec(v); persist({ styleSpec: v }); };
  const handleLyrics = (v) => { setLyrics(v); persist({ lyrics: v }); };

  const handleRunWash = async () => {
    if (!styleSpec.trim()) return;
    setIsScanning(true);
    setError(null);
    setWashResult(null);
    setProposedIntent(null);

    const schema = {
      type: 'object',
      properties: {
        detected_characteristics: {
          type: 'object',
          properties: {
            bpm: { type: 'number' },
            energy_type: { type: 'string' },
            danceability: { type: 'string' },
            valence: { type: 'string' },
            instrumentation_summary: { type: 'string' },
            vocal_delivery: { type: 'string' },
            inferred_feel: { type: 'string' },
          },
        },
        mud_flags: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              flag: { type: 'string' },
              detail: { type: 'string' },
              severity: { type: 'string', enum: ['P1', 'P2', 'P3'] },
            },
          },
        },
        recommended_intent: {
          type: 'object',
          properties: {
            track_name: { type: 'string' },
            genre: { type: 'string' },
            subgenre: { type: 'string' },
            bpm: { type: 'number' },
            feel: { type: 'string' },
            emotional_target: { type: 'string' },
            emotional_stage: { type: 'number' },
            energy_type: { type: 'string' },
            vocal_style: { type: 'string' },
            phonetic_system: { type: 'boolean' },
            arrangement_intent: { type: 'string' },
            ending_type: { type: 'string' },
            deviation_is_intentional: { type: 'boolean' },
            style_spec: { type: 'string' },
          },
        },
        wash_verdict: { type: 'string' },
      },
      required: ['detected_characteristics', 'mud_flags', 'recommended_intent', 'wash_verdict'],
    };

    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are running a COLD READ — THE WASH. You have ZERO prior knowledge of what this track is supposed to be. Analyze ONLY what is in front of you.

Style Spec:
${styleSpec}

${lyrics ? `Lyrics:\n${lyrics}\n` : ''}

Rules:
1. Detect BPM, energy, feel, genre, danceability, valence, instrumentation, vocal delivery — inferred purely from the text above. No assumptions.
2. Surface ALL mud flags: conflicting genre signals, energy fighting itself, phonetic inconsistency, ending mismatch with song's own trajectory.
3. Propose a full declared_intent object filling all schema fields.
4. Write a wash_verdict: one paragraph summarizing what this song ACTUALLY IS independent of any assumption.
5. If lyrics contain apostrophe contractions or unusual spellings, flag phonetic_system = true in recommended_intent.
6. Detect ending style from the style spec alone and propose ending_type.

Be surgical. R'kZ voice. No academic language.`,
        response_json_schema: schema,
      });

      const recommended = {
        ...result.recommended_intent,
        style_spec: result.recommended_intent.style_spec || styleSpec,
        _lyrics: lyrics || '',
        _washDelta: result.mud_flags?.length > 0
          ? result.mud_flags.map(f => `[${f.severity}] ${f.flag}: ${f.detail}`).join(' | ')
          : null,
      };

      // Build contradiction warnings from mud flags
      const warns = (result.mud_flags || [])
        .filter(f => f.severity === 'P1' || f.severity === 'P2')
        .map(f => `[${f.severity}] ${f.flag} — ${f.detail}`);

      setWashResult(result);
      setProposedIntent(recommended);
      setWarnings(warns);
      persist({ washResult: result, proposedIntent: recommended });
    } catch (err) {
      setError(err.message || 'Wash scan failed.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleConfirm = (finalIntent) => {
    localStorage.removeItem(WASH_STORAGE_KEY);
    onComplete(finalIntent);
  };

  const handleBack = () => {
    setProposedIntent(null);
    setWashResult(null);
    setWarnings([]);
  };

  const fieldClass = "w-full bg-black border border-cyan-400/30 rounded px-3 py-2 text-[#00ff00] font-mono text-xs focus:border-cyan-400/60 focus:outline-none transition-colors placeholder-[#00ff00]/20 resize-none";

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="border border-cyan-400/30 rounded-lg bg-black/90 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-cyan-400/20 bg-cyan-400/5">
        <div className="flex items-center gap-2">
          <Waves className="w-4 h-4 text-cyan-400" />
          <span className="font-mono text-xs text-cyan-400 font-bold tracking-widest">▸ THE WASH — BLIND SCAN MODE</span>
        </div>
        <button onClick={() => { localStorage.removeItem(WASH_STORAGE_KEY); onCancel(); }} className="text-cyan-400/40 hover:text-cyan-400">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-4">
        <AnimatePresence mode="wait">
          {!proposedIntent ? (
            <motion.div key="input" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
              <p className="font-mono text-[10px] text-cyan-400/50 leading-relaxed">
                Cold read only — no target bias. Paste style spec + lyrics. The system reads what's there, not what you intended.
              </p>

              <div>
                <label className="font-mono text-[10px] text-cyan-400/60 uppercase tracking-widest mb-1 block">
                  Suno Style Spec *
                </label>
                <textarea
                  value={styleSpec}
                  onChange={e => handleStyleSpec(e.target.value)}
                  placeholder="Paste your complete Suno style prompt here..."
                  rows={5}
                  className={fieldClass}
                  autoFocus
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="off"
                />
              </div>

              <div>
                <label className="font-mono text-[10px] text-cyan-400/60 uppercase tracking-widest mb-1 block">
                  Lyrics — exact text, no normalization
                </label>
                <textarea
                  value={lyrics}
                  onChange={e => handleLyrics(e.target.value)}
                  placeholder="Paste your lyrics here. Apostrophes, unconventional spellings, and performance notation preserved exactly."
                  rows={6}
                  className={fieldClass}
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="off"
                />
                <p className="font-mono text-[9px] text-cyan-400/30 mt-1">
                  ↳ Exact text preserved. No autocorrect. No normalization.
                </p>
              </div>

              {error && (
                <p className="font-mono text-[10px] text-red-400 border border-red-400/30 rounded px-3 py-2 bg-red-400/5">
                  ⚠ {error}
                </p>
              )}

              <button
                onClick={handleRunWash}
                disabled={isScanning || !styleSpec.trim()}
                className="w-full py-3 bg-cyan-400/10 border border-cyan-400/60 text-cyan-400 font-mono text-xs font-bold tracking-widest uppercase rounded hover:bg-cyan-400/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
              >
                {isScanning ? (
                  <>
                    <span className="animate-pulse">WASHING</span>
                    <span className="animate-spin">◌</span>
                  </>
                ) : (
                  <>▸ RUN THE WASH <ChevronRight className="w-3 h-3" /></>
                )}
              </button>

              {/* Wash verdict preview */}
              {washResult && !proposedIntent && (
                <div className="border border-cyan-400/20 rounded p-3 space-y-2">
                  <span className="font-mono text-[9px] text-cyan-400/50 uppercase tracking-widest">▸ Wash Verdict</span>
                  <p className="font-mono text-[11px] text-[#00ff00]/70 leading-relaxed">{washResult.wash_verdict}</p>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div key="review" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {/* Wash verdict */}
              {washResult?.wash_verdict && (
                <div className="mb-4 border border-cyan-400/20 rounded p-3 space-y-1">
                  <span className="font-mono text-[9px] text-cyan-400/60 uppercase tracking-widest">▸ WASH VERDICT</span>
                  <p className="font-mono text-[11px] text-[#00ff00]/70 leading-relaxed">{washResult.wash_verdict}</p>
                </div>
              )}

              <IntentReviewScreen
                intent={proposedIntent}
                warnings={warnings}
                mode="wash"
                onBack={handleBack}
                onConfirm={handleConfirm}
                onSwitchToWizard={() => { handleBack(); onCancel(); }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}