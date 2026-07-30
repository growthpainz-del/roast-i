import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Library, Download, Calendar, User, Music, Radio, FileText, Settings, RefreshCw, ChevronDown, X, ChevronRight, GitBranch, Wand2, GitCompare, Flame, Waves } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import FilterDrawer from '../components/library/FilterDrawer';
import RemixChainTimeline from '../components/remix/RemixChainTimeline';
import IntentFileUploader from '../components/intent/IntentFileUploader';

export default function SessionLibrary() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pullStart, setPullStart] = useState(0);
  const [pullDistance, setPullDistance] = useState(0);
  const [selectedSession, setSelectedSession] = useState(null);
  const [compareTargets, setCompareTargets] = useState(null);
  const [isExportingIntents, setIsExportingIntents] = useState(false);
  const [reRoastingId, setReRoastingId] = useState(null);

  useEffect(() => {
    loadSessions();
  }, []);

  const handlePullStart = (e) => {
    if (window.scrollY === 0) {
      setPullStart(e.touches[0].clientY);
    }
  };

  const handlePullMove = (e) => {
    if (pullStart > 0 && window.scrollY === 0) {
      const distance = e.touches[0].clientY - pullStart;
      if (distance > 0) {
        setPullDistance(Math.min(distance, 100));
      }
    }
  };

  const handlePullEnd = async () => {
    if (pullDistance > 60) {
      setIsRefreshing(true);
      await loadSessions();
      setIsRefreshing(false);
    }
    setPullStart(0);
    setPullDistance(0);
  };

  const handleDeleteAccount = async () => {
    if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      try {
        await base44.auth.deleteAccount();
        window.location.href = '/';
      } catch (error) {
        console.error('Failed to delete account:', error);
        alert('Failed to delete account. Please try again.');
      }
    }
  };

  const loadSessions = async () => {
    try {
      const data = await base44.entities.SessionLibrary.list('-session_date', 100);
      setSessions(data);
    } catch (error) {
      console.error('Failed to load sessions:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = (session) => {
    const jsonStr = JSON.stringify(session.report_data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${session.session_type}_${session.track_name}_${session.session_date}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadAllIntents = async () => {
    setIsExportingIntents(true);
    try {
      const intents = await base44.entities.DeclaredIntent.list('-updated_date', 1000);
      const jsonStr = JSON.stringify({
        export_date: new Date().toISOString(),
        total_intents: intents.length,
        intents
      }, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `all_intents_${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error('Failed to export intents:', error);
      alert('Failed to export intent files.');
    } finally {
      setIsExportingIntents(false);
    }
  };

  const handleDownloadAll = () => {
    if (filteredSessions.length === 0) return;
    const exportData = filteredSessions.map(s => ({
      session_type: s.session_type,
      track_name: s.track_name,
      session_date: s.session_date,
      user_name: s.user_name,
      analysis_id: s.analysis_id,
      report_data: s.report_data,
    }));
    const jsonStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `session_library_export_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleGenerateRemix = (session) => {
    if (!session.report_data) return;
    sessionStorage.setItem('home_roastData', JSON.stringify(session.report_data));
    sessionStorage.removeItem('home_originalData');
    if (session.report_data.declared_intent) {
      sessionStorage.setItem('home_declaredIntent', JSON.stringify(session.report_data.declared_intent));
    }
    sessionStorage.setItem('home_stage', JSON.stringify('act'));
    if (session.analysis_id) {
      sessionStorage.setItem('currentAnalysisId', session.analysis_id);
    }
    setSelectedSession(null);
    navigate('/Home');
  };

  // RE-ROAST: pull the latest Analysis record (so the re-roast scores against the
  // most recently updated spectral data, not the stale library snapshot) and hand
  // off to Home, which auto-fires the spectral re-analysis on mount.
  const handleReRoast = async (session, e) => {
    if (e) e.stopPropagation();
    if (!session.analysis_id) return;
    setReRoastingId(session.id);
    try {
      const analysis = await base44.entities.Analysis.get(session.analysis_id);
      const data = analysis || session.report_data || {};
      sessionStorage.setItem('home_roastData', JSON.stringify(data));
      if (data.declared_intent) sessionStorage.setItem('home_declaredIntent', JSON.stringify(data.declared_intent));
      sessionStorage.setItem('home_stage', JSON.stringify('analyze'));
      sessionStorage.setItem('currentAnalysisId', session.analysis_id);
      sessionStorage.setItem('home_autoRoast', '1');
      setSelectedSession(null);
      navigate('/Home');
    } catch (_) {
      setReRoastingId(null);
    }
  };

  const handleCompareInit = (session) => {
    const targets = sessions.filter(s =>
      s.session_type === 'analysis' &&
      s.track_name === session.track_name &&
      s.id !== session.id &&
      s.report_data
    );
    if (targets.length === 0) return;
    setCompareTargets(targets);
  };

  const handleCompareSelect = (originalSession) => {
    if (!selectedSession?.report_data || !originalSession.report_data) return;
    sessionStorage.setItem('home_roastData', JSON.stringify(selectedSession.report_data));
    sessionStorage.setItem('home_originalData', JSON.stringify(originalSession.report_data));
    if (selectedSession.report_data.declared_intent) {
      sessionStorage.setItem('home_declaredIntent', JSON.stringify(selectedSession.report_data.declared_intent));
    }
    sessionStorage.setItem('home_stage', JSON.stringify('act'));
    if (selectedSession.analysis_id) {
      sessionStorage.setItem('currentAnalysisId', selectedSession.analysis_id);
    }
    setSelectedSession(null);
    setCompareTargets(null);
    navigate('/Home');
  };

  const filteredSessions = filter === 'all'
    ? sessions
    : sessions.filter(s => s.session_type === filter);

  return (
    <div 
      className="min-h-screen bg-[#0a0a0a] text-white"
      onTouchStart={handlePullStart}
      onTouchMove={handlePullMove}
      onTouchEnd={handlePullEnd}
    >
      {/* Pull to refresh indicator */}
      {pullDistance > 0 && (
        <div 
          className="fixed top-14 left-0 right-0 flex justify-center z-40 transition-opacity"
          style={{ opacity: pullDistance / 60 }}
        >
          <div className="bg-[#00ff00]/20 border border-[#00ff00]/40 rounded-full p-2">
            <RefreshCw className={`w-5 h-5 text-[#00ff00] ${isRefreshing ? 'animate-spin' : ''}`} />
          </div>
        </div>
      )}

      {/* Background */}
      <div 
        className="fixed inset-0 opacity-5 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(rgba(0, 255, 0, 0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0, 255, 0, 0.1) 1px, transparent 1px)
          `,
          backgroundSize: '50px 50px',
        }}
      />

      <div className="relative z-10 container mx-auto px-4 py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <Library className="w-8 h-8 text-[#00ff00]" />
              <h1 className="text-3xl md:text-4xl font-mono font-bold text-[#00ff00]">
                SESSION LIBRARY
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <IntentFileUploader compact onAttached={() => loadSessions()} />
              <button
                onClick={handleDownloadAllIntents}
                disabled={isExportingIntents}
                className="flex items-center gap-1.5 px-3 py-2 bg-purple-500/10 hover:bg-purple-500/20 
                         border border-purple-500/30 rounded transition-all min-h-[44px]
                         disabled:opacity-30 disabled:cursor-not-allowed select-none"
                style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                title="Download all intent files"
              >
                {isExportingIntents ? (
                  <RefreshCw className="w-4 h-4 text-purple-400 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 text-purple-400" />
                )}
                <span className="text-purple-400 font-mono text-xs font-bold hidden sm:inline">
                  {isExportingIntents ? 'EXPORTING...' : 'DOWNLOAD INTENTS'}
                </span>
              </button>
              <button
                onClick={handleDownloadAll}
                disabled={sessions.length === 0}
                className="flex items-center gap-1.5 px-3 py-2 bg-[#00ff00]/10 hover:bg-[#00ff00]/20 
                         border border-[#00ff00]/30 rounded transition-all min-h-[44px]
                         disabled:opacity-30 disabled:cursor-not-allowed select-none"
                style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                title="Download all sessions"
              >
                <Download className="w-4 h-4 text-[#00ff00]" />
                <span className="text-[#00ff00] font-mono text-xs font-bold hidden sm:inline">DOWNLOAD ALL</span>
              </button>
              <button
                onClick={() => setShowSettings(true)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#00ff00]/70 
                         hover:text-[#00ff00] transition-colors select-none"
                style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
              >
                <Settings className="w-6 h-6" />
              </button>
            </div>
          </div>
          <p className="text-[#00ff00]/60 font-mono text-sm">
            Your complete history of roasts and co-listen sessions
          </p>
        </motion.div>

        {/* Filter selector button */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="mb-6"
        >
          <button
            onClick={() => setShowFilterDrawer(true)}
            className="w-full bg-black/60 border border-[#00ff00]/30 rounded-lg px-4 py-3
                     hover:border-[#00ff00]/50 transition-all text-left
                     min-h-[60px] flex items-center justify-between select-none"
            style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
          >
            <div>
              <p className="text-[#00ff00]/60 font-mono text-xs mb-1">FILTER</p>
              <p className="text-[#00ff00] font-mono text-base font-bold uppercase">
                {filter === 'all' ? 'All Sessions' : filter}
              </p>
            </div>
            <ChevronDown className="w-5 h-5 text-[#00ff00]" />
          </button>
        </motion.div>

        {/* Remix Chain Timeline */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="mb-8 bg-black/60 border border-[#00ff00]/20 rounded-lg p-4"
        >
          <RemixChainTimeline />
        </motion.div>

        {/* Sessions grid */}
        {isLoading ? (
          <div className="text-center text-[#00ff00]/50 font-mono py-12">
            LOADING SESSIONS...
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="text-center text-[#00ff00]/50 font-mono py-12">
            NO SESSIONS FOUND
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSessions.map((session, index) => (
              <motion.div
                key={session.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-black/60 border border-[#00ff00]/30 rounded-lg p-4 
                         hover:border-[#00ff00]/50 transition-all hover:shadow-[0_0_20px_rgba(0,255,0,0.2)]
                         cursor-pointer"
                onClick={() => setSelectedSession(session)}
              >
                {/* Session type badge */}
                <div className="flex items-center justify-between mb-3">
                  <div className={`flex items-center gap-2 px-3 py-1 rounded text-xs font-mono ${
                    session.session_type === 'analysis'
                      ? 'bg-purple-500/20 text-purple-400'
                      : 'bg-blue-500/20 text-blue-400'
                  }`}>
                    {session.session_type === 'analysis' ? (
                      <FileText className="w-3 h-3" />
                    ) : (
                      <Radio className="w-3 h-3" />
                    )}
                    {session.session_type.toUpperCase()}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {session.session_type === 'analysis' && session.analysis_id && (
                      <button
                        onClick={(e) => handleReRoast(session, e)}
                        disabled={reRoastingId === session.id}
                        className="flex items-center gap-1.5 px-2.5 py-2 bg-[#00ff00] text-black
                                 border border-[#00ff00] font-mono text-[10px] font-bold rounded
                                 hover:bg-white transition-all disabled:opacity-50 select-none
                                 min-h-[44px]"
                        style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                        title="Re-roast with updated spectral data"
                      >
                        {reRoastingId === session.id ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Flame className="w-3.5 h-3.5" />
                        )}
                        <span className="hidden sm:inline">RE-ROAST</span>
                      </button>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDownload(session); }}
                      className="p-2 bg-[#00ff00]/10 hover:bg-[#00ff00]/20 border border-[#00ff00]/30 
                             rounded transition-all hover:shadow-[0_0_10px_rgba(0,255,0,0.3)]
                             min-w-[44px] min-h-[44px] flex items-center justify-center select-none"
                      style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                      title="Download report"
                    >
                      <Download className="w-4 h-4 text-[#00ff00]" />
                    </button>
                  </div>
                </div>

                {/* Track name */}
                <h3 className="text-[#00ff00] font-mono font-semibold mb-3 truncate">
                  <Music className="w-4 h-4 inline mr-2" />
                  {session.track_name}
                </h3>

                {/* Metadata */}
                <div className="space-y-2 text-sm font-mono">
                  <div className="flex items-center gap-2 text-[#00ff00]/60">
                    <User className="w-3 h-3" />
                    <span className="truncate">{session.user_name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#00ff00]/60">
                    <Calendar className="w-3 h-3" />
                    <span>
                      {format(new Date(session.session_date), 'MMM d, yyyy HH:mm')}
                    </span>
                  </div>
                  {session.report_data?.has_spectral_data && (
                    <div className="flex items-center gap-1.5 px-2 py-1 bg-[#00ff00]/10 border border-[#00ff00]/30 rounded self-start">
                      <Waves className="w-3 h-3 text-[#00ff00]" />
                      <span className="text-[#00ff00] font-mono text-[10px] uppercase tracking-wider font-bold">
                        SPECTRAL · {session.report_data?.spectral_analysis?.source || 'attached'}
                      </span>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Session Detail Modal */}
      <AnimatePresence>
        {selectedSession && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50"
              onClick={() => setSelectedSession(null)}
            />
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            >
              <div className="bg-[#0a0a0a] border-2 border-[#00ff00]/40 rounded-t-2xl sm:rounded-lg 
                              w-full sm:max-w-lg max-h-[85vh] overflow-y-auto">
                {/* Header */}
                <div className="sticky top-0 bg-[#0a0a0a] border-b border-[#00ff00]/20 px-5 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`flex items-center gap-2 px-3 py-1 rounded text-xs font-mono ${
                      selectedSession.session_type === 'analysis'
                        ? 'bg-purple-500/20 text-purple-400'
                        : 'bg-blue-500/20 text-blue-400'
                    }`}>
                      {selectedSession.session_type === 'analysis' ? <FileText className="w-3 h-3" /> : <Radio className="w-3 h-3" />}
                      {selectedSession.session_type.toUpperCase()}
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedSession(null)}
                    className="p-2 text-[#00ff00]/50 hover:text-[#00ff00] transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-5 space-y-5">
                  {/* Track name */}
                  <div>
                    <p className="font-mono text-[10px] text-[#00ff00]/40 uppercase tracking-widest mb-1">Track</p>
                    <h2 className="text-[#00ff00] font-mono font-bold text-lg">{selectedSession.track_name}</h2>
                  </div>

                  {/* Meta */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-black/40 border border-[#00ff00]/20 rounded p-3">
                      <p className="font-mono text-[10px] text-[#00ff00]/40 uppercase tracking-widest mb-1">User</p>
                      <p className="font-mono text-sm text-white truncate">{selectedSession.user_name || '—'}</p>
                    </div>
                    <div className="bg-black/40 border border-[#00ff00]/20 rounded p-3">
                      <p className="font-mono text-[10px] text-[#00ff00]/40 uppercase tracking-widest mb-1">Date</p>
                      <p className="font-mono text-sm text-white">
                        {format(new Date(selectedSession.session_date), 'MMM d, yyyy')}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="space-y-3 pt-1">
                    {selectedSession.session_type === 'analysis' && selectedSession.report_data && (
                      <div className="grid grid-cols-2 gap-3">
                        {selectedSession.analysis_id && (
                          <button
                            onClick={() => handleReRoast(selectedSession)}
                            className="flex items-center justify-center gap-2 py-3 bg-[#00ff00] text-black
                                       border border-[#00ff00] font-mono text-sm font-bold rounded
                                       hover:bg-white transition-all col-span-2"
                          >
                            <Flame className="w-4 h-4" />
                            RE-ROAST WITH UPDATED SPECTRAL
                          </button>
                        )}
                        <button
                          onClick={() => handleGenerateRemix(selectedSession)}
                          className="flex items-center justify-center gap-2 py-3 bg-[#00ff00]/10 
                                     border border-[#00ff00]/40 text-[#00ff00] font-mono text-sm rounded 
                                     hover:bg-[#00ff00]/20 transition-all"
                        >
                          <Wand2 className="w-4 h-4" />
                          GENERATE REMIX
                        </button>
                        <button
                          onClick={() => handleCompareInit(selectedSession)}
                          className="flex items-center justify-center gap-2 py-3 bg-purple-500/10 
                                     border border-purple-500/40 text-purple-400 font-mono text-sm rounded 
                                     hover:bg-purple-500/20 transition-all"
                        >
                          <GitCompare className="w-4 h-4" />
                          COMPARE
                        </button>
                      </div>
                    )}
                    <div className="px-3 py-2 bg-purple-500/5 border border-purple-500/20 rounded">
                      <p className="text-purple-400/60 font-mono text-[10px] uppercase mb-2">Attach Intent</p>
                      <IntentFileUploader compact attachedTrackName={selectedSession.track_name} onAttached={() => loadSessions()} />
                    </div>
                    <button
                      onClick={() => handleDownload(selectedSession)}
                      className="w-full flex items-center justify-center gap-2 py-3 bg-[#00ff00]/10 
                                 border border-[#00ff00]/40 text-[#00ff00] font-mono text-sm rounded 
                                 hover:bg-[#00ff00]/20 transition-all"
                    >
                      <Download className="w-4 h-4" />
                      DOWNLOAD JSON
                    </button>
                  </div>

                  {/* Report data preview */}
                  {selectedSession.report_data && (
                    <div>
                      <p className="font-mono text-[10px] text-[#00ff00]/40 uppercase tracking-widest mb-2">Report Data</p>
                      <div className="bg-black/60 border border-[#00ff00]/20 rounded p-3 space-y-2 max-h-48 overflow-y-auto">
                        {Object.entries(selectedSession.report_data).map(([key, val]) => (
                          <div key={key} className="flex gap-2 text-xs font-mono">
                            <span className="text-[#00ff00]/50 shrink-0 capitalize">{key.replace(/_/g, ' ')}:</span>
                            <span className="text-white/70 truncate">
                              {typeof val === 'object' ? JSON.stringify(val).slice(0, 80) + (JSON.stringify(val).length > 80 ? '…' : '') : String(val).slice(0, 100)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Compare Target Picker */}
      <AnimatePresence>
        {compareTargets && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60]"
              onClick={() => setCompareTargets(null)}
            />
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4"
            >
              <div className="bg-[#0a0a0a] border-2 border-purple-500/40 rounded-t-2xl sm:rounded-lg 
                              w-full sm:max-w-lg max-h-[60vh] overflow-y-auto">
                <div className="sticky top-0 bg-[#0a0a0a] border-b border-purple-500/20 px-5 py-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <GitCompare className="w-4 h-4 text-purple-400" />
                    <span className="text-purple-400 font-mono text-sm font-bold">COMPARE WITH...</span>
                  </div>
                  <button onClick={() => setCompareTargets(null)} className="p-2 text-purple-400/50 hover:text-purple-400">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-4 space-y-2">
                  <p className="font-mono text-xs text-purple-400/60 mb-3">
                    Select the original analysis to compare against:
                  </p>
                  {compareTargets.map((target) => (
                    <button
                      key={target.id}
                      onClick={() => handleCompareSelect(target)}
                      className="w-full flex items-center gap-3 p-3 bg-black/40 border border-purple-500/20 rounded 
                                 hover:border-purple-500/50 hover:bg-purple-500/10 transition-all text-left"
                    >
                      <FileText className="w-4 h-4 text-purple-400/60 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-purple-400 font-mono text-sm truncate">{target.track_name}</p>
                        <p className="font-mono text-[10px] text-white/40">
                          {format(new Date(target.session_date), 'MMM d, yyyy HH:mm')} · {target.user_name}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-purple-400/40 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50"
              onClick={() => setShowSettings(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <div className="bg-black border-2 border-[#00ff00]/40 rounded-lg max-w-md w-full p-6">
                <h2 className="text-[#00ff00] font-mono text-2xl mb-6">SETTINGS</h2>
                
                <div className="space-y-4">
                  <div className="border-t border-[#00ff00]/20 pt-4">
                    <h3 className="text-[#00ff00]/70 font-mono text-sm mb-3">Account</h3>
                    <button
                      onClick={handleDeleteAccount}
                      className="w-full px-4 py-3 bg-red-500/10 hover:bg-red-500/20 border border-red-500/40 
                               text-red-500 font-mono text-sm rounded transition-all
                               hover:shadow-[0_0_20px_rgba(255,0,0,0.3)] min-h-[44px] select-none"
                      style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                    >
                      DELETE ACCOUNT
                    </button>
                  </div>
                </div>

                <button
                  onClick={() => setShowSettings(false)}
                  className="mt-6 w-full px-4 py-3 bg-transparent border border-[#00ff00]/30 
                           text-[#00ff00] font-mono text-sm rounded transition-all
                           hover:bg-[#00ff00]/10 min-h-[44px] select-none"
                  style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                >
                  CLOSE
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Filter Drawer */}
      <FilterDrawer
        isOpen={showFilterDrawer}
        selected={filter}
        onChange={setFilter}
        onClose={() => setShowFilterDrawer(false)}
      />
    </div>
  );
}