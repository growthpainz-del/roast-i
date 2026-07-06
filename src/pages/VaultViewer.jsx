import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Search, ChevronDown, ChevronUp, Mic, BarChart3 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import EnergyCurvaturePlayer from '@/components/vault/EnergyCurvaturePlayer';
import MasterPhoneticViewer from '@/components/vault/MasterPhoneticViewer';
import RoasterIntelDoc from '@/components/roast/RoasterIntelDoc';
import CauseEffectLibraryViewer from '@/components/vault/CauseEffectLibraryViewer';

const HARVEST_COLORS = {
  vaulted: { bg: 'bg-[#00ff00]/10', text: 'text-[#00ff00]', border: 'border-[#00ff00]/40' },
  soulfilled: { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-400/40' },
  audited: { bg: 'bg-yellow-500/10', text: 'text-yellow-400', border: 'border-yellow-400/40' },
  raw: { bg: 'bg-white/5', text: 'text-white/40', border: 'border-white/20' },
};

function SignatureCard({ sig }) {
  const [expanded, setExpanded] = useState(false);
  const c = HARVEST_COLORS[sig.harvest_status] || HARVEST_COLORS.raw;

  return (
    <div className="border border-[#00ff00]/20 rounded-xl overflow-hidden bg-black/40">
      {/* Card header */}
      <button
        onClick={() => setExpanded(p => !p)}
        className="w-full flex items-center justify-between gap-4 p-4 hover:bg-[#00ff00]/5 transition-colors text-left"
      >
        <div className="min-w-0">
          <div className="text-white font-mono font-bold text-sm truncate">{sig.track_name}</div>
          <div className="text-[#00ff00]/50 font-mono text-xs mt-0.5 truncate">
            {sig.arch_id} · {sig.bpm} BPM
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${c.bg} ${c.text} ${c.border} uppercase tracking-wider`}>
            {sig.harvest_status}
          </span>
          <div className="flex items-center gap-1 text-[#00ff00]/40 font-mono text-xs">
            <span>S:{sig.swagger_rating?.toFixed(1)}</span>
            <span className="text-white/20">|</span>
            <span>C:{sig.cringe_level?.toFixed(1)}</span>
          </div>
          {expanded
            ? <ChevronUp className="w-4 h-4 text-[#00ff00]/40" />
            : <ChevronDown className="w-4 h-4 text-[#00ff00]/40" />}
        </div>
      </button>

      {/* Expanded content */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <div className="border-t border-[#00ff00]/10 p-4 space-y-4">
              {/* Summary */}
              {sig.marketexture_summary && (
                <p className="text-[#00ff00]/70 font-mono text-xs leading-relaxed">
                  {sig.marketexture_summary}
                </p>
              )}

              {/* Energy Curvature Player */}
              {sig.energy_curvature_map?.length > 0 && (
                <EnergyCurvaturePlayer signature={sig} />
              )}

              {/* SoulFill weights */}
              {sig.soulfill_weights && (
                <div className="grid grid-cols-4 gap-2">
                  {Object.entries(sig.soulfill_weights).map(([k, v]) => (
                    <div key={k} className="text-center">
                      <div className="text-[#00ff00]/40 text-[9px] uppercase tracking-widest mb-1">{k}</div>
                      <div className="relative h-12 bg-[#00ff00]/10 rounded overflow-hidden">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${(v / 10) * 100}%` }}
                          transition={{ delay: 0.1, duration: 0.5 }}
                          className="absolute bottom-0 left-0 right-0 bg-[#00ff00]/50 rounded"
                        />
                      </div>
                      <div className="text-[#00ff00] text-xs mt-1 font-mono">{v}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Roaster notes */}
              {sig.roaster_notes && (
                <div className="bg-[#00ff00]/5 border border-[#00ff00]/10 rounded p-3">
                  <div className="text-[#00ff00]/40 text-[9px] uppercase tracking-widest mb-1">Roaster Notes</div>
                  <p className="text-white/60 font-mono text-xs leading-relaxed">{sig.roaster_notes}</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function VaultViewer() {
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  const { data: signatures = [], isLoading } = useQuery({
    queryKey: ['vault-signatures'],
    queryFn: () => base44.entities.MarketextureSignature.list('-updated_date', 50),
  });

  const filtered = signatures.filter(sig => {
    const matchSearch =
      sig.track_name?.toLowerCase().includes(search.toLowerCase()) ||
      sig.arch_id?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === 'all' || sig.harvest_status === filterStatus;
    return matchSearch && matchStatus;
  });

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white pb-20">
      <div className="container mx-auto px-4 py-8 max-w-3xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-mono font-bold text-[#00ff00]">[ VAULT VIEWER ]</h1>
          <p className="text-[#00ff00]/40 font-mono text-sm mt-1">
            Master Phonetics · Energy curvature maps · SFX timelines
          </p>
        </div>

        {/* Super Agent Intelligence Brief */}
        <div className="mb-6">
          <RoasterIntelDoc />
        </div>

        {/* Master Phonetic Document */}
        <div className="mb-8">
          <MasterPhoneticViewer />
        </div>

        {/* Phonetic Coverage Dashboard Link */}
        <div className="mb-4">
          <Link to="/PhoneticCoverage"
            className="flex items-center justify-between gap-3 bg-black border border-[#00ff00]/30 rounded-xl p-4 hover:border-[#00ff00]/60 transition-all group"
          >
            <div className="flex items-center gap-3">
              <BarChart3 className="w-5 h-5 text-[#00ff00]/60 group-hover:text-[#00ff00] transition-colors" />
              <div>
                <p className="text-[#00ff00] font-mono text-sm font-bold">Phonetic Coverage Dashboard</p>
                <p className="text-[#00ff00]/40 font-mono text-xs mt-0.5">Library count vs 700 target · subgenre gap breakdown</p>
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-[#00ff00]/40 -rotate-90" />
          </Link>
        </div>

        {/* Phonetic Extraction Link */}
        <div className="mb-8">
          <Link to="/PhoneticExtraction"
            className="flex items-center justify-between gap-3 bg-black border border-[#00ff00]/30 rounded-xl p-4 hover:border-[#00ff00]/60 transition-all group"
          >
            <div className="flex items-center gap-3">
              <Mic className="w-5 h-5 text-[#00ff00]/60 group-hover:text-[#00ff00] transition-colors" />
              <div>
                <p className="text-[#00ff00] font-mono text-sm font-bold">Phonetic Extraction — Review-First</p>
                <p className="text-[#00ff00]/40 font-mono text-xs mt-0.5">Extract phonetic pairs from scanned lyrics, review before syncing to MPL</p>
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-[#00ff00]/40 -rotate-90" />
          </Link>
        </div>

        {/* Cause & Effect Library */}
        <div className="mb-8 border border-[#00ff00]/20 rounded-xl p-4 bg-black/40">
          <CauseEffectLibraryViewer />
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#00ff00]/40" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search tracks or arch IDs..."
              className="w-full bg-black border border-[#00ff00]/20 rounded px-4 py-2 pl-9 text-white font-mono text-sm placeholder:text-[#00ff00]/20 focus:outline-none focus:border-[#00ff00]/50"
            />
          </div>
          <div className="flex gap-2">
            {['all', 'vaulted', 'audited', 'raw'].map(s => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-2 rounded border font-mono text-xs uppercase tracking-wider transition-colors ${
                  filterStatus === s
                    ? 'bg-[#00ff00]/20 text-[#00ff00] border-[#00ff00]/50'
                    : 'text-[#00ff00]/40 border-[#00ff00]/20 hover:border-[#00ff00]/40'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Stats bar */}
        <div className="flex gap-4 mb-6 font-mono text-xs text-[#00ff00]/50">
          <span>{signatures.length} total</span>
          <span>{signatures.filter(s => s.harvest_status === 'vaulted').length} vaulted</span>
          <span>{filtered.length} showing</span>
        </div>

        {/* List */}
        {isLoading ? (
          <div className="text-[#00ff00]/40 font-mono text-sm text-center py-20">
            Loading vault...
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-[#00ff00]/30 font-mono text-sm text-center py-20">
            No signatures found.
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(sig => (
              <SignatureCard key={sig.id} sig={sig} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}