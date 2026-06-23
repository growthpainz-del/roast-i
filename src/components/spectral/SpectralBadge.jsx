import React from 'react';
import { Activity } from 'lucide-react';

// Shows whether a track has DSP-measured spectral data (MEASURED)
// or is running on LLM-estimated frequency evaluation only (ESTIMATED).
export default function SpectralBadge({ analysisData, size = 'sm' }) {
  const hasSpectral = analysisData?.spectral_analysis?.elements?.length > 0;
  const textSize = size === 'sm' ? 'text-[8px]' : 'text-[9px]';
  const iconSize = size === 'sm' ? 10 : 12;
  const padding = size === 'sm' ? 'px-1.5 py-0.5' : 'px-2 py-1';

  if (hasSpectral) {
    return (
      <span
        className={`inline-flex items-center gap-1 font-mono ${textSize} font-bold tracking-widest ${padding} rounded border`}
        style={{ color: '#00ff88', borderColor: 'rgba(0,255,136,0.4)', background: 'rgba(0,255,136,0.1)' }}
        title="DSP-measured spectral data attached — frequency feedback is ground truth"
      >
        <Activity size={iconSize} />
        MEASURED
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 font-mono ${textSize} font-bold tracking-widest ${padding} rounded border`}
      style={{ color: '#ffaa00', borderColor: 'rgba(255,170,0,0.3)', background: 'rgba(255,170,0,0.08)' }}
      title="LLM-estimated frequency evaluation only — no DSP measurements"
    >
      <Activity size={iconSize} />
      ESTIMATED
    </span>
  );
}