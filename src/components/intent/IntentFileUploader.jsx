import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, FileJson, ShieldCheck, AlertTriangle, X, Loader2, Play } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { recoverIntent } from '@/utils/importIntentRecovery';

/**
 * Reusable intent file uploader.
 * Accepts a .json file, validates required fields (track_name, genre, lock_map),
 * saves it as a DeclaredIntent record, and optionally navigates to the roast.
 *
 * Props:
 *  - attachedTrackName: if provided, pre-fills the track_name field (e.g. from a session)
 *  - onAttached: callback(intent) after successful save
 *  - compact: if true, renders as a single button that opens the modal
 */
export default function IntentFileUploader({ attachedTrackName, onAttached, compact = false }) {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState('');
  const [intent, setIntent] = useState(null);
  const [errors, setErrors] = useState([]);
  const [parseError, setParseError] = useState(null);
  const [recovered, setRecovered] = useState([]);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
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
    setRecovered([]);
    let obj = null;
    try { obj = JSON.parse(text); }
    catch (e) {
      setErrors([]); setIntent(null);
      setParseError('Invalid JSON: ' + e.message);
      return;
    }
    // Recovery step: normalize any manifest (plain intent OR analysis export)
    // into a clean intent shape with defaults for missing fields, so the
    // staged intent never crashes downstream on undefined / wrong-type reads.
    const { intent: rec, recovered: recFields } = recoverIntent(obj);
    const errs = validate(rec);
    setErrors(errs);
    setRecovered(recFields);
    setIntent(errs.length ? null : rec);
  };

  const onFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => runParse(String(reader.result || ''));
    reader.readAsText(f);
    // Reset the input so the same file can be re-selected
    e.target.value = '';
  };

  const handleSave = async () => {
    if (!intent) return;
    setSaving(true);
    try {
      const created = await base44.entities.DeclaredIntent.create({
        track_name: intent.track_name,
        genre: intent.genre,
        subgenre: intent.subgenre || '',
        bpm: intent.bpm ?? null,
        bpm_skipped: intent.bpm_skipped || false,
        feel: intent.feel || '',
        emotional_arc: intent.emotional_arc || [],
        emotional_stage: intent.emotional_stage ?? null,
        flavor_tags: intent.flavor_tags || [],
        flavor_free_text: intent.flavor_free_text || '',
        vocal_style: intent.vocal_style || [],
        texture_tags: intent.texture_tags || [],
        phonetic_system: !!intent.phonetic_system,
        phonetic_protect: !!intent.phonetic_system,
        arrangement_intent: intent.arrangement_intent || '',
        arrangement_structure: Array.isArray(intent.arrangement_structure) ? intent.arrangement_structure : [],
        // PSDS timing family — dropping these on import silently reverts every
        // line to bar-math prediction (loses artist-pinned anchors + authored
        // synced lyrics). Same content-loss class as lock_map/lyrics below.
        delivery_anchors: Array.isArray(intent.delivery_anchors) ? intent.delivery_anchors : [],
        anchor_history: Array.isArray(intent.anchor_history) ? intent.anchor_history : [],
        candidate_anchors: Array.isArray(intent.candidate_anchors) ? intent.candidate_anchors : [],
        timed_lyrics: Array.isArray(intent.timed_lyrics) ? intent.timed_lyrics : [],
        ending_type: intent.ending_type || '',
        style_spec: intent.style_spec || '',
        suno_link: intent.suno_link || '',
        lock_map: intent.lock_map || [],
        lyrics: intent.lyrics || '',
        deviation_is_intentional: !!intent.deviation_is_intentional,
        sanctioned_collisions: Array.isArray(intent.sanctioned_collisions) ? intent.sanctioned_collisions : [],
        trigger_word_bans: intent.trigger_word_bans || null,
        aside_vocabulary: intent.aside_vocabulary || [],
        aside_rule: intent.aside_rule || '',
        gap_authoring_map: intent.gap_authoring_map || null,
        vocal_armor: intent.vocal_armor || null,
        bpm_anchor_policy: intent.bpm_anchor_policy || null,
        validated_element_phrases: intent.validated_element_phrases || [],
        phrase_promotion_rule: intent.phrase_promotion_rule || '',
        artifact_verdict: intent.artifact_verdict || null,
        engineering_directives: intent.engineering_directives || null,
        is_current: true,
        is_draft: false,
      });
      // Retire prior current intents for this track
      try {
        await base44.entities.DeclaredIntent.updateMany(
          { track_name: intent.track_name, is_current: true, id: { $ne: created.id } },
          { $set: { is_current: false } }
        );
      } catch (_) {}
      setSavedOk(true);
      if (onAttached) onAttached(created);
    } catch (e) {
      setParseError('Save failed: ' + (e.message || 'unknown error'));
    } finally {
      setSaving(false);
    }
  };

  const handleStartRoast = () => {
    if (!intent) return;
    sessionStorage.setItem('home_declaredIntent', JSON.stringify(intent));
    sessionStorage.setItem('home_stage', JSON.stringify('analyze'));
    sessionStorage.setItem('home_importIntent', JSON.stringify(intent));
    // Preserve the uploaded intent on Home mount — without this the mount
    // effect swaps it for the globally-latest DB DeclaredIntent.
    sessionStorage.setItem('home_forceFresh', '1');
    window.location.href = '/Home';
  };

  const reset = () => {
    setRaw('');
    setIntent(null);
    setErrors([]);
    setParseError(null);
    setSavedOk(false);
  };

  const closeModal = () => {
    setOpen(false);
    setTimeout(reset, 200);
  };

  if (compact) {
    return (
      <>
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-1.5 px-3 py-2 bg-purple-500/10 hover:bg-purple-500/20
                   border border-purple-500/30 rounded transition-all min-h-[44px] select-none"
          style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
          title="Upload intent file"
        >
          <Upload className="w-4 h-4 text-purple-400" />
          <span className="text-purple-400 font-mono text-xs font-bold hidden sm:inline">UPLOAD INTENT</span>
        </button>
        <AnimatePresence>
          {open && (
            <IntentUploadModal
              raw={raw}
              intent={intent}
              errors={errors}
              parseError={parseError}
              recovered={recovered}
              saving={saving}
              savedOk={savedOk}
              fileRef={fileRef}
              onFile={onFile}
              onParse={runParse}
              onSave={handleSave}
              onStartRoast={handleStartRoast}
              onClose={closeModal}
            />
            )}
            </AnimatePresence>
      </>
    );
  }

  return (
    <IntentUploadModal
      raw={raw}
      intent={intent}
      errors={errors}
      parseError={parseError}
      recovered={recovered}
      saving={saving}
      savedOk={savedOk}
      fileRef={fileRef}
      onFile={onFile}
      onParse={runParse}
      onSave={handleSave}
      onStartRoast={handleStartRoast}
      onClose={closeModal}
    />
  );
}

function IntentUploadModal({ raw, intent, errors, parseError, recovered, saving, savedOk, fileRef, onFile, onParse, onSave, onStartRoast, onClose }) {
  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 40 }}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      >
        <div className="bg-[#0a0a0a] border-2 border-purple-500/40 rounded-t-2xl sm:rounded-lg
                        w-full sm:max-w-lg max-h-[85vh] overflow-y-auto">
          {/* Header */}
          <div className="sticky top-0 bg-[#0a0a0a] border-b border-purple-500/20 px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileJson className="w-5 h-5 text-purple-400" />
              <span className="text-purple-400 font-mono text-sm font-bold">UPLOAD INTENT FILE</span>
            </div>
            <button onClick={onClose} className="p-2 text-purple-400/50 hover:text-purple-400">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            {/* File picker */}
            <button
              onClick={() => fileRef.current?.click()}
              className="w-full flex flex-col items-center gap-2 py-8 border-2 border-dashed border-purple-500/30 rounded-lg hover:border-purple-500/50 hover:bg-purple-500/5 transition-all"
            >
              <Upload className="w-8 h-8 text-purple-400/60" />
              <span className="text-purple-300 font-mono text-sm">Click to select a .json file</span>
              <span className="text-white/30 font-mono text-[10px]">or paste JSON below</span>
            </button>
            <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={onFile} />

            {/* Textarea */}
            <textarea
              value={raw}
              onChange={e => onParse(e.target.value)}
              rows={6}
              placeholder={'{\n  "track_name": "...",\n  "genre": "...",\n  "bpm": 143,\n  "lock_map": [{"element":"kick","hz_range":[60,120]}],\n  "style_spec": "...",\n  ...\n}'}
              className="w-full px-3 py-2 bg-black border border-white/10 rounded-lg font-mono text-xs text-white/80 placeholder-white/20 focus:border-purple-500/50 outline-none resize-y"
            />

            {/* Parse error */}
            {parseError && (
              <div className="px-3 py-2 bg-red-500/10 border border-red-500/30 rounded text-red-400 text-xs font-mono">
                {parseError}
              </div>
            )}

            {/* Validation errors */}
            {errors.length > 0 && (
              <div className="px-3 py-2 bg-red-500/10 border border-red-500/30 rounded text-red-400 text-xs font-mono">
                <div className="font-bold mb-1">VALIDATION FAILED</div>
                <ul className="space-y-0.5">{errors.map((e, i) => <li key={i}>• {e}</li>)}</ul>
              </div>
            )}

            {/* Recovered fields — the manifest was missing/wrong-typed for
                these and the fallback backfilled them so the import can proceed. */}
            {recovered.length > 0 && (
              <div className="px-3 py-2 bg-yellow-500/10 border border-yellow-500/30 rounded text-yellow-300 text-xs font-mono">
                <div className="flex items-center gap-1 font-bold mb-1"><AlertTriangle className="w-3.5 h-3.5" /> RECOVERED FIELDS</div>
                <ul className="space-y-0.5">{recovered.map((r, i) => <li key={i}>• {r}</li>)}</ul>
              </div>
            )}

            {/* Ready badge */}
            {intent && (
              <div className="px-3 py-2 bg-purple-500/10 border border-purple-500/30 rounded-lg">
                <div className="flex items-center gap-1.5 mb-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-300" />
                  <span className="text-purple-300 text-xs font-mono font-bold">READY TO ATTACH</span>
                </div>
                <p className="text-white/60 text-xs font-mono">
                  {intent.track_name} · {intent.genre}{intent.bpm ? ` · ${intent.bpm} BPM` : ''} · {intent.lock_map?.length} elements
                </p>
                {intent.style_spec && (
                  <p className="text-white/40 text-[10px] font-mono mt-1 truncate">style: {intent.style_spec.slice(0, 80)}</p>
                )}
              </div>
            )}

            {/* Success badge */}
            {savedOk && (
              <div className="px-3 py-2 bg-emerald-500/10 border border-emerald-500/30 rounded-lg flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-300 text-xs font-mono font-bold">SAVED — intent attached to {intent.track_name}</span>
              </div>
            )}

            {/* Actions */}
            {intent && !savedOk && (
              <button
                onClick={onSave}
                disabled={saving}
                className="w-full flex items-center justify-center gap-2 py-3 bg-purple-600 hover:bg-purple-500 disabled:opacity-40 rounded-lg text-white text-sm font-mono font-bold transition-colors"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileJson className="w-4 h-4" />}
                {saving ? 'Saving…' : 'Attach to Track'}
              </button>
            )}

            {savedOk && (
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={onClose}
                  className="py-3 bg-white/5 border border-white/20 text-white/70 font-mono text-sm rounded hover:bg-white/10 transition-all"
                >
                  DONE
                </button>
                <button
                  onClick={onStartRoast}
                  className="flex items-center justify-center gap-2 py-3 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00] font-mono text-sm rounded hover:bg-[#00ff00]/30 transition-all"
                >
                  <Play className="w-4 h-4" />
                  START ROAST
                </button>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </>
  );
}