import React, { useState, useEffect, useRef } from 'react';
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

// 2026-08-10: the whole blueprint (lyrics, BPM, mood, phonetic DNA, everything)
// lived ONLY in this component's React state. The two ProjectVault buttons
// (Save to DB / Save to local draft) were the ONLY paths to persistence — both
// manual, neither triggered automatically. Navigating to another page (e.g.
// Track List) unmounts this component and the state is gone permanently; the
// Architect page itself has no auto-persistence and never did. A real session
// lost patched lyrics this way tonight with nothing recoverable — confirmed by
// reading the actual code, not guessing. Fix below is a safety net UNDER the
// existing manual save buttons, not a replacement: debounced writes to
// localStorage (survives tab close, unlike sessionStorage) on every change,
// with automatic recovery on next load. Manual Save to DB / Save to Draft in
// ProjectVault remain the real "I'm done with this" actions; this just stops
// silent, total loss of unsaved work in between.
const AUTOSAVE_KEY = 'architect_autosave';
const AUTOSAVE_DEBOUNCE_MS = 1500;

export default function Architect() {
  const [importedGenre, setImportedGenre] = useState(null);
  const [recoveredAutosave, setRecoveredAutosave] = useState(false);
  const [state, setState] = useState(() => {
    try {
      const imported = sessionStorage.getItem('importedArchitecture');
      if (imported) {
        sessionStorage.removeItem('importedArchitecture');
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

  // Debounced autosave — fires AUTOSAVE_DEBOUNCE_MS after the last edit, not
  // on every keystroke, so typing doesn't thrash localStorage.
  const autosaveTimer = useRef(null);
  useEffect(() => {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify({ state, savedAt: Date.now() }));
      } catch (_) {
        // localStorage can throw (quota, private mode) — autosave is a safety
        // net, not a hard requirement; fail silently rather than crash the page.
      }
    }, AUTOSAVE_DEBOUNCE_MS);
    return () => { if (autosaveTimer.current) clearTimeout(autosaveTimer.current); };
  }, [state]);
  const [generated, setGenerated] = useState(null);
  const [bannedList, setBannedList] = useState(null);
  const [catalystBlocked, setCatalystBlocked] = useState(false);
  const [activeTab, setActiveTab] = useState('interview');

  const update = (key, val) => setState(prev => ({ ...prev, [key]: val }));
  const loadProject = (data) => { setState(data); setGenerated(null); };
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