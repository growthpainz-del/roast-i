import React from 'react';

const GENRES = ['Island Cherry Trap', 'Trap-Club Hybrid', 'R&B Soul', 'Dancehall Fusion', 'Afrobeats Trap', 'Hip-Hop Neo-Soul'];
const PERSONAS = ['Frenzy sassy island vibe MC', 'Confident Boss MC', 'Soulful Diva', 'Melodic Trap Artist', 'Dual Lead (MC + Diva)'];

export default function GlobalSettings({ state, onUpdate }) {
  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-5">
      <h2 className="font-mono text-[#00ff00] text-sm font-bold mb-4 tracking-wider">
        I. GLOBAL SETTINGS
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="font-mono text-[#00ff00]/60 text-xs block mb-1">PROJECT NAME</label>
          <input
            value={state.project_name}
            onChange={e => onUpdate('project_name', e.target.value)}
            className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-white font-mono text-sm focus:outline-none focus:border-[#00ff00]/70"
          />
        </div>
        <div>
          <label className="font-mono text-[#00ff00]/60 text-xs block mb-1">BPM</label>
          <div className="flex items-center gap-3">
            <input
              type="range" min={60} max={200} value={state.bpm}
              onChange={e => onUpdate('bpm', Number(e.target.value))}
              className="flex-1 accent-[#00ff00]"
            />
            <span className="font-mono text-[#00ff00] text-sm w-10 text-right">{state.bpm}</span>
          </div>
        </div>
        <div>
          <label className="font-mono text-[#00ff00]/60 text-xs block mb-1">SUB-GENRE</label>
          <select
            value={state.sub_genre}
            onChange={e => onUpdate('sub_genre', e.target.value)}
            className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-white font-mono text-sm focus:outline-none focus:border-[#00ff00]/70"
          >
            {GENRES.map(g => <option key={g}>{g}</option>)}
            <option value={state.sub_genre}>{state.sub_genre}</option>
          </select>
        </div>
        <div>
          <label className="font-mono text-[#00ff00]/60 text-xs block mb-1">VOCAL PERSONA</label>
          <select
            value={state.vocal_persona}
            onChange={e => onUpdate('vocal_persona', e.target.value)}
            className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-white font-mono text-sm focus:outline-none focus:border-[#00ff00]/70"
          >
            {PERSONAS.map(p => <option key={p}>{p}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="font-mono text-[#00ff00]/60 text-xs block mb-1">OVERALL MOOD / VIBE</label>
          <input
            value={state.mood}
            onChange={e => onUpdate('mood', e.target.value)}
            className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-white font-mono text-sm focus:outline-none focus:border-[#00ff00]/70"
          />
        </div>
      </div>
    </div>
  );
}