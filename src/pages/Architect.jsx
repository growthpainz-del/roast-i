import React, { useState } from 'react';
import ArrangementBuilder from '@/components/architect/ArrangementBuilder';
import GlobalSettings from '@/components/architect/GlobalSettings';
import PhoneticDNA from '@/components/architect/PhoneticDNA';
import PromptOutput from '@/components/architect/PromptOutput';
import ProjectVault from '@/components/architect/ProjectVault';
import GeminiConsole from '@/components/admin/GeminiConsole';
import SuperAgent from '@/components/admin/SuperAgent';
import StyleTransferPanel from '@/components/architect/StyleTransferPanel';
import SendBlueprintButton from '@/components/architect/SendBlueprintButton';
import CreativeBibleExport from '@/components/architect/CreativeBibleExport';
import LegitFileExport from '@/components/architect/LegitFileExport';
import HarmonicMapPanel from '@/components/architect/HarmonicMapPanel';
import LyricsInput from '@/components/architect/LyricsInput';
import PhoneticMutator from '@/components/architect/PhoneticMutator';
import PhoneticValidator from '@/components/architect/PhoneticValidator';
import TrackUploadPanel from '@/components/architect/TrackUploadPanel';
import CatalystInterceptor from '@/components/architect/CatalystInterceptor';
import PhoneticIntentIndexer from '@/components/architect/PhoneticIntentIndexer';
import FrictionAudit from '@/components/architect/FrictionAudit';
import PhoneticGridMap from '@/components/architect/PhoneticGridMap';
import DNARegistry from '@/components/architect/DNARegistry';
import CustomPhoneticInput from '@/components/architect/CustomPhoneticInput';
import SoulHarvester from '@/components/roast/SoulHarvester';

const DEFAULT_STATE = {
  lyrics: `Oh girls just wanna have fun, making fun of anyone, meany meany my nee mo,
slap a *bitch[BRRZT,ECHO] and smack a (hoe[PITCH])

The fastest way,
To get your BFF
On a d-d-d-[SKRRT]-d-i-ck?! [STATIC]
Just say you're into him,
She's on her way to his crib,
Two faced, rat race
To be the queen on center stage
Smile at ya,
Walk away`,
  project_name: "Sarcastic Rap Anth",
  bpm: 142,
  mood: "Confident and Tenacious Industrial Trap — Sour Cherry Boom Trap",
  vocal_persona: "The Frenzied Architect — sarcastic, high-velocity technical commander. Corrosive sibilance, surgical staccato, front-and-center delivery.",
  sub_genre: "Sour Cherry Boom Trap (SCBT) — Rev #187",
  phonetic: {
    brand_tag: "Sour Cherry Boom Trap — Fur Real / Won / Cher-Ree",
    staccato_locks: ["Fur Foolz", "Fakerz Reelin", "Fur Real", "SlippN", "Ree PsyDull", "AIRY Anne-Thumbs", "fan-Sea", "EX-Straw", "Vee eye Peaze", "The G oh A Tea"],
    vowel_spells: {
      Business: "Biz nass",
      "Fakers for realz": "Fakerz Reelin",
      "For real": "Fur Real",
      Slipping: "SlippN",
      Recycle: "Ree PsyDull",
      "Ary Anthems": "AIRY Anne-Thumbs",
      Fancy: "fan-Sea",
      Extra: "EX-Straw / EX-Strawww",
      VIPs: "Vee eye Peaze",
      "The G.O.A.T.": "The G oh A Tea"
    },
    hook_extension: "Fake fake fakerz Fur Real."
  },
  sections: [
    { id: '1', type: 'intro',   label: 'Short Intro', energy: 'Sarcastic Spoken / Pre-Drop',  vocal_style: 'Sarcastic spoken delivery — "Choices yores. Carve the dream. Stand Firm. Wolf or sheep?"', production: ['No instrumental intro', 'Direct to vocal', 'Sudden Hard Beat Drop into song'] },
    { id: '2', type: 'chorus',  label: 'Chorus',      energy: 'Sour Cherry Rhythmic Syncopation', vocal_style: 'Staccato + sibilant decay, Fur Foolz / Fakerz Reelin / fan-Sea / EX-Straw anchors', production: ['Deep punchy 808s', 'Crisp metallic percussion', 'Warm harmonic saturation'] },
    { id: '3', type: 'verse',   label: 'Verse 1',     energy: 'High-Velocity Technical Aggression', vocal_style: 'Guillotine syllabic audit — SlippN / Ree PsyDull / AIRY Anne-Thumbs / Biz nass', production: ['OVERDRIVEN_808_SLIDE SFX', 'HIGH_VELOCITY_VENGEANCE_CRACK snare', 'GRID_SHATTERING SFX'] },
    { id: '4', type: 'verse',   label: 'Verse 2',     energy: 'Boom Trap Drum Shuffle Switch',  vocal_style: 'Confident flow — bitter taste, survival mode, "Lass Toke yurz / puff puff"',           production: ['Boom Trap Drum Shuffle', 'Minimalist 808 pocket', 'High-fidelity digital texture'] },
    { id: '5', type: 'verse',   label: 'Verse 3',     energy: 'Minimalist Percussion — Full Service', vocal_style: 'Cold delivery — Vee eye Peaze / Private Islands / Dollerz Some-won-Else\'s',       production: ['Minimalist percussion', 'High-pass filter sweep', 'Corrosive sibilance'] },
    { id: '6', type: 'outro',   label: 'Outro',       energy: 'Cold Stop / System Shutdown',    vocal_style: 'Final surgical delivery — "The G oh A Tea" cold stop',                                  production: ['CARDIAC_FLATLINE_STEADY_TONE', 'Electronic Sine Wave Drone', 'TAPE_STOP_REVERSE', 'Fade to Static', 'COLD_STOP'] },
  ]
};

export default function Architect() {
  const [importedGenre, setImportedGenre] = useState(null);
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
    return DEFAULT_STATE;
  });
  const [generated, setGenerated] = useState(null);
  const [bannedList, setBannedList] = useState(null);
  const [catalystBlocked, setCatalystBlocked] = useState(false);
  const [activeTab, setActiveTab] = useState('interview');

  const update = (key, val) => setState(prev => ({ ...prev, [key]: val }));
  const loadProject = (data) => { setState(data); setGenerated(null); };
  const applyPatch = (patch) => setState(prev => ({
    ...prev,
    ...patch,
    lyrics: prev.lyrics?.trim() ? prev.lyrics : (patch.lyrics || prev.lyrics),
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
            <ProjectVault currentState={state} onLoad={loadProject} />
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
            <CatalystInterceptor text={state.lyrics} bannedListOverride={bannedList} onBannedListChange={setBannedList} onBlockChange={setCatalystBlocked} />
            <PhoneticIntentIndexer />
            <FrictionAudit state={state} />
            <CustomPhoneticInput onAdd={val => {
              const newCustom = [...(state.phonetic?.custom_phonetics || []), val];
              update('phonetic', { ...state.phonetic, custom_phonetics: newCustom });
            }} />
            <PhoneticGridMap phonetic={state.phonetic} bpm={state.bpm} />
            <PhoneticValidator lyrics={state.lyrics} phonetic={state.phonetic} />
            <PhoneticMutator lyrics={state.lyrics} bpm={state.bpm} phonetic={state.phonetic} onApply={val => update('lyrics', val)} onUpdatePhonetic={val => update('phonetic', val)} />
            <HarmonicMapPanel state={state} />
            <CreativeBibleExport state={state} />
            <LegitFileExport state={state} />
            <SendBlueprintButton state={state} />
          </div>

          {/* Right column */}
          <div className="space-y-4">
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