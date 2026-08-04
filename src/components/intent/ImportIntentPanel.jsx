import React, { useState, useRef } from 'react';
import { Upload, AlertTriangle, ShieldCheck, ArrowUp, X, History } from 'lucide-react';
import { base44 } from '@/api/base44Client';

// Validate an imported intent object per the IMPORT INTENT directive.
// Required: track_name, genre, lock_map (>= 2 elements), lyrics (string; empty allowed).
// bpm: 0/"" and energy_type: "" are "inherit or prompt", not hard-fail.
// Analysis files: if the uploaded JSON contains a declared_intent key, it IS an analysis
// file — import from .declared_intent, not the top level.
export function validateImportIntent(raw) {
  const errors = [];
  const warnings = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { errors: ['Invalid JSON — expected an intent or analysis object.'], warnings, intent: null };
  }

  // Analysis-file detection: top-level declared_intent key → extract it
  const obj = raw.declared_intent && typeof raw.declared_intent === 'object'
    ? raw.declared_intent
    : raw;

  if (raw.declared_intent) {
    warnings.push('Analysis file detected — importing embedded declared_intent (not the top level).');
  }

  if (!obj.track_name || typeof obj.track_name !== 'string') errors.push('Missing required field: track_name');
  if (!obj.genre || typeof obj.genre !== 'string') errors.push('Missing required field: genre');
  if (!Array.isArray(obj.lock_map) || obj.lock_map.length < 2) errors.push('lock_map must be an array with >= 2 elements');
  // Instrumentals don't have lyrics — default missing/undefined to empty string
  if (obj.lyrics == null) obj.lyrics = '';
  else if (typeof obj.lyrics !== 'string') errors.push('lyrics must be a string (or omit for instrumental)');

  // Soft warnings — not hard failures
  if (obj.bpm == null || obj.bpm === 0 || obj.bpm === '') {
    warnings.push('BPM is null/0 — the roaster will detect it. Confirm or set a BPM before submit.');
  }
  if (!obj.energy_type) {
    // energy_type "" is fine — silent, no warning needed
  }

  // Strip _intent_id and _lyrics — fresh on submit
  const intent = { ...obj };
  delete intent._intent_id;
  delete intent._lyrics;
  return { errors, warnings, intent: errors.length ? null : intent };
}

export default function ImportIntentPanel({ onImport, onCancel }) {
  const [raw, setRaw] = useState('');
  const [errors, setErrors] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [intent, setIntent] = useState(null);
  const [bpmConfirmed, setBpmConfirmed] = useState(false);
  const [parseError, setParseError] = useState(null);
  const [loadingLast, setLoadingLast] = useState(false);
  const fileRef = useRef(null);

  const runParse = (text) => {
    setRaw(text);
    setParseError(null);
    let obj = null;
    try { obj = JSON.parse(text); }
    catch (e) {
      setErrors([]); setWarnings([]); setIntent(null); setBpmConfirmed(false);
      setParseError('Invalid JSON: ' + e.message);
      return;
    }
    const { errors, warnings, intent } = validateImportIntent(obj);
    setErrors(errors);
    setWarnings(warnings);
    setIntent(intent);
    setBpmConfirmed(false);
  };

  const onFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => runParse(String(reader.result || ''));
    reader.readAsText(f);
  };

  // Load the most recently locked intent (is_current or newest by date) and
  // push it through the same validation/import path as a pasted file.
  const onLoadLast = async () => {
    setLoadingLast(true);
    setParseError(null);
    try {
      const list = await base44.entities.DeclaredIntent.list('-created_date', 25);
      const items = Array.isArray(list) ? list : (list?.items || []);
      if (!items.length) {
        setParseError('No saved intents found.');
        setLoadingLast(false);
        return;
      }
      // Prefer the most recent locked (is_current / not draft) intent, else newest.
      const pick =
        items.find(i => i.is_current) ||
        items.find(i => !i.is_draft) ||
        items[0];
      // Built-ins (id, created_date, …) aren't valid intent fields — drop them.
      const { id, created_date, updated_date, created_by_id, ...intentFields } = pick;
      runParse(JSON.stringify(intentFields, null, 2));
    } catch (e) {
      setParseError('Failed to load last intent: ' + (e?.message || 'unknown error'));
    } finally {
      setLoadingLast(false);
    }
  };

  const needsBpmConfirm = warnings.some(w => w.includes('BPM is null/0'));
  const canImport = !!intent && (!needsBpmConfirm || bpmConfirmed);
  const phoneticOn = !!(intent?.phonetic_system || intent?.phonetic_protect);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-mono text-sm font-bold text-[#00ff00]">IMPORT INTENT</h2>
        {onCancel && (
          <button onClick={onCancel} className="text-[#00ff00]/40 hover:text-[#00ff00]"><X className="w-4 h-4" /></button>
        )}
      </div>
      <p className="font-mono text-[10px] text-[#00ff00]/50">
        Paste an intent JSON or upload a .json file. Fields populate the wizard and skip to review. A fresh ID is generated on submit.
      </p>

      <div className="flex items-center gap-2">
        <button
          onClick={() => fileRef.current?.click()}
          className="flex items-center gap-2 px-3 py-2 bg-black/40 border border-[#00ff00]/30 rounded font-mono text-xs text-[#00ff00]/80 hover:border-[#00ff00]/60 hover:text-[#00ff00] transition-all"
        >
          <Upload className="w-3.5 h-3.5" /> UPLOAD .json
        </button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={onFile} />
        <button
          onClick={onLoadLast}
          disabled={loadingLast}
          className="flex items-center gap-2 px-3 py-2 bg-black/40 border border-[#00ff00]/30 rounded font-mono text-xs text-[#00ff00]/80 hover:border-[#00ff00]/60 hover:text-[#00ff00] transition-all disabled:opacity-50"
        >
          <History className="w-3.5 h-3.5" /> {loadingLast ? 'LOADING…' : 'LOAD LAST INTENT'}
        </button>
      </div>

      <textarea
        value={raw}
        onChange={e => runParse(e.target.value)}
        rows={10}
        placeholder={'{\n  "track_name": "...",\n  "genre": "...",\n  "lock_map": [...],\n  ...\n}'}
        className="w-full px-3 py-2 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-xs text-white focus:border-[#00ff00] outline-none resize-y"
      />

      {parseError && (
        <div className="px-3 py-2 bg-red-500/10 border border-red-500/40 rounded font-mono text-xs text-red-400">⚠ {parseError}</div>
      )}

      {errors.length > 0 && (
        <div className="px-3 py-2 bg-red-500/10 border border-red-500/40 rounded font-mono text-xs text-red-400">
          <div className="font-bold mb-1">VALIDATION FAILED</div>
          <ul className="space-y-0.5">{errors.map((e, i) => <li key={i}>• {e}</li>)}</ul>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="px-3 py-2 bg-yellow-500/10 border border-yellow-500/40 rounded font-mono text-xs text-yellow-300">
          <div className="flex items-center gap-1 font-bold mb-1"><AlertTriangle className="w-3.5 h-3.5" /> WARNINGS</div>
          <ul className="space-y-0.5">{warnings.map((w, i) => <li key={i}>• {w}</li>)}</ul>
          {needsBpmConfirm && (
            <label className="flex items-center gap-2 mt-2 cursor-pointer">
              <input type="checkbox" checked={bpmConfirmed} onChange={e => setBpmConfirmed(e.target.checked)} className="accent-yellow-400" />
              <span>I confirm — let the roaster detect BPM (or I'll set it on the review screen).</span>
            </label>
          )}
        </div>
      )}

      {intent && (
        <div className="px-3 py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded font-mono text-xs text-[#00ff00]">
          <div className="flex items-center gap-1 font-bold mb-1"><ShieldCheck className="w-3.5 h-3.5" /> READY TO IMPORT</div>
          <div className="text-[#00ff00]/80">
            {intent.track_name} · {intent.genre} · lock_map: {intent.lock_map.length} elements · PHONETIC_PROTECT: {phoneticOn ? 'ON' : 'OFF'}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        {onCancel && (
          <button onClick={onCancel} className="px-4 py-2 rounded font-mono text-xs border border-[#00ff00]/30 text-[#00ff00]/60 hover:bg-[#00ff00]/10 transition-all">CANCEL</button>
        )}
        <button
          onClick={() => canImport && onImport(intent)}
          disabled={!canImport}
          className={`flex-1 flex items-center justify-center gap-2 py-2 rounded font-mono text-xs border transition-all ${canImport ? 'bg-[#00ff00]/20 border-[#00ff00]/50 text-[#00ff00] hover:bg-[#00ff00]/30' : 'border-white/10 text-white/30 cursor-not-allowed'}`}
        >
          <ArrowUp className="w-3.5 h-3.5" /> IMPORT → REVIEW
        </button>
      </div>
    </div>
  );
}