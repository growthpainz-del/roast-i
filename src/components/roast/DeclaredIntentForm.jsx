import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronUp, Shield, Upload, X, Wand2 } from 'lucide-react';
import EmotionalTargetRegistry from './EmotionalTargetRegistry';
import IntentWizard from './IntentWizard';
import IntentEntryGate from '../intent/IntentEntryGate';
import TheWash from '../intent/TheWash';
import { getFrequencyLockMap } from '@/utils/freqLockMap';

const FEEL_OPTIONS = ['half-time', 'double-time', 'straight', 'swing', 'rubato', 'other'];
const ENERGY_OPTIONS = ['euphoric', 'tension-based', 'melancholic', 'kinetic', 'ambient'];
const ENDING_OPTIONS = ['cold_stop', 'bridge_fade', 'chorus_out', 'loop', 'soft_dissolve'];

const defaultIntent = {
  track_name: '',
  genre: '',
  subgenre: '',
  bpm: '',
  feel: 'half-time',
  emotional_target: '',
  emotional_stage: null,
  energy_type: 'kinetic',
  vocal_style: '',
  phonetic_system: true,
  spectral_anchor: false,
  phonetic_protect: true,
  arrangement_intent: '',
  ending_type: 'cold_stop',
  deviation_is_intentional: true,
  anti_dynamics_bias_override: false,
  style_spec: '',
  lock_notes: null,
};

export default function DeclaredIntentForm({ onSubmit, isLoading, initialIntent, trackName }) {
  const [intent, setIntent] = useState(initialIntent || defaultIntent);
  const [expanded, setExpanded] = useState(true);
  const [jsonInput, setJsonInput] = useState('');
  const [jsonError, setJsonError] = useState('');
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [showWash, setShowWash] = useState(false);
  // If no initialIntent, show entry gate first
  const [showGate, setShowGate] = useState(!initialIntent);

  const set = (field, value) => setIntent(prev => ({ ...prev, [field]: value }));

  const handleJsonImport = () => {
    setJsonError('');
    try {
      const parsed = JSON.parse(jsonInput);
      if (typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Must be a JSON object');
      setIntent(prev => ({ ...prev, ...parsed }));
      setShowJsonModal(false);
      setJsonInput('');
    } catch (e) {
      setJsonError('Invalid JSON: ' + e.message);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!intent.track_name || !intent.genre) return;
    const frequencyLockMap = getFrequencyLockMap(intent.track_name);
    onSubmit({ ...intent, frequency_lock_map: frequencyLockMap });
  };

  const fieldClass = "w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-[#00ff00] font-mono text-xs focus:border-[#00ff00] focus:outline-none transition-colors placeholder-[#00ff00]/20";
  const labelClass = "text-[#00ff00]/60 font-mono text-[10px] uppercase tracking-widest mb-1 block";
  const selectClass = fieldClass + " cursor-pointer";

  if (showWizard) {
    return (
      <IntentWizard
        onComplete={(wizardIntent) => {
          setShowGate(false);
          setShowWizard(false);
          // Wizard output goes straight to onSubmit (review screen is embedded inside wizard)
          onSubmit({ ...defaultIntent, ...wizardIntent });
        }}
        onCancel={() => { setShowWizard(false); setShowGate(!initialIntent); }}
      />
    );
  }

  if (showWash) {
    return (
      <TheWash
        onComplete={(washIntent) => {
          setShowWash(false);
          setShowGate(false);
          onSubmit({ ...defaultIntent, ...washIntent });
        }}
        onCancel={() => { setShowWash(false); setShowGate(!initialIntent); }}
      />
    );
  }

  if (showGate) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border border-[#00ff00]/40 rounded-lg bg-black/80 px-4 py-2">
        <IntentEntryGate
          onWizard={() => { setShowGate(false); setShowWizard(true); }}
          onWash={() => { setShowGate(false); setShowWash(true); }}
          trackName={trackName}
          onLoadPrior={(priorIntent) => {
            setIntent(prev => ({ ...prev, ...priorIntent }));
            setShowGate(false);
          }}
        />
        {/* Manual form fallback */}
        <div className="text-center pb-3">
          <button
            onClick={() => setShowGate(false)}
            className="font-mono text-[10px] text-[#00ff00]/30 hover:text-[#00ff00]/60 transition-colors underline decoration-dotted"
          >
            manual form mode
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="border border-[#00ff00]/40 rounded-lg overflow-hidden bg-black/80"
    >
      {/* Header */}
      <button
        type="button"
        onClick={() => setExpanded(p => !p)}
        className="w-full flex items-center justify-between px-5 py-3 border-b border-[#00ff00]/20 hover:bg-[#00ff00]/5 transition-colors"
      >
        <span className="font-mono text-xs text-[#00ff00] tracking-widest font-bold">
          ▸ DECLARED INTENT — v2.0 INTAKE
        </span>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] text-[#00ff00]/40">REQUIRED BEFORE SCAN</span>
          <button
            type="button"
            onClick={e => { e.stopPropagation(); setShowGate(true); }}
            className="flex items-center gap-1 px-2 py-1 border border-[#00ff00]/50 rounded text-[#00ff00]/70 hover:text-[#00ff00] hover:border-[#00ff00] font-mono text-[10px] transition-colors bg-[#00ff00]/5"
          >
            <Wand2 className="w-3 h-3" />
            MODE SELECT
          </button>
          <button
            type="button"
            onClick={e => { e.stopPropagation(); setShowJsonModal(true); }}
            className="flex items-center gap-1 px-2 py-1 border border-[#00ff00]/30 rounded text-[#00ff00]/50 hover:text-[#00ff00] hover:border-[#00ff00]/60 font-mono text-[10px] transition-colors"
          >
            <Upload className="w-3 h-3" />
            JSON
          </button>
          {expanded ? <ChevronUp className="w-4 h-4 text-[#00ff00]/50" /> : <ChevronDown className="w-4 h-4 text-[#00ff00]/50" />}
        </div>
      </button>

      {/* JSON Import Modal */}
      {showJsonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg bg-black border border-[#00ff00]/40 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-[#00ff00] font-bold tracking-widest">▸ IMPORT INTENT JSON</span>
              <button type="button" onClick={() => { setShowJsonModal(false); setJsonError(''); setJsonInput(''); }}>
                <X className="w-4 h-4 text-[#00ff00]/50 hover:text-[#00ff00]" />
              </button>
            </div>
            <p className="font-mono text-[10px] text-[#00ff00]/40">Paste a valid intent JSON object. Matching keys will overwrite current fields.</p>
            <textarea
              value={jsonInput}
              onChange={e => { setJsonInput(e.target.value); setJsonError(''); }}
              rows={10}
              placeholder={'{\n  "track_name": "SURVIVAL MODE v3",\n  "genre": "Afro-Trap",\n  "bpm": 143\n}'}
              className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-[#00ff00] font-mono text-xs focus:border-[#00ff00] focus:outline-none resize-none placeholder-[#00ff00]/20"
            />
            {jsonError && <p className="font-mono text-[10px] text-red-400">{jsonError}</p>}
            <button
              type="button"
              onClick={handleJsonImport}
              className="w-full py-2 bg-[#00ff00]/20 border border-[#00ff00]/60 text-[#00ff00] font-mono text-xs font-bold tracking-widest uppercase rounded hover:bg-[#00ff00]/30 transition-all"
            >
              ▸ LOAD INTO FORM
            </button>
          </div>
        </div>
      )}

      {expanded && (
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Row 1: Track + Genre */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Track Name *</label>
              <input
                type="text"
                value={intent.track_name}
                onChange={e => set('track_name', e.target.value)}
                placeholder="e.g. SURVIVAL MODE v3"
                className={fieldClass}
                required
              />
            </div>
            <div>
              <label className={labelClass}>Genre *</label>
              <input
                type="text"
                value={intent.genre}
                onChange={e => set('genre', e.target.value)}
                placeholder="e.g. Afro-Trap / Rage Phonk"
                className={fieldClass}
                required
              />
            </div>
          </div>

          {/* Row 2: Subgenre + BPM */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Subgenre</label>
              <input
                type="text"
                value={intent.subgenre}
                onChange={e => set('subgenre', e.target.value)}
                placeholder="optional"
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>BPM</label>
              <input
                type="number"
                value={intent.bpm}
                onChange={e => set('bpm', e.target.value)}
                placeholder="143"
                className={fieldClass}
                min="40"
                max="300"
              />
            </div>
          </div>

          {/* Row 3: Feel + Energy Type */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Feel</label>
              <div className="relative group">
                <select value={intent.feel} onChange={e => set('feel', e.target.value)} className={selectClass}>
                  {FEEL_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
                {intent.feel === 'half-time' && (
                  <div className="absolute z-20 bottom-full left-0 mb-1 hidden group-hover:block w-64 px-3 py-2 bg-black border border-[#00ff00]/30 rounded font-mono text-[10px] text-[#00ff00]/70 leading-relaxed pointer-events-none">
                    Half-time = snare on 3, groove breathes slow over fast infrastructure.
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className={labelClass}>Energy Type</label>
              <select value={intent.energy_type} onChange={e => set('energy_type', e.target.value)} className={selectClass}>
                {ENERGY_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          </div>

          {/* Row 4: Emotional Target + Vocal Style */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Emotional Target</label>
              <EmotionalTargetRegistry
                value={intent.emotional_target}
                stage={intent.emotional_stage}
                onChange={(target, stage) => setIntent(prev => ({ ...prev, emotional_target: target, emotional_stage: stage }))}
              />
            </div>
            <div>
              <label className={labelClass}>Vocal Style</label>
              <input
                type="text"
                value={intent.vocal_style}
                onChange={e => set('vocal_style', e.target.value)}
                placeholder="e.g. breathy melodic trap"
                className={fieldClass}
              />
            </div>
          </div>

          {/* Row 5: Ending Type + Toggles */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className={labelClass}>Ending Type</label>
              <select value={intent.ending_type} onChange={e => set('ending_type', e.target.value)} className={selectClass}>
                {ENDING_OPTIONS.map(o => <option key={o} value={o}>{o.replace('_', ' ')}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-3">
              <ToggleField
                label="Phonetic System"
                value={intent.phonetic_system}
                onChange={v => set('phonetic_system', v)}
                activeLabel="[PHONETIC_PROTECT]"
                activeColor="text-cyan-400"
              />
            </div>
            <div className="flex flex-col gap-3">
              <ToggleField
                label="Deviation Intentional"
                value={intent.deviation_is_intentional}
                onChange={v => set('deviation_is_intentional', v)}
                activeLabel="[INTENTIONAL_ARCH]"
                activeColor="text-purple-400"
              />
            </div>
            <div className="flex flex-col gap-3">
              <ToggleField
                label="Anti-Dynamics Bias"
                value={intent.anti_dynamics_bias_override}
                onChange={v => set('anti_dynamics_bias_override', v)}
                activeLabel="[NO_DYN_FLAGS]"
                activeColor="text-orange-400"
              />
            </div>
          </div>

          {/* Arrangement Intent */}
          <div>
            <label className={labelClass}>Arrangement Intent</label>
            <input
              type="text"
              value={intent.arrangement_intent}
              onChange={e => set('arrangement_intent', e.target.value)}
              placeholder="e.g. builds into controlled chaos, drops tension suddenly"
              className={fieldClass}
            />
          </div>

          {/* Style Spec */}
          <div>
            <label className={labelClass}>
              Style Spec — paste full Suno style prompt here
              {intent.style_spec.includes('💩') && (
                <span className="ml-2 text-yellow-400">[SPECTRAL_ANCHOR detected]</span>
              )}
            </label>
            <textarea
              value={intent.style_spec}
              onChange={e => set('style_spec', e.target.value)}
              placeholder="Paste your Suno style prompt here..."
              rows={4}
              className={fieldClass + " resize-none"}
            />
            {intent.style_spec.includes('💩') && (
              <p className="font-mono text-[10px] text-yellow-400/70 mt-1">
                💩 SPECTRAL_ANCHOR active — mix grit flagging suppressed
              </p>
            )}
          </div>

          {/* Lock Notes display */}
          {intent.lock_notes && (
            <div className="border border-yellow-400/30 rounded p-3 bg-yellow-400/5 space-y-1">
              <span className="font-mono text-[10px] text-yellow-400 font-bold tracking-widest">⚠ LOCK NOTES ACTIVE</span>
              {Object.entries(intent.lock_notes).map(([k, v]) => (
                <div key={k} className="font-mono text-[10px] text-yellow-400/70">
                  <span className="text-yellow-400/50 uppercase">[{k.replace(/_/g, ' ')}]</span> {v}
                </div>
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading || !intent.track_name || !intent.genre}
            className="w-full py-3 bg-[#00ff00]/20 border border-[#00ff00]/60 text-[#00ff00] 
                     font-mono text-xs font-bold tracking-widest uppercase rounded
                     hover:bg-[#00ff00]/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            {initialIntent ? '▸ UPDATE INTENT + RESCAN' : '▸ LOCK INTENT + BEGIN SCAN'}
          </button>
        </form>
      )}
    </motion.div>
  );
}

function ToggleField({ label, value, onChange, activeLabel, activeColor }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[#00ff00]/60 font-mono text-[10px] uppercase tracking-widest">{label}</span>
      <button
        type="button"
        onClick={() => onChange(!value)}
        className={`flex items-center gap-2 px-3 py-2 rounded border font-mono text-xs transition-all ${
          value
            ? `bg-[#00ff00]/10 border-[#00ff00]/50 ${activeColor}`
            : 'bg-transparent border-[#00ff00]/20 text-[#00ff00]/30'
        }`}
      >
        <Shield className="w-3 h-3" />
        {value ? activeLabel : 'NO'}
      </button>
    </div>
  );
}