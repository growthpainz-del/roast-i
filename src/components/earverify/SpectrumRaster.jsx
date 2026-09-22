import React from 'react';
import { formatHz, formatTimestamp, zoneLabel } from '@/lib/earVerifyQuestions';

// Frequency spectrum raster: one bar per scanned zone, positioned on a log-Hz
// axis (20Hz → 20kHz), height = relative energy. The auto-cued zone is green
// with a crimson peak marker carrying its measured timestamp + frequency.
export default function SpectrumRaster({ results, activeZone, peakTimestamp, peakHz }) {
  const zones = (Array.isArray(results) ? results : []).filter(
    (r) => r && typeof r.measured_peak_hz === 'number' && r.measured_peak_hz > 0
  );
  const maxE = Math.max(1e-4, ...zones.map((r) => r.measured_energy || 0));
  const pos = (hz) =>
    ((Math.log10(Math.min(20000, Math.max(20, hz))) - Math.log10(20)) / (Math.log10(20000) - Math.log10(20))) * 100;
  const clamped = (p) => Math.min(90, Math.max(10, p));

  return (
    <div className="relative w-full bg-[#0B0F12] border border-[#1E2830] rounded h-[72px] overflow-hidden">
      {zones.map((r, i) => {
        const active = r.element === activeZone;
        const h = Math.max(4, ((r.measured_energy || 0) / maxE) * 40);
        return (
          <div
            key={i}
            className="absolute bottom-1"
            style={{
              left: `${pos(r.measured_peak_hz)}%`,
              width: 5,
              height: h,
              background: active ? '#00FF66' : '#45525C',
              boxShadow: active ? '0 0 8px #00FF661A' : 'none',
            }}
            title={`${zoneLabel(r.element)} · ${formatHz(r.measured_peak_hz)}`}
          />
        );
      })}
      {activeZone && typeof peakHz === 'number' && (
        <>
          <div
            className="absolute bottom-0 w-0.5"
            style={{ left: `${clamped(pos(peakHz))}%`, height: '100%', background: '#FF3355' }}
          />
          <span
            className="absolute top-1.5 -translate-x-1/2 font-data text-xs text-[#FF3355] whitespace-nowrap"
            style={{ left: `${clamped(pos(peakHz))}%` }}
          >
            {formatTimestamp(peakTimestamp)} · {formatHz(peakHz)}
          </span>
        </>
      )}
      <span className="absolute bottom-1 left-2 font-data text-xs text-[#8B9A9A]/60">20Hz</span>
      <span className="absolute bottom-1 right-2 font-data text-xs text-[#8B9A9A]/60">20kHz</span>
    </div>
  );
}