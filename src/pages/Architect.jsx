import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import ArrangementBuilder from '@/components/architect/ArrangementBuilder';
import GlobalSettings from '@/components/architect/GlobalSettings';
import PhoneticDNA from '@/components/architect/PhoneticDNA';
import PromptOutput from '@/components/architect/PromptOutput';
import ProjectVault from '@/components/architect/ProjectVault';
import GeminiConsole from '@/components/admin/GeminiConsole';
import SuperAgent from '@/components/admin/SuperAgent';
import StyleTransferPanel from '@/components/architect/StyleTransferPanel';
import SunoGenerator from '@/components/architect/SunoGenerator';
import SendBlueprintButton from '@/components/architect/SendBlueprintButton';
import CreativeBibleExport from '@/components/architect/CreativeBibleExport';
import LegitFileExport from '@/components/architect/LegitFileExport';
import HarmonicMapPanel from '@/components/architect/HarmonicMapPanel';
import LyricsInput from '@/components/architect/LyricsInput';
import BPMVisualizer from '@/components/architect/BPMVisualizer';
import PhoneticHeatMap from '@/components/architect/PhoneticHeatMap';
import PhoneticMutator from '@/components/architect/PhoneticMutator';
import PhoneticValidator from '@/components/architect/PhoneticValidator';
import SyllabicEaseEngine from '@/components/architect/SyllabicEaseEngine';
import TrackUploadPanel from '@/components/architect/TrackUploadPanel';
import CatalystInterceptor from '@/components/architect/CatalystInterceptor';
import PhoneticIntentIndexer from '@/components/architect/PhoneticIntentIndexer';
import FrictionAudit from '@/components/architect/FrictionAudit';
import PhoneticGridMap from '@/components/architect/PhoneticGridMap';
import DNARegistry from '@/components/architect/DNARegistry';
import CustomPhoneticInput from '@/components/architect/CustomPhoneticInput';
import SoulHarvester from '@/components/roast/SoulHarvester';
import ProjectExportImport from '@/components/architect/ProjectExportImport';

const DEFAULT_STATE = {
  lyrics: '',
  project_name: '',
  bpm: '',
  mood: '',
  vocal_persona: '',
  sub_genre: '',
  phonetic: {
    brand_tag: '',
    staccato_locks: [],
    vowel_spells: {},
    hook_extension: '',
  },
  sections: [],
};

// Auto-persistence: the blueprint (lyrics, BPM, mood, phonetic DNA, sections)
// is debounced-saved to BOTH localStorage (same-browser resume) AND an
// ArchitectProject draft record in the database (cross-device resume, survives
// localStorage clear) on every change. On mount we adopt the most recent draft
// so edits UPDATE one record instead of creating duplicates. Manual Save to
// DB / Save to Draft in ProjectVault remain for explicit named snapshots.
const AUTOSAVE_KEY = 'architect_autosave';
const AUTOSAVE_DEBOUNCE_MS = 1500;

export default function Architect() {
  const projectIdRef = useRef(null);
  const usedImportRef = useRef(false);
  const [importedGenre, setImportedGenre] = useState(null);
  const [recoveredAutosave, setRecoveredAutosave] = useState(false);
  const [state, setState] = useState(() => {
    try {
      const imported = sessionStorage.getItem('importedArchitecture');
      if (imported) {
        sessionStorage.removeItem('importedArchitecture');
        usedImportRef.current = true;
        const parsed = JSON.parse(imported);
        if (parsed._genre_classification) {
          // Will be shown in banner — extract and remove from state
          setTimeout(() => setImportedGenre(parsed._genre_classification), 100);
          const { _genre_classification, ...cleanState } = parsed;
          return cleanState;
        }
        return parsed;
      }
    } catch (_) {}
    // No explicit import handoff — check for an autosave from a prior session
    // that never got manually saved. Recover it so navigating back to this
    // page (or a refresh) doesn't present a blank blueprint when unsaved work
    // actually still exists.
    try {
      const auto = localStorage.getItem(AUTOSAVE_KEY);
      if (auto) {
        const parsed = JSON.parse(auto);
        if (parsed && parsed.state) {
          setTimeout(() => setRecoveredAutosave(true), 0);
          return { ...DEFAULT_STATE, ...parsed.state };
        }
      }
    } catch (_) {}
    return DEFAULT_STATE;
  });

  const autosaveTimer = useRef(null);

  // One-time mount: adopt the most recent DB draft for this user so subsequent
  // autosaves UPDATE it instead of creating duplicates. If no localStorage
  // autosave was recovered (different browser/device), hydrate state from the
  // DB draft too — this is the cross-device resume path. Skipped when an
  // explicit import handoff loaded this session (that takes priority).
  useEffect(() => {
    if (usedImportRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const me = await base44.auth.me();
        const latest = await base44.entities.ArchitectProject.filter(
          { status: 'draft', created_by_id: me.id },
          '-updated_date',
          1
        );
        const draft = latest?.[0];
        if (!draft || cancelled) return;
        projectIdRef.current = draft.id;
        setState(prev => {
          const hasContent = prev.lyrics || prev.project_name || (prev.sections && prev.sections.length);
          if (hasContent) return prev; // localStorage already recovered newer content — keep it, just adopt the id
          const pd = draft.project_data || {};
          return {
            ...DEFAULT_STATE,
            ...pd,
            phonetic: pd.phonetic || { brand_tag: '', staccato_locks: [], vowel_spells: {}, hook_extension: '' },
            sections: pd.sections || [],
          };
        });
      } catch (_) {
        // DB unreachable — localStorage autosave still works as a fallback.
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Debounced autosave — fires AUTOSAVE_DEBOUNCE_MS after the last edit, not
  // on every keystroke. Writes to localStorage (same-browser resume) AND to the
  // database (cross-device resume + survives localStorage clear). The DB write
  // reuses one ArchitectProject draft record per session lineage so we don't
  // accumulate duplicates; only created once there's real content.
  useEffect(() => {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify({ state, savedAt: Date.now() }));
      } catch (_) {
        // localStorage can throw (quota, private mode) — fail silently.
      }
      const hasContent = state.lyrics || state.project_name || (state.sections && state.sections.length);
      if (!hasContent) return;
      (async () => {
        try {
          if (projectIdRef.current) {
            await base44.entities.ArchitectProject.update(projectIdRef.current, {
              project_name: state.project_name || 'Untitled Draft',
              project_data: state,
              sub_genre: state.sub_genre,
              bpm: state.bpm ? Number(state.bpm) : null,
              mood: state.mood,
            });
          } else {
            const arch_id = ((state.project_name || 'untitled').toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 40)) + '-' + Date.now().toString(36);
            const created = await base44.entities.ArchitectProject.create({
              project_name: state.project_name || 'Untitled Draft',
              project_data: state,
              arch_id,
              status: 'draft',
              sub_genre: state.sub_genre,
              bpm: state.bpm ? Number(state.bpm) : null,
              mood: state.mood,
            });
            if (created?.id) projectIdRef.current = created.id;
          }
        } catch (_) {
          // DB write failed — localStorage copy still keeps this session safe.
        }
      })();
    }, AUTOSAVE_DEBOUNCE_MS);
    return () => { if (autosaveTimer.current) clearTimeout(autosaveTimer.current); };
  }, [state]);
  const [generated, setGenerated] = useState(null);
  const [bannedList, setBannedList] = useState(null);
  const [catalystBlocked, setCatalystBlocked] = useState(false);
  const [activeTab, setActiveTab] = useState('interview');

  const update = (key, val) => setState(prev => ({ ...prev, [key]: val }));
  const loadProject = (data, id) => { setState(data); setGenerated(null); projectIdRef.current = id || null; };
  const applyPatch = (patch) => setState(prev => ({
    ...prev,
    ...patch,
    lyrics: patch.lyrics !== undefined ? patch.lyrics : prev.lyrics,
    phonetic: patch.phonetic ? { ...prev.phonetic, ...patch.phonetic } : prev.phonetic,
    sections: patch.sections || prev.sections,
  }));

  const handleTrackAnalyzed = (result) => {
    setState(prev => ({
      ...prev,
      project_name: result.project_name || '',
      bpm: result.bpm || '',
      mood: result.mood || '',
      sub_genre: result.sub_genre || '',
      vocal_persona: result.vocal_persona || '',
      lyrics: result.lyrics || '',
      phonetic: {
        brand_tag: result.phonetic_brand_tag || '',
        staccato_locks: [],
        vowel_spells: {},
        hook_extension: '',
      },
    }));
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div
        className="fixed inset-0 opacity-5 pointer-events-none"
        style={{
          backgroundImage: `linear-gradient(rgba(0,255,0,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,0,0.1) 1px, transparent 1px)`,
          backgroundSize: '50px 50px',
        }}
      />
      <div className="relative z-10 container mx-auto px-4 py-8 max-w-5xl">
        {recoveredAutosave && (
          <div className="mb-4 flex items-center justify-between gap-3 px-4 py-3 rounded border border-yellow-500/40 bg-yellow-500/10">
            <div>
              <span className="font-mono text-[9px] text-yellow-400/70 tracking-widest uppercase">RECOVERED UNSAVED WORK</span>
              <p className="font-mono text-yellow-300 text-sm">
                Restored a blueprint from local autosave (never manually saved to the Vault). Review it, then hit Save to DB or Save Draft if it's good.
              </p>
            </div>
            <button onClick={() => setRecoveredAutosave(false)} className="text-yellow-400/50 hover:text-yellow-300 font-mono text-xs">✕</button>
          </div>
        )}
        {importedGenre && (
          <div className="mb-4 flex items-center justify-between gap-3 px-4 py-3 rounded border border-[#00ff00]/40 bg-[#00ff00]/10">
            <div>
              <span className="font-mono text-[9px] text-[#00ff00]/50 tracking-widest uppercase">AI GENRE CLASSIFICATION</span>
              <p className="font-mono text-[#00ff00] text-sm font-bold">
                {importedGenre.primary_genre}
                {importedGenre.secondary_genres?.length > 0 && (
                  <span className="text-[#00ff00]/50 font-normal text-xs ml-2">+ {importedGenre.secondary_genres.join(', ')}</span>
                )}
              </p>
              {importedGenre.genre_note && <p className="font-mono text-[9px] text-white/40 mt-0.5">{importedGenre.genre_note}</p>}
            </div>
            <button onClick={() => setImportedGenre(null)} className="text-[#00ff00]/40 hover:text-[#00ff00] font-mono text-xs">✕</button>
          </div>
        )}

        <div className="mb-8">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h1 className="text-3xl md:text-4xl font-mono font-bold text-[#00ff00] mb-1">
                [ ARRANGEMENT ARCHITECT ]
              </h1>
              <p className="text-[#00ff00]/50 font-mono text-sm">
                Build your track blueprint → generate Suno prompt → export vault JSON
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <ProjectVault currentState={state} onLoad={loadProject} />
              <ProjectExportImport state={state} onLoad={loadProject} />
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex border-b border-[#00ff00]/20">
            {[
              { id: 'interview', label: 'ADMIN INTERVIEW' },
              { id: 'soul', label: '✦ SOUL HARVESTER' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-5 py-2.5 font-mono text-sm font-bold tracking-wider transition-all border-b-2 -mb-px ${
                  activeTab === tab.id
                    ? 'text-[#00ff00] border-[#00ff00]'
                    : 'text-[#00ff00]/40 border-transparent hover:text-[#00ff00]/70'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Soul Harvester Tab */}
        {activeTab === 'soul' && (
          <div className="max-w-3xl mx-auto">
            <SoulHarvester
              phonetic={state.phonetic}
              lyrics={state.lyrics}
              bpm={state.bpm || 128}
              onSaveHarvest={(library) => {
                const merged = { ...(state.phonetic?.vowel_spells || {}), ...Object.fromEntries(Object.entries(library).map(([k, v]) => [k, v.override])) };
                update('phonetic', { ...state.phonetic, vowel_spells: merged, harvest_library: library });
              }}
            />
          </div>
        )}

        {/* Admin Interview Tab */}
        {activeTab === 'interview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left column */}
          <div className="lg:col-span-2 space-y-6">
            <DNARegistry onApplyPatch={applyPatch} onLoadBannedPatch={setBannedList} />
            <TrackUploadPanel onAnalyzed={handleTrackAnalyzed} />
            <GlobalSettings state={state} onUpdate={update} />
            <PhoneticDNA phonetic={state.phonetic} onChange={val => update('phonetic', val)} />
            <ArrangementBuilder
              sections={state.sections}
              onChange={val => update('sections', val)}
            />
            <LyricsInput value={state.lyrics} onChange={val => update('lyrics', val)} />
            <BPMVisualizer bpm={state.bpm} lyrics={state.lyrics} phonetic={state.phonetic} />
            <PhoneticHeatMap lyrics={state.lyrics} bpm={state.bpm} mood={state.mood} onApplyFixes={val => update('lyrics', val)} />
            <CatalystInterceptor text={state.lyrics} bannedListOverride={bannedList} onBannedListChange={setBannedList} onBlockChange={setCatalystBlocked} />
            <PhoneticIntentIndexer />
            <FrictionAudit state={state} />
            <CustomPhoneticInput onAdd={val => {
              const newCustom = [...(state.phonetic?.custom_phonetics || []), val];
              update('phonetic', { ...state.phonetic, custom_phonetics: newCustom });
            }} />
            <PhoneticGridMap phonetic={state.phonetic} bpm={state.bpm} />
            <SyllabicEaseEngine lyrics={state.lyrics} />
            <PhoneticValidator lyrics={state.lyrics} phonetic={state.phonetic} />
            <PhoneticMutator lyrics={state.lyrics} bpm={state.bpm} phonetic={state.phonetic} onApply={val => update('lyrics', val)} onUpdatePhonetic={val => update('phonetic', val)} />
            <HarmonicMapPanel state={state} />
            <CreativeBibleExport state={state} />
            <LegitFileExport state={state} />
            <SendBlueprintButton state={state} />
          </div>

          {/* Right column */}
          <div className="space-y-4">
            <SunoGenerator state={state} />
            <StyleTransferPanel onApplyPatch={applyPatch} />
            <PromptOutput state={state} onGenerate={setGenerated} generated={generated} catalystBlocked={catalystBlocked} />
          </div>
        </div>
        )}
      </div>
      <GeminiConsole currentState={state} onPatch={applyPatch} />
      <SuperAgent currentState={state} onPatch={applyPatch} />
    </div>
  );
}