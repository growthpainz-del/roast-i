import React from 'react';
import { FREQ_ZONES } from './freqData';

export default function FrequencySpectrum() {
  return (
    <div className="mb-10">
      <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-white/30 mb-2">
        Full Audible Spectrum — 20Hz to 20kHz
      </div>
      <div
        className="h-7 rounded"
        style={{
          background: 'linear-gradient(90deg, #1a0a3e 0%, #2a1a6e 8%, #1a3a8e 18%, #1a6a4e 30%, #2a8a2e 45%, #8a8a1e 60%, #aa5a1e 75%, #cc2a1e 88%, #ee0a0e 100%)',
        }}
      />
      <div className="flex justify-between font-mono text-[9px] text-white/30 mt-1">
        <span>20Hz</span><span>80Hz</span><span>250Hz</span><span>500Hz</span>
        <span>2kHz</span><span>5kHz</span><span>10kHz</span><span>20kHz</span>
      </div>
      <div className="flex gap-1.5 flex-wrap mt-3">
        {FREQ_ZONES.map(z => (
          <span
            key={z.name}
            className="font-mono text-[9px] px-2 py-1 rounded-sm tracking-wider"
            style={{ background: `${z.color}26`, color: z.color }}
          >
            {z.name}
          </span>
        ))}
      </div>
    </div>
  );
}