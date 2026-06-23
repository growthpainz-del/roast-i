import React from 'react';
import { PROMPT_WORDS } from './freqData';

export default function PromptWordMap() {
  return (
    <div className="mb-10">
      <h2 className="font-mono text-xl font-bold tracking-wider mb-3 pb-2 border-b border-white/10" style={{ color: '#8b5cf6' }}>
        Prompt Word → Frequency Map
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {['Prompt Word', 'Targets', 'Avoid pairing with'].map(h => (
                <th key={h} className="font-mono text-[9px] tracking-widest uppercase text-white/30 text-left px-3 py-2 border-b border-white/10">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PROMPT_WORDS.map(p => (
              <tr key={p.word} className="hover:bg-white/[0.02]">
                <td className="px-3 py-3 border-b border-white/5 align-top">
                  <span className="font-mono text-[10px] block px-2 py-1 rounded leading-relaxed" style={{ color: '#3ddc84', background: 'rgba(61,220,132,0.06)' }}>
                    {p.word}
                  </span>
                </td>
                <td className="px-3 py-3 border-b border-white/5 align-top text-xs leading-relaxed" style={{ color: p.color }}>
                  {p.target}
                </td>
                <td className="px-3 py-3 border-b border-white/5 align-top">
                  <span className="font-mono text-[10px] block px-2 py-1 rounded leading-relaxed" style={{ color: '#d4006b', background: 'rgba(212,0,107,0.06)' }}>
                    {p.avoid}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}