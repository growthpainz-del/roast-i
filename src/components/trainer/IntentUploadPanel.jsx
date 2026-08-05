import React, { useState, useRef } from 'react';
import { Upload, FileJson, ShieldCheck, AlertTriangle, X, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';

// Compact Declared Intent uploader for the Spectral Trainer.
// Accepts a .json file or pasted JSON, validates required fields, and either:
//  - saves a DeclaredIntent record (so DB lookup finds it), or
//  - passes the lock_map + intent directly back to the parent.
export default function IntentUploadPanel({ onIntentLoaded }) {
  const [raw, setRaw] = useState('');
  const [intent, setIntent] = useState(null);
  const [errors, setErrors] = useState([]);
  const [parseError, setParseError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [saveToDb, setSaveToDb] = useState(true);
  const fileRef = useRef(null);

  const validate = (obj) => {
    const errs = [];
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return ['Invalid JSON — expected an intent object.'];
    if (!obj.track_name || typeof obj.track_name !== 'string') errs.push('Missing: track_name');
    if (!obj.genre || typeof obj.genre !== 'string') errs.push('Missing: genre');
    if (!Array.isArray(obj.lock_map) || obj.lock_map.length < 2) errs.push('lock_map must have ≥ 2 elements');
    return errs;
  };

  const runParse = (text) => {
    setRaw(text);
    setParseError(null);
    setSavedOk(false);
    let obj = null;
    try { obj = JSON.parse(text); }
    catch (e) {
      setErrors([]); setIntent(null);
      setParseError('Invalid JSON: ' + e.message);
      return;
    }
    const errs = validate(obj);
    setErrors(errs);
    setIntent(errs.length ? null : obj);
  };

  const onFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => runParse(String(reader.result || ''));
    reader.readAsText(f);
  };

  const handleApply = async () => {
    if (!intent) return;
    setSaving(true);
    try {
      let savedIntent = intent;
      if (saveToDb) {
        try {
          const created = await base44.entities.DeclaredIntent.create({
            track_name: intent.track_name,
            genre: intent.genre,
            subgenre: intent.subgenre || '',
            bpm: intent.bpm ?? null,
            feel: intent.feel || '',
            emotional_arc: intent.emotional_arc || [],
            flavor_tags: intent.flavor_tags || [],
            vocal_style: intent.vocal_style || [],
            arrangement_intent: intent.arrangement_intent || '',
            ending_type: intent.ending_type || '',
            style_spec: intent.style_spec || '',
            suno_link: intent.suno_link || null,
            lock_map: intent.lock_map || [],
            lyrics: intent.lyrics || '',
            phonetic_system: !!intent.phonetic_system,
            deviation_is_intentional: !!intent.deviation_is_intentional,
            is_current: false,
            is_draft: false,
          });
          savedIntent = created;
        } catch (_) { /* fall back to local intent */ }
      }
      setSavedOk(true);
      onIntentLoaded({
        trackName: savedIntent.track_name || intent.track_name,
        lockMap: intent.lock_map || savedIntent.lock_map || [],
        intentMeta: { ...savedIntent, lock_map: intent.lock_map || savedIntent.lock_map || [] },
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="px-4 py-3">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-indigo-400 font-mono text-xs font-bold tracking-wider">DECLARED INTENT</h2>
        <span className="text-[#8A95A8] text-[10px] font-mono">upload .json</span>
      </div>

      <div className="flex items-center gap-2 mb-3">
        <button
          onClick={() => fileRef.current?.click()}
          className="flex items-center gap-2 px-3 py-2 bg-[#151921] border border-indigo-500/30 rounded-lg font-mono text-xs text-indigo-300 hover:border-indigo-500/60 hover:text-indigo-200 transition-all"
        >
          <Upload className="w-3.5 h-3.5" /> UPLOAD .json
        </button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={onFile} />
      </div>

      <textarea
        value={raw}
        onChange={e => runParse(e.target.value)}
        rows={6}
        placeholder={'{\n  "track_name": "...",\n  "genre": "...",\n  "lock_map": [{"element":"kick","hz_range":[60,120]}],\n  ...\n}'}
        className="w-full px-3 py-2 bg-[#0a0a0c] border border-white/10 rounded-lg font-mono text-xs text-white/80 placeholder-white/20 focus:border-indigo-500/50 outline-none resize-y"
      />

      {parseError && (
        <div className="mt-2 px-3 py-2 bg-red-500/10 border border-red-500/30 rounded text-red-400 text-xs font-mono">
          {parseError}
        </div>
      )}

      {errors.length > 0 && (
        <div className="mt-2 px-3 py-2 bg-red-500/10 border border-red-500/30 rounded text-red-400 text-xs font-mono">
          <div className="font-bold mb-1">VALIDATION FAILED</div>
          <ul className="space-y-0.5">{errors.map((e, i) => <li key={i}>• {e}</li>)}</ul>
        </div>
      )}

      {intent && (
        <div className="mt-2 px-3 py-2 bg-indigo-500/10 border border-indigo-500/30 rounded-lg">
          <div className="flex items-center gap-1.5 mb-1">
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-300" />
            <span className="text-indigo-300 text-xs font-mono font-bold">READY</span>
          </div>
          <p className="text-white/60 text-xs font-mono">
            {intent.track_name} · {intent.genre} · {intent.lock_map?.length} elements
          </p>
        </div>
      )}

      {intent && (
        <div className="mt-3 space-y-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={saveToDb} onChange={e => setSaveToDb(e.target.checked)} className="accent-indigo-500" />
            <span className="text-white/50 text-xs font-mono">Save as DeclaredIntent record</span>
          </label>

          <button
            onClick={handleApply}
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 rounded-lg text-white text-sm font-medium transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileJson className="w-4 h-4" />}
            {saving ? 'Applying…' : savedOk ? 'Applied ✓' : 'Apply Intent → Load Lock Map'}
          </button>
        </div>
      )}
    </div>
  );
}