import React, { useEffect, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import { base44 } from '@/api/base44Client';
import { Activity } from 'lucide-react';

const TYPE_ENERGY = { roast: 3, technical: 6, analysis: 7, vibe_check: 5, praise: 8 };
const TYPE_INTENT  = { roast: 2, technical: 8, analysis: 9, vibe_check: 4, praise: 6 };
const TYPE_COLOR   = {
  roast: '#ff4444',
  technical: '#00bfff',
  analysis: '#00ff00',
  vibe_check: '#ffaa00',
  praise: '#cc44ff',
};

function fmt(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export default function CommentaryMetricsDashboard({ sessionId, currentTime }) {
  const [aiComments, setAiComments] = useState([]);

  useEffect(() => {
    // Initial load
    base44.entities.Comment.filter({ session_id: sessionId, is_ai_commentary: true })
      .then(data => setAiComments(data || []));

    // Real-time updates
    const unsub = base44.entities.Comment.subscribe((event) => {
      if (event.data?.session_id !== sessionId || !event.data?.is_ai_commentary) return;
      if (event.type === 'create') {
        setAiComments(prev => [...prev, event.data].sort((a, b) => a.timestamp - b.timestamp));
      }
    });

    return unsub;
  }, [sessionId]);

  if (aiComments.length === 0) {
    return (
      <div className="border border-[#00ff00]/20 rounded-lg bg-black/60 p-4 flex items-center justify-center gap-2 text-[#00ff00]/30 font-mono text-xs">
        <Activity className="w-4 h-4" />
        Waiting for AI commentary data...
      </div>
    );
  }

  // Build time-series data sorted by timestamp
  const sorted = [...aiComments].sort((a, b) => a.timestamp - b.timestamp);

  const timeSeriesData = sorted.map(c => ({
    t: c.timestamp,
    label: fmt(c.timestamp),
    energy: TYPE_ENERGY[c.commentary_type] ?? 5,
    intent: TYPE_INTENT[c.commentary_type] ?? 5,
    type: c.commentary_type,
    msg: c.message?.slice(0, 60) + (c.message?.length > 60 ? '…' : ''),
  }));

  // Add a "now" marker point if ahead of last comment
  if (currentTime > (sorted[sorted.length - 1]?.timestamp ?? 0)) {
    timeSeriesData.push({ t: currentTime, label: fmt(currentTime), energy: null, intent: null, type: 'now' });
  }

  // Type distribution for bar chart
  const typeCounts = {};
  aiComments.forEach(c => { typeCounts[c.commentary_type] = (typeCounts[c.commentary_type] || 0) + 1; });
  const typeData = Object.entries(typeCounts).map(([type, count]) => ({ type, count }));

  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0]?.payload;
    return (
      <div className="bg-black border border-[#00ff00]/30 rounded px-3 py-2 font-mono text-[10px] max-w-[200px]">
        <p className="text-[#00ff00]/60 mb-1">{d.label} — <span style={{ color: TYPE_COLOR[d.type] }}>{d.type}</span></p>
        <p className="text-[#00ff00]/80 leading-snug">{d.msg}</p>
      </div>
    );
  };

  return (
    <div className="border border-[#00ff00]/20 rounded-lg bg-black/60 p-4 space-y-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-[#00ff00]/60 tracking-widest">▸ AI COMMENTARY METRICS</span>
        <span className="font-mono text-[10px] text-[#00ff00]/30">{aiComments.length} data points</span>
      </div>

      {/* Energy trend */}
      <div>
        <p className="font-mono text-[9px] text-[#00ff00]/40 uppercase tracking-widest mb-1">Energy Trend</p>
        <ResponsiveContainer width="100%" height={80}>
          <AreaChart data={timeSeriesData} margin={{ top: 2, right: 4, bottom: 0, left: -20 }}>
            <defs>
              <linearGradient id="energyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00ff00" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#00ff00" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="label" tick={{ fill: '#00ff0040', fontSize: 8, fontFamily: 'monospace' }} tickLine={false} axisLine={false} />
            <YAxis domain={[0, 10]} hide />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="energy"
              stroke="#00ff00"
              strokeWidth={1.5}
              fill="url(#energyGrad)"
              dot={{ r: 3, fill: '#00ff00', strokeWidth: 0 }}
              connectNulls={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Intent/precision trend */}
      <div>
        <p className="font-mono text-[9px] text-[#00ff00]/40 uppercase tracking-widest mb-1">Technical Precision Trend</p>
        <ResponsiveContainer width="100%" height={80}>
          <AreaChart data={timeSeriesData} margin={{ top: 2, right: 4, bottom: 0, left: -20 }}>
            <defs>
              <linearGradient id="intentGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00bfff" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#00bfff" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="label" tick={{ fill: '#00ff0040', fontSize: 8, fontFamily: 'monospace' }} tickLine={false} axisLine={false} />
            <YAxis domain={[0, 10]} hide />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="intent"
              stroke="#00bfff"
              strokeWidth={1.5}
              fill="url(#intentGrad)"
              dot={{ r: 3, fill: '#00bfff', strokeWidth: 0 }}
              connectNulls={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Commentary type distribution */}
      <div>
        <p className="font-mono text-[9px] text-[#00ff00]/40 uppercase tracking-widest mb-1">Commentary Breakdown</p>
        <ResponsiveContainer width="100%" height={60}>
          <BarChart data={typeData} margin={{ top: 2, right: 4, bottom: 0, left: -20 }}>
            <XAxis dataKey="type" tick={{ fill: '#00ff0060', fontSize: 8, fontFamily: 'monospace' }} tickLine={false} axisLine={false} />
            <YAxis hide />
            <Tooltip
              contentStyle={{ background: '#000', border: '1px solid #00ff0040', borderRadius: 4, fontFamily: 'monospace', fontSize: 10 }}
              labelStyle={{ color: '#00ff00' }}
              itemStyle={{ color: '#00ff0080' }}
            />
            <Bar dataKey="count" radius={[2, 2, 0, 0]}>
              {typeData.map((entry, i) => (
                <Cell key={i} fill={TYPE_COLOR[entry.type] || '#00ff00'} fillOpacity={0.8} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Live playhead position indicator */}
      <div className="flex items-center gap-2">
        <span className="font-mono text-[9px] text-[#00ff00]/30 uppercase tracking-widest">PLAYHEAD</span>
        <div className="flex-1 h-0.5 bg-[#00ff00]/10 rounded-full relative">
          {sorted.length > 0 && (() => {
            const maxT = sorted[sorted.length - 1].timestamp || 1;
            const pct = Math.min(100, (currentTime / maxT) * 100);
            return (
              <div
                className="absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-[#00ff00] shadow-[0_0_6px_#00ff00]"
                style={{ left: `${pct}%` }}
              />
            );
          })()}
        </div>
        <span className="font-mono text-[9px] text-[#00ff00]/50">{fmt(currentTime)}</span>
      </div>
    </div>
  );
}