import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { Database, Target, TrendingUp, AlertTriangle, Mic, ChevronDown, ArrowRight, Library } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const TARGET = 700;

function StatCard({ icon: Icon, label, value, sub, accent }) {
  return (
    <div className="border border-[#00ff00]/20 rounded-xl bg-black/40 p-4">
      <div className="flex items-center gap-2 mb-2">
        <Icon className={`w-4 h-4 ${accent}`} />
        <span className="text-[#00ff00]/40 font-mono text-[10px] uppercase tracking-widest">{label}</span>
      </div>
      <div className={`font-mono font-bold text-2xl ${accent}`}>{value}</div>
      {sub && <div className="text-[#00ff00]/30 font-mono text-[10px] mt-1">{sub}</div>}
    </div>
  );
}

function ProgressBar({ current, target }) {
  const pct = Math.min(100, (current / target) * 100);
  return (
    <div className="relative h-3 bg-[#00ff00]/10 rounded-full overflow-hidden border border-[#00ff00]/20">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#00ff00]/60 to-[#00ff00] rounded-full"
      />
      <div className="absolute inset-0 flex items-center justify-end pr-2">
        <span className="font-mono text-[9px] text-[#00ff00] font-bold">{pct.toFixed(0)}%</span>
      </div>
    </div>
  );
}

function CoverageRow({ group, mplSourcesSet, expanded, onToggle }) {
  const { subgenre, tracks, mplCount } = group;
  const hasLyrics = tracks.length;
  const uncovered = tracks.filter(t => !mplSourcesSet.has(t.track_name));
  const covered = hasLyrics - uncovered.length;
  const status = mplCount === 0 && hasLyrics > 0 ? 'UNCOVERED'
    : uncovered.length > 0 ? 'PARTIAL'
    : 'COVERED';
  const statusColor = status === 'UNCOVERED' ? 'text-red-400 border-red-400/40 bg-red-400/10'
    : status === 'PARTIAL' ? 'text-yellow-400 border-yellow-400/40 bg-yellow-400/10'
    : 'text-[#00ff00] border-[#00ff00]/40 bg-[#00ff00]/10';

  return (
    <div className="border border-[#00ff00]/15 rounded-lg overflow-hidden bg-black/30">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-3 p-3 hover:bg-[#00ff00]/5 transition-colors text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="text-white font-mono text-xs font-bold truncate">{subgenre}</div>
          <div className="text-[#00ff00]/40 font-mono text-[10px] mt-0.5">
            {hasLyrics} tracks w/ lyrics · {mplCount} MPL entries · {covered} covered
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`text-[9px] font-mono px-2 py-0.5 rounded border uppercase tracking-wider ${statusColor}`}>
            {status}
          </span>
          {uncovered.length > 0 && (
            <span className="text-red-400 font-mono text-[10px] font-bold">{uncovered.length} missing</span>
          )}
          <ChevronDown className={`w-4 h-4 text-[#00ff00]/40 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </button>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="border-t border-[#00ff00]/10 p-3 space-y-1.5">
              {uncovered.length === 0 ? (
                <p className="text-[#00ff00]/40 font-mono text-[10px] py-1">All tracks covered ✓</p>
              ) : (
                uncovered.map(t => (
                  <div key={t.id} className="flex items-center justify-between gap-2 bg-red-400/5 border border-red-400/15 rounded px-2 py-1.5">
                    <span className="text-white/80 font-mono text-[11px] truncate flex-1">{t.track_name}</span>
                    <span className="text-[#00ff00]/30 font-mono text-[9px] shrink-0">{t.bpm || '—'} BPM</span>
                    <span className="text-red-400/60 font-mono text-[9px] shrink-0">{t.lyrics.length} chars</span>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function PhoneticCoverage() {
  const [expandedGroup, setExpandedGroup] = useState(null);

  const { data: mpl = [], isLoading: mplLoading } = useQuery({
    queryKey: ['mpl-coverage'],
    queryFn: () => base44.entities.MasterPhoneticLibrary.list('-created_date', 500),
  });
  const { data: analyses = [], isLoading: anaLoading } = useQuery({
    queryKey: ['analyses-coverage'],
    queryFn: () => base44.entities.Analysis.list('-created_date', 500),
  });

  const loading = mplLoading || anaLoading;

  const stats = useMemo(() => {
    const mplSourcesSet = new Set(mpl.map(e => e.source_name || e.project_name).filter(Boolean));

    // Tracks with lyrics
    const tracksWithLyrics = analyses.filter(a => a.lyrics && a.lyrics.trim().length > 50);

    // Group by subgenre
    const groupMap = {};
    tracksWithLyrics.forEach(a => {
      const sub = a.declared_intent?.subgenre?.trim() || 'unspecified';
      if (!groupMap[sub]) groupMap[sub] = { subgenre: sub, tracks: [], mplCount: 0 };
      groupMap[sub].tracks.push({ id: a.id, track_name: a.track_name, bpm: a.bpm, lyrics: a.lyrics });
    });

    // Count MPL entries per subgenre (via source_name → track_name → subgenre)
    const trackToSubgenre = {};
    analyses.forEach(a => {
      if (a.track_name) trackToSubgenre[a.track_name] = a.declared_intent?.subgenre?.trim() || 'unspecified';
    });
    mpl.forEach(e => {
      const sub = trackToSubgenre[e.source_name] || trackToSubgenre[e.project_name];
      if (sub && groupMap[sub]) groupMap[sub].mplCount += 1;
    });

    const groups = Object.values(groupMap).sort((a, b) => {
      // Uncovered first, then by most missing
      const aMissing = a.tracks.filter(t => !mplSourcesSet.has(t.track_name)).length;
      const bMissing = b.tracks.filter(t => !mplSourcesSet.has(t.track_name)).length;
      if (bMissing !== aMissing) return bMissing - aMissing;
      return b.tracks.length - a.tracks.length;
    });

    const uncoveredTracks = tracksWithLyrics.filter(a => !mplSourcesSet.has(a.track_name));
    const uniqueSources = mplSourcesSet.size;

    return {
      current: mpl.length,
      gap: TARGET - mpl.length,
      pct: (mpl.length / TARGET) * 100,
      uniqueSources,
      tracksWithLyrics: tracksWithLyrics.length,
      uncoveredCount: uncoveredTracks.length,
      groups,
      mplSourcesSet,
    };
  }, [mpl, analyses]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[#00ff00]/20 border-t-[#00ff00] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white pb-20">
      <div className="container mx-auto px-4 py-8 max-w-3xl">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-mono font-bold text-[#00ff00]">[ PHONETIC COVERAGE ]</h1>
          <p className="text-[#00ff00]/40 font-mono text-xs mt-1">
            Library saturation vs 700-entry target · genre gap analysis
          </p>
        </div>

        {/* Progress bar */}
        <div className="mb-6 border border-[#00ff00]/20 rounded-xl bg-black/40 p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[#00ff00]/60 font-mono text-xs">LIBRARY SATURATION</span>
            <span className="font-mono text-sm">
              <span className="text-[#00ff00] font-bold">{stats.current}</span>
              <span className="text-[#00ff00]/30"> / {TARGET}</span>
            </span>
          </div>
          <ProgressBar current={stats.current} target={TARGET} />
          <div className="flex items-center gap-2 mt-2">
            <AlertTriangle className="w-3 h-3 text-yellow-400/80" />
            <span className="text-yellow-400/80 font-mono text-[10px]">
              {stats.gap} entries needed to reach target
            </span>
          </div>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <StatCard icon={Database} label="MPL Total" value={stats.current} accent="text-[#00ff00]" />
          <StatCard icon={Target} label="Gap to 700" value={stats.gap} accent="text-yellow-400" />
          <StatCard icon={TrendingUp} label="Source Tracks" value={stats.uniqueSources} sub="contributing to MPL" accent="text-blue-400" />
          <StatCard icon={AlertTriangle} label="Uncovered" value={stats.uncoveredCount} sub="tracks w/ lyrics, 0 MPL" accent="text-red-400" />
        </div>

        {/* CTA */}
        <Link to="/PhoneticLibrary"
          className="flex items-center justify-between gap-3 mb-3 bg-black border border-purple-500/30 rounded-xl p-4 hover:border-purple-500/60 transition-all group"
        >
          <div className="flex items-center gap-3">
            <Library className="w-5 h-5 text-purple-400/60 group-hover:text-purple-300 transition-colors" />
            <div>
              <p className="text-purple-300 font-mono text-sm font-bold">Browse Phonetic Library</p>
              <p className="text-purple-400/40 font-mono text-xs mt-0.5">Search, filter, and check clearance/usage on every registered entry</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-purple-400/40 group-hover:text-purple-300 transition-colors" />
        </Link>

        <Link to="/PhoneticExtraction"
          className="flex items-center justify-between gap-3 mb-8 bg-black border border-[#00ff00]/30 rounded-xl p-4 hover:border-[#00ff00]/60 transition-all group"
        >
          <div className="flex items-center gap-3">
            <Mic className="w-5 h-5 text-[#00ff00]/60 group-hover:text-[#00ff00] transition-colors" />
            <div>
              <p className="text-[#00ff00] font-mono text-sm font-bold">Run Phonetic Extraction</p>
              <p className="text-[#00ff00]/40 font-mono text-xs mt-0.5">Extract & approve pairs from uncovered tracks → sync to MPL</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#00ff00]/40 group-hover:text-[#00ff00] transition-colors" />
        </Link>

        {/* Genre breakdown */}
        <div className="mb-4">
          <h2 className="text-[#00ff00] font-mono text-sm font-bold mb-1">COVERAGE BY SUBGENRE</h2>
          <p className="text-[#00ff00]/40 font-mono text-[10px] mb-4">
            {stats.groups.length} subgenres · sorted by most missing entries · click to expand uncovered tracks
          </p>
        </div>

        <div className="space-y-2">
          {stats.groups.map(g => (
            <CoverageRow
              key={g.subgenre}
              group={g}
              mplSourcesSet={stats.mplSourcesSet}
              expanded={expandedGroup === g.subgenre}
              onToggle={() => setExpandedGroup(expandedGroup === g.subgenre ? null : g.subgenre)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}