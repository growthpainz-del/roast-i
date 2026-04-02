import React, { useState, useMemo } from 'react';
import { DNA_REGISTRY } from '@/components/architect/dnaRegistryData';
import { Copy, Check, Download, Search } from 'lucide-react';

// Backend master library (PHONO-SCBT-187)
const BACKEND_MASTER = [
  { input_word: 'little',     phonetic_override: 'lih-tel',       sonic_effect: "Glottal stop — snare pops through on the 2",             persona_alignment: 'The Frenzied Architect', rev_history: '2026-03-26' },
  { input_word: 'ADHD',       phonetic_override: 'Eighty H Deeee',sonic_effect: 'High-velocity technical cadence; prevents acronym slurring', persona_alignment: 'The Frenzied Architect', rev_history: '2026-03-26' },
  { input_word: 'label',      phonetic_override: 'lay-bull',       sonic_effect: 'Sibilant decay — sarcastic commander persona',           persona_alignment: 'The Frenzied Architect', rev_history: '2026-03-26' },
  { input_word: 'the',        phonetic_override: 'thah',           sonic_effect: "Vowel softening — Cruising Night Trap flow",             persona_alignment: 'Growth pAInz Core',      rev_history: '2026-03-26' },
  { input_word: 'Ritalin',    phonetic_override: 'rih-tah-lynne',  sonic_effect: "Guillotine rhythmic breaks — surgical syllabic audit",   persona_alignment: 'The Frenzied Architect', rev_history: '2026-03-26' },
  { input_word: 'send me to', phonetic_override: 'sen-mee-too',    sonic_effect: 'Syllable connection — raggamuffin melodic pocket',       persona_alignment: 'Growth pAInz Core',      rev_history: '2026-03-26' },
];

function buildMasterEntries() {
  const seen = new Set();
  const entries = [];

  // 1. Backend master first
  BACKEND_MASTER.forEach(e => {
    const key = `${e.input_word.toLowerCase()}→${e.phonetic_override}`;
    if (!seen.has(key)) {
      seen.add(key);
      entries.push({ ...e, source: 'PHONO-SCBT-187', source_type: 'master' });
    }
  });

  // 2. Every DNA registry vowel_spells
  DNA_REGISTRY.forEach(dna => {
    const spells = dna.patch?.phonetic?.vowel_spells || {};
    const locks = dna.patch?.phonetic?.staccato_locks || [];

    Object.entries(spells).forEach(([word, override]) => {
      const key = `${word.toLowerCase()}→${override}`;
      if (!seen.has(key)) {
        seen.add(key);
        entries.push({
          input_word: word,
          phonetic_override: override,
          sonic_effect: '—',
          persona_alignment: dna.name,
          rev_history: dna.id,
          source: dna.name,
          source_type: 'dna',
        });
      }
    });

    locks.forEach(lock => {
      const key = `lock→${lock}`;
      if (!seen.has(key)) {
        seen.add(key);
        entries.push({
          input_word: '(staccato lock)',
          phonetic_override: lock,
          sonic_effect: 'Staccato grid lock',
          persona_alignment: dna.name,
          rev_history: dna.id,
          source: dna.name,
          source_type: 'lock',
        });
      }
    });
  });

  return entries;
}

const TYPE_COLORS = {
  master: 'text-[#00ff00] border-[#00ff00]/40 bg-[#00ff00]/10',
  dna:    'text-purple-300 border-purple-500/30 bg-purple-900/10',
  lock:   'text-yellow-300 border-yellow-400/30 bg-yellow-900/10',
};

export default function MasterPhoneticViewer() {
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [copied, setCopied] = useState(false);

  const allEntries = useMemo(() => buildMasterEntries(), []);

  const filtered = useMemo(() => {
    return allEntries.filter(e => {
      const matchType = filterType === 'all' || e.source_type === filterType;
      const q = search.toLowerCase();
      const matchSearch = !q ||
        e.input_word.toLowerCase().includes(q) ||
        e.phonetic_override.toLowerCase().includes(q) ||
        e.source.toLowerCase().includes(q);
      return matchType && matchSearch;
    });
  }, [allEntries, search, filterType]);

  const handleCopyAll = () => {
    const text = filtered.map(e =>
      `${e.input_word} → ${e.phonetic_override} | ${e.source} | ${e.sonic_effect}`
    ).join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const json = {
      generated_at: new Date().toISOString(),
      proprietary_asset_id: 'PHONO-MASTER-ALL',
      project_owner: 'Growth pAInz',
      total_entries: filtered.length,
      entries: filtered,
    };
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `GrowthPAInz_MasterPhonetics_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  const counts = {
    all:    allEntries.length,
    master: allEntries.filter(e => e.source_type === 'master').length,
    dna:    allEntries.filter(e => e.source_type === 'dna').length,
    lock:   allEntries.filter(e => e.source_type === 'lock').length,
  };

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="px-4 py-4 border-b border-[#00ff00]/20 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">
              ⚡ MASTER PHONETIC DOCUMENT
            </h2>
            <p className="font-mono text-[9px] text-[#00ff00]/30 mt-0.5 tracking-widest">
              PHONO-MASTER-ALL · Growth pAInz Proprietary · {allEntries.length} total entries
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={handleCopyAll}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-[#00ff00]/30 text-[#00ff00]/60 hover:text-[#00ff00] font-mono text-xs rounded transition-all hover:border-[#00ff00]/60">
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'COPIED' : 'COPY ALL'}
            </button>
            <button onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-purple-500/40 text-purple-300/70 hover:text-purple-200 font-mono text-xs rounded transition-all hover:border-purple-400/60">
              <Download className="w-3.5 h-3.5" />
              EXPORT JSON
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search word, phonetic, or source…"
            className="w-full bg-black border border-white/10 rounded pl-8 pr-3 py-2 font-mono text-xs text-white/70 focus:outline-none focus:border-[#00ff00]/40 placeholder:text-white/20"
          />
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 flex-wrap">
          {[
            { key: 'all',    label: `ALL (${counts.all})` },
            { key: 'master', label: `MASTER CORE (${counts.master})` },
            { key: 'dna',    label: `DNA VOWEL SPELLS (${counts.dna})` },
            { key: 'lock',   label: `STACCATO LOCKS (${counts.lock})` },
          ].map(f => (
            <button key={f.key} onClick={() => setFilterType(f.key)}
              className={`font-mono text-[10px] px-3 py-1 rounded border transition-all ${
                filterType === f.key
                  ? 'border-[#00ff00]/60 text-[#00ff00] bg-[#00ff00]/10'
                  : 'border-white/10 text-white/30 hover:border-white/30'
              }`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Column headers */}
      <div className="grid grid-cols-[120px_140px_60px_1fr_120px] gap-2 px-4 py-2 bg-black/40 border-b border-white/5">
        {['INPUT WORD', 'PHONETIC OVERRIDE', 'TYPE', 'SONIC EFFECT / NOTE', 'SOURCE'].map(h => (
          <span key={h} className="font-mono text-[8px] text-white/20 tracking-widest uppercase">{h}</span>
        ))}
      </div>

      {/* Rows */}
      <div className="divide-y divide-white/5 max-h-[600px] overflow-y-auto">
        {filtered.length === 0 && (
          <div className="px-4 py-8 text-center font-mono text-white/20 text-xs">NO ENTRIES MATCH</div>
        )}
        {filtered.map((e, i) => (
          <div key={i}
            className="grid grid-cols-[120px_140px_60px_1fr_120px] gap-2 px-4 py-2.5 items-start hover:bg-white/5 transition-all">
            <span className="font-mono text-[10px] text-red-400/80 break-words">{e.input_word}</span>
            <span className="font-mono text-[10px] text-[#00ff00]/90 font-bold break-words">{e.phonetic_override}</span>
            <span className={`font-mono text-[8px] px-1.5 py-0.5 rounded border self-start ${TYPE_COLORS[e.source_type]}`}>
              {e.source_type === 'master' ? 'CORE' : e.source_type === 'dna' ? 'DNA' : 'LOCK'}
            </span>
            <span className="font-mono text-[9px] text-white/40 leading-relaxed">{e.sonic_effect}</span>
            <span className="font-mono text-[9px] text-purple-300/50 break-words leading-relaxed">{e.source}</span>
          </div>
        ))}
      </div>

      {/* Footer stats */}
      <div className="px-4 py-2 border-t border-white/5 bg-black/40 flex items-center gap-4">
        <span className="font-mono text-[9px] text-white/20">Showing {filtered.length} of {allEntries.length} entries</span>
        <span className="font-mono text-[9px] text-white/20">·</span>
        <span className="font-mono text-[9px] text-white/20">PHONO-SCBT-187 + {DNA_REGISTRY.length} DNA architectures</span>
      </div>
    </div>
  );
}