import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LabelList } from 'recharts';

// Clash occurrences bucketed by frequency zone — which part of the spectrum
// keeps hosting inseparable overlap across roasts.
export default function ZoneFrequencyChart({ zoneCounts }) {
  const data = zoneCounts.map((z) => ({
    zone: z.zone,
    range: `${z.lo >= 1000 ? `${z.lo / 1000}k` : z.lo}–${z.hi >= 1000 ? `${z.hi / 1000}k` : z.hi} Hz`,
    occurrences: z.occurrences,
  }));

  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 28, bottom: 0, left: 24 }}>
          <CartesianGrid stroke="rgba(0,255,0,0.08)" horizontal={false} />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fill: 'rgba(0,255,0,0.5)', fontSize: 10 }}
            stroke="rgba(0,255,0,0.2)"
          />
          <YAxis
            type="category"
            dataKey="zone"
            width={72}
            tick={{ fill: 'rgba(0,255,0,0.7)', fontSize: 10 }}
            stroke="rgba(0,255,0,0.2)"
          />
          <Tooltip
            cursor={{ fill: 'rgba(0,255,0,0.06)' }}
            contentStyle={{
              background: '#0a0a0a',
              border: '1px solid rgba(0,255,0,0.3)',
              borderRadius: 4,
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: 12,
            }}
            labelStyle={{ color: '#00ff00' }}
            formatter={(value, _name, entry) => [
              `${value} pair occurrence${value !== 1 ? 's' : ''}`,
              `${entry?.payload?.zone} (${entry?.payload?.range})`,
            ]}
          />
          <Bar dataKey="occurrences" fill="#00ff00" radius={[0, 2, 2, 0]}>
            <LabelList
              dataKey="occurrences"
              position="right"
              style={{ fill: 'rgba(0,255,0,0.7)', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}