import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Activity, TrendingUp, TrendingDown, Minus, ChevronDown, ChevronUp } from 'lucide-react';

// Per-element line colors — cycled. Kept as literals so Tailwind doesn't purge
// (these go to recharts stroke props, not className).
const ELEMENT_COLORS = ['#00ff00', '#00d4ff', '#ff00ff', '#ffaa00', '#ff4444', '#8b5cf6', '#22d3ee', '#f97316', '#a3e635', '#fb7185', '#60a5fa', '#34d399'];

function fmtHz(hz) {
  if (hz == null || Number.isNaN(hz)) return '—';
  return `${Math.round(hz)}Hz`;
}

export default function PeakDriftDashboard() {
  const [open, setOpen] = useState(true);
  const [tracks, setTracks] = useState([]);
  const [selectedTrack, setSelectedTrack] = useState('');
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Load track list — Analysis records carrying spectral_analysis.elements
  useEffect(() => {
    (async () => {
      try {
        const all = await base44.entities.Analysis.list('-created_date', 200);
        const withSpectral = (all || []).filter(a => a.spectral_analysis?.elements?.length > 0);
        const names = [...new Set(withSpectral.map(a => a.track_name).filter(Boolean))].sort();
        setTracks(names);
        if (names.length > 0) setSelectedTrack(prev => prev || names[0]);
      } catch (e) {
        setLoadError(e.message || 'Failed to load tracks');
      }
    })();
  }, []);

  // Load scans for the selected track, ordered chronologically
  useEffect(() => {
    if (!selectedTrack) { setScans([]); return; }
    (async () => {
      setLoading(true);
      setLoadError('');
      try {
        const recs = await base44.entities.Analysis.filter({ track_name: selectedTrack }, 'created_date', 50);
        const withSpectral = (recs || [])
          .filter(a => a.spectral_analysis?.elements?.length > 0)
          .map(a => ({
            id: a.id,
            date: a.created_date,
            source: a.spectral_analysis?.source || 'local_dsp',
            elements: a.spectral_analysis.elements,
          }));
        setScans(withSpectral);
      } catch (e) {
        setScans([]);
        setLoadError(e.message || 'Failed to load scans');
      } finally {
        setLoading(false);
      }
    })();
  }, [selectedTrack]);

  // Union of every element seen across scans (lock maps can differ per scan)
  const elements = useMemo(() => {
    const set = new Set();
    scans.forEach(s => s.elements.forEach(e => set.add(e.element)));
    return Array.from(set).sort();
  }, [scans]);

  // One chart row per scan; columns are element measured_peak_hz
  const chartData = useMemo(() => scans.map((s, i) => {
    const row = { scan: `#${i + 1}`, date: new Date(s.date).toLocaleString() };
    s.elements.forEach(e => { row[e.element] = e.measured_peak_hz ?? null; });
    return row;
  }), [scans]);

  // Drift table — first vs last measured peak per element
  const driftRows = useMemo(() => elements.map(el => {
    const series = scans.map(s => {
      const e = s.elements.find(x => x.element === el);
      return e?.measured_peak_hz ?? null;
    }).filter(v => v != null);
    if (series.length < 2) return { element: el, first: series[0] ?? null, last: series[0] ?? null, delta: null, driftPct: null, samples: series.length };
    const first = series[0];
    const last = series[series.length - 1];
    const delta = last - first;
    const driftPct = first ? (delta / first) * 100 : null;
    return { element: el, first, last, delta, driftPct, samples: series.length };
  }), [elements, scans]);

  const significantDrift = driftRows.filter(r => r.driftPct != null && Math.abs(r.driftPct) >= 10).length;

  return (
    <div className="mx-4 mb-3 rounded-lg border border-[#00ff00]/20 bg-[#0b0e14] overflow-hidden">
      {/* Header / collapse toggle */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#00ff00]/5 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#00ff00]" />
          <span className="text-[#00ff00] font-mono text-sm font-bold tracking-widest">PEAK DRIFT DASHBOARD</span>
          {scans.length > 0 && (
            <span className="text-white/40 font-mono text-[10px]">
              {scans.length} scans · {elements.length} elements · {significantDrift} drifting
            </span>
          )}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-white/40" /> : <ChevronDown className="w-4 h-4 text-white/40" />}
      </button>

      {open && (
        <div className="px-4 pb-4">
          {/* Track selector */}
          <div className="flex items-center gap-2 mb-3">
            <label className="text-white/50 font-mono text-[10px] uppercase tracking-widest">Track</label>
            <select
              value={selectedTrack}
              onChange={e => setSelectedTrack(e.target.value)}
              className="flex-1 bg-black/60 border border-[#00ff00]/25 rounded px-2 py-1.5 text-white font-mono text-xs focus:outline-none focus:border-[#00ff00]/60"
            >
              {tracks.length === 0 && <option value="">No tracks with spectral data</option>}
              {tracks.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          {loadError && (
            <p className="text-red-400 font-mono text-[10px] mb-2">{loadError}</p>
          )}

          {loading && (
            <p className="text-white/40 font-mono text-[10px] py-6 text-center">Loading scans…</p>
          )}

          {!loading && scans.length === 0 && selectedTrack && (
            <p className="text-white/40 font-mono text-[10px] py-6 text-center">No spectral scans found for this track.</p>
          )}

          {!loading && scans.length > 0 && (
            <>
              {/* Scan strip — source badges per scan so drift is read with provenance */}
              <div className="flex flex-wrap gap-1 mb-3">
                {scans.map((s, i) => (
                  <span
                    key={s.id}
                    className={`font-mono text-[9px] px-1.5 py-0.5 rounded border ${s.source === 'specno' ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' : 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10'}`}
                    title={new Date(s.date).toLocaleString()}
                  >
                    #{i + 1} {s.source}
                  </span>
                ))}
              </div>

              {/* Line chart — measured_peak_hz per element across scans */}
              <div className="bg-black/40 rounded border border-white/5 p-2 mb-3">
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="scan" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10, fontFamily: 'monospace' }} stroke="rgba(255,255,255,0.15)" />
                    <YAxis tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 10, fontFamily: 'monospace' }} stroke="rgba(255,255,255,0.15)" tickFormatter={v => `${v}`} />
                    <Tooltip
                      contentStyle={{ background: '#0a0a0c', border: '1px solid rgba(0,255,0,0.3)', borderRadius: 6, fontSize: 11, fontFamily: 'monospace' }}
                      labelStyle={{ color: '#00ff00' }}
                      formatter={(v) => v == null ? ['—', ''] : [fmtHz(v), '']}
                    />
                    <Legend wrapperStyle={{ fontSize: 10, fontFamily: 'monospace' }} />
                    {elements.map((el, i) => (
                      <Line
                        key={el}
                        type="monotone"
                        dataKey={el}
                        stroke={ELEMENT_COLORS[i % ELEMENT_COLORS.length]}
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        connectNulls
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Drift table — first vs last peak, delta + drift % */}
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[10px]">
                  <thead>
                    <tr className="text-white/40 uppercase tracking-widest border-b border-white/10">
                      <th className="py-1.5 pr-3">Element</th>
                      <th className="py-1.5 pr-3 text-right">First</th>
                      <th className="py-1.5 pr-3 text-right">Latest</th>
                      <th className="py-1.5 pr-3 text-right">Δ Hz</th>
                      <th className="py-1.5 pr-3 text-right">Drift %</th>
                      <th className="py-1.5 pr-3 text-center">Trend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {driftRows.map(r => {
                      const drifting = r.driftPct != null && Math.abs(r.driftPct) >= 10;
                      const Icon = r.delta == null ? Minus : r.delta > 0 ? TrendingUp : r.delta < 0 ? TrendingDown : Minus;
                      const trendColor = r.delta == null ? 'text-white/30' : r.delta > 0 ? 'text-amber-400' : r.delta < 0 ? 'text-cyan-400' : 'text-white/30';
                      return (
                        <tr key={r.element} className={`border-b border-white/5 ${drifting ? 'bg-[#00ff00]/5' : ''}`}>
                          <td className="py-1.5 pr-3 text-white/80">{r.element}</td>
                          <td className="py-1.5 pr-3 text-right text-white/60">{fmtHz(r.first)}</td>
                          <td className="py-1.5 pr-3 text-right text-white/80">{fmtHz(r.last)}</td>
                          <td className={`py-1.5 pr-3 text-right ${trendColor}`}>{r.delta == null ? '—' : `${r.delta > 0 ? '+' : ''}${Math.round(r.delta)}`}</td>
                          <td className={`py-1.5 pr-3 text-right ${drifting ? 'text-[#00ff00] font-bold' : 'text-white/60'}`}>
                            {r.driftPct == null ? '—' : `${r.driftPct > 0 ? '+' : ''}${r.driftPct.toFixed(1)}%`}
                          </td>
                          <td className="py-1.5 pr-3 text-center"><Icon className={`w-3.5 h-3.5 inline ${trendColor}`} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="text-white/30 font-mono text-[9px] mt-2">
                  Rows highlighted in green drift ≥10% between first and latest scan. Peak readings depend on source — SpecNo vs local DSP can read differently for the same element.
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}