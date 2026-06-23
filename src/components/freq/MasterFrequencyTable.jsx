import React from 'react';
import { FREQ_ZONES } from './freqData';

export default function MasterFrequencyTable() {
  return (
    <div className="mb-10">
      <h2 className="font-mono text-xl font-bold tracking-wider mb-3 pb-2 border-b border-white/10" style={{ color: '#4a9eff' }}>
        Master Frequency Ranges
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {['Range', 'Zone', 'What lives here', 'Suno prompt words', 'Avoid words'].map(h => (
                <th key={h} className="font-mono text-[9px] tracking-widest uppercase text-white/30 text-left px-3 py-2 border-b border-white/10">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FREQ_ZONES.map(z => (
              <tr key={z.name} className="hover:bg-white/[0.02]">
                <td className="px-3 py-3 border-b border-white/5 align-top">
                  <span className="font-mono text-xs font-bold whitespace-nowrap" style={{ color: z.color }}>{z.range}</span>
                </td>
                <td className="px-3 py-3 border-b border-white/5 align-top">
                  <div className="font-semibold text-white text-sm mb-0.5">{z.name}</div>
                  <div className="text-xs text-white/40 leading-relaxed">{z.desc}</div>
                </td>
                <td className="px-3 py-3 border-b border-white/5 align-top text-xs text-white/40 leading-relaxed">
                  {z.elements}
                </td>
                <td className="px-3 py-3 border-b border-white/5 align-top">
                  <span className="font-mono text-[10px] block px-2 py-1 rounded leading-relaxed" style={{ color: '#3ddc84', background: 'rgba(61,220,132,0.06)' }}>
                    {z.prompt}
                  </span>
                </td>
                <td className="px-3 py-3 border-b border-white/5 align-top">
                  <span className="font-mono text-[10px] block px-2 py-1 rounded leading-relaxed" style={{ color: '#d4006b', background: 'rgba(212,0,107,0.06)' }}>
                    {z.avoid}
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