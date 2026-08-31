import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';
import { ChevronRight, ChevronDown, Download, FileJson, Loader2, Search, Layers, History } from 'lucide-react';
import IntentFileUploader from '@/components/intent/IntentFileUploader';
import PromoteToArchitectureButton from '@/components/intent/PromoteToArchitectureButton';

export default function IntentHistory() {
  const navigate = useNavigate();
  const [intents, setIntents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [expandedTracks, setExpandedTracks] = useState({});
  const [downloadingId, setDownloadingId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const recs = await base44.entities.DeclaredIntent.list('-created_date', 500);
      setIntents(recs || []);
    } catch (e) {
      console.error('Failed to load intents:', e);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  // Group by track_name
  const grouped = React.useMemo(() => {
    const map = {};
    for (const r of intents) {
      const key = r.track_name || '(unnamed)';
      if (!map[key]) map[key] = [];
      map[key].push(r);
    }
    // Sort each group by created_date desc
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => new Date(b.created_date || 0) - new Date(a.created_date || 0));
    }
    return map;
  }, [intents]);

  const filteredKeys = React.useMemo(() => {
    const keys = Object.keys(grouped);
    if (!search) return keys.sort();
    const q = search.toLowerCase();
    return keys.filter(k => k.toLowerCase().includes(q)).sort();
  }, [grouped, search]);

  const toggleTrack = (key) => setExpandedTracks(p => ({ ...p, [key]: !p[key] }));
  const [expandedLyricHistory, setExpandedLyricHistory] = useState({});
  const toggleLyricHistory = (id) => setExpandedLyricHistory(p => ({ ...p, [id]: !p[id] }));

  const downloadIntent = (rec, e) => {
    e.stopPropagation();
    setDownloadingId(rec.id);
    try {
      const blob = new Blob([JSON.stringify(rec, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `intent_${rec.track_name || 'unnamed'}_v${rec.version || '0'}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (_) {}
    setDownloadingId(null);
  };

  const startRoast = (rec) => {
    sessionStorage.removeItem('home_roastData');
    sessionStorage.removeItem('home_importIntent');
    sessionStorage.setItem('home_declaredIntent', JSON.stringify(rec));
    sessionStorage.setItem('home_stage', JSON.stringify('analyze'));
    navigate('/Home');
  };

  const totalTracks = filteredKeys.length;
  const totalVersions = filteredKeys.reduce((sum, k) => sum + grouped[k].length, 0);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="fixed inset-0 opacity-5 pointer-events-none" style={{
        backgroundImage: `linear-gradient(rgba(0,255,0,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,0,0.1) 1px, transparent 1px)`,
        backgroundSize: '50px 50px',
      }} />
      <div className="relative z-10 container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <Layers className="w-8 h-8 text-purple-400" />
              <h1 className="text-3xl md:text-4xl font-mono font-bold text-purple-400">INTENT HISTORY</h1>
            </div>
            <IntentFileUploader compact onAttached={load} />
          </div>
          <p className="text-purple-400/60 font-mono text-sm">
            Full version history of every declared intent file
          </p>
        </motion.div>

        {/* Summary + Search */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="flex gap-3">
            <div className="px-4 py-2 bg-purple-500/10 border border-purple-500/30 rounded-lg">
              <p className="text-purple-400/60 font-mono text-[10px] uppercase">Tracks</p>
              <p className="text-purple-300 font-mono text-xl font-bold">{totalTracks}</p>
            </div>
            <div className="px-4 py-2 bg-purple-500/10 border border-purple-500/30 rounded-lg">
              <p className="text-purple-400/60 font-mono text-[10px] uppercase">Versions</p>
              <p className="text-purple-300 font-mono text-xl font-bold">{totalVersions}</p>
            </div>
          </div>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-purple-400/40" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search tracks..."
              className="w-full pl-10 pr-4 py-3 bg-black/60 border border-purple-500/30 rounded-lg font-mono text-sm text-white placeholder-purple-400/30 focus:border-purple-500/60 outline-none"
            />
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
            <span className="ml-3 text-purple-400/60 font-mono text-sm">Loading intents...</span>
          </div>
        )}

        {/* Empty */}
        {!loading && totalVersions === 0 && (
          <div className="text-center py-12">
            <FileJson className="w-12 h-12 text-purple-400/20 mx-auto mb-3" />
            <p className="text-purple-400/40 font-mono text-sm">No intent files yet. Upload one to get started.</p>
          </div>
        )}

        {/* Intent list grouped by track */}
        {!loading && (
          <div className="space-y-2">
            {filteredKeys.map((key, idx) => {
              const versions = grouped[key];
              const isExpanded = expandedTracks[key];
              const current = versions.find(v => v.is_current) || versions[0];
              return (
                <motion.div
                  key={key}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.02, 0.5) }}
                  className="bg-black/60 border border-purple-500/20 rounded-lg overflow-hidden"
                >
                  {/* Track header */}
                  <button
                    onClick={() => toggleTrack(key)}
                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-purple-500/5 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {isExpanded ? <ChevronDown className="w-4 h-4 text-purple-400/60 shrink-0" /> : <ChevronRight className="w-4 h-4 text-purple-400/60 shrink-0" />}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-purple-300 font-mono text-sm font-bold truncate">{key}</span>
                          {current?.is_current && (
                            <span className="px-1.5 py-0.5 bg-purple-500/20 text-purple-300 font-mono text-[9px] rounded">CURRENT</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-white/30 font-mono text-[10px]">{versions.length} version{versions.length !== 1 ? 's' : ''}</span>
                          {current?.genre && <span className="text-white/30 font-mono text-[10px]">· {current.genre}</span>}
                          {current?.bpm != null && <span className="text-white/30 font-mono text-[10px]">· {current.bpm} BPM</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {versions.some(v => v.is_draft) && (
                        <span className="px-1.5 py-0.5 bg-yellow-500/20 text-yellow-400 font-mono text-[9px] rounded">DRAFT</span>
                      )}
                      <span className="text-white/20 font-mono text-[10px]">
                        {versions[0].created_date ? format(new Date(versions[0].created_date), 'MMM d') : '—'}
                      </span>
                    </div>
                  </button>

                  {/* Expanded versions */}
                  {isExpanded && (
                    <div className="border-t border-purple-500/10">
                      {versions.map((v, vi) => {
                        const lyricHistCount = Array.isArray(v.lyrics_version_history) ? v.lyrics_version_history.length : 0;
                        const lyricHistOpen = !!expandedLyricHistory[v.id];
                        return (
                        <div
                          key={v.id}
                          className={`${vi % 2 === 0 ? 'bg-black/30' : ''} hover:bg-purple-500/5 transition-all group`}
                        >
                          <div className="flex items-center justify-between px-4 py-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-6 text-center">
                              {v.is_current ? (
                                <span className="text-purple-400 font-mono text-[10px] font-bold">●</span>
                              ) : (
                                <span className="text-white/20 font-mono text-[10px]">○</span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-white/70 font-mono text-xs">v{v.version || (vi + 1)}</span>
                                {v.is_current && <span className="px-1 py-0.5 bg-purple-500/20 text-purple-300 font-mono text-[8px] rounded">CURRENT</span>}
                                {v.is_draft && <span className="px-1 py-0.5 bg-yellow-500/20 text-yellow-400 font-mono text-[8px] rounded">DRAFT</span>}
                                {v.status && <span className="text-white/30 font-mono text-[9px] truncate max-w-[200px]">{v.status}</span>}
                              </div>
                              <div className="text-white/30 font-mono text-[10px] mt-0.5">
                                {v.created_date ? format(new Date(v.created_date), 'MMM d, yyyy HH:mm') : '—'}
                                {v.lock_map?.length > 0 && ` · ${v.lock_map.length} elements`}
                                {v.suno_link && ` · linked`}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {lyricHistCount > 0 && (
                              <button
                                onClick={() => toggleLyricHistory(v.id)}
                                className={`flex items-center gap-1 px-1.5 py-1 font-mono text-[9px] rounded border transition-colors ${lyricHistOpen ? 'text-amber-300 border-amber-500/40 bg-amber-500/10' : 'text-amber-400/50 border-amber-500/20 hover:text-amber-300 hover:border-amber-500/40'}`}
                                title="View lyric change history for this record"
                              >
                                <History className="w-3 h-3" /> {lyricHistCount}
                              </button>
                            )}
                            <button
                              onClick={(e) => downloadIntent(v, e)}
                              disabled={downloadingId === v.id}
                              className="p-2 text-white/30 hover:text-purple-400 transition-colors"
                              title="Download this version"
                            >
                              {downloadingId === v.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                            </button>
                            <PromoteToArchitectureButton intent={v} />
                            <button
                              onClick={() => startRoast(v)}
                              className="px-2 py-1 text-purple-400/60 hover:text-purple-300 font-mono text-[10px] opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              ROAST →
                            </button>
                          </div>
                          </div>
                          {lyricHistOpen && lyricHistCount > 0 && (
                            <div className="px-4 pb-3 pl-13 space-y-1.5 border-t border-amber-500/10 pt-2 ml-9">
                              <p className="font-mono text-[9px] text-amber-400/50 uppercase tracking-wider">Lyric snapshots — prior states, oldest first</p>
                              {v.lyrics_version_history.map((snap, si) => (
                                <div key={si} className="font-mono text-[10px] text-white/50 bg-black/40 border border-white/5 rounded px-2 py-1.5">
                                  <div className="flex items-center gap-2 text-amber-400/60 text-[9px] mb-1">
                                    <span>{snap.changed_at ? format(new Date(snap.changed_at), 'MMM d, yyyy HH:mm') : '—'}</span>
                                    {snap.version_label && <span>· was v{snap.version_label}</span>}
                                    {snap.source && <span>· {snap.source}</span>}
                                  </div>
                                  <p className="truncate text-white/40">{(snap.lyrics || '').slice(0, 140)}{(snap.lyrics || '').length > 140 ? '…' : ''}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )})}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}