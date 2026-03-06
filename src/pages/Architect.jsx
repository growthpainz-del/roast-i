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
  project_name: "Frenzied Boom Cherry Tech",
  bpm: 142,
  mood: "Aggressive Glitch-Tech Saturated Trap",
  vocal_persona: "The Frenzied Architect — high-velocity technical commander fighting the machine",
  sub_genre: "Frenzied Boom Cherry Tech (FBCT)",
  phonetic: {
    brand_tag: "F-F-Frenzied B-O-M Cher-Ree T-E-K",
    staccato_locks: ["F-F-Frenzied", "B-O-M", "T-E-K", "Cher-Ree", "Won"],
    vowel_spells: { Frenzied: "F-F-Frenzied", Boom: "B-O-M", Cherry: "Cher-Ree", Tech: "T-E-K" },
    hook_extension: "Won."
  },
  sections: [
    { id: '1', type: 'intro',   label: 'Intro',    energy: 'Cold Technical Authority',    vocal_style: 'Triple-F stutter motif — F-F-Frenzied / B-O-M / T-E-K / Won',  production: ['HIGH_FREQUENCY_DIGITAL_SCREAM SFX', 'LOW_BOM_PULSE SFX', 'Cardiac flatline pulses'] },
    { id: '2', type: 'chorus',  label: 'Chorus',   energy: 'Maximum Frenzied Impact',     vocal_style: 'Staccato bursts + sibilant decays, 1x dry center + 2x wide whispers', production: ['Heavy distorted 808 slides', 'Glitchy digital stutters', 'Saturated high-end grit'] },
    { id: '3', type: 'verse',   label: 'Verse 1',  energy: 'Technical Aggression',        vocal_style: 'Guillotine syllabic audit — cut soft vowels, anchor nouns on snare', production: ['OVERDRIVEN_808_SLIDE SFX', 'TRIPLE_STUTTER_CRACK snare', 'MPC-60 swing'] },
    { id: '4', type: 'verse',   label: 'Verse 2',  energy: 'Syllabic Compression Mode',   vocal_style: 'Two-syllable trigger compression, downbeat noun lock',               production: ['Bit-crush digital', 'Tape-stop-reverse', 'High-pass filter sweep'] },
    { id: '5', type: 'drop',    label: 'The Drop',  energy: 'Sub-Harmonic Boom Weight',   vocal_style: 'Reversed ad-libs + stereo-widened whispers',                        production: ['Sub-harmonic 808 slides', 'Stereo-widened whispers', 'Industrial trap percussion'] },
    { id: '6', type: 'outro',   label: 'Outro',    energy: 'Decay / System Shutdown',     vocal_style: 'Robotic phonetic phrase-tails',                                      production: ['808 decay', 'Digital bit-crush fade', 'Reverb tail'] },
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