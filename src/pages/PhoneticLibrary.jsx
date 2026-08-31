import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link } from 'react-router-dom';
import { Search, Database, ArrowLeft, CheckCircle2, Clock, Flag, AlertTriangle, TrendingUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// The canonical, lowercase-only use_case taxonomy (per project convention).
// Anything outside this set — most notably the UPPERCASE values written by the
// soul_harvest ingest (FLOW, CORE_FLOW, CHOP, PUNCH, VOCAL_CHOP) — is real
// category drift, not a display quirk. Entries are bucketed against this list
// case-insensitively for browsing, but a drift badge is shown so the mismatch
// stays visible rather than getting silently normalized away.
const CANONICAL_USE_CASES = ['core_flow', 'vocal_chop', 'punch', 'song_specific'];

const CLEARANCE_STYLES = {
  cleared: { icon: CheckCircle2, cls: 'text-[#00ff00] border-[#00ff00]/40 bg-[#00ff00]/10' },
  pending: { icon: Clock, cls: 'text-yellow-400 border-yellow-400/40 bg-yellow-400/10' },
  flagged: { icon: Flag, cls: 'text-red-400 border-red-400/40 bg-red-400/10' },
};

function normalizeUseCase(uc) {
  if (!uc) return null;
  return uc.trim().toLowerCase();
}

function StatCard({ icon: Icon, label, value, accent }) {
  return (
    <div className="border border-[#00ff00]/20 rounded-lg bg-black/40 p-3">
      <div className="flex items-center gap-1.5 mb-1">
        <Icon className={`w-3.5 h-3.5 ${accent}`} />
        <span className="text-[#00ff00]/40 font-mono text-[9px] uppercase tracking-widest">{label}</span>
      </div>
      <div className={`font-mono font-bold text-xl ${accent}`}>{value}</div>
    </div>
  );
}

function EntryRow({ entry }) {
  const clearance = CLEARANCE_STYLES[entry.clearance_status] || CLEARANCE_STYLES.pending;
  const ClearanceIcon = clearance.icon;
  const normalized = normalizeUseCase(entry.use_case);
  const isDrift = normalized && !CANONICAL_USE_CASES.includes(normalized);

  return (
    <div className="border border-white/5 rounded-lg bg-black/30 p-3 hover:border-[#00ff00]/20 transition-colors">
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-sm text-[#c8ff00] font-bold">{entry.phonetic_override}</span>
            {entry.input_word && (
              <span className="font-mono text-[10px] text-white/30">from "{entry.input_word}"</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {entry.usage_count > 0 && (
            <span className="flex items-center gap-1 font-mono text-[9px] px-1.5 py-0.5 rounded border text-blue-400 border-blue-400/30 bg-blue-400/10">
              <TrendingUp className="w-2.5 h-2.5" /> {entry.usage_count}
            </span>
          )}
          <span className={`flex items-center gap-1 font-mono text-[9px] px-1.5 py-0.5 rounded border ${clearance.cls}`}>
            <ClearanceIcon className="w-2.5 h-2.5" /> {entry.clearance_status || 'pending'}
          </span>
        </div>
      </div>

      {entry.sonic_effect && (
        <p className="font-mono text-[11px] text-white/50 mb-1.5">{entry.sonic_effect}</p>
      )}

      <div className="flex items-center gap-1.5 flex-wrap">
        {entry.use_case && (
          <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded border ${isDrift ? 'text-orange-400 border-orange-400/30 bg-orange-400/10' : 'text-purple-300 border-purple-400/30 bg-purple-400/10'}`}>
            {isDrift && <AlertTriangle className="w-2.5 h-2.5 inline mr-1 -mt-0.5" />}
            {entry.use_case}
          </span>
        )}
        {entry.source_name && (
          <span className="font-mono text-[9px] text-white/30">· {entry.source_name}</span>
        )}
        {entry.persona_alignment && (
          <span className="font-mono text-[9px] text-white/30">· {entry.persona_alignment}</span>
        )}
        {entry.source_type && (
          <span className="font-mono text-[9px] text-white/20">· {entry.source_type}</span>
        )}
      </div>
    </div>
  );
}

export default function PhoneticLibrary() {
  const [search, setSearch] = useState('');
  const [clearanceFilter, setClearanceFilter] = useState('all');
  const [useCaseFilter, setUseCaseFilter] = useState('all');
  const [sortBy, setSortBy] = useState('usage'); // usage | recent

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['phonetic-library-browse'],
    // Same 500-cap convention as PhoneticCoverage.jsx. If the library grows
    // past this, entries beyond the cap won't appear here yet — flagged as a
    // known limit rather than silently truncating without a trace.
    queryFn: () => base44.entities.MasterPhoneticLibrary.list('-created_date', 500),
  });

  const stats = useMemo(() => {
    const cleared = entries.filter(e => e.clearance_status === 'cleared').length;
    const pending = entries.filter(e => (e.clearance_status || 'pending') === 'pending').length;
    const flagged = entries.filter(e => e.clearance_status === 'flagged').length;
    const drift = entries.filter(e => {
      const n = normalizeUseCase(e.use_case);
      return n && !CANONICAL_USE_CASES.includes(n);
    }).length;
    const used = entries.filter(e => e.usage_count > 0).length;
    return { total: entries.length, cleared, pending, flagged, drift, used };
  }, [entries]);

  const useCaseBuckets = useMemo(() => {
    const set = new Set();
    entries.forEach(e => { if (e.use_case) set.add(e.use_case.trim()); });
    return [...set].sort();
  }, [entries]);

  const filtered = useMemo(() => {
    let list = entries;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(e =>
        (e.phonetic_override || '').toLowerCase().includes(q) ||
        (e.input_word || '').toLowerCase().includes(q) ||
        (e.sonic_effect || '').toLowerCase().includes(q) ||
        (e.source_name || '').toLowerCase().includes(q)
      );
    }
    if (clearanceFilter !== 'all') {
      list = list.filter(e => (e.clearance_status || 'pending') === clearanceFilter);
    }
    if (useCaseFilter !== 'all') {
      list = list.filter(e => e.use_case === useCaseFilter);
    }
    list = [...list].sort((a, b) => {
      if (sortBy === 'usage') return (b.usage_count || 0) - (a.usage_count || 0);
      return new Date(b.created_date || 0) - new Date(a.created_date || 0);
    });
    return list;
  }, [entries, search, clearanceFilter, useCaseFilter, sortBy]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white pb-20">
      <div className="container mx-auto px-4 py-6 max-w-3xl">
        {/* Header */}
        <div className="mb-4">
          <Link to="/PhoneticCoverage" className="inline-flex items-center gap-1 text-[#00ff00]/40 hover:text-[#00ff00]/70 font-mono text-[10px] mb-2">
            <ArrowLeft className="w-3 h-3" /> COVERAGE
          </Link>
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-[#00ff00]" />
            <h1 className="text-xl font-mono font-bold text-[#00ff00]">PHONETIC LIBRARY</h1>
          </div>
          <p className="text-[#00ff00]/40 font-mono text-[11px] mt-1">
            Browse every registered respelling — search, filter, and check usage
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
          <StatCard icon={Database} label="Total" value={stats.total} accent="text-white/70" />
          <StatCard icon={CheckCircle2} label="Cleared" value={stats.cleared} accent="text-[#00ff00]" />
          <StatCard icon={Clock} label="Pending" value={stats.pending} accent="text-yellow-400" />
          <StatCard icon={Flag} label="Flagged" value={stats.flagged} accent="text-red-400" />
          <StatCard icon={TrendingUp} label="Used" value={stats.used} accent="text-blue-400" />
          <StatCard icon={AlertTriangle} label="Category drift" value={stats.drift} accent="text-orange-400" />
        </div>

        {/* Search */}
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#00ff00]/40" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search respelling, word, sonic effect, or track..."
            className="w-full bg-black border border-[#00ff00]/20 rounded px-9 py-2.5 text-sm text-[#00ff00] placeholder-[#00ff00]/30 focus:border-[#00ff00]/50 focus:outline-none font-mono"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <div className="flex items-center gap-1 bg-black/40 border border-white/10 rounded p-0.5">
            {['all', 'cleared', 'pending', 'flagged'].map(c => (
              <button
                key={c}
                onClick={() => setClearanceFilter(c)}
                className={`px-2 py-1 font-mono text-[9px] rounded uppercase transition-colors ${clearanceFilter === c ? 'bg-[#00ff00]/20 text-[#00ff00]' : 'text-white/30 hover:text-white/60'}`}
              >
                {c}
              </button>
            ))}
          </div>
          <select
            value={useCaseFilter}
            onChange={e => setUseCaseFilter(e.target.value)}
            className="bg-black/40 border border-white/10 rounded px-2 py-1.5 font-mono text-[10px] text-white/60 focus:outline-none focus:border-[#00ff00]/40"
          >
            <option value="all">All use_case ({useCaseBuckets.length} distinct)</option>
            {useCaseBuckets.map(uc => (
              <option key={uc} value={uc}>{uc}</option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value)}
            className="bg-black/40 border border-white/10 rounded px-2 py-1.5 font-mono text-[10px] text-white/60 focus:outline-none focus:border-[#00ff00]/40"
          >
            <option value="usage">Sort: most used</option>
            <option value="recent">Sort: most recent</option>
          </select>
          <span className="font-mono text-[10px] text-white/20 ml-auto">{filtered.length} shown</span>
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-[#00ff00]/20 border-t-[#00ff00] rounded-full animate-spin" />
          </div>
        )}

        {/* Entries */}
        {!isLoading && (
          <AnimatePresence>
            <div className="space-y-1.5">
              {filtered.map(entry => (
                <motion.div key={entry.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>
                  <EntryRow entry={entry} />
                </motion.div>
              ))}
            </div>
          </AnimatePresence>
        )}

        {!isLoading && filtered.length === 0 && (
          <div className="text-center py-12">
            <p className="text-white/30 font-mono text-sm">No entries match these filters.</p>
          </div>
        )}
      </div>
    </div>
  );
}
