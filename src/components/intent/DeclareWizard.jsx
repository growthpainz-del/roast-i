import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { ArrowLeft, Lock, RotateCcw, Shield, Cloud } from 'lucide-react';
import LockMapBuilder, { DEFAULT_LOCK_MAP } from '@/components/intent/LockMapBuilder';
import { detectPhoneticRespelling } from '@/utils/analysisEngine';
import { normalizeLockMapForSubmit } from '@/utils/freqSuggest';
import { stampLockMapProvenance } from '@/lib/lockMapProvenance';
import { recoverIntent } from '@/utils/importIntentRecovery';
import { GENRE_FAMILIES, subsForFamily } from '@/components/intent/genreData';
import ArrangementStructureBuilder from '@/components/intent/ArrangementStructureBuilder';
import QuickSectionMarker from '@/components/intent/QuickSectionMarker';
import TimedLyricsInput from '@/components/intent/TimedLyricsInput';
import TapTempoButton from '@/components/shared/TapTempoButton';
const FEELS = ['Half-time', 'Full-time', 'Swing', 'Triplet', 'Free'];
const EMOTIONS = ['Shocked', 'Frozen', 'Voyeuristic', 'Confrontational', 'Exposed', 'Euphoric', 'Melancholic', 'Tender', 'Dissociated', 'Resolved', 'Defiant', 'Numb'];
const FLAVORS = [
  { key: 'Sweet', emoji: '🍬', desc: 'bright melodies, airy highs, major key lift' },
  { key: 'Bitter', emoji: '☕', desc: 'minor chords, grit, low frequencies that linger' },
  { key: 'Salty', emoji: '🧂', desc: 'punchy drops, crisp percussion, unexpected cuts' },
  { key: 'Smoky', emoji: '🔥', desc: 'reverb warmth, analog haze, drenched atmosphere' },
  { key: 'Creamy', emoji: '🧈', desc: 'lush pads, buttery bass, full chest weight' },
  { key: 'Sour', emoji: '🍋', desc: 'dissonance, tension, unresolved chords' },
  { key: 'Spicy', emoji: '🌶️', desc: 'distortion, aggression, high energy peaks' },
  { key: 'Dark', emoji: '🍫', desc: 'sub-heavy, brooding, minimal top end' },
];
const VOCALS = ['Intimate', 'Breathy', 'Airy', 'Dry', "Close-mic'd", 'Distant', 'Processed', 'Raw', 'Doubled', 'Whispered', 'Belted', 'Spoken'];
const ENDINGS = ['Cold Stop', 'Fade Out', 'Loop', 'Unresolved', 'Build Drop'];
const BPM_REF = [
  { min: 60, max: 70, song: '"Hotline Bling" Drake', note: 'slow grind / minimal' },
  { min: 70, max: 80, song: '"Bad Guy" Billie Eilish', note: 'dark pop / halftime feel' },
  { min: 80, max: 90, song: '"Mood" 24kGoldn', note: 'trap bounce / laid back' },
  { min: 90, max: 100, song: "\"God's Plan\" Drake", note: 'midtempo trap / anthem' },
  { min: 100, max: 110, song: '"Blinding Lights" The Weeknd', note: 'synth pop / driving' },
  { min: 110, max: 120, song: '"Savage" Megan Thee Stallion', note: 'club trap / confident' },
  { min: 120, max: 128, song: '"Levitating" Dua Lipa', note: 'dance pop / euphoric' },
  { min: 128, max: 135, song: '"Titanium" David Guetta', note: 'EDM / peak energy' },
  { min: 135, max: 145, song: '"Sicko Mode" Travis Scott', note: 'variable tempo / chaotic' },
  { min: 145, max: 160, song: '"Goliath" Disclosure', note: 'UK bass / high tension' },
];

const STEPS = [
  { num: 1, key: 'track' }, { num: 2, key: 'genre' }, { num: 3, key: 'subgenre' },
  { num: 4, key: 'bpm' }, { num: 5, key: 'feel' }, { num: 6, key: 'arc' },
  { num: 6.5, key: 'flavor' }, { num: 7, key: 'vocal' }, { num: 8, key: 'phonetic' },
  { num: 9, key: 'arrangement' }, { num: 9.5, key: 'arrangement_structure' }, { num: 10, key: 'ending' }, { num: 11, key: 'style' },
  { num: 11.5, key: 'lockmap' }, { num: 12, key: 'deviation' }, { num: 13, key: 'lyrics' }, { num: 'Review', key: 'summary' },
];

function freshLockMap() {
  return DEFAULT_LOCK_MAP.map(e => ({ element: e.element, hz_range: [e.hz_range[0], e.hz_range[1]] }));
}

const DEFAULT_DRAFT = {
  track_name: '', arch_id: '', genre: '', subgenre: '', bpm: '', bpmSkipped: false, feel: '',
  emotional_arc: [], emotional_stage: null, flavor_tags: [], flavor_free_text: '', vocal_style: [], vocal_notes: '',
  texture_tags: [], phonetic_system: false, arrangement_intent: '', arrangement_structure: [], ending_type: '', style_spec: '',
  deviation_is_intentional: false, lyrics: '', timed_lyrics: [], suno_link: '',
  lock_map: freshLockMap(),
};

function fromIntent(intent) {
  if (!intent) return { ...DEFAULT_DRAFT };
  return {
    ...DEFAULT_DRAFT,
    track_name: intent.track_name || '',
    suno_link: intent.suno_link || '',
    arch_id: intent.arch_id || '',
    genre: intent.genre || '',
    subgenre: intent.subgenre || '',
    bpm: intent.bpm == null ? '' : intent.bpm,
    bpmSkipped: intent.bpm == null,
    feel: intent.feel || '',
    emotional_arc: intent.emotional_arc || (intent.emotional_target ? intent.emotional_target.split(' → ') : []),
    emotional_stage: intent.emotional_stage ?? null,
    flavor_tags: intent.flavor_tags || [],
    flavor_free_text: intent.flavor_free_text || '',
    vocal_style: Array.isArray(intent.vocal_style_tags) ? intent.vocal_style_tags
      : Array.isArray(intent.vocal_style) ? intent.vocal_style
      : (typeof intent.vocal_style === 'string' && intent.vocal_style.trim()) ? intent.vocal_style.split(',').map(s => s.trim()).filter(Boolean)
      : [],
    texture_tags: Array.isArray(intent.texture_tags) ? intent.texture_tags : (intent.texture_tags ? String(intent.texture_tags).split(',').map(s => s.trim()).filter(Boolean) : []),
    phonetic_system: !!(intent.phonetic_system ?? intent.phonetic_protect) || detectPhoneticRespelling(intent.lyrics || intent._lyrics || ''),
    arrangement_intent: intent.arrangement_intent || '',
    arrangement_structure: Array.isArray(intent.arrangement_structure) ? intent.arrangement_structure : [],
    ending_type: intent.ending_type || '',
    style_spec: intent.style_spec || '',
    deviation_is_intentional: !!intent.deviation_is_intentional,
    lyrics: intent.lyrics || intent._lyrics || '',
    timed_lyrics: Array.isArray(intent.timed_lyrics) ? intent.timed_lyrics : [],
    lock_map: normalizeLockMapForSubmit(
      Array.isArray(intent.lock_map) && intent.lock_map.length
        ? intent.lock_map.map(e => ({ element: e.element || '', hz_range: [e.hz_range?.[0] ?? 0, e.hz_range?.[1] ?? 0] }))
        : freshLockMap()
    ),
  };
}

function Tile({ active, onClick, children }) {
  return (
    <button type="button" onClick={onClick}
      className={`w-full text-left px-4 py-3 rounded border font-mono text-sm transition-all ${active ? 'bg-[#00ff00]/20 border-[#00ff00] text-[#00ff00]' : 'bg-black/40 border-[#00ff00]/20 text-white/80 hover:border-[#00ff00]/50'}`}>
      {children}
    </button>
  );
}

export default function DeclareWizard({ onSubmit, initialIntent, skipToReview = false, quickMode = false, quickAudio = null }) {
  // QUICK MODE (live submissions): same component, same declared_intent output —
  // only the tap-answerable steps are shown. Typed steps are skipped: their
  // fields arrive prefilled from the fan's submission (generation prompt,
  // lyrics, vibe tags) or stay blank, and blank means the roast stays silent —
  // it never guesses. No studio DB writes; the live flow persists via
  // frenzySubmission's lock_intent action.
  const QUICK_KEYS = ['genre', 'feel', 'arc', 'ending', 'arrangement_structure', 'summary'];
  const steps = quickMode ? STEPS.filter(s => QUICK_KEYS.includes(s.key)) : STEPS;
  const summaryIdx = steps.findIndex(s => s.key === 'summary');
  // EDIT EXISTING: opened from the intent header / post-roast EDIT INTENT button
  // with the current locked intent. Seed the form from it and skip ALL draft
  // save/restore so a stale local/cloud draft can't overwrite the live intent,
  // and the in-progress edit isn't persisted as a draft that later pollutes a
  // fresh wizard. Distinct from skipToReview (import flow): we stay navigable
  // from step 0 so the artist can edit through, not jump to summary.
  const editExisting = !skipToReview && !!initialIntent;
  // Quick mode fans are anonymous — never persist or restore studio drafts.
  const skipPersist = skipToReview || editExisting || quickMode;
  const [idx, setIdx] = useState(() => {
    if (skipToReview) return summaryIdx;
    if (editExisting || quickMode) return 0;
    const s = localStorage.getItem('wizard_step');
    if (s) {
      try {
        const n = JSON.parse(s);
        if (typeof n !== 'number' || !isFinite(n)) return 0;
        return Math.min(Math.max(Math.floor(n), 0), STEPS.length - 1);
      } catch { localStorage.removeItem('wizard_step'); return 0; }
    }
    return 0;
  });
  const [draft, setDraft] = useState(() => {
    // IMPORT INTENT: populate the draft from the imported intent, ignore any stale local draft.
    if (skipToReview) return fromIntent(initialIntent);
    // EDIT EXISTING: seed from the live intent, ignore any stale local draft.
    if (editExisting) return fromIntent(initialIntent);
    // QUICK MODE: the fan's submission prefill is the seed — never restore a stale draft.
    if (quickMode) return fromIntent(initialIntent);
    const saved = localStorage.getItem('wizard_draft');
    if (saved) { try { return { ...DEFAULT_DRAFT, ...JSON.parse(saved) }; } catch {} }
    return fromIntent(initialIntent);
  });
  const [confirming, setConfirming] = useState(false);
  const [lockMapWarning, setLockMapWarning] = useState(false);
  const [expandedLyrics, setExpandedLyrics] = useState(false);
  const [inheritedSanctions, setInheritedSanctions] = useState([]);
  const [draftRestored, setDraftRestored] = useState(() => {
    try { return !quickMode && !!localStorage.getItem('wizard_draft'); } catch { return false; }
  });
  const [draftId, setDraftId] = useState(null);
  const [cloudSaving, setCloudSaving] = useState(false);
  const [cloudSaved, setCloudSaved] = useState(false);
  // Provenance stamp from LockMapBuilder — written when the builder derives
  // elements from the style_spec. Carried forward at lock time; never
  // recomputed there (see handleConfirm). Null until the builder stamps.
  const [lockMapProvenance, setLockMapProvenance] = useState(null);
  // §2.2 — proposed_elements from the track's most recent DeclaredIntent, fed
  // to LockMapBuilder as confirm-chips. Fetched alongside the other
  // track-name-keyed side fetches (version preview, inherited sanctions).
  const [proposedElements, setProposedElements] = useState([]);
  const skipCloud = useRef(true);
  const saveTimer = useRef(null);

  // Keep localStorage as an instant local cache (skipped in import-review mode —
  // imported intents are for immediate confirm, not draft persistence)
  useEffect(() => {
    if (skipPersist) return;
    localStorage.setItem('wizard_step', JSON.stringify(idx));
    localStorage.setItem('wizard_draft', JSON.stringify(draft));
  }, [idx, draft, skipToReview, editExisting]);

  // On mount: try to restore an incomplete draft from the database (cross-device).
  // Skipped in import-review mode AND edit-existing mode — the live intent is
  // the source of truth, not a stale draft.
  useEffect(() => {
    if (skipPersist) return;
    let cancelled = false;
    (async () => {
      try {
        const drafts = await base44.entities.DeclaredIntent.filter({ is_draft: true }, '-updated_date', 1);
        const dbDraft = drafts && drafts[0];
        if (cancelled || !dbDraft) return;
        const restored = {
          track_name: dbDraft.track_name || '',
          genre: dbDraft.genre || '',
          subgenre: dbDraft.subgenre || '',
          bpm: dbDraft.bpm == null ? '' : dbDraft.bpm,
          bpmSkipped: !!dbDraft.bpm_skipped,
          feel: dbDraft.feel || '',
          emotional_arc: dbDraft.emotional_arc || [],
          flavor_tags: dbDraft.flavor_tags || [],
          flavor_free_text: dbDraft.flavor_free_text || '',
          vocal_style: dbDraft.vocal_style || [],
          vocal_notes: '',
          texture_tags: dbDraft.texture_tags || [],
          phonetic_system: !!dbDraft.phonetic_system,
          arrangement_intent: dbDraft.arrangement_intent || '',
          arrangement_structure: dbDraft.arrangement_structure || [],
          ending_type: dbDraft.ending_type || '',
          style_spec: dbDraft.style_spec || '',
          deviation_is_intentional: !!dbDraft.deviation_is_intentional,
          suno_link: dbDraft.suno_link || '',
          lyrics: dbDraft.lyrics || '',
          lock_map: normalizeLockMapForSubmit(
            Array.isArray(dbDraft.lock_map) && dbDraft.lock_map.length
              ? dbDraft.lock_map.map(e => ({ element: e.element || '', hz_range: [e.hz_range?.[0] ?? 0, e.hz_range?.[1] ?? 0] }))
              : freshLockMap()
          ),
        };
        setDraftId(dbDraft.id);
        setDraft({ ...DEFAULT_DRAFT, ...restored });
        if (typeof dbDraft.draft_step === 'number') {
          setIdx(Math.min(Math.max(dbDraft.draft_step, 0), STEPS.length - 1));
        }
        setDraftRestored(true);
        skipCloud.current = true; // don't immediately re-save what we just loaded
      } catch { /* offline / no draft — fall back to local cache */ }
    })();
    return () => { cancelled = true; };
  }, []);

  // Debounced auto-save of the draft to the database (skipped in import-review mode
  // so the imported intent creates a FRESH record on confirm, never reusing a draft)
  useEffect(() => {
    if (skipPersist) return;
    if (skipCloud.current) { skipCloud.current = false; return; }
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      // Don't save a truly empty draft
      const hasContent = draft.track_name.trim() || draft.genre || draft.subgenre.trim() || draft.lyrics.trim() || draft.style_spec.trim();
      if (!hasContent) return;
      setCloudSaving(true); setCloudSaved(false);
      const payload = {
        track_name: draft.track_name.trim() || 'Untitled Draft',
        genre: draft.genre || 'Trap',
        subgenre: draft.subgenre.trim(),
        bpm: draft.bpmSkipped ? null : (draft.bpm !== '' ? Number(draft.bpm) : null),
        bpm_skipped: draft.bpmSkipped,
        feel: draft.feel,
        emotional_arc: draft.emotional_arc,
        flavor_tags: draft.flavor_tags,
        flavor_free_text: draft.flavor_free_text.trim(),
        vocal_style: draft.vocal_style,
        texture_tags: draft.texture_tags || [],
        phonetic_system: draft.phonetic_system,
        arrangement_intent: draft.arrangement_intent.trim(),
        arrangement_structure: draft.arrangement_structure || [],
        ending_type: draft.ending_type,
        style_spec: draft.style_spec.trim(),
        deviation_is_intentional: draft.deviation_is_intentional,
        lyrics: draft.lyrics,
        suno_link: (draft.suno_link || '').trim(),
        lock_map: draft.lock_map,
        is_draft: true,
        is_current: false,
        draft_step: idx,
      };
      try {
        if (draftId) {
          await base44.entities.DeclaredIntent.update(draftId, payload);
        } else {
          const rec = await base44.entities.DeclaredIntent.create(payload);
          if (rec && rec.id) setDraftId(rec.id);
        }
        setCloudSaved(true);
      } catch { /* DB unavailable — local cache still holds the draft */ }
      finally { setCloudSaving(false); }
    }, 1200);
    return () => clearTimeout(saveTimer.current);
  }, [draft, idx, draftId, editExisting]);

  const set = (patch) => setDraft(d => ({ ...d, ...patch }));
  const cur = steps[idx] || steps[0];
  const isSummary = cur.key === 'summary';
  const progress = isSummary ? 100 : quickMode ? Math.round(((idx + 1) / steps.length) * 100) : Math.round((cur.num / 13) * 100);
  const phoneticIdx = STEPS.findIndex(s => s.key === 'phonetic');
  const showPhoneticBadge = draft.phonetic_system && idx >= phoneticIdx;

  const valid = () => {
    switch (cur.key) {
      case 'track': return draft.track_name.trim().length > 0;
      case 'genre': return !!draft.genre;
      case 'subgenre': return draft.subgenre.trim().length > 0;
      case 'bpm': return draft.bpmSkipped || (draft.bpm !== '' && !isNaN(Number(draft.bpm)));
      // Quick mode: blank feel/arc = the roast stays silent on it, never blocks.
      case 'feel': return quickMode ? true : !!draft.feel;
      case 'arc': return quickMode ? true : draft.emotional_arc.length > 0;
      case 'flavor': return draft.flavor_tags.length > 0 || draft.flavor_free_text.trim().length > 0;
      case 'vocal': return draft.vocal_style.length > 0 || draft.vocal_notes.trim().length > 0;
      case 'phonetic': return true;
      case 'arrangement': return draft.arrangement_intent.trim().length > 0;
      case 'arrangement_structure': return true; // optional checkable map — never blocks the wizard
      case 'ending': return quickMode ? true : !!draft.ending_type;
      case 'style': return draft.style_spec.trim().length > 0;
      case 'lockmap': return Array.isArray(draft.lock_map) && draft.lock_map.length >= 2;
      case 'deviation': return true;
      case 'lyrics': return draft.lyrics.trim().length > 0;
      default: return true;
    }
  };

  const goToKey = (key) => setIdx(steps.findIndex(s => s.key === key));
  const next = () => { if (idx < steps.length - 1) setIdx(idx + 1); };
  const back = () => { if (idx > 0) setIdx(idx - 1); };

  const toggleArr = (field, val) => {
    const arr = draft[field];
    set({ [field]: arr.includes(val) ? arr.filter(v => v !== val) : [...arr, val] });
  };
  // ordered toggle (flavor + emotional arc) — remove if present, else append (order = selection order)
  const toggleOrdered = (field, val) => {
    const arr = draft[field];
    set({ [field]: arr.includes(val) ? arr.filter(v => v !== val) : [...arr, val] });
  };

  const [versionPreview, setVersionPreview] = useState('1.0');

  // Lineage key (§2.4): arch_id is the stable lineage identity (survives
  // renames); track_name is the legacy fallback for first-version / pre-arch_id
  // records. Once the draft carries an arch_id (loaded from an existing intent),
  // ALL version-bump lookups key on it so a mid-session rename can't break
  // lineage.
  const lineageQuery = (extra = {}) =>
    draft.arch_id ? { arch_id: draft.arch_id, ...extra } : { track_name: draft.track_name.trim(), ...extra };

  // Preview the next version number for the current track name
  useEffect(() => {
    if (quickMode) return;
    let cancelled = false;
    (async () => {
      try {
        const existing = await base44.entities.DeclaredIntent.filter(
          lineageQuery({ is_draft: false }),
          '-created_date', 50
        );
        if (cancelled || !existing || existing.length === 0) { setVersionPreview('1.0'); return; }
        const versions = existing.map(r => parseFloat(r.version)).filter(v => !isNaN(v));
        if (versions.length === 0) { setVersionPreview('1.0'); return; }
        const max = Math.max(...versions);
        const major = Math.floor(max);
        const minor = Math.round((max - major) * 10) + 1;
        setVersionPreview(`${major}.${minor}`);
      } catch { setVersionPreview('1.0'); }
    })();
    return () => { cancelled = true; };
  }, [draft.track_name]);

  // Fetch prior is_current sanctions for the prune step on the summary screen.
  // The artist sees what would be carried forward and can drop stale rulings
  // before locking — prevents append-only union across version history.
  useEffect(() => {
    if (quickMode) return;
    let cancelled = false;
    (async () => {
      const name = draft.track_name.trim();
      if (!draft.arch_id && !name) { setInheritedSanctions([]); return; }
      try {
        const prior = await base44.entities.DeclaredIntent.filter(
          lineageQuery({ is_current: true, is_draft: false }),
          '-created_date', 1
        );
        if (cancelled || !prior || prior.length === 0) { setInheritedSanctions([]); return; }
        const sc = Array.isArray(prior[0].sanctioned_collisions) ? prior[0].sanctioned_collisions : [];
        setInheritedSanctions(sc.map(entry => ({ entry, keep: true })));
      } catch { setInheritedSanctions([]); }
    })();
    return () => { cancelled = true; };
  }, [draft.track_name]);

  // §2.2 — load proposed_elements from the most recent DeclaredIntent for this
  // track so the lock-map step can offer them as confirm-chips. Prefers
  // is_current; falls back to most recent (covers the draft record the pre-scan
  // panel wrote to during authoring).
  useEffect(() => {
    if (quickMode) return;
    let cancelled = false;
    (async () => {
      const name = draft.track_name.trim();
      if (!name) { setProposedElements([]); return; }
      try {
        const recs = await base44.entities.DeclaredIntent.filter({ track_name: name }, '-created_date', 10);
        if (cancelled) return;
        const target = (recs || []).find((r) => r.is_current) || (recs || [])[0];
        setProposedElements(Array.isArray(target?.proposed_elements) ? target.proposed_elements : []);
      } catch { setProposedElements([]); }
    })();
    return () => { cancelled = true; };
  }, [draft.track_name]);

  // LOCK_MAP BLEED FIX (2026-08-05 corpus audit): when the user switches
  // track_name, the draft's lock_map still holds the PREVIOUS track's derived
  // element set (Home.jsx auto-restores the latest intent on mount, so the
  // wizard opens with the prior track's lock_map). LockMapBuilder only merges
  // suggestions — it never clears — so switching to Dream Life left Fly Daddy's
  // trance_chords/vocal_chops in the draft. On track_name change, reset the
  // lock_map to the default set so LockMapBuilder re-suggests for the new
  // track. Skips the initial populate (ref guards the first render).
  const prevTrackName = useRef(draft.track_name);
  useEffect(() => {
    if (prevTrackName.current === draft.track_name) return;
    prevTrackName.current = draft.track_name;
    set({ lock_map: freshLockMap() });
  }, [draft.track_name]);

  // IMPORT-REVIEW JSON EDITOR — an uploaded intent can be tweaked right here on
  // the review screen instead of forcing the artist through the 13-step
  // wizard. The raw JSON stays editable; every change re-derives the draft (so
  // the summary preview + lock-map validity stay live) and importRawRef holds
  // the full parsed object so non-wizard fields (delivery_anchors,
  // engineering_directives, sanctioned_collisions, …) survive the lock
  // instead of being dropped by buildIntent's wizard-only output.
  const [jsonText, setJsonText] = useState(() => skipToReview && initialIntent ? JSON.stringify(initialIntent, null, 2) : '');
  const [jsonError, setJsonError] = useState(null);
  const importRawRef = useRef(skipToReview && initialIntent ? initialIntent : null);
  const handleJsonEdit = (text) => {
    setJsonText(text);
    let obj = null;
    try { obj = JSON.parse(text); }
    catch (e) { setJsonError('Invalid JSON: ' + e.message); return; }
    setJsonError(null);
    const { intent: parsed } = recoverIntent(obj);
    importRawRef.current = parsed;
    // Keep the lock-map-bleed guard from firing on a JSON-driven track_name
    // change — the JSON is the source of truth here, not a track switch.
    prevTrackName.current = parsed.track_name || prevTrackName.current;
    setDraft(fromIntent(parsed));
  };

  const buildIntent = () => {
    const vocalArr = [...draft.vocal_style];
    if (draft.vocal_notes.trim()) vocalArr.push(draft.vocal_notes.trim());
    return {
      track_name: draft.track_name.trim(),
      genre: draft.genre,
      subgenre: draft.subgenre.trim(),
      bpm: draft.bpmSkipped ? null : (draft.bpm !== '' ? Number(draft.bpm) : null),
      feel: draft.feel,
      emotional_target: draft.emotional_arc.join(' → '),
      emotional_arc: draft.emotional_arc,
      emotional_stage: draft.emotional_stage ?? null,
      flavor_tags: draft.flavor_tags,
      flavor_free_text: draft.flavor_free_text.trim(),
      vocal_style: vocalArr.join(', '),
      vocal_style_tags: vocalArr,
      texture_tags: draft.texture_tags || [],
      phonetic_system: draft.phonetic_system,
      phonetic_protect: draft.phonetic_system,
      arrangement_intent: draft.arrangement_intent.trim(),
      arrangement_structure: draft.arrangement_structure || [],
      ending_type: draft.ending_type,
      style_spec: draft.style_spec.trim(),
      deviation_is_intentional: draft.deviation_is_intentional,
      lyrics: draft.lyrics,
      _lyrics: draft.lyrics,
      timed_lyrics: Array.isArray(draft.timed_lyrics) ? draft.timed_lyrics : [],
      suno_link: (draft.suno_link || '').trim(),
      lock_map: draft.lock_map,
    };
  };

  // Submit-time guard: block lock if any lock_map entry has a [0,0] or degenerate
  // Hz range. Catches mobile tap-to-submit that skips handleNameBlur (the name-blur
  // auto-suggest never fires, so the range stays [0,0]). Better to die here at
  // declare time than surface as a null peak at analysis time.
  const lockMapInvalid = draft.lock_map.some(e => {
    const r = e.hz_range || [];
    return !r[0] || !r[1] || r[1] <= r[0];
  });

  const handleConfirm = async () => {
    if (confirming) return;
    if (lockMapInvalid) { setLockMapWarning(true); return; }
    setLockMapWarning(false);
    setConfirming(true);
    const intent = buildIntent();
    // QUICK MODE: no studio DB writes — the live flow persists server-side via
    // frenzySubmission lock_intent. An uploaded intent JSON's non-wizard fields
    // (lock_map, delivery_anchors, …) ride along through importRawRef.
    if (quickMode) {
      setConfirming(false);
      onSubmit({ ...(importRawRef.current || {}), ...intent });
      return;
    }
    try {
      // Auto-increment version: find existing locked intents for this track, bump minor
      let version = '1.0';
      try {
        const existing = await base44.entities.DeclaredIntent.filter(
          lineageQuery({ is_draft: false }),
          '-created_date', 50
        );
        if (existing && existing.length > 0) {
          const versions = existing
            .map(r => parseFloat(r.version))
            .filter(v => !isNaN(v));
          if (versions.length > 0) {
            const max = Math.max(...versions);
            const major = Math.floor(max);
            const minor = Math.round((max - major) * 10) + 1;
            version = `${major}.${minor}`;
          }
        }
      } catch { /* DB unavailable — default to 1.0 */ }
      // 1c — Carry forward EVERYTHING from the prior is_current record, then overlay the delta.
      // Full clone-then-overlay: prior-version fields not surfaced in the wizard draft
      // (suno_link, delivery_anchors, anchor_history, candidate_anchors, engineering_directives,
      // validated_element_phrases, etc.) survive a version bump instead of being silently dropped.
      // The artist reviewed and pruned sanctions on the summary screen; only kept rulings migrate.
      const keptSanctions = inheritedSanctions.filter(s => s.keep).map(s => s.entry);
      let priorClone = {};
      try {
        const prior = await base44.entities.DeclaredIntent.filter(
          lineageQuery({ is_current: true, is_draft: false }),
          '-created_date', 1
        );
        if (prior && prior[0]) {
          priorClone = { ...prior[0] };
          ['id', 'created_date', 'updated_date', 'created_by_id', 'is_current', 'is_draft', 'draft_step', 'version'].forEach(k => delete priorClone[k]);
        }
      } catch { /* DB unavailable — start from empty */ }

      // Demote any existing is_current intents for this track — only one current version at a time.
      //
      // 2026-08-11: confirmed root cause of a duplicate-is_current fork.
      // lineageQuery() prefers arch_id when draft.arch_id is set, falling back
      // to track_name only when it's absent. That's correct for records that
      // consistently HAVE arch_id, but any record created before arch_id
      // rollout carries arch_id: null — and once THIS session's draft.arch_id
      // gets set, the demotion query becomes {arch_id: "<slug>", ...}, which
      // silently excludes those null-arch_id legacy records. They stay
      // is_current: true forever while a new record is created also
      // is_current: true — two "current" versions of the same track,
      // diverging from that point on (this exact failure produced two
      // separate is_current DeclaredIntent records for the same track
      // tonight). Fix: demote by BOTH arch_id and track_name explicitly,
      // never just one or the other, so legacy records without arch_id are
      // always caught regardless of what this session's draft carries.
      try {
        const demoteQuery = draft.arch_id
          ? { is_current: true, is_draft: false, $or: [{ arch_id: draft.arch_id }, { track_name: draft.track_name.trim() }] }
          : lineageQuery({ is_current: true, is_draft: false });
        await base44.entities.DeclaredIntent.updateMany(
          demoteQuery,
          { $set: { is_current: false } }
        );
      } catch { /* DB unavailable — continue */ }
      // Smart carry-forward: only reuse the prior version's Suno link when this
      // lock is a true version bump of the SAME track (same arch_id lineage AND
      // the track name is unchanged). On a rename, leave it empty — the arch_id
      // lineage auto-pull (AutoPullSunoBanner / TrackList overlay) still finds
      // the link from the prior record so it's never orphaned, and a deliberate
      // clear in the wizard sticks instead of being silently re-pulled from
      // history.
      const sameTrackBump = !!(priorClone.arch_id && draft.arch_id
        && priorClone.arch_id === draft.arch_id
        && priorClone.track_name === draft.track_name.trim());
      const carryForwardLink = sameTrackBump ? (priorClone.suno_link || null) : null;
      const payload = {
        ...priorClone,
        // IMPORT-REVIEW: carry the full edited JSON through the lock so fields
        // the wizard doesn't model (delivery_anchors, engineering_directives,
        // candidate_anchors, trigger_word_bans, …) survive. Explicit
        // assignments below override these for the wizard-modeled fields.
        ...(importRawRef.current || {}),
        track_name: intent.track_name, version, genre: intent.genre, subgenre: intent.subgenre,
        bpm: intent.bpm, bpm_skipped: draft.bpmSkipped, feel: intent.feel,
        emotional_arc: intent.emotional_arc, emotional_stage: intent.emotional_stage, flavor_tags: intent.flavor_tags, flavor_free_text: intent.flavor_free_text,
        vocal_style: intent.vocal_style_tags, texture_tags: intent.texture_tags,
        phonetic_system: intent.phonetic_system, phonetic_protect: intent.phonetic_protect,
        arrangement_intent: intent.arrangement_intent, arrangement_structure: intent.arrangement_structure || [], ending_type: intent.ending_type,
        style_spec: intent.style_spec, deviation_is_intentional: intent.deviation_is_intentional,
        lyrics: intent.lyrics, timed_lyrics: intent.timed_lyrics, lock_map: intent.lock_map,
        // VERSION-BUMP CARRY-FORWARD: a rename / new version often locks with
        // an empty wizard suno_link field. Don't overwrite the prior version's
        // link with empty — fall back to priorClone so the render URL survives
        // a track-name change (the arch_id lineage stays connected to its Suno
        // render instead of being silently orphaned).
        suno_link: intent.suno_link || carryForwardLink, is_current: true, is_draft: false, draft_step: null,
      };
      // Sanctions: pruned set wins when the artist reviewed them; otherwise carry the clone's.
      if (inheritedSanctions.length > 0) {
        payload.sanctioned_collisions = keptSanctions;
      } else if (priorClone.sanctioned_collisions) {
        payload.sanctioned_collisions = priorClone.sanctioned_collisions;
      }
      // LOCK_MAP PROVENANCE: the stamp is written by LockMapBuilder when it
      // derives elements from a style_spec (fresh derivation). Lock time does
      // NOT recompute or overwrite it — it only carries the builder's stamp
      // forward. When the builder didn't stamp (no auto-suggest, or a carried
      // map with no re-derivation), the prior intent's stamp carries forward
      // via priorClone (inherited), or is absent (unverified at roast). This
      // prevents the laundering bug where lock time hashed the CURRENT spec
      // onto a map derived from a DIFFERENT spec — the bled map would then
      // read as derived-and-verified, the exact record you'd want excluded.
      if (lockMapProvenance) {
        payload.lock_map_provenance = lockMapProvenance;
      }
      // EXPLICIT ANCHOR CARRY-FORWARD (§1.1): the broad priorClone spread moves
      // these today, but the explicit assignment guarantees the Vocal DAWgI
      // anchor fields survive any future narrowing of priorClone and documents
      // them as protected. The 2026-08-06 persistence bug showed anchors
      // vanishing across a version bump — make the carry-forward unmissable.
      if (Array.isArray(priorClone.delivery_anchors)) payload.delivery_anchors = priorClone.delivery_anchors;
      if (Array.isArray(priorClone.anchor_history)) payload.anchor_history = priorClone.anchor_history;
      if (Array.isArray(priorClone.candidate_anchors)) payload.candidate_anchors = priorClone.candidate_anchors;
      // AUTO-STAMP PROVENANCE (§1.2): every locked intent gets a spec
      // fingerprint so it never sits at source:"none" / unverified at roast
      // time. The builder stamps on fresh derivation; an inherited stamp
      // carries via priorClone. If neither produced a valid fingerprint
      // (manual map, no auto-suggest), stamp from the current style_spec.
      // Never OVERWRITES a valid existing stamp — that would launder a stale
      // (wrong-spec) map as derived, the exact bug the provenance system
      // exists to catch.
      const hasValidStamp = (p) => p && p.spec_fingerprint && p.source && p.source !== 'none';
      if (!hasValidStamp(payload.lock_map_provenance)) {
        payload.lock_map_provenance = stampLockMapProvenance(intent.style_spec);
      }
      // MINT arch_id (§2.2): if no arch_id carried from the prior version (via
      // priorClone spread) or the loaded draft, mint one now so every locked
      // intent — and every Analysis derived from it — carries the lineage
      // identity from day one. Slug matches ArchitectProject.arch_id format so
      // a same-named project + intent implicitly link.
      if (!payload.arch_id) {
        const slug = (intent.track_name || draft.track_name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        if (slug) payload.arch_id = slug;
      }
      // APPEND-ONLY GUARD: locked intents are never updated in place. The
      // draftId path only ever promotes a draft (is_draft: true) to a locked
      // record — it never overwrites an already-locked intent. Do NOT
      // "optimise" this into an update of an existing locked record: that
      // destroys the ability to compute shift-delta retroactively (render N-1's
      // spec would be gone). A new version always creates a new record.
      let rec;
      if (draftId) {
        rec = await base44.entities.DeclaredIntent.update(draftId, payload);
        rec = { id: draftId, ...rec };
      } else {
        rec = await base44.entities.DeclaredIntent.create(payload);
      }
      if (rec && rec.id) {
        sessionStorage.setItem('currentIntentId', rec.id);
        intent._intent_id = rec.id;
        intent.version = version;
        if (payload.arch_id) intent.arch_id = payload.arch_id;
      }
    } catch (e) { /* DB write failed — session intent still proceeds */ }
    localStorage.removeItem('wizard_step');
    localStorage.removeItem('wizard_draft');
    setDraftRestored(false);
    onSubmit(intent);
  };

  const bpmNum = draft.bpm !== '' ? Number(draft.bpm) : NaN;
  const bpmRefs = (() => {
    if (draft.bpmSkipped || isNaN(bpmNum)) return [];
    let matchIdx = BPM_REF.findIndex(r => bpmNum >= r.min && bpmNum < r.max);
    if (matchIdx === -1) matchIdx = bpmNum < 60 ? 0 : BPM_REF.length - 1;
    const out = [];
    for (const i of [matchIdx - 1, matchIdx, matchIdx + 1]) if (i >= 0 && i < BPM_REF.length) out.push(BPM_REF[i]);
    return out;
  })();

  const renderBody = () => {
    switch (cur.key) {
      case 'track':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-1">What's this track called?</h2>
            <input autoFocus value={draft.track_name} onChange={e => set({ track_name: e.target.value })}
              placeholder="Track name" className="w-full px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-lg text-white focus:border-[#00ff00] outline-none" />
            <div className="mt-4">
              <h3 className="text-xs font-mono text-[#00ff00]/60 mb-1.5 uppercase tracking-wider">Suno render link (optional)</h3>
              <input value={draft.suno_link || ''} onChange={e => set({ suno_link: e.target.value })}
                placeholder="https://suno.com/song/..." className="w-full px-4 py-2.5 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-sm text-white focus:border-[#00ff00] outline-none" />
              <p className="mt-1.5 font-mono text-[11px] text-white/40">Paste the Suno URL for this render so the roaster can auto-pull it. Editable — change it here to swap renders between versions.</p>
            </div>
          </>
        );
      case 'genre':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-3">What genre is this?</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
              {GENRE_FAMILIES.map(g => <Tile key={g} active={draft.genre === g} onClick={() => set({ genre: g })}>{g}</Tile>)}
            </div>
            <input value={draft.genre} onChange={e => set({ genre: e.target.value })} placeholder="Or type a custom genre"
              className="w-full px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-sm text-white focus:border-[#00ff00] outline-none" />
          </>
        );
      case 'subgenre':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-1">Give it a vibe tag — what's the sonic world?</h2>
            <p className="text-[#00ff00]/50 font-mono text-xs mb-3">{draft.genre ? `Tap a ${draft.genre} sub-genre or write your own.` : 'e.g. Nocturnal Club / Ethereal Trap'}</p>
            {draft.genre && subsForFamily(draft.genre).length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                {subsForFamily(draft.genre).map(s => <Tile key={s} active={draft.subgenre === s} onClick={() => set({ subgenre: s })}>{s}</Tile>)}
              </div>
            )}
            <input autoFocus value={draft.subgenre} onChange={e => set({ subgenre: e.target.value })}
              placeholder="Vibe tag" className="w-full px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-lg text-white focus:border-[#00ff00] outline-none" />
          </>
        );
      case 'bpm':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-3">What BPM did you target?</h2>
            <div className="flex items-center gap-4 mb-2">
              <input type="number" inputMode="numeric" value={draft.bpm}
                onFocus={() => { if (draft.bpmSkipped) set({ bpmSkipped: false }); }}
                onChange={e => set({ bpm: e.target.value, bpmSkipped: false })}
                className="w-32 px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-lg text-white focus:border-[#00ff00] outline-none" />
              <input type="range" min="60" max="160" value={draft.bpm === '' ? 90 : Number(draft.bpm)}
                onChange={e => set({ bpm: e.target.value, bpmSkipped: false })} className="flex-1 accent-[#00ff00]" />
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <button onClick={() => set({ bpmSkipped: !draft.bpmSkipped, bpm: draft.bpmSkipped ? draft.bpm : '' })}
                className={`px-3 py-1.5 rounded font-mono text-xs border transition-all ${draft.bpmSkipped ? 'bg-[#00ff00]/20 border-[#00ff00] text-[#00ff00]' : 'border-[#00ff00]/30 text-[#00ff00]/60 hover:bg-[#00ff00]/10'}`}>
                {draft.bpmSkipped ? '✓ Let the roaster detect it' : 'Let the roaster detect it'}
              </button>
              <TapTempoButton onBpm={(b) => set({ bpm: String(b), bpmSkipped: false })} />
            </div>
            {!draft.bpmSkipped && bpmRefs.length > 0 && (
              <div className="mt-4 space-y-1.5">
                {bpmRefs.map((r, i) => (
                  <div key={i} className="px-3 py-2 bg-black/40 border border-[#00ff00]/20 rounded font-mono text-xs">
                    <span className="text-[#00ff00]">{r.min}-{r.max} BPM</span> <span className="text-white">— {r.song}</span> <span className="text-[#00ff00]/50">· {r.note}</span>
                  </div>
                ))}
                {!isNaN(bpmNum) && bpmNum >= 130 && (
                  <div className="px-3 py-2 bg-yellow-500/10 border border-yellow-500/30 rounded font-mono text-xs text-yellow-400">
                    Halftime feel at {bpmNum} BPM sounds like {Math.round(bpmNum / 2)} BPM — slow, heavy, seismic.
                  </div>
                )}
              </div>
            )}
          </>
        );
      case 'feel':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-3">What's the rhythmic feel?</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {FEELS.map(f => <Tile key={f} active={draft.feel === f} onClick={() => set({ feel: f })}>{f}</Tile>)}
            </div>
          </>
        );
      case 'arc':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-1">Walk me through the emotional journey.</h2>
            <p className="text-[#00ff00]/50 font-mono text-xs mb-3">Tap stages in order to build your arc.</p>
            {draft.emotional_arc.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 mb-3 px-3 py-2 bg-[#00ff00]/10 border border-[#00ff00]/30 rounded font-mono text-xs">
                {draft.emotional_arc.map((e, i) => (
                  <React.Fragment key={i}>
                    <span className="text-[#00ff00]">{e}</span>{i < draft.emotional_arc.length - 1 && <span className="text-[#00ff00]/40">→</span>}
                  </React.Fragment>
                ))}
                <button onClick={() => set({ emotional_arc: [] })} className="ml-auto text-red-400/70 hover:text-red-400 flex items-center gap-1"><RotateCcw className="w-3 h-3" />clear</button>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {EMOTIONS.map(e => <Tile key={e} active={draft.emotional_arc.includes(e)} onClick={() => toggleOrdered('emotional_arc', e)}>{e}</Tile>)}
            </div>
            <div className="mt-5 pt-4 border-t border-[#00ff00]/10">
              <div className="font-mono text-sm text-white/80 mb-1">Emotional intensity stage <span className="text-[#00ff00]/40 text-xs">(drives stage-weighted scoring — optional)</span></div>
              <p className="text-[#00ff00]/50 font-mono text-xs mb-3">Pick the dominant intensity tier. This tells the roaster what energy baseline to score against — so low energy in a dread track isn't flagged as a mix error.</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[{ n: 1, t: 'Tension / Dread', d: 'low energy is architecture' },
                  { n: 2, t: 'Endurance / Resolve', d: 'quiet intensity is intentional' },
                  { n: 3, t: 'Dominance / Precision', d: 'high energy expected, surgical' }].map(s => (
                  <button key={s.n} onClick={() => set({ emotional_stage: draft.emotional_stage === s.n ? null : s.n })}
                    className={`text-left px-3 py-2.5 rounded border font-mono transition-all ${draft.emotional_stage === s.n ? 'bg-[#00ff00]/20 border-[#00ff00] text-[#00ff00]' : 'bg-black/40 border-[#00ff00]/20 text-white/80 hover:border-[#00ff00]/50'}`}>
                    <div className="text-sm">Stage {s.n}</div>
                    <div className="text-[10px] text-[#00ff00]/60 mt-0.5">{s.t}</div>
                    <div className="text-[9px] text-white/40 mt-0.5">{s.d}</div>
                  </button>
                ))}
              </div>
            </div>
          </>
        );
      case 'flavor':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-1">If this track had a taste — what would it be?</h2>
            <p className="text-[#00ff00]/50 font-mono text-xs mb-3">This isn't a joke. Flavor maps directly to frequency behavior — a ground-truth check layer. First tile = dominant flavor.</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
              {FLAVORS.map(f => {
                const order = draft.flavor_tags.indexOf(f.key);
                const active = order !== -1;
                return (
                  <button key={f.key} onClick={() => toggleOrdered('flavor_tags', f.key)}
                    className={`text-left px-3 py-3 rounded border transition-all ${active ? 'bg-[#00ff00]/20 border-[#00ff00] text-[#00ff00]' : 'bg-black/40 border-[#00ff00]/20 text-white/80 hover:border-[#00ff00]/50'}`}>
                    <div className="font-mono text-sm">{f.emoji} {f.key}{active && <span className="text-[10px] ml-1">#{order + 1}</span>}</div>
                    <div className="font-mono text-[10px] text-[#00ff00]/50 mt-0.5">{f.desc}</div>
                  </button>
                );
              })}
            </div>
            <textarea value={draft.flavor_free_text} onChange={e => set({ flavor_free_text: e.target.value })} rows={2}
              placeholder="Describe it in your own words. e.g. Smoked maple bacon ice cream — sweet base, salty-sweet twist, charred depth, smooth texture."
              className="w-full px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-sm text-white focus:border-[#00ff00] outline-none" />
          </>
        );
      case 'vocal':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-3">Describe the vocal character.</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
              {VOCALS.map(v => <Tile key={v} active={draft.vocal_style.includes(v)} onClick={() => toggleArr('vocal_style', v)}>{v}</Tile>)}
            </div>
            <input value={draft.vocal_notes} onChange={e => set({ vocal_notes: e.target.value })} placeholder="Additional vocal notes (optional)"
              className="w-full px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-sm text-white focus:border-[#00ff00] outline-none" />
          </>
        );
      case 'phonetic':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-4">Are you using a custom phonetic spelling system in your lyrics?</h2>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => set({ phonetic_system: true })}
                className={`py-6 rounded border font-mono text-lg transition-all ${draft.phonetic_system ? 'bg-[#00ff00]/20 border-[#00ff00] text-[#00ff00]' : 'bg-black/40 border-[#00ff00]/30 text-white/80 hover:border-[#00ff00]/50'}`}>YES</button>
              <button onClick={() => set({ phonetic_system: false })}
                className={`py-6 rounded border font-mono text-lg transition-all ${!draft.phonetic_system ? 'bg-white/10 border-white/40 text-white' : 'bg-black/40 border-[#00ff00]/30 text-white/80 hover:border-[#00ff00]/50'}`}>NO</button>
            </div>
            {draft.phonetic_system && (
              <div className="mt-4 px-4 py-3 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded font-mono text-xs text-[#00ff00]">
                PHONETIC PROTECT ON — the roaster will not suggest lyric corrections. Spelling is architecture, not error.
              </div>
            )}
          </>
        );
      case 'arrangement':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-1">What is this track doing?</h2>
            <p className="text-[#00ff00]/50 font-mono text-xs mb-3">Describe the narrative, the moment, the concept. What should the listener feel happened?</p>
            <textarea autoFocus value={draft.arrangement_intent} onChange={e => set({ arrangement_intent: e.target.value })} rows={4}
              placeholder="e.g. Walked in on the wrong moment. Stayed to watch. Recorded it. The hook is not a question — it is a verdict."
              className="w-full px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-sm text-white focus:border-[#00ff00] outline-none" />
          </>
        );
      case 'arrangement_structure':
        // QUICK MODE: tap-only section marking with real start times (no
        // typing names or fill elements). Unmarked sections are timing
        // unknown — the roast blocks every "missing" claim on them.
        return quickMode ? (
          <QuickSectionMarker sections={draft.arrangement_structure} onChange={(s) => set({ arrangement_structure: s })} audio={quickAudio} />
        ) : (
          <ArrangementStructureBuilder sections={draft.arrangement_structure} onChange={lm => set({ arrangement_structure: lm })} lockMap={draft.lock_map} />
        );
      case 'ending':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-3">How does this track end?</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ENDINGS.map(e => <Tile key={e} active={draft.ending_type === e} onClick={() => set({ ending_type: e })}>{e}</Tile>)}
            </div>
          </>
        );
      case 'style':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-1">Paste your Suno style prompt here.</h2>
            <p className="text-[#00ff00]/50 font-mono text-xs mb-3">This becomes the source for your lock map. Include all genre tags, production descriptors, and any system tags like [PHONETIC_PROTECT].</p>
            <textarea autoFocus value={draft.style_spec} onChange={e => set({ style_spec: e.target.value })} rows={5}
              className="w-full px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-sm text-white focus:border-[#00ff00] outline-none" />
            <div className="mt-4">
              <label className="block font-mono text-xs text-[#00ff00]/50 mb-1 uppercase">Texture Tags (optional)</label>
              <p className="text-[#00ff00]/40 font-mono text-[10px] mb-2">Sonic texture descriptors the roaster must respect — e.g. "bone-dry vocals, no reverb, gated percussion". Comma-separated.</p>
              <input value={(draft.texture_tags || []).join(', ')} onChange={e => set({ texture_tags: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                placeholder="bone-dry vocals, no reverb, gated percussion"
                className="w-full px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-sm text-white focus:border-[#00ff00] outline-none" />
            </div>
          </>
        );
      case 'lockmap':
        return (
          <LockMapBuilder lock_map={draft.lock_map} onChange={lm => set({ lock_map: lm })} genre={draft.genre} bpm={draft.bpmSkipped ? null : draft.bpm} styleSpec={draft.style_spec} onProvenanceStamp={(spec) => setLockMapProvenance(stampLockMapProvenance(spec))} proposedElements={proposedElements} />
        );
      case 'deviation':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-4">Is deviation from genre norms intentional?</h2>
            <p className="text-[#00ff00]/50 font-mono text-xs mb-4">This controls how the roaster classifies mismatches — intentional by design vs production errors.</p>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => set({ deviation_is_intentional: true })}
                className={`py-6 rounded border font-mono text-lg transition-all ${draft.deviation_is_intentional ? 'bg-[#00ff00]/20 border-[#00ff00] text-[#00ff00]' : 'bg-black/40 border-[#00ff00]/30 text-white/80 hover:border-[#00ff00]/50'}`}>YES</button>
              <button onClick={() => set({ deviation_is_intentional: false })}
                className={`py-6 rounded border font-mono text-lg transition-all ${!draft.deviation_is_intentional ? 'bg-white/10 border-white/40 text-white' : 'bg-black/40 border-[#00ff00]/30 text-white/80 hover:border-[#00ff00]/50'}`}>NO</button>
            </div>
            {draft.deviation_is_intentional && (
              <div className="mt-4 px-4 py-3 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded font-mono text-xs text-[#00ff00]">
                INTENTIONAL_ARCH mode active — genre baseline mismatches will be classified as intentional deviations, not flags.
              </div>
            )}
          </>
        );
      case 'lyrics':
        return (
          <>
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-1">Paste your lyrics here.</h2>
            <p className="text-[#00ff00]/50 font-mono text-xs mb-3">Phonetic spelling preserved exactly as written. Do not autocorrect.</p>
            <textarea autoFocus value={draft.lyrics} onChange={e => set({ lyrics: e.target.value })} rows={8}
              autoCorrect="off" autoCapitalize="off" spellCheck={false}
              className="w-full px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-sm text-white focus:border-[#00ff00] outline-none" />
            <TimedLyricsInput value={draft.timed_lyrics} lyrics={draft.lyrics} onChange={(tl) => set({ timed_lyrics: tl })} />
          </>
        );
      case 'summary':
        return (
          <div className="space-y-2">
            <h2 className="text-xl md:text-2xl font-mono font-bold text-white mb-3">Intent Summary</h2>
            {skipToReview && (
              <div className="space-y-2">
                <div className="px-3 py-2 bg-purple-500/10 border border-purple-500/40 rounded font-mono text-xs text-purple-300">
                  EDIT THE JSON DIRECTLY — changes update the summary below. No need to step through the wizard.
                </div>
                <textarea
                  value={jsonText}
                  onChange={e => handleJsonEdit(e.target.value)}
                  rows={14}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  className="w-full px-3 py-2 bg-black/60 border border-purple-500/40 rounded font-mono text-[11px] text-white focus:border-purple-500 outline-none resize-y"
                />
                {jsonError && (
                  <div className="px-3 py-2 bg-red-500/10 border border-red-500/40 rounded font-mono text-xs text-red-400">⚠ {jsonError}</div>
                )}
              </div>
            )}
            <SummaryRow label="Track" value={`${draft.track_name} · ${draft.genre} · ${draft.subgenre}`} onClick={() => goToKey('track')} />
            <SummaryRow label="Suno Link" value={draft.suno_link || '—'} onClick={() => goToKey('track')} />
            <SummaryRow label="Version" value={versionPreview} onClick={() => goToKey('track')} />
            <SummaryRow label="BPM + Feel" value={`${draft.bpmSkipped ? 'detect' : draft.bpm} BPM · ${draft.feel}`} onClick={() => goToKey('bpm')} />
            <SummaryRow label="Emotional Arc" value={draft.emotional_arc.join(' → ') || '—'} onClick={() => goToKey('arc')} />
            <SummaryRow label="Emotional Stage" value={draft.emotional_stage ? `Stage ${draft.emotional_stage} · ${['', 'Tension/Dread', 'Endurance/Resolve', 'Dominance/Precision'][draft.emotional_stage] || ''}` : '—'} onClick={() => goToKey('arc')} />
            <SummaryRow label="Flavor" value={draft.flavor_tags.length ? `FLAVOR: ${draft.flavor_tags.join(' · ')}` : '—'} onClick={() => goToKey('flavor')} />
            {draft.flavor_free_text && <SummaryRow label="Flavor (free text)" value={draft.flavor_free_text} onClick={() => goToKey('flavor')} />}
            <SummaryRow label="Vocal Style" value={[...draft.vocal_style, draft.vocal_notes.trim()].filter(Boolean).join(', ') || '—'} onClick={() => goToKey('vocal')} />
            <SummaryRow label="Phonetic Protect" value={draft.phonetic_system ? 'ON' : 'OFF'} onClick={() => goToKey('phonetic')} />
            <SummaryRow label="Arrangement" value={draft.arrangement_intent} onClick={() => goToKey('arrangement')} />
            <SummaryRow label="Arrangement Structure" value={(draft.arrangement_structure || []).length ? `${(draft.arrangement_structure).length} sections · ${(draft.arrangement_structure).flatMap(s => s.gap_slots || []).length} gap slots` : '—'} onClick={() => goToKey('arrangement_structure')} />
            <SummaryRow label="Ending" value={draft.ending_type} onClick={() => goToKey('ending')} />
            <SummaryRow label="Deviation" value={draft.deviation_is_intentional ? 'Intentional' : 'Not intentional'} onClick={() => goToKey('deviation')} />
            <SummaryRow label="Texture Tags" value={(draft.texture_tags || []).join(', ') || '—'} onClick={() => goToKey('style')} />
            <SummaryRow label="Style Spec" value={draft.style_spec} onClick={() => goToKey('style')} />
            {quickMode
              ? <SummaryRow label="Lock Map" value="Confirmed by your ear in the next step" />
              : <SummaryRow label="Lock Map" value={draft.lock_map.length ? draft.lock_map.map(e => `${e.element} [${e.hz_range?.[0]}–${e.hz_range?.[1]}Hz]`).join(' · ') : '—'} onClick={() => goToKey('lockmap')} />}
            <SummaryRow label="Timed Lyrics" value={(draft.timed_lyrics || []).length ? `${draft.timed_lyrics.length} timed lines (authored)` : 'auto from delivery prediction'} onClick={() => goToKey('lyrics')} />
            {inheritedSanctions.length > 0 && (
              <div className="px-3 py-2 bg-yellow-500/5 border border-yellow-500/20 rounded font-mono text-xs">
                <div className="text-yellow-300/70 uppercase text-[10px] mb-2">Inherited Sanctions — prune before lock</div>
                {inheritedSanctions.map((s, i) => (
                  <label key={i} className="flex items-start gap-2 py-1 cursor-pointer">
                    <input type="checkbox" checked={s.keep} onChange={e => setInheritedSanctions(prev => prev.map((x, j) => j === i ? { ...x, keep: e.target.checked } : x))} className="accent-[#00ff00] mt-0.5" />
                    <span className="flex-1 text-white/70">
                      <span className="text-[#00ff00]/60">{s.entry.collision_type}</span>
                      {s.entry.element && <span> · {s.entry.element}</span>}
                      {s.entry.zone && <span> · {s.entry.zone}</span>}
                      {s.entry.rationale && <span className="block text-white/40 text-[10px] mt-0.5">"{s.entry.rationale.slice(0, 80)}"</span>}
                    </span>
                  </label>
                ))}
              </div>
            )}
            <div className="px-3 py-2 bg-black/40 border border-[#00ff00]/20 rounded font-mono text-xs">
              <div className="text-[#00ff00]/50 uppercase text-[10px] mb-1">Lyrics {draft.lyrics ? '' : '—'}</div>
              {draft.lyrics && (
                <>
                  <pre className="whitespace-pre-wrap text-white/80">{expandedLyrics ? draft.lyrics : draft.lyrics.split('\n').slice(0, 4).join('\n')}</pre>
                  {draft.lyrics.split('\n').length > 4 && (
                    <button onClick={() => setExpandedLyrics(v => !v)} className="text-[#00ff00]/60 hover:text-[#00ff00] mt-1">{expandedLyrics ? 'collapse' : 'expand'}</button>
                  )}
                </>
              )}
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      {draftRestored && (
        <div className="flex items-center justify-between px-3 py-2 mb-3 bg-yellow-500/10 border border-yellow-500/30 rounded font-mono text-xs text-yellow-400/80">
          <span>↻ Incomplete draft restored — step {idx + 1} of {STEPS.length}</span>
          <button onClick={async () => {
            if (draftId) { try { await base44.entities.DeclaredIntent.delete(draftId); } catch {} }
            localStorage.removeItem('wizard_step'); localStorage.removeItem('wizard_draft');
            setDraftId(null); setDraftRestored(false); setIdx(0); setDraft(fromIntent(initialIntent));
          }} className="text-yellow-400/60 hover:text-yellow-400 underline">discard</button>
        </div>
      )}

      {/* Cloud save status */}
      <div className="flex items-center justify-end gap-1.5 mb-1 font-mono text-[10px] text-[#00ff00]/40">
        {cloudSaving ? <><Cloud className="w-3 h-3 animate-pulse" /> saving draft…</>
          : cloudSaved ? <><Cloud className="w-3 h-3" /> draft saved to cloud</>
          : null}
      </div>

      {/* Progress header */}
      <div className="sticky top-12 z-20 bg-[#0a0a0a]/95 backdrop-blur-sm pt-3 pb-2 mb-4">
        <div className="flex items-center gap-3 mb-2">
          <button onClick={back} disabled={idx === 0}
            className={`flex items-center justify-center w-9 h-9 rounded border transition-all ${idx === 0 ? 'border-white/10 text-white/20 cursor-not-allowed' : 'border-[#00ff00]/40 text-[#00ff00] hover:bg-[#00ff00]/10'}`}>
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex-1 font-mono text-xs text-[#00ff00]/70">{isSummary ? 'REVIEW' : quickMode ? `STEP ${idx + 1} OF ${steps.length}` : `Step ${cur.num} of 13`}</div>
          {showPhoneticBadge && (
            <div className="flex items-center gap-1 px-2 py-1 bg-[#00ff00]/15 border border-[#00ff00]/50 rounded font-mono text-[10px] text-[#00ff00]">
              <Shield className="w-3 h-3" /> PHONETIC PROTECT
            </div>
          )}
        </div>
        <div className="h-1.5 w-full bg-white/10 rounded overflow-hidden">
          <motion.div className="h-full bg-[#00ff00]" animate={{ width: `${progress}%` }} transition={{ duration: 0.3 }} />
        </div>
      </div>

      {/* Step body */}
      <AnimatePresence mode="wait">
        <motion.div key={cur.key} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }}>
          {renderBody()}
        </motion.div>
      </AnimatePresence>

      {/* Footer nav */}
      <div className="mt-6 flex gap-3">
        {!isSummary ? (
          <button onClick={next} disabled={!valid()}
            className={`w-full flex items-center justify-center gap-2 py-3 rounded font-mono text-sm border transition-all ${valid() ? 'bg-[#00ff00]/20 border-[#00ff00]/50 text-[#00ff00] hover:bg-[#00ff00]/30' : 'border-white/10 text-white/30 cursor-not-allowed'}`}>
            {cur.key === 'lyrics' ? <><Lock className="w-4 h-4" /> LOCK LYRICS</> : 'CONTINUE →'}
          </button>
        ) : (
          <>
            <button onClick={() => goToKey('track')} className="px-4 py-3 rounded font-mono text-sm border border-[#00ff00]/30 text-[#00ff00]/60 hover:bg-[#00ff00]/10 transition-all">EDIT</button>
            <button onClick={handleConfirm} disabled={confirming}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded font-mono text-sm bg-[#00ff00] text-black hover:bg-[#00ff00]/90 transition-all disabled:opacity-60 disabled:cursor-not-allowed">
              {confirming ? 'LOCKING…' : <><Lock className="w-4 h-4" /> CONFIRM + LOCK INTENT</>}
            </button>
          </>
        )}
      </div>

      {lockMapWarning && (
        <div className="mt-3 px-4 py-3 bg-red-500/10 border border-red-500/40 rounded font-mono text-xs text-red-400">
          <div className="uppercase tracking-widest text-[10px] mb-1">⚠ LOCK_MAP_INCOMPLETE — cannot lock</div>
          <p>One or more elements have a [0,0] or invalid Hz range. Tap the lock-map step and set a real range for every element before locking — null ranges produce no spectral peak and can't be scored.</p>
          <button onClick={() => { setLockMapWarning(false); goToKey('lockmap'); }} className="mt-2 text-red-300 hover:text-red-200 underline">→ fix lock map</button>
        </div>
      )}
    </div>
  );
}

function SummaryRow({ label, value, onClick }) {
  return (
    <button onClick={onClick} className="w-full text-left px-3 py-2 bg-black/40 border border-[#00ff00]/20 rounded hover:border-[#00ff00]/50 transition-all">
      <div className="text-[#00ff00]/50 font-mono text-[10px] uppercase">{label}</div>
      <div className="text-white font-mono text-xs whitespace-pre-wrap break-words">{value || '—'}</div>
    </button>
  );
}