import React from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine,
} from 'recharts';

// Planned (marker-derived) vs Actual (measured) syllables/sec per phrase.
// The gap between the two bars IS the "planned vs actual" delivery speed gap.
export default function DeliveryGapChart({ confidenceTable }) {
  if (!confidenceTable || confidenceTable.length === 0) return null;

  const data = confidenceTable.map(row => {
    const planned = getPlannedRateLocal(row.markers);
    return {
      phrase: `P${row.index + 1}`,
      Planned: parseFloat(planned.toFixed(1)),
      Actual: row.syllablesPerSecond || 0,
    };
  });

  return (
    <div className="w-full" style={{ height: 220 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="phrase" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10, fontFamily: 'monospace' }} stroke="rgba(255,255,255,0.1)" />
          <YAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10, fontFamily: 'monospace' }} stroke="rgba(255,255,255,0.1)" label={{ value: 'syl/s', angle: -90, position: 'insideLeft', fill: 'rgba(255,255,255,0.3)', fontSize: 10 }} />
          <Tooltip
            contentStyle={{ background: '#0b0e14', border: '1px solid rgba(99,102,241,0.3)', borderRadius: 8, fontSize: 11, fontFamily: 'monospace' }}
            labelStyle={{ color: '#818cf8' }}
            itemStyle={{ color: 'rgba(255,255,255,0.7)' }}
          />
          <Legend wrapperStyle={{ fontSize: 10, fontFamily: 'monospace', color: 'rgba(255,255,255,0.5)' }} />
          <ReferenceLine y={3.0} stroke="rgba(255,255,255,0.15)" strokeDasharray="4 4" label={{ value: 'baseline', fill: 'rgba(255,255,255,0.2)', fontSize: 9, fontFamily: 'monospace', position: 'right' }} />
          <Bar dataKey="Planned" fill="rgba(129, 140, 248, 0.7)" radius={[3, 3, 0, 0]} />
          <Bar dataKey="Actual" fill="rgba(34, 211, 238, 0.8)" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// Local copy to avoid circular import churn — matches getPlannedRate in the lib.
function getPlannedRateLocal(markers) {
  if (!markers || markers.length === 0) return 3.0;
  if (markers.includes('spaced_ellipsis')) return 1.5;
  if (markers.includes('apostrophe_slur')) return 4.5;
  if (markers.includes('hyphen')) return 3.0;
  if (markers.includes('trailing_consonant')) return 2.5;
  if (markers.includes('capitalization')) return 3.5;
  return 3.0;
}