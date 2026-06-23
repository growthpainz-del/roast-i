import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ChevronLeft, X, Upload, RotateCcw } from 'lucide-react';
import IntentReviewScreen from '../intent/IntentReviewScreen';
import { getFrequencyLockMap } from '@/utils/freqLockMap';

const GENRE_OPTIONS = [
  'trap soul', 'folk lament', 'folktronica', 'hip hop', 'afro trap',
  'rage phonk', 'r&b', 'neo soul', 'edm trap', 'other'
];

const FEEL_MAP = {
  'drags and breathes (half-time)': 'half-time',
  'hits on the grid (straight)': 'straight',
  'loose swing feel': 'swing',
  'fluid / no fixed grid (rubato)': 'rubato',
};

const ENERGY_MAP = {
  'low / melancholic': 'melancholic',
  'mid / restless': 'tension-based',
  'high / kinetic': 'kinetic',
  'ethereal / ambient': 'ambient',
};

const ENDING_MAP = {
  'hard stop — cuts dead': 'cold_stop',
  'fades out slowly': 'soft_dissolve',
  'bridge then fade': 'bridge_fade',
};

const FADE_WORDS = ['fade', 'dissolve', 'lingering', 'echoes', 'drifting', 'ocean', 'trail', 'wash out'];

const STEPS = [
  { id: 'track_name', question: "What's this song called?", type: 'text', placeholder: 'e.g. Still Here' },
  { id: 'genre', question: "Pick the closest genre family", type: 'choice', options: GENRE_OPTIONS },
  { id: 'feel', question: "Does it drag and breathe, or hit on the grid?", type: 'choice', options: Object.keys(FEEL_MAP) },
  { id: 'energy_type', question: "Where's the energy sitting?", type: 'choice', options: Object.keys(ENERGY_MAP) },
  { id: 'emotional_target', question: "What's the one feeling this needs to land?", type: 'text', placeholder: 'e.g. quiet grief, survivor stillness, desperate hope' },
  { id: 'emotional_stage', question: "Is this happening in the moment, or looking back at it?", type: 'choice', options: ['in the moment — still inside it (Stage 1)', 'looking back — aftermath memory (Stage 2)'] },
  { id: 'vocal_style', question: "How should the vocal feel?", type: 'text', placeholder: 'e.g. breathy melodic trap, raw and unpolished, silk over gravel' },
  { id: 'ending_type', question: "Does this song end hard, or dissolve?", type: 'choice', options: Object.keys(ENDING_MAP) },
  { id: 'phonetic_system', question: 'Are your spelled-out lyrics (like "th\'Oh", "lafft\'er") intentional performance notation — not typos?', type: 'yesno' },
  { id: 'style_spec', question: "Paste your full Suno style prompt", type: 'textarea', placeholder: 'Paste your complete Suno style spec here...' },
  { id: 'lyrics', question: "Paste your lyrics — exact text preserved, no normalization", type: 'textarea', placeholder: 'Paste lyrics here. Apostrophes, unusual spellings, and performance notation kept exactly as entered.' },
  { id: 'bpm', question: "What's the BPM? (optional — power the syllable math engine)", type: 'text', placeholder: 'e.g. 143', optional: true },
  { id: 'subgenre', question: "Subgenre? (optional)", type: 'text', placeholder: 'e.g. phonk soul, folktronica hybrid', optional: true },
  { id: 'arrangement_intent', question: "Arrangement intent? (optional)", type: 'text', placeholder: 'e.g. builds into controlled chaos, drops tension suddenly', optional: true },
];

function buildIntent(answers) {
  const feelRaw = answers.feel || '';
  const endingRaw = answers.ending_type || '';
  const energyRaw = answers.energy_type || '';

  return {
    track_name: answers.track_name || '',
    genre: answers.genre || '',
    subgenre: answers.subgenre || '',
    bpm: answers.bpm ? Number(answers.bpm) : '',
    feel: FEEL_MAP[feelRaw] || feelRaw,
    energy_type: ENERGY_MAP[energyRaw] || energyRaw,
    emotional_target: answers.emotional_target || '',
    emotional_stage: answers.emotional_stage?.startsWith('in the moment') ? 1 : 2,
    vocal_style: answers.vocal_style || '',
    ending_type: ENDING_MAP[endingRaw] || endingRaw,
    phonetic_system: answers.phonetic_system === true,
    spectral_anchor: false,
    phonetic_protect: answers.phonetic_system === true,
    deviation_is_intentional: answers.phonetic_system === true,
    anti_dynamics_bias_override: false,
    arrangement_intent: answers.arrangement_intent || '',
    style_spec: answers.style_spec || '',
    _lyrics: answers.lyrics || '',
    frequency_lock_map: getFrequencyLockMap(answers.track_name),
    session_mode: answers.session_mode || 'fidelity_check',
    schema_version: 'v2',
  };
}

function detectContradictions(answers) {
  const warnings = [];
  const endingRaw = answers.ending_type || '';
  const endingMapped = ENDING_MAP[endingRaw] || endingRaw;
  const styleSpec = (answers.style_spec || '').toLowerCase();
  const energyRaw = answers.energy_type || '';
  const stage = answers.emotional_stage || '';

  if (endingMapped === 'cold_stop') {
    const found = FADE_WORDS.filter(w => styleSpec.includes(w));
    if (found.length > 0) {
      warnings.push(`Your style spec contains "${found[0]}" — but you've declared a cold stop ending. Pick one or the Roaster will flag delta_mismatch.`);
    }
  }

  if (stage.startsWith('in the moment') && energyRaw === 'low / melancholic') {
    warnings.push(`Stage 1 (in-the-moment) usually pairs with kinetic or restless energy. Melancholic + Stage 1 caused the Still Here mismatch. Confirm this is intentional, or switch to Stage 2 (aftermath).`);
  }

  const genreRaw = (answers.genre || '').toLowerCase();
  const classicalWords = ['classical guitar', 'bass clarinet', 'organ', 'cello', 'violin', 'orchestral'];
  const electronicWords = ['808', 'synth', 'trap', 'edm', 'bass drop', 'rave', 'glitch'];
  const hasClassical = classicalWords.some(w => styleSpec.includes(w));
  const hasElectronic = electronicWords.some(w => styleSpec.includes(w));
  const isElectronicGenre = ['trap', 'edm', 'phonk', 'afro trap'].some(g => genreRaw.includes(g));
  const isFolkGenre = ['folk', 'lament', 'acoustic'].some(g => genreRaw.includes(g));

  if (isElectronicGenre && hasClassical && !hasElectronic) {
    warnings.push(`Your genre is "${answers.genre}" but your style spec lists acoustic/classical instruments. Which one is current?`);
  }
  if (isFolkGenre && hasElectronic) {
    warnings.push(`Your genre is "${answers.genre}" but your style spec references electronic production elements. Confirm the instrumentation is intentional.`);
  }

  return warnings;
}

const STORAGE_KEY = 'intentWizardState';
const LAST_INTENT_KEY = 'intentWizardLastIntent';

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function loadLastIntent() {
  try {
    const raw = localStorage.getItem(LAST_INTENT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveLastIntent(intent) {
  try {
    localStorage.setItem(LAST_INTENT_KEY, JSON.stringify(intent));
  } catch {}
}

function saveDraft(step, answers, textValue, showOutput, sessionMode) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ step, answers, textValue, showOutput, sessionMode }));
  } catch {}
}

export default function IntentWizard({ onComplete, onCancel }) {
  const saved = loadSaved();

  // Guard: clamp saved step to valid range and reset if sessionMode is null
  const savedStep = (saved?.sessionMode != null)
    ? Math.min(saved?.step ?? 0, STEPS.length - 1)
    : 0;

  const [step, setStep] = useState(savedStep);
  const [answers, setAnswers] = useState(saved?.answers ?? {});
  const [textValue, setTextValue] = useState(saved?.textValue ?? '');
  const [showOutput, setShowOutput] = useState(saved?.showOutput ?? false);
  const [sessionMode, setSessionMode] = useState(saved?.sessionMode ?? null);
  const [showJsonImport, setShowJsonImport] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [jsonError, setJsonError] = useState('');
  const lastIntent = loadLastIntent();

  // Persist every meaningful state change to localStorage immediately
  useEffect(() => {
    saveDraft(step, answers, textValue, showOutput, sessionMode);
  }, [step, answers, textValue, showOutput, sessionMode]);

  // Also save textValue on every keystroke (not just step transitions) so mid-answer text survives nav
  const handleTextChange = (val) => {
    setTextValue(val);
  };

  const stepsForMode = STEPS.map(s => {
    if (s.id === 'track_name' && sessionMode === 'new_direction') {
      return {
        ...s,
        question: "Give this version a variant label",
        placeholder: 'e.g. Still Here (Front Porch), Still Here v2-Folk',
      };
    }
    return s;
  });

  // Safety clamp — stale localStorage step should never exceed current steps array length
  const safeStep = Math.min(step, stepsForMode.length - 1);
  const current = stepsForMode[safeStep] ?? stepsForMode[0];
  const isLast = safeStep === stepsForMode.length - 1;

  const handleSelect = (value) => {
    const newAnswers = { ...answers, [current.id]: value };
    setAnswers(newAnswers);
    if (step < stepsForMode.length - 1) {
      setTimeout(() => { setStep(s => s + 1); setTextValue(''); }, 200);
    } else {
      setShowOutput(true);
    }
  };

  const handleTextNext = () => {
    if (!textValue.trim() && !current.optional && current.id !== 'style_spec' && current.id !== 'lyrics') return;
    const newAnswers = { ...answers, [current.id]: textValue };
    setAnswers(newAnswers);
    if (step < stepsForMode.length - 1) {
      setStep(s => s + 1);
      setTextValue('');
    } else {
      setShowOutput(true);
    }
  };

  const handleSkip = () => {
    setStep(s => s + 1);
    setTextValue('');
  };

  const handleBack = () => {
    if (safeStep > 0) {
      const prevStep = safeStep - 1;
      setStep(prevStep);
      setTextValue(answers[stepsForMode[prevStep]?.id] || '');
    } else {
      setSessionMode(null);
    }
  };

  const finalIntent = buildIntent({ ...answers, session_mode: sessionMode });
  const warnings = showOutput ? detectContradictions(answers) : [];

  const handleConfirm = (lockedIntent) => {
    localStorage.removeItem(STORAGE_KEY);
    saveLastIntent(lockedIntent);
    onComplete(lockedIntent);
  };

  const handleJsonImport = () => {
    setJsonError('');
    try {
      const parsed = JSON.parse(jsonInput);
      if (typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Must be a JSON object');

      const newAnswers = { ...answers };
      if (parsed.track_name) newAnswers.track_name = parsed.track_name;
      if (parsed.genre) newAnswers.genre = parsed.genre;
      if (parsed.subgenre) newAnswers.subgenre = parsed.subgenre;
      if (parsed.bpm) newAnswers.bpm = String(parsed.bpm);
      if (parsed.feel) {
        const feelKey = Object.entries(FEEL_MAP).find(([, v]) => v === parsed.feel)?.[0];
        newAnswers.feel = feelKey || parsed.feel;
      }
      if (parsed.energy_type) {
        const energyKey = Object.entries(ENERGY_MAP).find(([, v]) => v === parsed.energy_type)?.[0];
        newAnswers.energy_type = energyKey || parsed.energy_type;
      }
      if (parsed.emotional_target) newAnswers.emotional_target = parsed.emotional_target;
      if (parsed.emotional_stage) {
        newAnswers.emotional_stage = parsed.emotional_stage === 1
          ? 'in the moment — still inside it (Stage 1)'
          : 'looking back — aftermath memory (Stage 2)';
      }
      if (parsed.vocal_style) newAnswers.vocal_style = parsed.vocal_style;
      if (parsed.ending_type) {
        const endingKey = Object.entries(ENDING_MAP).find(([, v]) => v === parsed.ending_type)?.[0];
        newAnswers.ending_type = endingKey || parsed.ending_type;
      }
      if (parsed.phonetic_system !== undefined) newAnswers.phonetic_system = parsed.phonetic_system;
      if (parsed.style_spec) newAnswers.style_spec = parsed.style_spec;
      if (parsed._lyrics || parsed.lyrics) newAnswers.lyrics = parsed._lyrics || parsed.lyrics;
      if (parsed.arrangement_intent) newAnswers.arrangement_intent = parsed.arrangement_intent;

      setAnswers(newAnswers);
      setSessionMode('fidelity_check');
      setShowJsonImport(false);
      setJsonInput('');
      setShowOutput(true);
    } catch (e) {
      setJsonError('Invalid JSON: ' + e.message);
    }
  };

  const fieldClass = "w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-[#00ff00] font-mono text-sm focus:border-[#00ff00] focus:outline-none transition-colors placeholder-[#00ff00]/20";

  // STEP ZERO — session mode gate
  if (!sessionMode) {
    return (
      <>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="border border-[#00ff00]/40 rounded-lg bg-black/90 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-[#00ff00]/20 bg-[#00ff00]/5">
            <span className="font-mono text-xs text-[#00ff00] font-bold tracking-widest">▸ INTENT WIZARD — SESSION TYPE</span>
            <button onClick={() => { localStorage.removeItem(STORAGE_KEY); onCancel(); }} className="text-[#00ff00]/40 hover:text-[#00ff00]">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-6 space-y-5">
            <p className="font-mono text-sm text-[#00ff00] leading-relaxed">What are you doing with this render?</p>
            <div className="grid gap-3">
              <button
                type="button"
                onClick={() => setSessionMode('fidelity_check')}
                className="text-left px-4 py-4 rounded border border-[#00ff00]/20 text-[#00ff00]/70 font-mono text-xs hover:border-[#00ff00]/50 hover:text-[#00ff00]/90 hover:bg-[#00ff00]/5 transition-all space-y-1"
              >
                <div className="font-bold tracking-widest text-[#00ff00]">FIDELITY CHECK</div>
                <div className="text-[#00ff00]/40 text-[10px] leading-relaxed">
                  Did the AI deliver what I already declared? Compare this render against my existing locked intent and flag anything that drifts.
                </div>
              </button>
              <button
                type="button"
                onClick={() => setSessionMode('new_direction')}
                className="text-left px-4 py-4 rounded border border-cyan-500/20 text-cyan-400/70 font-mono text-xs hover:border-cyan-500/50 hover:text-cyan-400/90 hover:bg-cyan-500/5 transition-all space-y-1"
              >
                <div className="font-bold tracking-widest text-cyan-400">NEW DIRECTION</div>
                <div className="text-cyan-400/40 text-[10px] leading-relaxed">
                  I'm exploring a different approach for this song. Don't compare against the old declared intent — build a fresh lineage for this variant.
                </div>
              </button>
            </div>
            <p className="font-mono text-[9px] text-[#00ff00]/20 leading-relaxed">
              Fidelity check = same declared intent, new render. New direction = variant label, clean declared intent, no collision with prior scans.
            </p>
            <div className="border-t border-[#00ff00]/10 pt-4 space-y-2">
              {lastIntent && (
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem(STORAGE_KEY);
                    onComplete(lastIntent);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 border border-[#00ff00]/30 rounded text-[#00ff00]/60 font-mono text-[10px] hover:border-[#00ff00]/60 hover:text-[#00ff00] hover:bg-[#00ff00]/5 transition-all"
                >
                  <RotateCcw className="w-3 h-3" />
                  LOAD LAST INTENT — {lastIntent.track_name || 'unnamed'}
                </button>
              )}
              <button
                type="button"
                onClick={() => { setShowJsonImport(true); setJsonError(''); setJsonInput(''); }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 border border-[#00ff00]/20 rounded text-[#00ff00]/40 font-mono text-[10px] hover:border-[#00ff00]/40 hover:text-[#00ff00]/70 hover:bg-[#00ff00]/5 transition-all"
              >
                <Upload className="w-3 h-3" />
                IMPORT EXISTING INTENT JSON (FIDELITY CHECK)
              </button>
            </div>
          </div>
        </motion.div>

        {showJsonImport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-lg bg-black border border-[#00ff00]/40 rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-[#00ff00] font-bold tracking-widest">▸ IMPORT INTENT JSON — FIDELITY CHECK</span>
                <button type="button" onClick={() => { setShowJsonImport(false); setJsonError(''); setJsonInput(''); }}>
                  <X className="w-4 h-4 text-[#00ff00]/50 hover:text-[#00ff00]" />
                </button>
              </div>
              <p className="font-mono text-[10px] text-[#00ff00]/40">Paste your previously declared intent JSON. Fields will be loaded and sent straight to review — no step-through required.</p>
              <textarea
                value={jsonInput}
                onChange={e => { setJsonInput(e.target.value); setJsonError(''); }}
                rows={10}
                placeholder={'{\n  "track_name": "Vanilla in the Wind",\n  "genre": "folk soul",\n  "bpm": 115\n}'}
                className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-[#00ff00] font-mono text-xs focus:border-[#00ff00] focus:outline-none resize-none placeholder-[#00ff00]/20"
              />
              {jsonError && <p className="font-mono text-[10px] text-red-400">{jsonError}</p>}
              <button
                type="button"
                onClick={handleJsonImport}
                className="w-full py-2 bg-[#00ff00]/20 border border-[#00ff00]/60 text-[#00ff00] font-mono text-xs font-bold tracking-widest uppercase rounded hover:bg-[#00ff00]/30 transition-all"
              >
                ▸ LOAD + GO TO REVIEW
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (showOutput) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border border-[#00ff00]/40 rounded-lg bg-black/90 p-5">
        <IntentReviewScreen
          intent={finalIntent}
          warnings={warnings}
          mode="wizard"
          onBack={() => { setShowOutput(false); setStep(STEPS.length - 1); }}
          onConfirm={handleConfirm}
        />
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="border border-[#00ff00]/40 rounded-lg bg-black/90 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-[#00ff00]/20 bg-[#00ff00]/5">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-[#00ff00] font-bold tracking-widest">▸ INTENT WIZARD</span>
          {sessionMode === 'new_direction' && (
            <span className="font-mono text-[9px] px-2 py-0.5 rounded border border-cyan-500/40 text-cyan-400">NEW DIRECTION</span>
          )}
          {sessionMode === 'fidelity_check' && (
            <span className="font-mono text-[9px] px-2 py-0.5 rounded border border-[#00ff00]/30 text-[#00ff00]/50">FIDELITY CHECK</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] text-[#00ff00]/40">{safeStep + 1} / {stepsForMode.length}</span>
          <button onClick={() => { localStorage.removeItem(STORAGE_KEY); onCancel(); }} className="text-[#00ff00]/40 hover:text-[#00ff00]">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-0.5 bg-[#00ff00]/10">
        <div
          className="h-full bg-[#00ff00]/60 transition-all duration-500"
          style={{ width: `${((safeStep + 1) / stepsForMode.length) * 100}%` }}
        />
      </div>

      <div className="p-6 space-y-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={safeStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.15 }}
            className="space-y-4"
          >
            <div className="space-y-1">
              <p className="font-mono text-sm text-[#00ff00] leading-relaxed">{current.question}</p>
              {current.optional && (
                <p className="font-mono text-[9px] text-[#00ff00]/30">optional — press skip to continue</p>
              )}
            </div>

            {current.type === 'choice' && (
              <div className="grid gap-2">
                {current.options.map(opt => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelect(opt)}
                    className={`text-left px-4 py-3 rounded border font-mono text-xs transition-all ${
                      answers[current.id] === opt
                        ? 'bg-[#00ff00]/20 border-[#00ff00]/60 text-[#00ff00]'
                        : 'bg-transparent border-[#00ff00]/20 text-[#00ff00]/60 hover:border-[#00ff00]/50 hover:text-[#00ff00]/90'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}

            {current.type === 'yesno' && (
              <div className="flex gap-3">
                {['Yes', 'No'].map(opt => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelect(opt === 'Yes')}
                    className={`flex-1 py-3 rounded border font-mono text-xs font-bold tracking-widest transition-all ${
                      answers[current.id] === (opt === 'Yes')
                        ? 'bg-[#00ff00]/20 border-[#00ff00]/60 text-[#00ff00]'
                        : 'bg-transparent border-[#00ff00]/20 text-[#00ff00]/40 hover:border-[#00ff00]/50 hover:text-[#00ff00]/80'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}

            {current.type === 'text' && (
              <div className="space-y-3">
                <input
                  type={current.id === 'bpm' ? 'number' : 'text'}
                  value={textValue}
                  onChange={e => handleTextChange(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleTextNext()}
                  placeholder={current.placeholder}
                  className={fieldClass}
                  autoFocus
                  spellCheck={current.id === 'track_name' ? true : false}
                />
                <div className="flex gap-2">
                  {current.optional && (
                    <button type="button" onClick={handleSkip}
                      className="flex-1 py-2 border border-[#00ff00]/20 text-[#00ff00]/30 font-mono text-xs rounded hover:border-[#00ff00]/40 hover:text-[#00ff00]/50 transition-colors"
                    >
                      SKIP
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleTextNext}
                    disabled={!current.optional && !textValue.trim()}
                    className="flex-1 py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] font-mono text-xs font-bold tracking-widest rounded hover:bg-[#00ff00]/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                  >
                    {isLast ? 'REVIEW' : 'NEXT'} <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            {current.type === 'textarea' && (
              <div className="space-y-3">
                <textarea
                  value={textValue}
                  onChange={e => handleTextChange(e.target.value)}
                  placeholder={current.placeholder}
                  rows={current.id === 'lyrics' ? 8 : 5}
                  className={fieldClass + " resize-none"}
                  autoFocus
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="off"
                />
                {current.id === 'lyrics' && (
                  <p className="font-mono text-[9px] text-[#00ff00]/30">↳ Exact text preserved. No autocorrect. No normalization. Apostrophes and unconventional spellings kept as-is.</p>
                )}
                <div className="flex gap-2">
                  {current.optional && (
                    <button type="button" onClick={handleSkip}
                      className="flex-1 py-2 border border-[#00ff00]/20 text-[#00ff00]/30 font-mono text-xs rounded hover:border-[#00ff00]/40 hover:text-[#00ff00]/50 transition-colors"
                    >
                      SKIP
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleTextNext}
                    className="flex-1 py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] font-mono text-xs font-bold tracking-widest rounded hover:bg-[#00ff00]/20 transition-all flex items-center justify-center gap-2"
                  >
                    {isLast ? 'GENERATE REVIEW' : 'NEXT'} <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <button
          type="button"
          onClick={handleBack}
          className="flex items-center gap-1 font-mono text-[10px] text-[#00ff00]/40 hover:text-[#00ff00]/70 transition-colors"
        >
          <ChevronLeft className="w-3 h-3" /> {safeStep === 0 ? 'CHANGE SESSION TYPE' : 'BACK'}
        </button>
      </div>
    </motion.div>
  );
}