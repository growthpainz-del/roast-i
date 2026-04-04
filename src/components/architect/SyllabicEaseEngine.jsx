import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Gauge, Zap, ChevronDown, ChevronUp, AlertTriangle, CheckCircle, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// ─── Syllable counter ────────────────────────────────────────────────────────
function countSyllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  const m = w.match(/[aeiouy]+/g);
  let count = m ? m.length : 1;
  if (w.endsWith('e') && count > 1) count--;
  return Math.max(1, count);
}

// ─── Friction heuristics ─────────────────────────────────────────────────────
// High-friction consonant clusters that cause AI slurring or delivery collapse
const FRICTION_PATTERNS = [
  { pattern: /[szʃʒ]{2,}/i,       label: 'Sibilant cluster',    penalty: 2 },
  { pattern: /[tkdpb][tkdpb]/i,   label: 'Plosive stack',       penalty: 2 },
  { pattern: /str|spl|spr/i,       label: 'Consonant triple',    penalty: 1.5 },
  { pattern: /tion$/i,             label: '-tion ending',        penalty: 1 },
  { pattern: /ious$|eous$/i,       label: 'Vowel pile ending',   penalty: 1.5 },
  { pattern: /[aeiou]{3,}/i,       label: 'Vowel chain',         penalty: 2 },
  { pattern: /comfortable|particularly|specifically|unfortunately/i, label: 'Complex word', penalty: 3 },
];

function getWordFriction(word) {
  let penalty = 0;
  const reasons = [];
  FRICTION_PATTERNS.forEach(({ pattern, label, penalty: p }) => {
    if (pattern.test(word)) {
      penalty += p;
      reasons.push(label);
    }
  });
  // syllable density penalty for very long words
  const syls = countSyllables(word);
  if (syls >= 5) { penalty += 2; reasons.push('5+ syllables'); }
  else if (syls === 4) { penalty += 0.5; reasons.push('4 syllables'); }
  return { penalty, reasons, syllables: syls };
}

// ─── Ease score 0-100 ────────────────────────────────────────────────────────
function scoreEase(totalPenalty, wordCount) {
  if (!wordCount) return 100;
  const normalized = totalPenalty / wordCount; // penalty per word
  return Math.max(0, Math.round(100 - normalized * 18));
}

function easeLabel(score) {
  if (score >= 85) return { label: 'CLEAN LOCK',  color: 'text-[#00ff00]',   bar: '#00ff00',  bg: 'bg-[#00ff00]/10  border-[#00ff00]/30' };
  if (score >= 65) return { label: 'ACCEPTABLE',  color: 'text-yellow-300',   bar: '#facc15',  bg: 'bg-yellow-900/15 border-yellow-500/30' };
  if (score >= 45) return { label: 'HIGH FRICTION',color: 'text-orange-400',  bar: '#f97316',  bg: 'bg-orange-900/15 border-orange-500/30' };
  return              { label: 'CRITICAL',        color: 'text-red-400',      bar: '#ef4444',  bg: 'bg-red-900/15    border-red-500/30' };
}

// ─── Match word against library ───────────────────────────────────────────────
function findLibraryMatch(word, library) {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  return library.find(entry => {
    const inputClean = (entry.input_word || '').toLowerCase().replace(/[^a-z]/g, '');
    return inputClean === clean;
  });
}

// ─── Analyze a single line ────────────────────────────────────────────────────
function analyzeLine(line, library) {
  const words = line.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;

  let totalPenalty = 0;
  const flaggedWords = [];
  const libMatches = [];

  words.forEach(raw => {
    const word = raw.replace(/[^a-zA-Z'-]/g, '');
    if (!word) return;
    const { penalty, reasons, syllables } = getWordFriction(word);
    if (penalty > 0) {
      flaggedWords.push({ word, penalty, reasons, syllables });
      totalPenalty += penalty;
    }
    const match = findLibraryMatch(word, library);
    if (match) libMatches.push({ word, override: match.phonetic_override, sonic_effect: match.sonic_effect, score: match.score });
  });

  const ease = scoreEase(totalPenalty, words.length);
  return { line, words, ease, flaggedWords, libMatches, totalPenalty };
}

// ─── WordChip ─────────────────────────────────────────────────────────────────
function WordChip({ word, penalty, reasons }) {
  const [hovered, setHovered] = useState(false);
  const color = penalty >= 3 ? 'text-red-400 border-red-500/40 bg-red-900/20'
    : penalty >= 1.5 ? 'text-orange-400 border-orange-500/40 bg-orange-900/20'
    : 'text-yellow-300 border-yellow-400/40 bg-yellow-900/20';

  return (
    <div className="relative inline-block">
      <span
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={`font-mono text-[10px] px-1.5 py-0.5 rounded border cursor-default ${color}`}
      >
        {word}
      </span>
      {hovered && (
        <div className="absolute bottom-full left-0 mb-1 z-10 bg-black border border-white/20 rounded px-2 py-1.5 min-w-max shadow-xl">
          <p className="font-mono text-[8px] text-white/60 font-bold mb-0.5">FRICTION: {penalty.toFixed(1)}</p>
          {reasons.map(r => (
            <p key={r} className="font-mono text-[8px] text-white/40">{r}</p>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── LineRow ──────────────────────────────────────────────────────────────────
function LineRow({ analysis, lineNum }) {
  const [expanded, setExpanded] = useState(false);
  const { ease, flaggedWords, libMatches, line } = analysis;
  const meta = easeLabel(ease);

  return (
    <div className={`rounded border ${meta.bg} overflow-hidden`}>
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center gap-3 px-3 py-2 text-left"
      >
        {/* Ease score pill */}
        <span className={`font-mono text-[10px] font-bold w-8 shrink-0 ${meta.color}`}>{ease}</span>

        {/* Mini bar */}
        <div className="w-12 h-1.5 rounded-full bg-white/10 shrink-0 overflow-hidden">
          <div className="h-full rounded-full" style={{ width: `${ease}%`, background: meta.bar }} />
        </div>

        {/* Label */}
        <span className={`font-mono text-[9px] font-bold tracking-wider shrink-0 ${meta.color}`}>{meta.label}</span>

        {/* Line preview */}
        <span className="font-mono text-[10px] text-white/40 truncate flex-1">{line.slice(0, 55)}{line.length > 55 ? '…' : ''}</span>

        <div className="flex items-center gap-2 shrink-0">
          {libMatches.length > 0 && (
            <span className="font-mono text-[8px] text-cyan-400/70 border border-cyan-500/20 px-1.5 py-0.5 rounded">
              {libMatches.length} lib
            </span>
          )}
          {expanded ? <ChevronUp className="w-3 h-3 text-white/20" /> : <ChevronDown className="w-3 h-3 text-white/20" />}
        </div>
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-1 space-y-3 border-t border-white/5">
          {/* Flagged words */}
          {flaggedWords.length > 0 && (
            <div>
              <p className="font-mono text-[8px] text-white/25 tracking-widest uppercase mb-1.5">High-Friction Words</p>
              <div className="flex flex-wrap gap-1.5">
                {flaggedWords.map((fw, i) => (
                  <WordChip key={i} {...fw} />
                ))}
              </div>
            </div>
          )}

          {/* Library matches */}
          {libMatches.length > 0 && (
            <div>
              <p className="font-mono text-[8px] text-white/25 tracking-widest uppercase mb-1.5">Phonetic Library Overrides Available</p>
              <div className="space-y-1">
                {libMatches.map((m, i) => (
                  <div key={i} className="flex items-center gap-2 px-2 py-1 rounded bg-cyan-900/10 border border-cyan-500/15">
                    <span className="font-mono text-[10px] text-red-400/80 line-through">{m.word}</span>
                    <span className="text-white/20 text-xs">→</span>
                    <span className="font-mono text-[10px] text-[#ccff00] font-bold">{m.override}</span>
                    {m.sonic_effect && (
                      <span className="font-mono text-[8px] text-white/30 ml-auto hidden sm:block truncate max-w-[160px]">{m.sonic_effect}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {flaggedWords.length === 0 && libMatches.length === 0 && (
            <p className="font-mono text-[9px] text-[#00ff00]/40">No friction sources. Line is grid-ready.</p>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function SyllabicEaseEngine({ lyrics }) {
  const [open, setOpen] = useState(false);

  const { data: library = [], isLoading, refetch } = useQuery({
    queryKey: ['master-phonetic-library'],
    queryFn: () => base44.entities.MasterPhoneticLibrary.list(),
    enabled: open,
  });

  const analyses = useMemo(() => {
    if (!lyrics?.trim()) return [];
    return lyrics
      .split('\n')
      .map(line => analyzeLine(line, library))
      .filter(Boolean);
  }, [lyrics, library]);

  const overallEase = analyses.length
    ? Math.round(analyses.reduce((s, a) => s + a.ease, 0) / analyses.length)
    : null;

  const criticalCount = analyses.filter(a => a.ease < 45).length;
  const libHitCount = analyses.reduce((s, a) => s + a.libMatches.length, 0);
  const overallMeta = overallEase !== null ? easeLabel(overallEase) : null;

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 border-b border-[#00ff00]/10"
      >
        <div className="flex items-center gap-2">
          <Gauge className="w-4 h-4 text-[#00ff00]/60" />
          <span className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">SYLLABIC EASE ENGINE</span>
          <span className="font-mono text-[9px] text-[#00ff00]/30">— Friction scan + Library match</span>
        </div>
        <div className="flex items-center gap-3">
          {overallEase !== null && (
            <span className={`font-mono text-[10px] font-bold ${overallMeta.color}`}>
              {overallEase} / 100
            </span>
          )}
          {criticalCount > 0 && (
            <span className="font-mono text-[9px] text-red-400 border border-red-500/30 px-1.5 py-0.5 rounded">
              {criticalCount} critical
            </span>
          )}
          <span className="font-mono text-[9px] text-[#00ff00]/40">{open ? '▲' : '▼'}</span>
        </div>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 py-4 space-y-4">
              {/* Overall score dashboard */}
              {overallEase !== null && (
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { label: 'Ease Score', value: `${overallEase}/100`, hot: overallEase < 65 },
                    { label: 'Status', value: overallMeta.label, hot: overallEase < 65 },
                    { label: 'Critical Lines', value: criticalCount, hot: criticalCount > 0 },
                    { label: 'Library Hits', value: libHitCount, hot: false },
                  ].map(s => (
                    <div key={s.label} className="bg-black/40 border border-white/5 rounded px-2 py-2 text-center">
                      <p className={`font-mono text-sm font-bold ${s.hot ? 'text-red-400' : 'text-[#00ff00]/80'}`}>{s.value}</p>
                      <p className="font-mono text-[8px] text-white/25 tracking-widest uppercase mt-0.5">{s.label}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Ease gradient bar */}
              {analyses.length > 0 && (
                <div className="space-y-1">
                  <div className="flex gap-px rounded overflow-hidden" style={{ height: 10 }}>
                    {analyses.map((a, i) => (
                      <div
                        key={i}
                        className="flex-1"
                        style={{ background: easeLabel(a.ease).bar, opacity: 0.75 }}
                        title={`L${i + 1}: Ease ${a.ease}`}
                      />
                    ))}
                  </div>
                  <div className="flex justify-between">
                    <span className="font-mono text-[7px] text-white/15">L1</span>
                    <span className="font-mono text-[7px] text-white/15">L{analyses.length}</span>
                  </div>
                </div>
              )}

              {/* Library loading */}
              {isLoading && (
                <div className="flex items-center gap-2 py-2">
                  <RefreshCw className="w-3 h-3 text-cyan-400 animate-spin" />
                  <span className="font-mono text-[9px] text-cyan-400/60">Loading Master Phonetic Library…</span>
                </div>
              )}

              {/* Library info */}
              {!isLoading && library.length > 0 && (
                <div className="flex items-center gap-2 px-2 py-1.5 rounded border border-cyan-500/20 bg-cyan-900/10">
                  <Zap className="w-3 h-3 text-cyan-400/60 shrink-0" />
                  <span className="font-mono text-[9px] text-cyan-300/60">
                    {library.length} entries loaded from Master Phonetic Library — cross-project overrides active
                  </span>
                  <button onClick={() => refetch()} className="ml-auto text-cyan-400/40 hover:text-cyan-300 transition-colors">
                    <RefreshCw className="w-3 h-3" />
                  </button>
                </div>
              )}

              {/* Line-by-line */}
              {analyses.length > 0 ? (
                <div className="space-y-1.5 max-h-[480px] overflow-y-auto pr-1">
                  {analyses.map((a, i) => (
                    <LineRow key={i} analysis={a} lineNum={i + 1} />
                  ))}
                </div>
              ) : (
                <p className="font-mono text-[9px] text-white/20 text-center py-4">
                  Add lyrics to the Lyrics Vault above to run the Syllabic Ease scan
                </p>
              )}

              {/* Legend */}
              <div className="flex flex-wrap gap-3 pt-2 border-t border-white/5">
                {[
                  { bar: '#00ff00', label: '85–100 Clean Lock' },
                  { bar: '#facc15', label: '65–84 Acceptable' },
                  { bar: '#f97316', label: '45–64 High Friction' },
                  { bar: '#ef4444', label: '0–44 Critical' },
                ].map(({ bar, label }) => (
                  <div key={label} className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-sm" style={{ background: bar }} />
                    <span className="font-mono text-[9px] text-white/30">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}