import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Download, Activity, ChevronRight, RefreshCw, Waves, AlertCircle, FileText } from 'lucide-react';
import { assessLockMapReliability } from '@/lib/spectralAnalysis';
import { downloadCaptions } from '@/lib/captionsExport';
import SheetsHistoryExport from '@/components/drive/SheetsHistoryExport';

const STATUS_META = {
  INTENTIONAL: { label: 'INTENTIONAL', color: 'text-[#00ff00]', bg: 'bg-[#00ff00]/10', border: 'border-[#00ff00]/30' },
  UNINTENTIONAL: { label: 'UNINTENTIONAL', color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/30' },
  UNCLEAR: { label: 'UNCLEAR', color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30' },
};

function getStatusMeta(a) {
  const cls = a.delta?.deviation_classification;
  if (cls && STATUS_META[cls]) return STATUS_META[cls];
  if (a.verdict) return { label: 'ROASTED', color: 'text-white/60', bg: 'bg-white/5', border: 'border-white/20' };
  return { label: 'PENDING', color: 'text-white/40', bg: 'bg-white/5', border: 'border-white/10' };
}

function deltaColor(score) {
  if (score == null) return 'text-white/30';
  const s = Math.abs(score);
  if (s <= 3) return 'text-[#00ff00]';
  if (s <= 8) return 'text-amber-400';
  return 'text-red-400';
}

// LMC-v1 lock-map calibration stage — per-track at-a-glance color coding.
// Driven by the range_status distribution on Analysis.lock_map. ESTIMATE (amber)
// = has uncalibrated ranges → collision counts unreliable; CALIBRATED (sky) =
// all ranges measured, none frozen; LOCKED (green) = artist-confirmed, frozen.
const CALIBRATION_META = {
  locked: { label: 'LOCKED', color: 'text-[#00ff00]', bg: 'bg-[#00ff00]/10', border: 'border-[#00ff00]/30' },
  calibrated: { label: 'CALIBRATED', color: 'text-sky-400', bg: 'bg-sky-500/10', border: 'border-sky-500/30' },
  estimate: { label: 'ESTIMATE', color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30' },
};

function getCalibrationMeta(a) {
  const lm = a.lock_map;
  if (!Array.isArray(lm) || lm.length === 0) return null;
  const r = assessLockMapReliability(lm);
  if (r.estimates > 0) return CALIBRATION_META.estimate;
  if (r.locked === r.total) return CALIBRATION_META.locked;
  return CALIBRATION_META.calibrated;
}

export default function AnalysisDashboard() {
  const navigate = useNavigate();
  const [analyses, setAnalyses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const recs = await base44.entities.Analysis.list('-created_date', 10000);
      setAnalyses(recs || []);
    } catch (e) {
      setError(e?.message || 'Failed to load analyses');
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = analyses.filter(a => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (a.track_name || '').toLowerCase().includes(q);
  });

  const downloadOne = (a, e) => {
    e.stopPropagation();
    const blob = new Blob([JSON.stringify(a, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `roast_${a.track_name || a.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadSrt = (a, e) => {
    e.stopPropagation();
    const srt = a.dawgi_srt;
    if (!srt || !srt.trim()) return;
    const safe = (a.track_name || 'dawgi').replace(/[^a-z0-9_-]+/gi, '_');
    downloadCaptions(srt, `${safe}.srt`, 'application/x-subrip');
  };

  const downloadAll = () => {
    const blob = new Blob([JSON.stringify({
      exported_at: new Date().toISOString(),
      count: analyses.length,
      analyses,
    }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `roast_archive_${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const open = (a) => {
    sessionStorage.setItem('currentAnalysisId', a.id);
    if (a.declared_intent) sessionStorage.setItem('home_declaredIntent', JSON.stringify(a.declared_intent));
    sessionStorage.setItem('home_roastData', JSON.stringify(a));
    sessionStorage.setItem('home_stage', JSON.stringify('analyze'));
    // The clicked record is the authority for this visit: drop any intent staged by
    // an earlier import/edit so Home can't swap the intent out from under it.
    sessionStorage.removeItem('home_importIntent');
    sessionStorage.setItem('home_openAnalysis', '1');
    navigate('/Home');
  };

  const spectralCount = analyses.filter(a => a.has_spectral_data).length;
  const remixCount = analyses.filter(a => a.is_remix).length;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="max-w-4xl mx-auto px-4 py-6 md:py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-[#00ff00] font-mono font-bold text-xl md:text-2xl tracking-wider flex items-center gap-2">
              <Activity className="w-5 h-5" /> ANALYSIS DASHBOARD
            </h1>
            <p className="text-white/40 font-mono text-xs mt-1">
              {analyses.length} roast{analyses.length !== 1 ? 's' : ''} · {spectralCount} with spectral · {remixCount} remix{remixCount !== 1 ? 'es' : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <SheetsHistoryExport />
            <button
              onClick={load}
              disabled={loading}
              className="p-2 bg-black/60 border border-[#00ff00]/30 rounded-lg text-[#00ff00]/70 hover:text-[#00ff00] hover:border-[#00ff00]/60 transition-all disabled:opacity-40"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={downloadAll}
              disabled={loading || analyses.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded-lg text-[#00ff00] font-mono text-xs hover:bg-[#00ff00]/20 transition-all disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" /> EXPORT ALL
            </button>
          </div>
        </div>

        {/* Search */}
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by track name…"
          className="w-full mb-4 px-4 py-2.5 bg-black/60 border border-[#00ff00]/20 rounded-lg font-mono text-sm text-white placeholder:text-white/30 outline-none focus:border-[#00ff00]/50"
        />

        {/* Error */}
        {error && (
          <div className="flex items-start gap-2 px-4 py-3 bg-red-500/10 border border-red-500/40 rounded-lg font-mono text-xs text-red-400 mb-4">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-16">
            <RefreshCw className="w-6 h-6 text-[#00ff00]/60 animate-spin" />
          </div>
        )}

        {/* Empty */}
        {!loading && !error && filtered.length === 0 && (
          <div className="text-center py-16">
            <p className="text-white/30 font-mono text-sm">
              {analyses.length === 0 ? 'No analyses yet.' : 'No matches for your search.'}
            </p>
          </div>
        )}

        {/* List */}
        {!loading && !error && filtered.length > 0 && (
          <div className="space-y-2">
            {filtered.map(a => {
              const status = getStatusMeta(a);
              const delta = a.delta?.delta_score;
              const hasSpectral = a.has_spectral_data;
              const isRemix = a.is_remix;
              const moody = a.moody_verdict_discarded;
              const calibration = getCalibrationMeta(a);
              return (
                <button
                  key={a.id}
                  onClick={() => open(a)}
                  className="w-full text-left flex items-center gap-3 px-4 py-3.5 bg-black/60 border border-[#00ff00]/15 rounded-lg hover:border-[#00ff00]/40 hover:bg-black/80 transition-all group"
                >
                  {/* Status badge */}
                  <div className={`shrink-0 px-2 py-1 rounded border ${status.bg} ${status.border} ${status.color} font-mono text-[9px] font-bold tracking-wider`}>
                    {status.label}
                  </div>

                  {/* LMC-v1 calibration stage */}
                  {calibration && (
                    <div
                      className={`shrink-0 px-2 py-1 rounded border ${calibration.bg} ${calibration.border} ${calibration.color} font-mono text-[9px] font-bold tracking-wider`}
                      title={`Lock-map calibration: ${calibration.label}`}
                    >
                      {calibration.label}
                    </div>
                  )}

                  {/* Master Gate — streaming-readiness verdict (separate axis from the roast verdict) */}
                  {(() => {
                    const ms = a.master_gate?.status || 'PENDING';
                    const msCls = {
                      PASS: 'text-[#00ff00] bg-[#00ff00]/10 border-[#00ff00]/30',
                      WARN: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
                      FAIL: 'text-red-400 bg-red-500/10 border-red-500/30',
                      PENDING: 'text-white/40 bg-white/5 border-white/10',
                    }[ms];
                    return (
                      <div
                        className={`shrink-0 px-2 py-1 rounded border ${msCls} font-mono text-[9px] font-bold tracking-wider`}
                        title={`Master Gate: ${ms === 'PENDING' ? 'no mastered file checked yet' : `upload-readiness ${ms.toLowerCase()}`}`}
                      >
                        MASTER {ms}
                      </div>
                    );
                  })()}

                  {/* Main info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm text-white font-bold uppercase tracking-wide truncate group-hover:text-[#00ff00] transition-colors">
                        {a.track_name || 'UNTITLED'}
                      </span>
                      {isRemix && (
                        <span className="shrink-0 px-1.5 py-0.5 bg-purple-500/10 border border-purple-500/30 text-purple-400 font-mono text-[8px] font-bold rounded">
                          REMIX
                        </span>
                      )}
                      {moody && (
                        <span className="shrink-0 px-1.5 py-0.5 bg-amber-500/10 border border-amber-500/30 text-amber-400 font-mono text-[8px] font-bold rounded">
                          MOODY
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="font-mono text-[10px] text-white/30">
                        {a.created_date ? new Date(a.created_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                      </span>
                      {a.bpm && (
                        <span className="font-mono text-[10px] text-white/30">{a.bpm} BPM</span>
                      )}
                      {hasSpectral && (
                        <span className="flex items-center gap-1 font-mono text-[10px] text-[#00ff00]/50">
                          <Waves className="w-3 h-3" /> SPECTRAL
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Delta score */}
                  <div className="shrink-0 text-right">
                    <div className={`font-mono text-lg font-bold ${deltaColor(delta)}`}>
                      {delta != null ? delta : '—'}
                    </div>
                    <div className="font-mono text-[8px] text-white/20 tracking-wider">DELTA</div>
                  </div>

                  {a.dawgi_srt && String(a.dawgi_srt).trim() && (
                    <div
                      onClick={(e) => downloadSrt(a, e)}
                      className="shrink-0 p-2 text-white/30 hover:text-cyan-400 transition-colors"
                      title="Download DAWgI SRT (timed lyrics)"
                    >
                      <FileText className="w-4 h-4" />
                    </div>
                  )}

                  {/* Download */}
                  <div
                    onClick={(e) => downloadOne(a, e)}
                    className="shrink-0 p-2 text-white/30 hover:text-[#00ff00] transition-colors"
                    title="Download analysis JSON"
                  >
                    <Download className="w-4 h-4" />
                  </div>

                  <ChevronRight className="w-4 h-4 text-white/20 group-hover:text-[#00ff00]/60 transition-colors shrink-0" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}