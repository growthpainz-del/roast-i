import React, { useState, useMemo, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Mic, CheckCircle, AlertTriangle, XCircle, Minus, ArrowLeft, Gauge } from 'lucide-react';
import { extractVocalEnergySeries, buildConfidenceTable, buildSummary, getPlannedRate } from '@/lib/vocalDeliveryCurve';
import VocalEnergyCurve from '@/components/trainer/VocalEnergyCurve';
import DeliveryGapChart from '@/components/trainer/DeliveryGapChart';

const adherenceIcons = {
  PASS: CheckCircle, WARN: AlertTriangle, FAIL: XCircle, 'N/A': Minus,
};
const adherenceColors = {
  PASS: 'text-emerald-400', WARN: 'text-amber-400', FAIL: 'text-red-400', 'N/A': 'text-white/30',
};

function SummaryCard({ label, value, accent }) {
  return (
    <div className="bg-[#151921] rounded-lg px-3 py-2 flex-1 min-w-[80px]">
      <div className={`font-mono text-lg font-bold ${accent || 'text-white'}`}>{value}</div>
      <div className="text-white/30 font-mono text-[9px] uppercase tracking-wider">{label}</div>
    </div>
  );
}

export default function VocalDeliveryDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const [playhead, setPlayhead] = useState(0);

  // Session payload arrives via navigation state (preferred) or sessionStorage fallback.
  const session = useMemo(() => {
    if (location.state?.autoSampleResults) return location.state;
    try {
      const raw = sessionStorage.getItem('vocalDeliverySession');
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  }, [location.state]);

  // Persist to sessionStorage so a refresh doesn't lose the data.
  useEffect(() => {
    if (location.state?.autoSampleResults) {
      try { sessionStorage.setItem('vocalDeliverySession', JSON.stringify(location.state)); } catch (_) {}
    }
  }, [location.state]);

  const autoSampleResults = session?.autoSampleResults || [];
  const duration = session?.duration || 0;
  const intentMeta = session?.intentMeta || null;
  const sessionPhrases = session?.phrases;
  const lyrics = session?.lyrics || '';
  const bpm = intentMeta?.bpm || 120;
  const trackName = intentMeta?.track_name || session?.trackName || 'Unknown Track';

  const vocalSeries = extractVocalEnergySeries(autoSampleResults);
  const phrases = sessionPhrases && sessionPhrases.length > 0
    ? sessionPhrases
    : (lyrics ? lyrics.split('\n').map(l => l.trim()).filter(Boolean).map((text, i) => ({ text, startSec: null, endSec: null })) : []);

  const confidenceTable = useMemo(() => {
    if (!vocalSeries || phrases.length === 0) return [];
    return buildConfidenceTable(phrases, vocalSeries, bpm);
  }, [vocalSeries, phrases, bpm]);

  const summary = useMemo(() => buildSummary(confidenceTable), [confidenceTable]);
  const allTimestamped = phrases.length > 0 && phrases.every(p => p.startSec != null && p.endSec != null);

  if (!session || !session.autoSampleResults) {
    return (
      <div className="min-h-screen bg-[#0a0a0c] text-white flex flex-col items-center justify-center px-6 text-center">
        <Mic className="w-10 h-10 text-indigo-400/40 mb-3" />
        <p className="text-white/50 text-sm font-mono">No delivery session loaded.</p>
        <p className="text-white/30 text-xs font-mono mt-1">Run a spectral analysis, then open the dashboard from the Vocal Delivery Speed Curve panel.</p>
        <button onClick={() => navigate('/SpectralIngest')} className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white text-xs font-medium">
          Go to Spectral Ingest
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-white pb-8">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-black/90 backdrop-blur-sm border-b border-indigo-500/20">
        <div className="container mx-auto px-4 h-12 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-white/60 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <Mic className="w-4 h-4 text-indigo-400" />
          <div className="flex-1 min-w-0">
            <span className="text-indigo-400 font-mono text-sm font-bold">VOCAL DELIVERY DASHBOARD</span>
            <p className="text-white/40 text-[10px] font-mono truncate">{trackName} · {bpm} BPM</p>
          </div>
        </div>
      </div>

      {!vocalSeries && (
        <div className="px-4 py-10 text-center">
          <p className="text-white/40 text-sm font-mono">No vocal element found in this session's spectral data.</p>
        </div>
      )}

      {vocalSeries && (
        <>
          {/* Summary cards */}
          <div className="px-4 pt-4">
            <div className="flex items-center gap-2 mb-2">
              <Gauge className="w-3 h-3 text-indigo-400/60" />
              <span className="text-white/40 font-mono text-[10px] uppercase tracking-wider">Delivery Gap Summary</span>
            </div>
            <div className="flex gap-2 flex-wrap">
              <SummaryCard label="Phrases" value={summary.total} />
              <SummaryCard label="Pass" value={summary.pass} accent="text-emerald-400" />
              <SummaryCard label="Warn" value={summary.warn} accent="text-amber-400" />
              <SummaryCard label="Fail" value={summary.fail} accent="text-red-400" />
              <SummaryCard label="Avg Δ syl/s" value={summary.avgDeltaRate} accent="text-cyan-400" />
              <SummaryCard label="Avg Gap (bt)" value={summary.avgGapBeats} />
              <SummaryCard label="Avg Volatility" value={summary.avgVolatility} />
            </div>
          </div>

          {/* Planned vs Actual gap chart */}
          {allTimestamped && confidenceTable.length > 0 && (
            <div className="px-4 pt-4">
              <div className="bg-[#0b0e14] border border-white/5 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-white/60 font-mono text-[10px] uppercase tracking-wider">Planned vs Actual Speed</span>
                  <div className="flex items-center gap-3 text-[9px] font-mono">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 bg-indigo-400/70 rounded-sm" />Planned</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 bg-cyan-400/80 rounded-sm" />Actual</span>
                  </div>
                </div>
                <DeliveryGapChart confidenceTable={confidenceTable} />
              </div>
            </div>
          )}

          {/* Energy curve */}
          <div className="px-4 pt-4">
            <div className="bg-[#0b0e14] border border-white/5 rounded-lg p-2">
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-white/60 font-mono text-[10px] uppercase tracking-wider">Vocal Energy Curve · {vocalSeries.element}</span>
                <span className="text-white/30 font-mono text-[10px]">{playhead.toFixed(1)}s / {duration.toFixed(0)}s</span>
              </div>
              <VocalEnergyCurve
                timeSeries={vocalSeries.timeSeries}
                duration={duration}
                phrases={phrases}
                playhead={playhead}
                onSeek={setPlayhead}
              />
              <input
                type="range" min={0} max={duration} step={0.1} value={playhead}
                onChange={e => setPlayhead(parseFloat(e.target.value))}
                className="w-full mt-1 accent-cyan-400"
              />
            </div>
          </div>

          {/* Confidence table — full */}
          {allTimestamped && confidenceTable.length > 0 ? (
            <div className="px-4 pt-4">
              <span className="text-white/60 font-mono text-[10px] uppercase tracking-wider">Protocol Adherence</span>
              <div className="mt-2 space-y-1.5">
                {confidenceTable.map(row => {
                  const Icon = adherenceIcons[row.adherence?.status] || Minus;
                  const color = adherenceColors[row.adherence?.status] || 'text-white/30';
                  const planned = getPlannedRate(row.markers);
                  const delta = parseFloat(((row.syllablesPerSecond || 0) - planned).toFixed(2));
                  return (
                    <div key={row.index} className="bg-[#151921] rounded-lg px-3 py-2">
                      <div className="flex items-center gap-2 mb-1">
                        <Icon className={`w-3 h-3 ${color} flex-shrink-0`} />
                        <span className="text-white/30 font-mono text-[10px]">P{row.index + 1}</span>
                        <span className="flex-1 text-white/70 text-xs font-mono truncate">{row.text}</span>
                        <span className={`font-mono text-[9px] ${color}`}>{row.adherence?.status}</span>
                      </div>
                      <div className="grid grid-cols-5 gap-1 text-[9px] font-mono text-white/40">
                        <div><span className="text-white/20">plan</span> {planned.toFixed(1)}</div>
                        <div><span className="text-white/20">act</span> {row.syllablesPerSecond || 0}</div>
                        <div><span className="text-white/20">Δ</span> <span className={Math.abs(delta) > 1.5 ? 'text-amber-400' : 'text-emerald-400'}>{delta > 0 ? '+' : ''}{delta}</span></div>
                        <div><span className="text-white/20">gap</span> {row.boundaryGap?.gapBeats || 0}bt</div>
                        <div><span className="text-white/20">vol</span> {row.energyVolatility || 0}</div>
                      </div>
                      {row.markers.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {row.markers.map(m => (
                            <span key={m} className="px-1.5 py-0.5 bg-indigo-500/10 text-indigo-400/60 rounded text-[8px] font-mono">{m}</span>
                          ))}
                        </div>
                      )}
                      {row.adherence?.note && (
                        <p className="mt-1 text-white/30 text-[9px] font-mono">{row.adherence.note}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="px-4 pt-4">
              <div className="bg-[#151921] rounded-lg px-4 py-6 text-center">
                <p className="text-white/40 text-xs font-mono">Phrases not fully timestamped yet.</p>
                <p className="text-white/30 text-[10px] font-mono mt-1">Set START/END for every phrase in the Spectral Ingest panel to unlock the gap analysis.</p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}