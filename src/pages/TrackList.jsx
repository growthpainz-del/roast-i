import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Plus, Upload, Download } from 'lucide-react';
import ImportIntentPanel from '@/components/intent/ImportIntentPanel';
import RoastTrendsChart from '@/components/roast/RoastTrendsChart';

export default function TrackList() {
  const navigate = useNavigate();
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showImport, setShowImport] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const recs = await base44.entities.SessionLibrary.filter({ session_type: 'analysis' }, '-created_date', 30);
        const clean = (recs || []).filter(r => r.track_name && !r.track_name.startsWith('[COLD_STOP_FAIL'));
        setTracks(clean);
      } catch (_) {}
      setLoading(false);
    };
    load();
    // Refresh when the window regains focus — covers navigating back from
    // the scan page, browser back button, and tab switching.
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, []);

  const startNew = () => {
    // Clear ALL session state so the wizard opens fresh at step 0.
    // home_importIntent + home_declareMode are critical — if left stale,
    // the wizard can reopen at the review step or skip the gate entirely,
    // which appears as a freeze.
    sessionStorage.removeItem('home_roastData');
    sessionStorage.removeItem('home_declaredIntent');
    sessionStorage.removeItem('home_importIntent');
    sessionStorage.removeItem('home_stage');
    sessionStorage.removeItem('home_declareMode');
    sessionStorage.removeItem('currentAnalysisId');
    sessionStorage.removeItem('wizard_step');
    sessionStorage.removeItem('wizard_draft');
    // The wizard persists its draft in localStorage (not sessionStorage),
    // so clear that too — otherwise it restores a stale draft on mount.
    localStorage.removeItem('wizard_step');
    localStorage.removeItem('wizard_draft');
    sessionStorage.setItem('home_forceFresh', '1');
    navigate('/Home');
  };

  // IMPORT INTENT: stage the imported intent for the wizard (strip already done in the
  // panel). Clear all prior session state so the wizard opens fresh at the review step;
  // a fresh DB id is generated on confirm.
  const importIntent = (intent) => {
    sessionStorage.removeItem('home_roastData');
    sessionStorage.removeItem('home_uploadedFile');
    sessionStorage.removeItem('home_originalData');
    sessionStorage.removeItem('home_isRemix');
    sessionStorage.removeItem('home_pendingLyrics');
    sessionStorage.removeItem('home_betaSessionId');
    sessionStorage.removeItem('home_declaredIntent');
    sessionStorage.removeItem('currentAnalysisId');
    sessionStorage.removeItem('wizard_step');
    sessionStorage.removeItem('wizard_draft');
    sessionStorage.setItem('home_importIntent', JSON.stringify(intent));
    sessionStorage.setItem('home_declareMode', 'wizard');
    sessionStorage.setItem('home_stage', 'declare');
    navigate('/Home');
  };

  const downloadAll = async () => {
    setDownloadingAll(true);
    try {
      const all = await base44.entities.SessionLibrary.filter({ session_type: 'analysis' }, 'created_date', 10000);
      const clean = (all || []).filter(r => r.track_name && !r.track_name.startsWith('[COLD_STOP_FAIL'));
      const blob = new Blob([JSON.stringify({
        exported_at: new Date().toISOString(),
        count: clean.length,
        sessions: clean,
      }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `roast_library_${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (_) {}
    setDownloadingAll(false);
  };

  const downloadSpectral = (rec, e) => {
    e.stopPropagation();
    const spectral = rec.report_data?.spectral_analysis;
    if (!spectral) return;
    const blob = new Blob([JSON.stringify(spectral, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spectral_${rec.track_name || 'untitled'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resume = (rec) => {
    const data = rec.report_data || {};
    sessionStorage.removeItem('home_importIntent');
    if (data.declared_intent) sessionStorage.setItem('home_declaredIntent', JSON.stringify(data.declared_intent));
    if (rec.report_data) sessionStorage.setItem('home_roastData', JSON.stringify(rec.report_data));
    if (rec.analysis_id) sessionStorage.setItem('currentAnalysisId', rec.analysis_id);
    sessionStorage.setItem('home_stage', JSON.stringify('analyze'));
    navigate('/Home');
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Hero / Landing */}
      <div className="text-center mb-8 pt-4">
        <h1 className="text-4xl md:text-6xl font-mono font-black tracking-tight">
          <span className="text-[#00ff00]">sAvIj</span> <span className="text-white">Roast</span>
        </h1>
        <p className="text-[#00ff00]/60 font-mono text-xs md:text-sm mt-2 tracking-widest">DECLARE → ANALYZE → ACT</p>
        <p className="text-white/50 font-mono text-xs md:text-sm mt-4 max-w-lg mx-auto leading-relaxed">
          Upload your track. Get a brutally honest, DSP-measured roast scored against your declared intent — not vibes, not guesses.
        </p>
        <button onClick={startNew} className="mt-6 px-8 py-3 bg-[#00ff00] text-black font-mono font-bold text-sm md:text-base rounded-lg hover:bg-white transition-colors">
          ▶ ENTER THE ROAST
        </button>
        <div className="mt-6 inline-block">
          <a href="https://growthpainz.gumroad.com/l/sznxwe" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-5 py-2.5 border border-[#00ff00]/30 rounded-lg hover:border-[#00ff00] transition-colors group">
            <span className="text-[#ff0040] animate-pulse text-[8px]">●</span>
            <span className="font-mono text-xs text-white/70 group-hover:text-white transition-colors">
              Founders Club · <span className="text-[#00ff00] font-bold">$20</span> · 5 spots left
            </span>
          </a>
        </div>
      </div>

      <h2 className="text-xl md:text-2xl font-mono font-bold text-[#00ff00] mb-1 mt-8">TRACK LIST</h2>
      <p className="text-[#00ff00]/50 font-mono text-xs mb-6">Recent roasts · resume or start fresh</p>
      <div className="grid grid-cols-2 gap-3 mb-6">
        <button onClick={startNew} className="flex items-center justify-center gap-2 py-3 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00] font-mono text-sm rounded hover:bg-[#00ff00]/30 transition-all">
          <Plus className="w-4 h-4" /> START NEW SCAN
        </button>
        <button onClick={() => setShowImport(v => !v)} className="flex items-center justify-center gap-2 py-3 bg-black/40 border border-[#00ff00]/30 text-[#00ff00]/80 font-mono text-sm rounded hover:border-[#00ff00]/60 hover:text-[#00ff00] transition-all">
          <Upload className="w-4 h-4" /> IMPORT INTENT
        </button>
      </div>
      <button onClick={downloadAll} disabled={downloadingAll || loading || tracks.length === 0} className="w-full flex items-center justify-center gap-2 py-2 mb-6 bg-[#00ff00]/10 border border-[#00ff00]/30 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/20 transition-all disabled:opacity-40">
        <Download className="w-3.5 h-3.5" /> {downloadingAll ? 'PACKING…' : 'DOWNLOAD ENTIRE LIBRARY'}
      </button>
      {showImport && (
        <div className="mb-6 p-4 bg-black/60 border border-[#00ff00]/30 rounded">
          <ImportIntentPanel onImport={importIntent} onCancel={() => setShowImport(false)} />
        </div>
      )}
      {loading && <div className="text-[#00ff00]/40 font-mono text-xs">Loading…</div>}
      {!loading && tracks.length === 0 && <div className="text-[#00ff00]/40 font-mono text-xs">No roasts yet. Start a new scan.</div>}
      {!loading && tracks.length > 0 && <RoastTrendsChart tracks={tracks} />}
      <div className="space-y-2">
        {tracks.map(t => (
          <button key={t.id} onClick={() => resume(t)} className="w-full text-left flex items-center justify-between px-4 py-3 bg-black/40 border border-[#00ff00]/20 rounded hover:border-[#00ff00]/50 transition-all">
            <div className="min-w-0">
              <div className="text-white font-mono text-sm truncate">{t.track_name}</div>
              <div className="text-[#00ff00]/40 font-mono text-[10px]">{t.session_date ? new Date(t.session_date).toLocaleString() : ''}</div>
            </div>
            <div className="flex items-center gap-2 ml-3 shrink-0">
              {t.report_data?.has_spectral_data && t.report_data?.spectral_analysis && (
                <span
                  onClick={(e) => downloadSpectral(t, e)}
                  className="text-[#00ff00]/50 hover:text-[#00ff00] font-mono text-[10px] flex items-center gap-1 cursor-pointer"
                  title="Download spectral data"
                >
                  <Download className="w-3.5 h-3.5" /> SPECTRAL
                </span>
              )}
              <span className="text-[#00ff00]/50 font-mono text-[10px]">RESUME →</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}