import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ChevronLeft, AlertTriangle, Copy, Check, X, Lock } from 'lucide-react';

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
  { id: 'lock', question: "Lock this as canonical — supersedes all prior intents for this track?", type: 'yesno' },
];

function buildIntent(answers) {
  const feelRaw = answers.feel || '';
  const endingRaw = answers.ending_type || '';
  const energyRaw = answers.energy_type || '';

  return {
    track_name: answers.track_name || '',
    genre: answers.genre || '',
    subgenre: '',
    bpm: '',
    feel: FEEL_MAP[feelRaw] || feelRaw,
    energy_type: ENERGY_MAP[energyRaw] || energyRaw,
    emotional_target: answers.emotional_target || '',
    emotional_stage: answers.emotional_stage?.startsWith('in the moment') ? 1 : 2,
    vocal_style: answers.vocal_style || '',
    ending_type: ENDING_MAP[endingRaw] || endingRaw,
    phonetic_system: answers.phonetic_system === true,
    deviation_is_intentional: answers.phonetic_system === true,
    anti_dynamics_bias_override: false,
    arrangement_intent: '',
    style_spec: answers.style_spec || '',
    lock_notes: answers.lock === true ? {
      canonical: 'true',
      supersedes: 'all prior declared intents for this track',
      locked_at: new Date().toISOString(),
    } : null,
  };
}

function detectContradictions(answers) {
  const warnings = [];
  const endingRaw = answers.ending_type || '';
  const endingMapped = ENDING_MAP[endingRaw] || endingRaw;
  const styleSpec = (answers.style_spec || '').toLowerCase();
  const energyRaw = answers.energy_type || '';
  const stage = answers.emotional_stage || '';

  // Check 1: cold_stop vs fade words in style_spec
  if (endingMapped === 'cold_stop') {
    const found = FADE_WORDS.filter(w => styleSpec.includes(w));
    if (found.length > 0) {
      warnings.push(`Your style spec contains "${found[0]}" — but you've declared a cold stop ending. Pick one or the Roaster will flag delta_mismatch.`);
    }
  }

  // Check 2: Stage 1 + melancholic/low energy
  if (stage.startsWith('in the moment') && energyRaw === 'low / melancholic') {
    warnings.push(`Stage 1 (in-the-moment) usually pairs with kinetic or restless energy. Melancholic + Stage 1 caused the Still Here mismatch. Confirm this is intentional, or switch to Stage 2 (aftermath).`);
  }

  // Check 3: genre vs instrumentation clash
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

function loadSaved() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveDraft(step, answers, textValue, showOutput) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ step, answers, textValue, showOutput }));
  } catch {}
}

export default function IntentWizard({ onComplete, onCancel }) {
  const saved = loadSaved();
  const [step, setStep] = useState(saved?.step ?? 0);
  const [answers, setAnswers] = useState(saved?.answers ?? {});
  const [textValue, setTextValue] = useState(saved?.textValue ?? '');
  const [copied, setCopied] = useState(false);
  const [showOutput, setShowOutput] = useState(saved?.showOutput ?? false);

  // Persist draft on every relevant state change
  React.useEffect(() => {
    saveDraft(step, answers, textValue, showOutput);
  }, [step, answers, textValue, showOutput]);

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const handleSelect = (value) => {
    const newAnswers = { ...answers, [current.id]: value };
    setAnswers(newAnswers);
    if (step < STEPS.length - 1) {
      setTimeout(() => { setStep(s => s + 1); setTextValue(''); }, 200);
    } else {
      setAnswers(newAnswers);
      setShowOutput(true);
    }
  };

  const handleTextNext = () => {
    if (!textValue.trim() && current.id !== 'style_spec') return;
    const newAnswers = { ...answers, [current.id]: textValue };
    setAnswers(newAnswers);
    if (step < STEPS.length - 1) {
      setStep(s => s + 1);
      setTextValue('');
    } else {
      setShowOutput(true);
    }
  };

  const handleBack = () => {
    if (step > 0) { setStep(s => s - 1); setTextValue(answers[STEPS[step - 1].id] || ''); }
  };

  const finalIntent = buildIntent(answers);
  const warnings = showOutput ? detectContradictions(answers) : [];
  const jsonString = JSON.stringify(finalIntent, null, 2);

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLoadIntoForm = () => {
    sessionStorage.removeItem(STORAGE_KEY);
    onComplete(finalIntent);
  };

  const fieldClass = "w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-[#00ff00] font-mono text-sm focus:border-[#00ff00] focus:outline-none transition-colors placeholder-[#00ff00]/20";

  if (showOutput) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border border-[#00ff00]/40 rounded-lg bg-black/90 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs text-[#00ff00] font-bold tracking-widest">▸ INTENT WIZARD — OUTPUT</span>
          <button onClick={() => { sessionStorage.removeItem(STORAGE_KEY); onCancel(); }} className="text-[#00ff00]/40 hover:text-[#00ff00]"><X className="w-4 h-4" /></button>
        </div>

        {/* Contradiction warnings */}
        {warnings.length > 0 && (
          <div className="space-y-2">
            {warnings.map((w, i) => (
              <div key={i} className="flex gap-2 p-3 border border-yellow-400/40 rounded bg-yellow-400/5">
                <AlertTriangle className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                <p className="font-mono text-[11px] text-yellow-300 leading-relaxed">{w}</p>
              </div>
            ))}
            <p className="font-mono text-[10px] text-yellow-400/50">Fix contradictions above before loading, or proceed anyway.</p>
          </div>
        )}

        {/* Lock badge */}
        {finalIntent.lock_notes && (
          <div className="flex items-center gap-2 px-3 py-2 border border-yellow-400/40 rounded bg-yellow-400/5">
            <Lock className="w-3 h-3 text-yellow-400" />
            <span className="font-mono text-[10px] text-yellow-300">CANONICAL LOCK active — supersedes all prior intents for this track</span>
          </div>
        )}

        {/* JSON output */}
        <div className="relative">
          <pre className="bg-black border border-[#00ff00]/20 rounded p-3 text-[#00ff00]/80 font-mono text-[10px] overflow-auto max-h-64 leading-relaxed">
            {jsonString}
          </pre>
          <button
            onClick={handleCopy}
            className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 bg-black border border-[#00ff00]/30 rounded font-mono text-[10px] text-[#00ff00]/60 hover:text-[#00ff00] transition-colors"
          >
            {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
            {copied ? 'COPIED' : 'COPY JSON'}
          </button>
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => { setShowOutput(false); setStep(STEPS.length - 1); }}
            className="flex-1 py-2 border border-[#00ff00]/30 text-[#00ff00]/50 font-mono text-xs rounded hover:border-[#00ff00]/60 hover:text-[#00ff00] transition-colors"
          >
            ← EDIT
          </button>
          <button
            onClick={handleLoadIntoForm}
            className="flex-1 py-2 bg-[#00ff00]/20 border border-[#00ff00]/60 text-[#00ff00] font-mono text-xs font-bold tracking-widest uppercase rounded hover:bg-[#00ff00]/30 transition-all"
          >
            ▸ LOAD INTO INTAKE FORM
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="border border-[#00ff00]/40 rounded-lg bg-black/90 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-[#00ff00]/20 bg-[#00ff00]/5">
        <span className="font-mono text-xs text-[#00ff00] font-bold tracking-widest">▸ INTENT WIZARD</span>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] text-[#00ff00]/40">{step + 1} / {STEPS.length}</span>
          <button onClick={() => { sessionStorage.removeItem(STORAGE_KEY); onCancel(); }} className="text-[#00ff00]/40 hover:text-[#00ff00]"><X className="w-4 h-4" /></button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-0.5 bg-[#00ff00]/10">
        <div
          className="h-full bg-[#00ff00]/60 transition-all duration-500"
          style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
        />
      </div>

      <div className="p-6 space-y-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.15 }}
            className="space-y-4"
          >
            <p className="font-mono text-sm text-[#00ff00] leading-relaxed">{current.question}</p>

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

            {(current.type === 'text') && (
              <div className="space-y-3">
                <input
                  type="text"
                  value={textValue}
                  onChange={e => setTextValue(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleTextNext()}
                  placeholder={current.placeholder}
                  className={fieldClass}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleTextNext}
                  disabled={!textValue.trim()}
                  className="w-full py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] font-mono text-xs font-bold tracking-widest rounded hover:bg-[#00ff00]/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
                >
                  NEXT <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}

            {current.type === 'textarea' && (
              <div className="space-y-3">
                <textarea
                  value={textValue}
                  onChange={e => setTextValue(e.target.value)}
                  placeholder={current.placeholder}
                  rows={5}
                  className={fieldClass + " resize-none"}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleTextNext}
                  className="w-full py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] font-mono text-xs font-bold tracking-widest rounded hover:bg-[#00ff00]/20 transition-all flex items-center justify-center gap-2"
                >
                  {isLast ? 'GENERATE OUTPUT' : 'NEXT'} <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {step > 0 && (
          <button
            type="button"
            onClick={handleBack}
            className="flex items-center gap-1 font-mono text-[10px] text-[#00ff00]/40 hover:text-[#00ff00]/70 transition-colors"
          >
            <ChevronLeft className="w-3 h-3" /> BACK
          </button>
        )}
      </div>
    </motion.div>
  );
}