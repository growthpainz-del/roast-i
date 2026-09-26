import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';

// Inseparable-pair count per roast, oldest → newest. Hover shows the track.
export default function PairTimelineChart({ timeline }) {
  const data = timeline.map((t, i) => ({ ...t, idx: i + 1, dateLabel: fmtDate(t.date) }));
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid stroke="rgba(0,255,0,0.08)" vertical={false} />
          <XAxis
            dataKey="dateLabel"
            tick={{ fill: 'rgba(0,255,0,0.5)', fontSize: 10 }}
            stroke="rgba(0,255,0,0.2)"
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: 'rgba(0,255,0,0.5)', fontSize: 10 }}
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
              `${value} inseparable pair${value !== 1 ? 's' : ''}`,
              entry?.payload?.track || '',
            ]}
          />
          <Bar dataKey="pairCount" fill="#00ff00" radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}