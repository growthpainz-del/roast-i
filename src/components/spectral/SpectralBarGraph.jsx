import React, { useMemo } from 'react';
import CRTEffect from '@/components/crt/CRTEffect';
import { elementColor } from '@/lib/spectralAnalysis';
import { AlertTriangle, Circle, CheckCircle2, Zap } from 'lucide-react';

// Color-coded spectral bar graph — renders each tracked element as a horizontal
// bar colored by its declared frequency register (log-scale HSL), filled
// proportional to measured energy. Wrapped in CRTEffect for scanlines + glow.

function fmtRange(range) {
  if (Array.isArray(range) && range.length >= 2) return `${range[0]}–${range[1]} Hz`;
  if (typeof range === 'string') {
    const nums = range.match(/\d+(?:\.\d+)?/g);
    if (nums && nums.length >= 2) return `${nums[0]}–${nums[1]} Hz`;
    return range;
  }
  return '—';
}

// Parse a declared_range that may be [lo, hi] or "lo–hi Hz" into [lo, hi]
function parseRange(range) {
  if (Array.isArray(range) && range.length >= 2) return [range[0], range[1]];
  if (typeof range === 'string') {
    const nums = range.match(/\d+(?:\.\d+)?/g);
    if (nums && nums.length >= 2) return [parseFloat(nums[0]), parseFloat(nums[1])];
  }
  return [0, 0];
}

function getStatus(el, relEnergy) {
  if (el.measured_peak_hz == null) return { label: 'PENDING', color: '#facc15', icon: Circle };
  if (el.within_lock === false) return { label: 'OUT OF LOCK', color: '#ef4444', icon: AlertTriangle };
  if (relEnergy < 0.30) return { label: 'BURIED', color: '#f97316', icon: AlertTriangle };
  return { label: 'IN LOCK', color: '#00ff00', icon: CheckCircle2 };
}

function Bar({ el, maxEnergy }) {
  const range = parseRange(el.declared_range || el.hz_range);
  const energy = typeof el.measured_energy === 'number' ? el.measured_energy : 0;
  const relEnergy = maxEnergy > 0 ? Math.min(1, energy / maxEnergy) : 0;
  const status = getStatus(el, relEnergy);
  const StatusIcon = status.icon;
  const freqColor = elementColor(range);

  // Energy bar fill width (0-100%)
  const fillPct = Math.round(relEnergy * 100);

  // Convert hsl() to extract hue for glow
  const hueMatch = freqColor.match(/hsl\(([\d.]+)/);
  const hue = hueMatch ? parseFloat(hueMatch[1]) : 200;

  return (
    <div className="px-3 py-2.5 bg-black/50 border border-[#00ff00]/15 rounded">
      {/* Row 1: Element name + status badge */}
      <div className="flex items-center justify-between mb-1.5">
        <span className="font-mono text-xs text-[#00ff00] truncate flex-1">{el.element}</span>
        <span
          className="flex items-center gap-1 font-mono text-[9px] px-1.5 py-0.5 rounded"
          style={{ color: status.color, background: `${status.color}15`, border: `1px solid ${status.color}40` }}
        >
          <StatusIcon className="w-2.5 h-2.5" />
          {status.label}
        </span>
      </div>

      {/* Row 2: Declared range + measured peak */}
      <div className="flex items-center justify-between mb-2 font-mono text-[9px] text-[#00ff00]/40">
        <span>DECL: {fmtRange(el.declared_range)}</span>
        <span className="text-[#00ff00]/60">
          {el.measured_peak_hz != null ? `${el.measured_peak_hz} Hz` : '—'}
        </span>
      </div>

      {/* Row 3: Energy bar — frequency-register colored, CRT glow */}
      <div className="relative h-4 bg-[#0a0a0a] border border-[#00ff00]/10 rounded-sm overflow-hidden">
        {/* Filled portion */}
        {fillPct > 0 && (
          <div
            className="absolute inset-y-0 left-0 transition-all duration-500"
            style={{
              width: `${fillPct}%`,
              background: `linear-gradient(90deg, hsla(${hue}, 70%, 55%, 0.4), hsla(${hue}, 80%, 60%, 0.9))`,
              boxShadow: `0 0 8px hsla(${hue}, 80%, 60%, 0.6), inset 0 0 4px hsla(${hue}, 90%, 70%, 0.3)`,
            }}
          >
            {/* Bright leading edge */}
            <div
              className="absolute right-0 inset-y-0 w-1"
              style={{
                background: `hsl(${hue}, 100%, 75%)`,
                boxShadow: `0 0 6px hsl(${hue}, 100%, 70%)`,
              }}
            />
          </div>
        )}

        {/* CRT scanline overlay on the bar */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.2) 2px, rgba(0,0,0,0.2) 3px)',
          }}
        />

        {/* Energy % label */}
        <span className="absolute right-1 top-1/2 -translate-y-1/2 font-mono text-[8px] text-white/70 z-10">
          {fillPct > 0 ? `${fillPct}%` : '—'}
        </span>
      </div>

      {/* Row 4: Frequency-register color swatch */}
      <div className="flex items-center gap-1.5 mt-1.5">
        <div className="w-2 h-2 rounded-sm" style={{ background: freqColor, boxShadow: `0 0 4px ${freqColor}` }} />
        <span className="font-mono text-[8px] text-[#00ff00]/30">
          FREQ REGISTER · HSL {Math.round(hue)}°
        </span>
      </div>
    </div>
  );
}

export default function SpectralBarGraph({ spectral }) {
  const elements = spectral?.elements || [];

  const maxEnergy = useMemo(() => {
    return Math.max(
      ...elements.map(e => typeof e.measured_energy === 'number' ? e.measured_energy : 0),
      0.001
    );
  }, [elements]);

  if (elements.length === 0) {
    return (
      <div className="px-4 py-3 bg-black/40 border border-[#00ff00]/20 rounded font-mono text-xs text-[#00ff00]/50">
        No DSP spectral data yet. Ingest a spectral sheet to see the bar graph.
      </div>
    );
  }

  return (
    <CRTEffect className="rounded-lg overflow-hidden">
      <div className="bg-[#0a0a0a] border border-[#00ff00]/30 rounded-lg p-3">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 px-1">
          <span className="font-mono text-[10px] text-[#00ff00] tracking-widest font-bold">
            ▌SPECTRAL ENERGY GRAPH
          </span>
          <span className="font-mono text-[9px] text-[#00ff00]/40">
            {elements.length} ELEMENTS
          </span>
        </div>

        {/* Bars */}
        <div className="space-y-2">
          {elements.map((el, i) => (
            <Bar key={i} el={el} maxEnergy={maxEnergy} />
          ))}
        </div>

        {/* Legend */}
        <div className="mt-3 pt-2 border-t border-[#00ff00]/10 flex items-center justify-between font-mono text-[8px] text-[#00ff00]/30">
          <span>BAR COLOR = FREQ REGISTER</span>
          <span>FILL = ENERGY INTENSITY</span>
        </div>
      </div>
    </CRTEffect>
  );
}