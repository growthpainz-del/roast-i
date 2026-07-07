import React, { useMemo } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, LineChart, Line, Legend } from 'recharts';
import { TrendingUp, AlertTriangle, Activity, Waves } from 'lucide-react';

const GREEN = '#00ff00';
const GREEN_DIM = 'rgba(0,255,0,0.35)';
const RED = '#ff4444';
const AMBER = '#ffaa00';

// Extract chartable data points from saved roast records.
function extractTrendData(tracks) {
  return tracks
    .filter(t => t.report_data)
    .map(t => {
      const rd = t.report_data;
      const sa = rd.spectral_analysis;
      const elements = sa?.elements || [];
      const collisions = sa?.collision_count ?? (sa?.clusters?.length || 0);
      const outOfLock = elements.filter(e => e.within_lock === false).length;
      const avgEnergy = elements.length > 0
        ? elements.reduce((s, e) => s + (e.measured_energy || 0), 0) / elements.length
        : 0;
      const date = t.session_date ? new Date(t.session_date) : new Date();
      return {
        name: (t.track_name || 'untitled').slice(0, 14),
        date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        collisions,
        outOfLock,
        avgEnergy: parseFloat(avgEnergy.toFixed(3)),
        elementCount: elements.length,
        hasSpectral: rd.has_spectral_data === true,
      };
    })
    .reverse(); // oldest → newest for left-to-right timeline
}

// Aggregate element-level energy across all roasts for the bar chart.
function extractElementEnergy(tracks) {
  const totals = {};
  const counts = {};
  tracks.forEach(t => {
    const els = t.report_data?.spectral_analysis?.elements || [];
    els.forEach(e => {
      const key = e.element || 'unknown';
      totals[key] = (totals[key] || 0) + (e.measured_energy || 0);
      counts[key] = (counts[key] || 0) + 1;
    });
  });
  return Object.entries(totals)
    .map(([element, total]) => ({
      element,
      avgEnergy: parseFloat((total / counts[element]).toFixed(3)),
    }))
    .sort((a, b) => b.avgEnergy - a.avgEnergy)
    .slice(0, 8);
}

function ChartCard({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="bg-black/50 border border-[#00ff00]/20 rounded-lg p-4">
      <div className="flex items-center gap-2 mb-1">
        <Icon className="w-4 h-4 text-[#00ff00]" />
        <h3 className="text-[#00ff00] font-mono text-xs font-bold uppercase tracking-wide">{title}</h3>
      </div>
      {subtitle && <p className="text-[#00ff00]/40 font-mono text-[10px] mb-3">{subtitle}</p>}
      {children}
    </div>
  );
}

function EmptyState({ message }) {
  return (
    <div className="flex items-center justify-center h-32 text-[#00ff00]/30 font-mono text-[10px]">
      {message}
    </div>
  );
}

export default function RoastTrendsChart({ tracks }) {
  const trendData = useMemo(() => extractTrendData(tracks), [tracks]);
  const elementEnergy = useMemo(() => extractElementEnergy(tracks), [tracks]);

  if (trendData.length === 0) {
    return (
      <div className="bg-black/50 border border-[#00ff00]/20 rounded-lg p-6 mb-6 text-center">
        <TrendingUp className="w-6 h-6 text-[#00ff00]/30 mx-auto mb-2" />
        <p className="text-[#00ff00]/40 font-mono text-xs">No spectral data yet. Run a scan to see trend charts.</p>
      </div>
    );
  }

  const hasSpectral = trendData.some(d => d.hasSpectral);

  return (
    <div className="mb-6 space-y-3">
      <div className="flex items-center gap-2">
        <Activity className="w-4 h-4 text-[#00ff00]" />
        <h2 className="text-[#00ff00] font-mono text-sm font-bold uppercase tracking-wide">Roast Trends</h2>
        <span className="text-[#00ff00]/40 font-mono text-[10px]">· {trendData.length} sessions</span>
      </div>

      {/* Collision & out-of-lock trend */}
      <ChartCard
        icon={AlertTriangle}
        title="Collision & Out-of-Lock Trend"
        subtitle="Frequency collisions and elements outside declared range per roast"
      >
        {trendData.every(d => d.collisions === 0 && d.outOfLock === 0) ? (
          <EmptyState message="No collisions or lock violations detected across sessions" />
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={trendData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="collGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={RED} stopOpacity={0.5} />
                  <stop offset="100%" stopColor={RED} stopOpacity={0.05} />
                </linearGradient>
                <linearGradient id="lockGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={AMBER} stopOpacity={0.5} />
                  <stop offset="100%" stopColor={AMBER} stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,255,0,0.1)" />
              <XAxis dataKey="date" tick={{ fill: GREEN_DIM, fontSize: 9, fontFamily: 'monospace' }} axisLine={{ stroke: 'rgba(0,255,0,0.2)' }} />
              <YAxis tick={{ fill: GREEN_DIM, fontSize: 9, fontFamily: 'monospace' }} axisLine={{ stroke: 'rgba(0,255,0,0.2)' }} allowDecimals={false} />
              <Tooltip
                contentStyle={{ background: '#0a0a0a', border: '1px solid rgba(0,255,0,0.3)', borderRadius: 6, fontFamily: 'monospace', fontSize: 11 }}
                labelStyle={{ color: GREEN }}
                itemStyle={{ color: '#fff' }}
              />
              <Area type="monotone" dataKey="collisions" name="Collisions" stroke={RED} strokeWidth={2} fill="url(#collGrad)" />
              <Area type="monotone" dataKey="outOfLock" name="Out of Lock" stroke={AMBER} strokeWidth={2} fill="url(#lockGrad)" />
              <Legend wrapperStyle={{ fontSize: 10, fontFamily: 'monospace', color: GREEN_DIM }} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* Average energy trend */}
      <ChartCard
        icon={TrendingUp}
        title="Avg Element Energy Trend"
        subtitle="Mean measured energy across all frequency elements per roast"
      >
        <ResponsiveContainer width="100%" height={160}>
          <LineChart data={trendData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,255,0,0.1)" />
            <XAxis dataKey="date" tick={{ fill: GREEN_DIM, fontSize: 9, fontFamily: 'monospace' }} axisLine={{ stroke: 'rgba(0,255,0,0.2)' }} />
            <YAxis domain={[0, 1]} tick={{ fill: GREEN_DIM, fontSize: 9, fontFamily: 'monospace' }} axisLine={{ stroke: 'rgba(0,255,0,0.2)' }} />
            <Tooltip
              contentStyle={{ background: '#0a0a0a', border: '1px solid rgba(0,255,0,0.3)', borderRadius: 6, fontFamily: 'monospace', fontSize: 11 }}
              labelStyle={{ color: GREEN }}
              itemStyle={{ color: '#fff' }}
            />
            <Line type="monotone" dataKey="avgEnergy" name="Avg Energy" stroke={GREEN} strokeWidth={2} dot={{ fill: GREEN, r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Element energy distribution */}
      {hasSpectral && elementEnergy.length > 0 && (
        <ChartCard
          icon={Waves}
          title="Element Energy Distribution"
          subtitle="Average measured energy per frequency element across all roasts"
        >
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={elementEnergy} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,255,0,0.1)" />
              <XAxis dataKey="element" tick={{ fill: GREEN_DIM, fontSize: 8, fontFamily: 'monospace' }} axisLine={{ stroke: 'rgba(0,255,0,0.2)' }} angle={-30} textAnchor="end" height={50} />
              <YAxis domain={[0, 1]} tick={{ fill: GREEN_DIM, fontSize: 9, fontFamily: 'monospace' }} axisLine={{ stroke: 'rgba(0,255,0,0.2)' }} />
              <Tooltip
                contentStyle={{ background: '#0a0a0a', border: '1px solid rgba(0,255,0,0.3)', borderRadius: 6, fontFamily: 'monospace', fontSize: 11 }}
                labelStyle={{ color: GREEN }}
                itemStyle={{ color: '#fff' }}
                cursor={{ fill: 'rgba(0,255,0,0.05)' }}
              />
              <Bar dataKey="avgEnergy" name="Avg Energy" fill={GREEN} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      )}
    </div>
  );
}