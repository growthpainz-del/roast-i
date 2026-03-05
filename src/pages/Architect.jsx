import React, { useState } from 'react';
import ArrangementBuilder from '@/components/architect/ArrangementBuilder';
import GlobalSettings from '@/components/architect/GlobalSettings';
import PhoneticDNA from '@/components/architect/PhoneticDNA';
import PromptOutput from '@/components/architect/PromptOutput';
import ProjectVault from '@/components/architect/ProjectVault';
import GeminiConsole from '@/components/admin/GeminiConsole';
import StyleTransferPanel from '@/components/architect/StyleTransferPanel';
import SendBlueprintButton from '@/components/architect/SendBlueprintButton';

const DEFAULT_STATE = {
  project_name: "Ay'LEE'UHSSS Own-L'ay",
  bpm: 140,
  mood: "Sassy Island Trap-Club Hybrid",
  vocal_persona: "Frenzy sassy island vibe MC",
  sub_genre: "Island Cherry Trap",
  phonetic: {
    brand_tag: "Ay'LEE'UHSSS Own-L'ay",
    staccato_locks: ["prihSsizion", "pryVahSea", "nnnnever'drop't"],
    vowel_spells: { focus: "Foh-kuss", hop: "Hawp", second: "Sekahn" },
    hook_extension: "we move with no Flawzz"
  },
  sections: [
    { id: '1', type: 'intro',    label: 'Intro',           energy: 'Eerie / Haunting',        vocal_style: 'No vocal / FX only',           production: ['Reversed vocal chops', 'Ascending risers'] },
    { id: '2', type: 'verse',    label: 'Verse 1',         energy: 'Energetic Trap MC',        vocal_style: 'Staccato MC / Machete Rule',   production: ['Half-time pocket', '808 sub'] },
    { id: '3', type: 'chorus',   label: 'Chorus',          energy: '90s Hip-Hop Soul',         vocal_style: 'Soulful Female Diva',          production: ['Full R&B bloom', 'Dual vocal harmony'] },
    { id: '4', type: 'verse',    label: 'Verse 2',         energy: 'Confident / Relaxed',      vocal_style: 'Confident MC flow',            production: ['Percussive breakdown', '808 + Woodblock only'] },
    { id: '5', type: 'drop',     label: 'The Drop',        energy: 'Maximum Vibe',             vocal_style: 'Reversed ad-libs',             production: ['No Flawzz extension', 'Synth bloom'] },
    { id: '6', type: 'outro',    label: 'Outro',           energy: 'Wind-down / Decay',        vocal_style: 'Robotic autotune phrase-tails', production: ['808 decay', 'Reverb tail'] },
  ]
};

export default function Architect() {
  const [state, setState] = useState(DEFAULT_STATE);
  const [generated, setGenerated] = useState(null);

  const update = (key, val) => setState(prev => ({ ...prev, [key]: val }));
  const loadProject = (data) => { setState(data); setGenerated(null); };
  const applyPatch = (patch) => setState(prev => ({
    ...prev,
    ...patch,
    phonetic: patch.phonetic ? { ...prev.phonetic, ...patch.phonetic } : prev.phonetic,
    sections: patch.sections || prev.sections,
  }));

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
        <div className="mb-8">
          <div className="flex items-start justify-between gap-4">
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
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left column */}
          <div className="lg:col-span-2 space-y-6">
            <GlobalSettings state={state} onUpdate={update} />
            <PhoneticDNA phonetic={state.phonetic} onChange={val => update('phonetic', val)} />
            <ArrangementBuilder
              sections={state.sections}
              onChange={val => update('sections', val)}
            />
          </div>

          {/* Right column */}
          <div className="space-y-4">
            <StyleTransferPanel onApplyPatch={applyPatch} />
            <PromptOutput state={state} onGenerate={setGenerated} generated={generated} />
            <SendBlueprintButton state={state} />
          </div>
        </div>
      </div>
      <GeminiConsole currentState={state} onPatch={applyPatch} />
    </div>
  );
}