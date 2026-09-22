import React from 'react';

// Sharp vertical raster bars drawn from the zone's own 250ms time series.
// Green = active listening window, dim gray = unverified, crimson = the
// measured peak marker (design contract waveform spec).
export default function WaveformRaster({ timeSeries, peakTimestamp, windowSec = 0.25, height = 48, bars = 120 }) {
  const series = Array.isArray(timeSeries) ? timeSeries : [];
  if (series.length === 0) {
    return (
      <div className="w-full flex items-center justify-center border border-[#1E2830] bg-[#0B0F12] rounded" style={{ height }}>
        <span className="font-data text-xs text-[#8B9A9A]/60">NO SCAN DATA</span>
      </div>
    );
  }
  const peakIdx = typeof peakTimestamp === 'number' ? Math.round(peakTimestamp / windowSec) : -1;
  const activeFrom = peakIdx - 6; // ~1.5s before the peak
  const activeTo = peakIdx + 18; // ~4.5s after
  const per = Math.max(1, Math.ceil(series.length / bars));
  const buckets = [];
  for (let i = 0; i < series.length; i += per) {
    let max = 0;
    for (let j = i; j < Math.min(i + per, series.length); j++) {
      if (series[j] > max) max = series[j];
    }
    buckets.push({ max, mid: i + (per >> 1), peak: peakIdx >= i && peakIdx < i + per });
  }
  const maxE = Math.max(1e-4, ...buckets.map((b) => b.max));
  return (
    <div
      className="w-full flex items-end gap-px bg-[#0B0F12] border border-[#1E2830] rounded px-1 py-1 overflow-hidden"
      style={{ height }}
    >
      {buckets.map((b, i) => {
        const inActive = b.mid >= activeFrom && b.mid <= activeTo;
        const bg = b.peak ? '#FF3355' : inActive ? '#00FF66' : '#45525C';
        return (
          <div
            key={i}
            style={{ width: `${100 / buckets.length}%`, height: `${Math.max(3, (b.max / maxE) * 100)}%`, background: bg }}
          />
        );
      })}
    </div>
  );
}