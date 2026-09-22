import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Plus, Upload, Download, Zap, Wand2, ExternalLink, FileText, RefreshCw, Archive, Captions, ChevronDown, Check, ShieldCheck, FolderOpen } from 'lucide-react';
import ImportIntentPanel from '@/components/intent/ImportIntentPanel';
import DownloadManualButton from '@/components/home/DownloadManualButton';
import WhatsAppTrackSubmit from '@/components/home/WhatsAppTrackSubmit';
import { useAuth } from '@/lib/AuthContext';
import { downloadTimedLyricsSrt } from '@/lib/timedLyricsExport';

export default function TrackList() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showImport, setShowImport] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [backfillMsg, setBackfillMsg] = useState('');
  const [lyricsBusy, setLyricsBusy] = useState(null);   // track name currently building
  const [lyricsMsg, setLyricsMsg] = useState('');        // last timed-lyrics result line
  const [showRoasts, setShowRoasts] = useState(false);
  // Auto-expand RECENT ROASTS on the first load that finds existing sessions,
  // so the landing page shows the user's prior work instead of defaulting to
  // the "Start a new roast" CTA while their roasts stay hidden in a collapsed
  // dropdown. Guarded by a ref so later focus-refetches don't re-expand after
  // the user manually collapses it.
  const autoExpanded = useRef(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [showActions, setShowActions] = useState({ spectral: true, lyrics: true, reroast: true, resume: true });

  useEffect(() => {
    const load = async () => {
      try {
        let user = null;
        try { user = await base44.auth.me(); } catch (_) {}
        const query = { session_type: 'analysis' };
        if (user?.id) query.created_by_id = user.id;
        const recs = await base44.entities.SessionLibrary.filter(query, '-created_date', 30);
        const clean = (recs || []).filter(r => r.track_name && !r.track_name.startsWith('[COLD_STOP_FAIL'));
        setTracks(clean);
        if (!autoExpanded.current && clean.length > 0) {
          autoExpanded.current = true;
          setShowRoasts(true);
        }
      } catch (_) {}
      setLoading(false);
    };
    load();
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, []);

  const startNew = () => {
    sessionStorage.removeItem('home_roastData');
    sessionStorage.removeItem('home_declaredIntent');
    sessionStorage.removeItem('home_importIntent');
    sessionStorage.removeItem('home_stage');
    sessionStorage.removeItem('home_declareMode');
    sessionStorage.removeItem('home_pendingLyrics');
    sessionStorage.removeItem('currentAnalysisId');
    sessionStorage.removeItem('wizard_step');
    sessionStorage.removeItem('wizard_draft');
    localStorage.removeItem('wizard_step');
    localStorage.removeItem('wizard_draft');
    sessionStorage.setItem('home_forceFresh', '1');
    navigate('/Home');
  };

  const openWizard = () => {
    sessionStorage.removeItem('home_roastData');
    sessionStorage.removeItem('home_declaredIntent');
    sessionStorage.removeItem('home_importIntent');
    sessionStorage.removeItem('home_stage');
    sessionStorage.removeItem('home_declareMode');
    sessionStorage.removeItem('home_pendingLyrics');
    sessionStorage.removeItem('currentAnalysisId');
    sessionStorage.removeItem('wizard_step');
    sessionStorage.removeItem('wizard_draft');
    localStorage.removeItem('wizard_step');
    localStorage.removeItem('wizard_draft');
    sessionStorage.setItem('home_forceFresh', '1');
    sessionStorage.setItem('home_declareMode', 'wizard');
    sessionStorage.setItem('home_stage', 'declare');
    navigate('/Home');
  };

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
    // loadSession reads these via JSON.parse — must be JSON-stringified, else
    // they parse-fail and stage falls back to 'analyze' / mode to 'gate'.
    sessionStorage.setItem('home_declareMode', JSON.stringify('wizard'));
    sessionStorage.setItem('home_stage', JSON.stringify('declare'));
    // Preserve the uploaded intent: without this, Home's mount effect swaps it
    // for the globally-latest DB DeclaredIntent (wrong track / wrong BPM).
    sessionStorage.setItem('home_forceFresh', '1');
    navigate('/Home');
  };

  const downloadAll = async () => {
    setDownloadingAll(true);
    try {
      let user = null;
      try { user = await base44.auth.me(); } catch (_) {}
      const query = { session_type: 'analysis' };
      if (user?.id) query.created_by_id = user.id;
      const all = await base44.entities.SessionLibrary.filter(query, 'created_date', 10000);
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

  const runBackfill = async () => {
    setBackfilling(true);
    setBackfillMsg('Archiving…');
    let before = null;
    let totalArchived = 0;
    let totalSkipped = 0;
    let hasMore = true;
    let guard = 0;
    try {
      while (hasMore && guard < 500) {
        guard++;
        const res = await base44.functions.invoke('backfillRoastsToDrive', { batch_size: 10, before });
        const d = res.data || {};
        totalArchived += d.archived || 0;
        totalSkipped += d.skipped || 0;
        hasMore = !!d.has_more;
        before = d.next_cursor;
        setBackfillMsg(`Archived ${totalArchived} · skipped ${totalSkipped}…`);
        if (!hasMore) break;
      }
      setBackfillMsg(`Done — ${totalArchived} archived, ${totalSkipped} already filed.`);
    } catch (e) {
      setBackfillMsg('Backfill failed: ' + (e?.message || 'unknown'));
    }
    setBackfilling(false);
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

  // Timed-lyric (.SRT) export — builds the delivery prediction from the track's
  // latest anchored DeclaredIntent and downloads the caption file. Only anchored
  // + interpolated lines ship by default (estimated bar-math lines are skipped).
  const downloadTimedLyrics = async (rec, e) => {
    e.stopPropagation();
    if (lyricsBusy) return;
    setLyricsBusy(rec.track_name);
    setLyricsMsg('');
    try {
      const res = await downloadTimedLyricsSrt(rec.track_name, rec.report_data?.declared_intent);
      if (res.ok) {
        const est = res.estimated ? ` · all ${res.total} lines are bar-math estimates (no anchors set)` : '';
        const flaggedList = (res.flagged && res.flagged.length)
          ? ` · SPOT-CHECK ${res.flagged.length}: ` + res.flagged.slice(0, 4).map(d => `"${String(d.text || '').slice(0, 28)}"`).join(', ') + (res.flagged.length > 4 ? '…' : '') + ' (extrapolated — verify by ear)'
          : '';
        const auditList = (res.audit && res.audit.length)
          ? ` · EXCLUDED ${res.audit.length}: ` + res.audit.slice(0, 4).map(d => `"${String(d.text || '').slice(0, 28)}"`).join(', ') + (res.audit.length > 4 ? '…' : '')
          : '';
        setLyricsMsg(`✓ ${rec.track_name}: ${res.usable} timed lines${res.skipped ? ` · ${res.skipped} excluded` : ''}${est}${flaggedList}${auditList} → .srt downloaded`);
      } else if (res.reason === 'no-intent') {
        setLyricsMsg(`No DeclaredIntent found for "${rec.track_name}".`);
      } else if (res.reason === 'no-lyrics-or-bpm') {
        setLyricsMsg(`"${rec.track_name}" intent has no lyrics/BPM — can't predict timing.`);
      } else if (res.reason === 'no-usable-lines') {
        setLyricsMsg(`"${rec.track_name}": no anchored lines — anchor lines in Vocal DAWgI first (all ${res.total} estimated).`);
      } else {
        setLyricsMsg(`Couldn't build timed lyrics for "${rec.track_name}" (${res.reason}).`);
      }
    } catch (err) {
      setLyricsMsg(`Error: ${err?.message || 'unknown'}`);
    } finally {
      setLyricsBusy(null);
    }
  };

  // 2026-08-11: confirmed root cause of a "44 real anchors saved, roast scored
  // zero anyway" failure. Both resume() and reRoast() sourced declared_intent
  // from the ANALYSIS RECORD's frozen report_data.declared_intent snapshot —
  // captured at THAT analysis's creation time, not the live DeclaredIntent
  // table. Any alignment work done after that analysis ran (exactly what
  // happens in the normal spectral → align → roast → re-align → re-roast
  // loop) was invisible to a resumed/re-roasted session. Home.jsx DOES have a
  // DB-sync effect that re-fetches the live anchors on mount — but reRoast()
  // also sets home_autoRoast: '1', which fires the roast IMMEDIATELY on mount,
  // racing ahead of that effect's async fetch. The sync effect isn't broken;
  // it just loses the race every time autoRoast is set. Fix: fetch the live
  // is_current DeclaredIntent for this track HERE, before navigating, and
  // overlay the anchor/lock_map/suno_link fields onto the snapshot so the
  // sessionStorage payload is already current before Home.jsx even mounts —
  // no async race left to lose.
  const fetchLiveIntentOverlay = async (trackName) => {
    if (!trackName) return null;
    try {
      const recs = await base44.entities.DeclaredIntent.filter(
        { track_name: trackName, is_current: true, is_draft: false }, '-created_date', 1
      );
      const live = recs && recs[0] ? recs[0] : null;
      if (!live) return null;
      // A rename / version bump can leave the current record's suno_link empty
      // while the link still lives on a prior version of the same arch_id. Pull
      // it forward from the lineage so the resumed session hands Home the
      // correct render URL instead of an orphaned current intent.
      if (!live.suno_link && live.arch_id) {
        try {
          const lineage = await base44.entities.DeclaredIntent.filter(
            { arch_id: live.arch_id }, '-updated_date', 20
          );
          const withLink = lineage?.find(i => i.suno_link);
          if (withLink) live.suno_link = withLink.suno_link;
        } catch (_) {}
      }
      return live;
    } catch (_) { return null; }
  };

  const overlayLiveFields = (declaredIntent, live) => {
    if (!live) return declaredIntent;
    return {
      ...declaredIntent,
      delivery_anchors: Array.isArray(live.delivery_anchors) ? live.delivery_anchors : (declaredIntent?.delivery_anchors || []),
      anchor_history: Array.isArray(live.anchor_history) ? live.anchor_history : (declaredIntent?.anchor_history || []),
      candidate_anchors: Array.isArray(live.candidate_anchors) ? live.candidate_anchors : (declaredIntent?.candidate_anchors || []),
      lock_map: Array.isArray(live.lock_map) ? live.lock_map : (declaredIntent?.lock_map || []),
      suno_link: live.suno_link || declaredIntent?.suno_link || null,
      lyrics: live.lyrics || declaredIntent?.lyrics || '',
      timed_lyrics: Array.isArray(live.timed_lyrics) ? live.timed_lyrics : (declaredIntent?.timed_lyrics || []),
      arrangement_structure: Array.isArray(live.arrangement_structure) ? live.arrangement_structure : (declaredIntent?.arrangement_structure || []),
      _intent_id: live.id || declaredIntent?._intent_id,
    };
  };

  const resume = async (rec) => {
    const data = rec.report_data || {};
    sessionStorage.removeItem('home_importIntent');
    const live = await fetchLiveIntentOverlay(rec.track_name);
    const freshIntent = overlayLiveFields(data.declared_intent, live);
    if (freshIntent) sessionStorage.setItem('home_declaredIntent', JSON.stringify(freshIntent));
    if (rec.report_data) sessionStorage.setItem('home_roastData', JSON.stringify(rec.report_data));
    if (data.track_url || data.spectral_analysis?.suno_link) sessionStorage.setItem('home_uploadedFile', JSON.stringify({ name: rec.track_name, url: data.track_url || data.spectral_analysis?.suno_link }));
    if (rec.analysis_id) sessionStorage.setItem('currentAnalysisId', rec.analysis_id);
    sessionStorage.setItem('home_stage', JSON.stringify('analyze'));
    navigate('/Home');
  };

  // RE-ROAST: pull the LATEST Analysis record so the re-roast scores against the
  // most recently updated spectral data (the library snapshot may be stale after
  // a bulk re-scan updated the Analysis entity), then hand off to Home which
  // auto-fires the spectral re-analysis on mount.
  const reRoast = async (rec, e) => {
    e.stopPropagation();
    if (!rec.analysis_id) return;
    try {
      const analysis = await base44.entities.Analysis.get(rec.analysis_id);
      const data = analysis || rec.report_data || {};
      sessionStorage.removeItem('home_importIntent');
      const live = await fetchLiveIntentOverlay(rec.track_name);
      const freshIntent = overlayLiveFields(data.declared_intent, live);
      if (freshIntent) sessionStorage.setItem('home_declaredIntent', JSON.stringify(freshIntent));
      sessionStorage.setItem('home_roastData', JSON.stringify(data));
      if (data.track_url || data.spectral_analysis?.suno_link) sessionStorage.setItem('home_uploadedFile', JSON.stringify({ name: rec.track_name, url: data.track_url || data.spectral_analysis?.suno_link }));
      sessionStorage.setItem('currentAnalysisId', rec.analysis_id);
      sessionStorage.setItem('home_stage', JSON.stringify('analyze'));
      sessionStorage.setItem('home_autoRoast', '1');
      navigate('/Home');
    } catch (_) {
      resume(rec);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="max-w-2xl mx-auto px-4 py-10 md:py-16">
        {/* === HERO === */}
        <div className="text-center mb-10">
          <div className="relative w-full max-w-md mx-auto aspect-square rounded-md overflow-hidden border border-[#00ff00]/30 bg-black">
            <video autoPlay loop muted playsInline poster="https://media.base44.com/images/public/6982f546fc359e9b5f79911f/7b1c27487_roast_i_poster.png" className="w-full h-full object-contain">
              <source src="https://media.base44.com/videos/public/6982f546fc359e9b5f79911f/ebebe25db_roast_i_loop_alpha.webm" type="video/webm" />
              <source src="https://media.base44.com/videos/public/6982f546fc359e9b5f79911f/7b5d13280_roast_i_loop.mp4" type="video/mp4" />
            </video>
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-r from-black/40 via-transparent to-black/40" />
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#00ff00]/15 overflow-hidden">
              <div className="h-full w-1/3 bg-[#00ff00]/80 animate-pulse" />
            </div>
          </div>
          <p className="text-white/50 font-mono text-sm mt-4 max-w-lg mx-auto leading-relaxed">
            ROAST-I builds music from the inside out — nocturnal trap, cold pop, bilingual femme trap, industrial electronics, and hybrids no genre name has caught up to yet.
          </p>
          <p className="text-white/40 font-mono text-xs mt-3 max-w-lg mx-auto leading-relaxed">
            Every render is declared with intent, scanned with browser-side DSP spectral analysis, scored against measured frequency ground truth, and guided by an AGTL protocol that learns from every pass. The logic isn't AI guessing — it's grounded in thousands of hours of human-trained ear musicianship, translated into sonically measurable impact.
          </p>
          <p className="text-[#00ff00]/60 font-mono text-xs mt-3 max-w-lg mx-auto leading-relaxed tracking-wide">
            Rooted in real human-trained ears, turned into clear results.
          </p>
          <a
            href="https://www.frenzylovers.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 mt-5 px-4 py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 rounded-full text-[#00ff00] font-mono text-xs font-bold tracking-wider hover:bg-[#00ff00]/20 transition-all"
          >
            ♪ LISTEN AT FRENZYLOVERS.COM →
          </a>

          {isAdmin && (
            <div className="mt-6 border border-[#00ff00]/30 rounded-lg overflow-hidden text-left">
              <button onClick={() => setShowAdmin(s => !s)} className="w-full flex items-center justify-between px-4 py-3 bg-[#00ff00]/5 hover:bg-[#00ff00]/10 transition-colors">
                <span className="flex items-center gap-2 text-[#00ff00] font-mono text-xs font-bold tracking-wider">
                  <ShieldCheck className="w-4 h-4" /> ADMIN
                </span>
                <ChevronDown className={`w-4 h-4 text-[#00ff00]/70 transition-transform ${showAdmin ? 'rotate-180' : ''}`} />
              </button>
              {showAdmin && (
                <div className="p-4 flex justify-center">
                  <DownloadManualButton />
                </div>
              )}
            </div>
          )}
        </div>

        {/* === ROAST TOOL — FRONT & CENTER === */}
        <div className="bg-black/60 border border-[#00ff00]/30 rounded-2xl p-6 md:p-8 mb-8">
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#00ff00]/10 border border-[#00ff00]/30 rounded-full mb-3">
              <Zap className="w-3 h-3 text-[#00ff00]" />
              <span className="text-[#00ff00] font-mono text-[10px] tracking-wider">READY TO ROAST</span>
            </div>
            <h2 className="text-white font-mono font-bold text-lg mb-1">Start a new roast</h2>
            <p className="text-white/40 font-mono text-xs">Declare your intent, upload audio, get scored.</p>
          </div>

          <button
            onClick={startNew}
            className="w-full py-4 bg-[#00ff00] text-black font-mono font-bold text-base rounded-xl hover:bg-white transition-all active:scale-[0.98]"
          >
            ▶ ENTER THE ROAST
          </button>

          <button
            onClick={openWizard}
            className="w-full py-3 mt-3 bg-[#00ff00]/10 border border-[#00ff00]/50 text-[#00ff00] font-mono font-bold text-sm rounded-xl hover:bg-[#00ff00]/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <Wand2 className="w-4 h-4" /> INTENT WIZARD
          </button>

          <div className="grid grid-cols-2 gap-3 mt-3">
            <button
              onClick={() => setShowImport(v => !v)}
              className="flex items-center justify-center gap-2 py-3 bg-black/50 border border-[#00ff00]/30 text-[#00ff00]/80 font-mono text-xs rounded-lg hover:border-[#00ff00]/60 hover:text-[#00ff00] transition-all"
            >
              <Upload className="w-3.5 h-3.5" /> IMPORT INTENT
            </button>
            <button
              onClick={downloadAll}
              disabled={downloadingAll || loading || tracks.length === 0}
              className="flex items-center justify-center gap-2 py-3 bg-black/50 border border-[#00ff00]/30 text-[#00ff00]/80 font-mono text-xs rounded-lg hover:border-[#00ff00]/60 hover:text-[#00ff00] transition-all disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" /> {downloadingAll ? 'PACKING…' : 'EXPORT ALL'}
            </button>
          </div>

          <button
            onClick={runBackfill}
            disabled={backfilling}
            className="w-full mt-3 flex items-center justify-center gap-2 py-3 bg-black/50 border border-[#00ff00]/30 text-[#00ff00]/80 font-mono text-xs rounded-lg hover:border-[#00ff00]/60 hover:text-[#00ff00] transition-all disabled:opacity-40"
          >
            <Archive className="w-3.5 h-3.5" /> {backfilling ? backfillMsg : 'BACKFILL ROAST ARCHIVE'}
          </button>

          <button
            onClick={() => navigate('/TrackFiles')}
            className="w-full mt-3 flex items-center justify-center gap-2 py-3 bg-black/50 border border-[#00ff00]/30 text-[#00ff00]/80 font-mono text-xs rounded-lg hover:border-[#00ff00]/60 hover:text-[#00ff00] transition-all"
          >
            <FolderOpen className="w-3.5 h-3.5" /> SONG FILES — ONE PER SONG
          </button>

          <WhatsAppTrackSubmit />

          {showImport && (
            <div className="mt-4 p-4 bg-black/60 border border-[#00ff00]/30 rounded-lg">
              <ImportIntentPanel onImport={importIntent} onCancel={() => setShowImport(false)} />
            </div>
          )}
        </div>

        {/* === FOUNDERS CLUB DEAL === */}
        <a
          href="https://growthpainz.gumroad.com/l/sznxwe"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#00ff00]/10 via-black/60 to-[#00ff00]/5 border border-[#00ff00]/40 rounded-xl px-4 py-3 mb-8 hover:border-[#00ff00]/70 transition-all active:scale-[0.99]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[#ff0040] animate-pulse text-[8px]">●</span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-white font-mono font-bold text-sm">Founders Club</span>
                <span className="px-1.5 py-0.5 bg-[#00ff00]/20 border border-[#00ff00]/50 rounded text-[#00ff00] font-mono text-[8px] tracking-wider font-bold">5 SPOTS</span>
              </div>
              <span className="text-white/40 font-mono text-[10px] truncate">All-access, one price, forever</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-white/30 font-mono text-xs line-through">$50</span>
            <span className="text-[#00ff00] font-mono font-black text-lg">$20</span>
            <span className="px-3 py-1.5 bg-[#00ff00] text-black font-mono font-bold text-xs rounded-lg">CLAIM →</span>
          </div>
        </a>

        {/* === RECENT ROASTS (DROPDOWN) === */}
        {tracks.length > 0 && (
          <div>
            <button
              onClick={() => setShowRoasts(v => !v)}
              className="w-full flex items-center justify-between px-4 py-3 bg-[#00ff00]/5 border border-[#00ff00]/30 rounded-lg hover:border-[#00ff00]/60 transition-all"
            >
              <div className="flex items-center gap-2">
                <ChevronDown className={`w-4 h-4 text-[#00ff00] transition-transform ${showRoasts ? '' : '-rotate-90'}`} />
                <h3 className="text-[#00ff00] font-mono font-bold text-sm tracking-wider">RECENT ROASTS</h3>
                <span className="text-[#00ff00]/40 font-mono text-[10px]">{tracks.length} track{tracks.length !== 1 ? 's' : ''}</span>
              </div>
            </button>
            {showRoasts && (
              <div className="mt-3">
                <div className="flex flex-wrap gap-2 mb-3">
                  {[
                    { key: 'spectral', label: 'SPECTRAL', Icon: Download },
                    { key: 'lyrics', label: 'LYRICS', Icon: Captions },
                    { key: 'reroast', label: 'RE-ROAST', Icon: RefreshCw },
                    { key: 'resume', label: 'RESUME', Icon: ChevronDown },
                  ].map(({ key, label, Icon }) => {
                    const on = showActions[key];
                    return (
                      <button
                        key={key}
                        onClick={() => setShowActions(s => ({ ...s, [key]: !s[key] }))}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border font-mono text-[10px] tracking-wider transition-all ${on ? 'bg-[#00ff00]/15 border-[#00ff00]/60 text-[#00ff00]' : 'bg-black/40 border-[#00ff00]/20 text-[#00ff00]/40 hover:text-[#00ff00]/70'}`}
                      >
                        <span className={`w-3.5 h-3.5 rounded-sm border flex items-center justify-center ${on ? 'bg-[#00ff00] border-[#00ff00] text-black' : 'border-[#00ff00]/40'}`}>
                          {on && <Check className="w-2.5 h-2.5" />}
                        </span>
                        {label}
                      </button>
                    );
                  })}
                </div>
                <div className="space-y-2">
                  {lyricsMsg && (
                    <div className="px-3 py-2 bg-[#00ff00]/5 border border-[#00ff00]/25 rounded text-[#00ff00] font-mono text-[10px] leading-relaxed">
                      {lyricsMsg}
                    </div>
                  )}
                  {tracks.map(t => (
                    <button
                      key={t.id}
                      onClick={() => resume(t)}
                      className="w-full text-left flex items-center justify-between px-4 py-4 bg-white border border-black/10 rounded-lg hover:border-[#00ff00]/50 hover:shadow-md transition-all"
                    >
                      <div className="min-w-0">
                        <div className="text-black font-mono text-sm font-bold uppercase tracking-wide truncate">{t.track_name}</div>
                        <div className="text-black/40 font-mono text-[10px]">{t.session_date ? new Date(t.session_date).toLocaleString() : ''}</div>
                      </div>
                      <div className="flex items-center gap-2 ml-3 shrink-0">
                        {showActions.spectral && t.report_data?.has_spectral_data && t.report_data?.spectral_analysis && (
                          <span
                            onClick={(e) => downloadSpectral(t, e)}
                            className="text-black/40 hover:text-[#00ff00] font-mono text-[10px] flex items-center gap-1 cursor-pointer"
                            title="Download spectral data"
                          >
                            <Download className="w-3.5 h-3.5" /> SPECTRAL
                          </span>
                        )}
                        {showActions.lyrics && (
                          <span
                            onClick={(e) => downloadTimedLyrics(t, e)}
                            className={`font-mono text-[10px] flex items-center gap-1 cursor-pointer ${lyricsBusy === t.track_name ? 'text-black/30' : 'text-black/40 hover:text-[#00ff00]'}`}
                            title="Download timed-lyric .SRT from the delivery prediction"
                          >
                            <Captions className="w-3.5 h-3.5" /> {lyricsBusy === t.track_name ? '…' : 'LYRICS'}
                          </span>
                        )}
                        {(t.report_data?.suno_link || t.report_data?.spectral_analysis?.suno_link) && (
                          <a
                            href={t.report_data.suno_link || t.report_data.spectral_analysis.suno_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-black/40 hover:text-[#00ff00] font-mono text-[10px] flex items-center gap-1"
                            title="Open Suno link"
                          >
                            <ExternalLink className="w-3.5 h-3.5" /> SUNO
                          </a>
                        )}
                        {t.report_data?.drive_link && (
                          <a
                            href={t.report_data.drive_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-black/40 hover:text-[#00ff00] font-mono text-[10px] flex items-center gap-1"
                            title="Open spectral file in Drive"
                          >
                            <FileText className="w-3.5 h-3.5" /> FILE
                          </a>
                        )}
                        {showActions.reroast && t.analysis_id && t.report_data?.has_spectral_data && (
                          <span
                            onClick={(e) => reRoast(t, e)}
                            className="text-black/40 hover:text-[#00ff00] font-mono text-[10px] flex items-center gap-1 cursor-pointer"
                            title="Re-roast with updated spectral data"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> RE-ROAST
                          </span>
                        )}
                        {showActions.resume && <span className="text-black/40 hover:text-[#00ff00] font-mono text-[10px]">RESUME →</span>}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {loading && <div className="text-[#00ff00]/40 font-mono text-xs text-center">Loading…</div>}
        {!loading && tracks.length === 0 && (
          <div className="text-center py-8">
            <p className="text-[#00ff00]/40 font-mono text-xs">No roasts yet — start your first one above.</p>
          </div>
        )}
      </div>
    </div>
  );
}