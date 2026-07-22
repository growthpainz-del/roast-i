import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { DNA_REGISTRY } from '@/components/architect/dnaRegistryData';
import { Copy, Check, Download, Search, RefreshCw } from 'lucide-react';

// Backend master library (PHONO-SCBT-187)
const BACKEND_MASTER = [
  { input_word: 'little',     phonetic_override: 'lih-tel',        sonic_effect: "Glottal stop — snare pops through on the 2",              persona_alignment: 'The Frenzied Architect', rev_history: '2026-03-26' },
  { input_word: 'ADHD',       phonetic_override: 'Eighty H Deeee', sonic_effect: 'High-velocity technical cadence; prevents acronym slurring', persona_alignment: 'The Frenzied Architect', rev_history: '2026-03-26' },
  { input_word: 'label',      phonetic_override: 'lay-bull',        sonic_effect: 'Sibilant decay — sarcastic commander persona',            persona_alignment: 'The Frenzied Architect', rev_history: '2026-03-26' },
  { input_word: 'the',        phonetic_override: 'thah',            sonic_effect: "Vowel softening — Cruising Night Trap flow",              persona_alignment: 'Growth pAInz Core',      rev_history: '2026-03-26' },
  { input_word: 'Ritalin',    phonetic_override: 'rih-tah-lynne',   sonic_effect: "Guillotine rhythmic breaks — surgical syllabic audit",    persona_alignment: 'The Frenzied Architect', rev_history: '2026-03-26' },
  { input_word: 'send me to', phonetic_override: 'sen-mee-too',     sonic_effect: 'Syllable connection — raggamuffin melodic pocket',        persona_alignment: 'Growth pAInz Core',      rev_history: '2026-03-26' },
];

// Psychoacoustic use-case classifications
const USE_CASES = [
  {
    id: 'vocal_chop',
    label: 'Vocal Chop / Sample Trigger',
    short: 'CHOP',
    color: 'text-cyan-300 border-cyan-400/40 bg-cyan-900/10',
    dot: '#22d3ee',
    description: 'Staccato grid locks — percussive hits, glitch triggers, beat slicing.',
    psycho: 'Tight temporal precision = percussive, machine-like. Brain locks onto sharp onsets as hits.',
    match: (e) => e.source_type === 'lock',
  },
  {
    id: 'core_flow',
    label: 'General Delivery / Core Flow',
    short: 'FLOW',
    color: 'text-green-300 border-green-400/40 bg-green-900/10',
    dot: '#4ade80',
    description: 'Pronunciation overrides for consistent main vocals, hooks, ad-libs.',
    psycho: 'Neutral-to-mild shaping — reduces listener fatigue, maintains clarity and persona flavor.',
    match: (e) => e.source_type === 'dna' && !e.sonic_effect?.toLowerCase().includes('guillotine') && !e.sonic_effect?.toLowerCase().includes('glottal') && !e.sonic_effect?.toLowerCase().includes('sibilant'),
  },
  {
    id: 'rhythmic_punch',
    label: 'Rhythmic Punch / Percussive Attack',
    short: 'PUNCH',
    color: 'text-orange-300 border-orange-400/40 bg-orange-900/10',
    dot: '#fb923c',
    description: 'Glottal stops and sharp transients for energy spikes or snare-like triggers.',
    psycho: 'Glottal stops boost urgency — ear perceives them as percussive events (temporal masking + excitement).',
    match: (e) => e.sonic_effect?.toLowerCase().includes('glottal') || e.phonetic_override?.includes("'") && e.source_type !== 'lock',
  },
  {
    id: 'rap_technical',
    label: 'Rap / Technical Delivery',
    short: 'TECH',
    color: 'text-yellow-300 border-yellow-400/40 bg-yellow-900/10',
    dot: '#facc15',
    description: 'High-speed or complex lines — acronyms, dense bars, formant control.',
    psycho: 'High-velocity cadence keeps syllables distinct in fast flows — prevents mud, spikes perceived energy.',
    match: (e) => e.sonic_effect?.toLowerCase().includes('technical') || e.sonic_effect?.toLowerCase().includes('velocity') || e.sonic_effect?.toLowerCase().includes('acronym'),
  },
  {
    id: 'attitude',
    label: 'Attitude / Sarcasm Layer',
    short: 'SASS',
    color: 'text-red-300 border-red-400/40 bg-red-900/10',
    dot: '#f87171',
    description: 'Edge and character — roasts, commanding presence, sarcastic delivery.',
    psycho: 'Sibilant decay creates a harsh HF tail — draws attention, builds tension/release.',
    match: (e) => e.sonic_effect?.toLowerCase().includes('sibilant') || e.sonic_effect?.toLowerCase().includes('sarcastic') || e.sonic_effect?.toLowerCase().includes('commander'),
  },
  {
    id: 'groove',
    label: 'Flow / Groove Pocket',
    short: 'GROOVE',
    color: 'text-purple-300 border-purple-400/40 bg-purple-900/10',
    dot: '#c084fc',
    description: 'Smoothing transitions for melodic or cruising sections.',
    psycho: 'Vowel softening promotes smooth prosody and forward momentum — enhances perceived groove.',
    match: (e) => e.sonic_effect?.toLowerCase().includes('vowel') || e.sonic_effect?.toLowerCase().includes('cruise') || e.sonic_effect?.toLowerCase().includes('float'),
  },
  {
    id: 'chop_edit',
    label: 'Chop / Edit Point',
    short: 'CUT',
    color: 'text-pink-300 border-pink-400/40 bg-pink-900/10',
    dot: '#f472b6',
    description: 'Surgical cuts and rhythmic breaks — guillotine-style resets.',
    psycho: 'Guillotine breaks create surprise and reset attention via expectation violation.',
    match: (e) => e.sonic_effect?.toLowerCase().includes('guillotine') || e.sonic_effect?.toLowerCase().includes('surgical') || e.sonic_effect?.toLowerCase().includes('cut'),
  },
  {
    id: 'melodic',
    label: 'Melodic Phrasing',
    short: 'MELODY',
    color: 'text-blue-300 border-blue-400/40 bg-blue-900/10',
    dot: '#60a5fa',
    description: 'Syllable linking for singable or pocketed hooks.',
    psycho: 'Connections improve pitch tracking and emotional flow.',
    match: (e) => e.sonic_effect?.toLowerCase().includes('melodic') || e.sonic_effect?.toLowerCase().includes('connect') || e.sonic_effect?.toLowerCase().includes('raggamuffin'),
  },
];

function classifyEntry(e) {
  // Priority order — first match wins
  for (const uc of USE_CASES) {
    if (uc.match(e)) return uc.id;
  }
  return 'core_flow'; // default fallback
}

function buildMasterEntries() {
  const seen = new Set();
  const entries = [];

  BACKEND_MASTER.forEach(e => {
    const key = `${e.input_word.toLowerCase()}→${e.phonetic_override}`;
    if (!seen.has(key)) {
      seen.add(key);
      entries.push({ ...e, source: 'PHONO-SCBT-187', source_type: 'master' });
    }
  });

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

  // Attach use-case classification
  return entries.map(e => ({ ...e, use_case: classifyEntry(e) }));
}

const SOURCE_TYPE_COLORS = {
  master: 'text-[#00ff00] border-[#00ff00]/40 bg-[#00ff00]/10',
  dna:    'text-purple-300 border-purple-500/30 bg-purple-900/10',
  lock:   'text-yellow-300 border-yellow-400/30 bg-yellow-900/10',
};

export default function MasterPhoneticViewer() {
  const [search, setSearch] = useState('');
  const [filterUseCase, setFilterUseCase] = useState('all');
  const [copied, setCopied] = useState(false);
  const [showPsycho, setShowPsycho] = useState(false);

  // Live DB entries
  const { data: dbEntries = [], refetch, isFetching } = useQuery({
    queryKey: ['master-phonetic-library'],
    queryFn: () => base44.entities.MasterPhoneticLibrary.list('-created_date', 500),
  });

  const allEntries = useMemo(() => {
    const base = buildMasterEntries();
    const seen = new Set(base.map(e => e.phonetic_override?.toLowerCase().trim()));
    // Merge in any DB entries not already in the static set
    dbEntries.forEach(e => {
      const key = e.phonetic_override?.toLowerCase().trim();
      if (key && !seen.has(key)) {
        seen.add(key);
        base.push({
          input_word: e.input_word || '(custom)',
          phonetic_override: e.phonetic_override,
          sonic_effect: e.sonic_effect || '—',
          persona_alignment: e.source_name || 'User Input',
          rev_history: e.created_date?.split('T')[0] || '—',
          source: e.project_name || e.source_name || 'Live Input',
          source_type: e.source_type === 'staccato_lock' ? 'lock' : e.source_type === 'vowel_spell' ? 'dna' : 'master',
          use_case: e.use_case || classifyEntry({ source_type: e.source_type === 'staccato_lock' ? 'lock' : 'dna', sonic_effect: e.sonic_effect || '' }),
          isLive: true,
        });
      }
    });
    return base;
  }, [dbEntries]);

  const filtered = useMemo(() => {
    return allEntries.filter(e => {
      const matchUC = filterUseCase === 'all' || e.use_case === filterUseCase;
      const q = search.toLowerCase();
      const matchSearch = !q ||
        e.input_word.toLowerCase().includes(q) ||
        e.phonetic_override.toLowerCase().includes(q) ||
        e.source.toLowerCase().includes(q) ||
        e.use_case.toLowerCase().includes(q);
      return matchUC && matchSearch;
    });
  }, [allEntries, search, filterUseCase]);

  const ucCounts = useMemo(() => {
    const counts = { all: allEntries.length };
    USE_CASES.forEach(uc => {
      counts[uc.id] = allEntries.filter(e => e.use_case === uc.id).length;
    });
    return counts;
  }, [allEntries]);

  const activeUC = USE_CASES.find(u => u.id === filterUseCase);

  const handleCopyAll = () => {
    const text = filtered.map(e =>
      `${e.input_word} → ${e.phonetic_override} | [${e.use_case}] | ${e.source} | ${e.sonic_effect}`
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
      classification_schema: 'Psychoacoustic Use-Case v1 (8 categories)',
      total_entries: filtered.length,
      entries: filtered,
    };
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `GrowthPAInz_MasterPhonetics_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  const [exportingLive, setExportingLive] = useState(false);
  const handleExportLiveDB = async () => {
    setExportingLive(true);
    try {
      const liveEntries = await base44.entities.MasterPhoneticLibrary.list('-created_date', 1000);
      const json = {
        generated_at: new Date().toISOString(),
        source: 'LIVE_DB_EXPORT',
        proprietary_asset_id: 'PHONO-SCBT-187',
        project_owner: 'Growth pAInz',
        total_entries: liveEntries.length,
        placeholders: liveEntries.filter(e => (e.input_word || '').toLowerCase() === '(staccato lock)').length,
        entries: liveEntries,
      };
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `MPL_LiveDB_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      a.click();
    } finally {
      setExportingLive(false);
    }
  };

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="px-4 py-4 border-b border-[#00ff00]/20 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">
              ⚡ MASTER PHONETIC DOCUMENT
            </h2>
            <p className="font-mono text-[9px] text-[#00ff00]/30 mt-0.5 tracking-widest">
              PHONO-MASTER-ALL · Growth pAInz Proprietary · {allEntries.length} total entries · 8 psychoacoustic categories
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => refetch()}
              className={`flex items-center gap-1.5 px-3 py-1.5 border border-white/10 text-white/30 hover:text-white/60 font-mono text-xs rounded transition-all ${isFetching ? 'opacity-50' : ''}`}>
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              SYNC
            </button>
            <button onClick={handleCopyAll}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-[#00ff00]/30 text-[#00ff00]/60 hover:text-[#00ff00] font-mono text-xs rounded transition-all hover:border-[#00ff00]/60">
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'COPIED' : 'COPY'}
            </button>
            <button onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-purple-500/40 text-purple-300/70 hover:text-purple-200 font-mono text-xs rounded transition-all hover:border-purple-400/60">
              <Download className="w-3.5 h-3.5" />
              EXPORT JSON
            </button>
            <button onClick={handleExportLiveDB} disabled={exportingLive}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-[#00ff00]/40 text-[#00ff00]/70 hover:text-[#00ff00] font-mono text-xs rounded transition-all hover:border-[#00ff00]/60 disabled:opacity-50">
              <Download className="w-3.5 h-3.5" />
              {exportingLive ? 'EXPORTING…' : 'EXPORT LIVE DB'}
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search word, phonetic, source, or category…"
            className="w-full bg-black border border-white/10 rounded pl-8 pr-3 py-2 font-mono text-xs text-white/70 focus:outline-none focus:border-[#00ff00]/40 placeholder:text-white/20"
          />
        </div>

        {/* Use-case filter tabs */}
        <div className="flex gap-1.5 flex-wrap">
          <button onClick={() => setFilterUseCase('all')}
            className={`font-mono text-[9px] px-2.5 py-1 rounded border transition-all ${
              filterUseCase === 'all'
                ? 'border-[#00ff00]/60 text-[#00ff00] bg-[#00ff00]/10'
                : 'border-white/10 text-white/30 hover:border-white/30'
            }`}>
            ALL ({ucCounts.all})
          </button>
          {USE_CASES.map(uc => (
            <button key={uc.id} onClick={() => setFilterUseCase(uc.id)}
              className={`font-mono text-[9px] px-2.5 py-1 rounded border transition-all flex items-center gap-1.5 ${
                filterUseCase === uc.id
                  ? uc.color
                  : 'border-white/10 text-white/30 hover:border-white/30'
              }`}>
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: uc.dot }} />
              {uc.short} ({ucCounts[uc.id] || 0})
            </button>
          ))}
        </div>

        {/* Active category info strip */}
        {activeUC && (
          <div
            className="rounded border px-3 py-2 cursor-pointer space-y-1"
            style={{ borderColor: activeUC.dot + '40', background: activeUC.dot + '08' }}
            onClick={() => setShowPsycho(v => !v)}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold" style={{ color: activeUC.dot }}>
                {activeUC.label}
              </span>
              <span className="font-mono text-[8px] text-white/20">{showPsycho ? 'HIDE' : 'PSYCHO NOTE ▾'}</span>
            </div>
            <p className="font-mono text-[9px] text-white/40">{activeUC.description}</p>
            {showPsycho && (
              <p className="font-mono text-[9px] leading-relaxed" style={{ color: activeUC.dot + 'cc' }}>
                ⚡ {activeUC.psycho}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Column headers */}
      <div className="grid grid-cols-[110px_130px_55px_55px_1fr_110px] gap-2 px-4 py-2 bg-black/40 border-b border-white/5">
        {['INPUT', 'PHONETIC', 'TYPE', 'USE CASE', 'SONIC EFFECT', 'SOURCE'].map(h => (
          <span key={h} className="font-mono text-[8px] text-white/20 tracking-widest uppercase">{h}</span>
        ))}
      </div>

      {/* Rows */}
      <div className="divide-y divide-white/5 max-h-[600px] overflow-y-auto">
        {filtered.length === 0 && (
          <div className="px-4 py-8 text-center font-mono text-white/20 text-xs">NO ENTRIES MATCH</div>
        )}
        {filtered.map((e, i) => {
          const uc = USE_CASES.find(u => u.id === e.use_case);
          return (
            <div key={i}
              className="grid grid-cols-[110px_130px_55px_55px_1fr_110px] gap-2 px-4 py-2.5 items-start hover:bg-white/5 transition-all">
              <span className="font-mono text-[10px] text-red-400/80 break-words">{e.input_word}</span>
              <span className="font-mono text-[10px] text-[#00ff00]/90 font-bold break-words">{e.phonetic_override}</span>
              <span className={`font-mono text-[8px] px-1.5 py-0.5 rounded border self-start ${SOURCE_TYPE_COLORS[e.source_type]}`}>
                {e.source_type === 'master' ? 'CORE' : e.source_type === 'dna' ? 'DNA' : 'LOCK'}
              </span>
              {uc ? (
                <span className={`font-mono text-[8px] px-1.5 py-0.5 rounded border self-start ${uc.color}`}>
                  {uc.short}
                </span>
              ) : <span />}
              <span className="font-mono text-[9px] text-white/40 leading-relaxed">{e.sonic_effect}</span>
              <span className="font-mono text-[9px] text-purple-300/50 break-words leading-relaxed">
              {e.source}
              {e.isLive && <span className="ml-1 text-[#00ff00]/50 text-[8px]">● LIVE</span>}
            </span>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="px-4 py-2 border-t border-white/5 bg-black/40 flex items-center gap-4 flex-wrap">
        <span className="font-mono text-[9px] text-white/20">Showing {filtered.length} of {allEntries.length} entries</span>
        <span className="font-mono text-[9px] text-white/20">·</span>
        <span className="font-mono text-[9px] text-white/20">PHONO-SCBT-187 + {DNA_REGISTRY.length} DNA architectures</span>
        <span className="font-mono text-[9px] text-white/20">·</span>
        <span className="font-mono text-[9px] text-white/20">8 psychoacoustic categories</span>
      </div>
    </div>
  );
}