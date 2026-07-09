import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, ChevronRight, CheckCircle, AlertTriangle, XCircle, Minus, Maximize2 } from 'lucide-react';
import { extractVocalEnergySeries, buildConfidenceTable } from '@/lib/vocalDeliveryCurve';
import VocalEnergyCurve from './VocalEnergyCurve';

const adherenceIcons = {
  PASS: CheckCircle,
  WARN: AlertTriangle,
  FAIL: XCircle,
  'N/A': Minus,
};
const adherenceColors = {
  PASS: 'text-emerald-400',
  WARN: 'text-amber-400',
  FAIL: 'text-red-400',
  'N/A': 'text-white/30',
};

export default function VocalDeliveryCurve({
  autoSampleResults,
  duration,
  playhead,
  onSeek,
  intentMeta,
}) {
  const navigate = useNavigate();
  const [lyrics, setLyrics] = useState(() => intentMeta?.lyrics || '');
  const [phrases, setPhrases] = useState([]);
  const [activeIdx, setActiveIdx] = useState(null);
  const [showPanel, setShowPanel] = useState(false);

  const openDashboard = () => {
    const payload = { autoSampleResults, duration, intentMeta, phrases, lyrics, trackName: intentMeta?.track_name };
    navigate('/VocalDeliveryDashboard', { state: payload });
  };

  const vocalSeries = useMemo(() => extractVocalEnergySeries(autoSampleResults), [autoSampleResults]);
  const effectiveBpm = intentMeta?.bpm || 120;
  const confidenceTable = useMemo(() => {
    if (!vocalSeries || phrases.length === 0) return [];
    return buildConfidenceTable(phrases, vocalSeries, effectiveBpm);
  }, [vocalSeries, phrases, effectiveBpm]);

  const allTimestamped = phrases.length > 0 && phrases.every(p => p.startSec != null && p.endSec != null);

  const splitLyrics = () => {
    const lines = lyrics.split('\n').map(l => l.trim()).filter(Boolean);
    setPhrases(lines.map(text => ({ text, startSec: null, endSec: null })));
    setActiveIdx(0);
  };

  const setStart = (idx) => {
    setPhrases(prev => prev.map((p, i) => i === idx ? { ...p, startSec: parseFloat(playhead.toFixed(2)) } : p));
  };
  const setEnd = (idx) => {
    setPhrases(prev => prev.map((p, i) => i === idx ? { ...p, endSec: parseFloat(playhead.toFixed(2)) } : p));
    if (idx < phrases.length - 1) setActiveIdx(idx + 1);
  };

  // Collapsed state
  if (!showPanel) {
    return (
      <div className="mx-4 mt-3">
        <button
          onClick={() => setShowPanel(true)}
          disabled={!vocalSeries}
          className="w-full flex items-center gap-2 px-4 py-2.5 bg-[#151921] border border-indigo-500/20 rounded-lg text-left disabled:opacity-30 transition-colors hover:border-indigo-500/40"
        >
          <Mic className="w-4 h-4 text-indigo-400" />
          <div className="flex-1">
            <span className="text-white text-xs font-mono font-bold">VOCAL DELIVERY SPEED CURVE</span>
            <p className="text-white/40 text-[10px] font-mono">
              {vocalSeries ? `Vocal: ${vocalSeries.element}` : 'Requires vocal element in lock map'}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-white/30" />
        </button>
      </div>
    );
  }

  return (
    <div className="mx-4 mt-3 bg-[#0b0e14] border border-indigo-500/20 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Mic className="w-4 h-4 text-indigo-400" />
          <span className="text-indigo-400 font-mono text-xs font-bold">VOCAL DELIVERY SPEED CURVE</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-white/30 font-mono text-[10px]">{effectiveBpm} BPM</span>
          <button onClick={openDashboard} title="Open dashboard" className="text-indigo-400/60 hover:text-indigo-400">
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => setShowPanel(false)} className="text-white/30 hover:text-white/60 text-xs font-mono">CLOSE</button>
        </div>
      </div>

      {/* No vocal element */}
      {!vocalSeries && (
        <div className="px-4 py-6 text-center">
          <p className="text-white/30 text-xs font-mono">No vocal element found in spectral results.</p>
          <p className="text-white/20 text-[10px] font-mono mt-1">Add a 'vocal' or 'voice' element to the lock map.</p>
        </div>
      )}

      {vocalSeries && (
        <>
          {/* Energy curve */}
          <div className="px-2 py-2 border-b border-white/5">
            <VocalEnergyCurve
              timeSeries={vocalSeries.timeSeries}
              duration={duration}
              phrases={phrases}
              playhead={playhead}
              onSeek={onSeek}
            />
          </div>

          {/* Lyrics input + phrase setup */}
          {phrases.length === 0 ? (
            <div className="px-3 py-3">
              <textarea
                value={lyrics}
                onChange={e => setLyrics(e.target.value)}
                placeholder="Paste lyrics here, one phrase per line…"
                className="w-full h-32 bg-[#0a0a0c] border border-white/10 rounded-lg px-3 py-2 text-sm text-white/80 placeholder-white/20 focus:outline-none focus:border-indigo-500/50 font-mono resize-none"
              />
              <button
                onClick={splitLyrics}
                disabled={!lyrics.trim()}
                className="mt-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 rounded-lg text-white text-xs font-medium transition-colors"
              >
                Split into phrases
              </button>
            </div>
          ) : (
            <>
              {/* Phrase timestamping controls */}
              <div className="px-3 py-2 border-b border-white/5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-white/40 font-mono text-[10px]">
                    Set START / END at playhead ({playhead?.toFixed(1)}s)
                  </span>
                  <button
                    onClick={() => { setPhrases([]); setActiveIdx(null); }}
                    className="text-white/30 hover:text-white/60 text-[10px] font-mono"
                  >
                    RESET
                  </button>
                </div>

                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {phrases.map((p, i) => {
                    const isActive = i === activeIdx;
                    return (
                      <div key={i} className={`flex items-center gap-2 px-2 py-1.5 rounded ${isActive ? 'bg-indigo-500/10' : ''}`}>
                        <span className="text-white/30 font-mono text-[10px] w-6">P{i + 1}</span>
                        <span className="flex-1 text-white/70 text-xs font-mono truncate">{p.text}</span>
                        <span className="text-white/40 font-mono text-[10px]">
                          {p.startSec != null ? p.startSec.toFixed(1) : '—'} → {p.endSec != null ? p.endSec.toFixed(1) : '—'}
                        </span>
                        <button
                          onClick={() => setStart(i)}
                          className={`px-2 py-0.5 rounded text-[9px] font-mono ${
                            p.startSec != null ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 text-white/40'
                          }`}
                        >
                          START
                        </button>
                        <button
                          onClick={() => setEnd(i)}
                          className={`px-2 py-0.5 rounded text-[9px] font-mono ${
                            p.endSec != null ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 text-white/40'
                          }`}
                        >
                          END
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Confidence table */}
              {allTimestamped && confidenceTable.length > 0 && (
                <div className="px-3 py-2">
                  <div className="text-white/40 font-mono text-[10px] mb-2">PROTOCOL ADHERENCE</div>
                  <div className="space-y-1.5">
                    {confidenceTable.map(row => {
                      const Icon = adherenceIcons[row.adherence?.status] || Minus;
                      const color = adherenceColors[row.adherence?.status] || 'text-white/30';
                      return (
                        <div key={row.index} className="bg-[#151921] rounded-lg px-3 py-2">
                          <div className="flex items-center gap-2 mb-1">
                            <Icon className={`w-3 h-3 ${color}`} />
                            <span className="flex-1 text-white/70 text-xs font-mono truncate">{row.text}</span>
                            <span className={`font-mono text-[9px] ${color}`}>{row.adherence?.status}</span>
                          </div>
                          <div className="grid grid-cols-4 gap-1 text-[9px] font-mono text-white/40">
                            <div><span className="text-white/20">syl/s</span> {row.syllablesPerSecond || 0}</div>
                            <div><span className="text-white/20">dur</span> {row.durationSec || 0}s</div>
                            <div><span className="text-white/20">gap</span> {row.boundaryGap?.gapBeats || 0}bt</div>
                            <div><span className="text-white/20">vol</span> {row.energyVolatility || 0}</div>
                          </div>
                          {row.markers.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {row.markers.map(m => (
                                <span key={m} className="px-1.5 py-0.5 bg-indigo-500/10 text-indigo-400/60 rounded text-[8px] font-mono">
                                  {m}
                                </span>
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
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}