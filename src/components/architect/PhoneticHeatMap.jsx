import React, { useMemo, useState } from 'react';
import { Flame, Zap, ChevronDown, ChevronUp, AlertTriangle, CheckCircle, Wrench, Pencil } from 'lucide-react';

// ─── Constants ──────────────────────────────────────────────────────────────

const MAX_SPB = 3.2; // Machete Rule: syllables-per-beat ceiling

// Mood → ideal density range [min, max] syllables/beat
const MOOD_DENSITY = {
  'trap':      [1.2, 2.4],
  'dark':      [1.0, 2.2],
  'boom bap':  [2.0, 3.0],
  'ragamuffin':[2.4, 3.2],
  'island':    [1.8, 2.8],
  'drill':     [1.4, 2.6],
  'phonk':     [1.6, 2.8],
  'folk':      [1.6, 2.6],
  'rave':      [2.0, 3.0],
  'industrial':[1.2, 2.4],
  'default':   [1.4, 3.0],
};

// Sibilant chars that increase friction load
const SIBILANT_RE = /[szʃʒ]/gi;
// Glottal-friendly endings (consonants that allow hard stop)
const GLOTTAL_ENDINGS_RE = /[tkdpb]$/i;
// Vowel-heavy pattern
const VOWEL_RE = /[aeiou]/gi;

// ─── Syllable counter (approximate) ─────────────────────────────────────────
function countSyllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  const m = w.match(/[aeiouy]+/g);
  let count = m ? m.length : 1;
  if (w.endsWith('e') && count > 1) count--;
  return Math.max(1, count);
}

// ─── Clash type classifier ───────────────────────────────────────────────────
function classifyClash(spb, [minD, maxD], sibilantLoad, vowelLoad) {
  if (spb > MAX_SPB) return 'overload';           // too many syllables — machete
  if (spb > maxD)    return 'dense';              // above mood ceiling
  if (spb < minD)    return 'sparse';             // too thin for the mood
  if (sibilantLoad > 0.4) return 'sibilant';     // friction overload
  if (vowelLoad > 0.6 && spb > 2.0) return 'vowel_clash'; // vowel pile-up
  return 'ok';
}

// ─── Generate fix suggestion ─────────────────────────────────────────────────
function buildSuggestion(line, clash, spb, [minD, maxD]) {
  const words = line.trim().split(/\s+/);
  const lastWord = words[words.length - 1] || '';
  const endsGlottal = GLOTTAL_ENDINGS_RE.test(lastWord);

  switch (clash) {
    case 'overload':
      return {
        fix: 'MACHETE_CUT',
        label: `Density ${spb.toFixed(1)} spb — ${(spb - MAX_SPB).toFixed(1)} over Machete ceiling`,
        directive: `Apply elision: contract "${words.slice(0, 3).join(' ')}" → drop filler words. Target: ≤${MAX_SPB} spb.`,
        tag: '[MACHETE_RULE_ACTIVE]',
        color: 'red',
      };
    case 'dense':
      return {
        fix: 'GLOTTAL_STOP',
        label: `Density ${spb.toFixed(1)} spb — above ${maxD} spb mood ceiling`,
        directive: endsGlottal
          ? `"${lastWord}" already ends on hard stop — extend glottal: "${lastWord}[stop]" to reset air column.`
          : `Insert glottal stop: "${lastWord}" → "${lastWord.slice(0,-1)}[ʔ]${lastWord.slice(-1)}" — snare locks on the cut.`,
        tag: '[GLOTTAL_STOP_INSERT]',
        color: 'orange',
      };
    case 'sparse':
      return {
        fix: 'VOWEL_EXTEND',
        label: `Density ${spb.toFixed(1)} spb — below ${minD} spb mood floor`,
        directive: `Stretch vowels on stressed syllables: add "-ah", "-ee", or "-oh" elongation to fill the pocket. Or add a filler run: "yeah-yeah" / "hm-mm".`,
        tag: '[VOWEL_FILL_EXTEND]',
        color: 'blue',
      };
    case 'sibilant':
      return {
        fix: 'SIBILANT_REDUCE',
        label: `High sibilant friction load (>40% of phonemes)`,
        directive: `Replace hard S/Z sounds with softer equivalents: "s" → "ss" elision, or insert a micro-pause before sibilant cluster to let the air reset.`,
        tag: '[SIBILANT_FRICTION_REDUCE]',
        color: 'yellow',
      };
    case 'vowel_clash':
      return {
        fix: 'VOWEL_STAGGER',
        label: `Vowel pile-up at ${spb.toFixed(1)} spb — muddies the low-mid`,
        directive: `Stagger vowels: break open vowel chains with a consonant bridge or glottal micro-stop between adjacent vowel sounds.`,
        tag: '[VOWEL_STAGGER_INSERT]',
        color: 'purple',
      };
    default:
      return null;
  }
}

// ─── Per-line analysis ────────────────────────────────────────────────────────
function analyzeLine(line, bpmNum, moodRange, idx) {
  if (!line.trim()) return null;
  // Skip production/action/style tags — lines that are purely [bracketed directives]
  if (/^\s*\[.*\]\s*$/.test(line.trim())) return null;
  // Skip lines starting with ( and ending with ) — parenthetical stage directions
  if (/^\s*\(.*\)\s*$/.test(line.trim())) return null;
  const words = line.trim().split(/\s+/);
  const totalSyllables = words.reduce((s, w) => s + countSyllables(w), 0);
  // beats per line: assume 2 beats per line at quarter-note level
  const beatsPerLine = 2;
  const spb = totalSyllables / beatsPerLine;

  const allChars = line.replace(/\s/g, '');
  const sibilantLoad = (allChars.match(SIBILANT_RE) || []).length / Math.max(1, allChars.length);
  const vowelLoad = (allChars.match(VOWEL_RE) || []).length / Math.max(1, allChars.length);

  const clash = classifyClash(spb, moodRange, sibilantLoad, vowelLoad);
  const suggestion = buildSuggestion(line, clash, spb, moodRange);

  // Heat: 0-1 based on how bad the clash is
  let heat = 0;
  if (clash === 'overload')     heat = 1.0;
  else if (clash === 'dense')   heat = 0.75;
  else if (clash === 'sibilant')heat = 0.65;
  else if (clash === 'vowel_clash') heat = 0.55;
  else if (clash === 'sparse')  heat = 0.35;
  else heat = 0;

  return { idx, line, words, totalSyllables, spb, sibilantLoad, vowelLoad, clash, suggestion, heat };
}

// ─── Heat gradient colour ─────────────────────────────────────────────────────
function heatColor(heat) {
  if (heat >= 0.9) return { bg: 'bg-red-900/40',    border: 'border-red-500/50',    text: 'text-red-300',    bar: '#ef4444' };
  if (heat >= 0.7) return { bg: 'bg-orange-900/30', border: 'border-orange-500/40', text: 'text-orange-300', bar: '#f97316' };
  if (heat >= 0.5) return { bg: 'bg-yellow-900/25', border: 'border-yellow-500/35', text: 'text-yellow-300', bar: '#facc15' };
  if (heat >= 0.3) return { bg: 'bg-blue-900/20',   border: 'border-blue-500/30',   text: 'text-blue-300',   bar: '#3b82f6' };
  return             { bg: 'bg-[#00ff00]/5',         border: 'border-[#00ff00]/20',  text: 'text-[#00ff00]',  bar: '#00ff00' };
}

function fixColor(color) {
  const map = {
    red:    'text-red-400 border-red-500/40 bg-red-900/20',
    orange: 'text-orange-400 border-orange-500/40 bg-orange-900/20',
    yellow: 'text-yellow-300 border-yellow-400/40 bg-yellow-900/20',
    blue:   'text-blue-400 border-blue-500/40 bg-blue-900/20',
    purple: 'text-purple-400 border-purple-500/40 bg-purple-900/20',
  };
  return map[color] || 'text-white/50 border-white/10 bg-white/5';
}

// ─── MiniHeatBar ─────────────────────────────────────────────────────────────
function MiniHeatBar({ analyses }) {
  const max = 32;
  const filled = analyses.slice(0, max);
  return (
    <div className="flex gap-px" style={{ height: 8 }}>
      {filled.map((a, i) => (
        <div
          key={i}
          className="flex-1 rounded-sm"
          style={{ background: a ? heatColor(a.heat).bar : '#ffffff08', opacity: a?.heat > 0 ? 0.8 : 0.2 }}
          title={a ? `Line ${a.idx + 1}: ${a.spb.toFixed(1)} spb` : ''}
        />
      ))}
    </div>
  );
}

// ─── LineRow ─────────────────────────────────────────────────────────────────
function LineRow({ analysis, lineNum, onEditLine }) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const { heat, clash, suggestion, line, spb, sibilantLoad } = analysis;
  const c = heatColor(heat);

  // Inline lyric editing — independent of the suggestion expand state.
  // Seeds draft with the full untruncated line; explicit Save/Cancel only
  // (no blur- or Enter-commit — lyric edits can be multi-line / mid-thought).
  const startEdit = () => { setDraft(line); setEditing(true); };
  const saveEdit = () => { onEditLine?.(lineNum, draft); setEditing(false); };

  if (editing) return (
    <div className="rounded border border-cyan-500/40 bg-cyan-900/10 p-2 space-y-2">
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        autoFocus
        rows={3}
        className="w-full bg-black/60 border border-white/10 rounded px-2 py-1.5 font-mono text-[10px] text-white/80 focus:outline-none focus:border-cyan-500/50 resize-y"
      />
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="px-3 py-1 rounded border border-white/15 bg-white/5 font-mono text-[10px] text-white/60 hover:bg-white/10 transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={saveEdit}
          className="px-3 py-1 rounded border border-cyan-500/50 bg-cyan-900/30 font-mono text-[10px] font-bold text-cyan-300 hover:bg-cyan-900/50 transition-colors"
        >
          Save
        </button>
      </div>
    </div>
  );

  if (clash === 'ok') return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded border border-[#00ff00]/10 bg-[#00ff00]/5">
      <CheckCircle className="w-3 h-3 text-[#00ff00]/40 shrink-0" />
      <span className="font-mono text-[9px] text-white/30 w-6 shrink-0">L{lineNum}</span>
      <span className="font-mono text-[10px] text-white/50 truncate flex-1">{line.slice(0, 60)}</span>
      <span className="font-mono text-[9px] text-[#00ff00]/50 shrink-0">{spb.toFixed(1)} spb ✓</span>
      <button
        type="button"
        onClick={startEdit}
        className="shrink-0 text-white/30 hover:text-cyan-300 transition-colors"
        title="Edit line"
      >
        <Pencil className="w-3 h-3" />
      </button>
    </div>
  );

  return (
    <div className={`rounded border ${c.border} ${c.bg} overflow-hidden`}>
      <div className="flex items-stretch">
        <button
          onClick={() => setExpanded(v => !v)}
          className="flex-1 flex items-center gap-2 px-3 py-2 text-left"
        >
          <AlertTriangle className={`w-3 h-3 shrink-0 ${c.text}`} />
          <span className="font-mono text-[9px] text-white/40 w-6 shrink-0">L{lineNum}</span>
          {/* Mini density bar */}
          <div className="flex-1 flex items-center gap-2 min-w-0">
            <span className="font-mono text-[10px] text-white/60 truncate">{line.slice(0, 45)}{line.length > 45 ? '…' : ''}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className={`font-mono text-[9px] font-bold ${c.text}`}>{spb.toFixed(1)} spb</span>
            {sibilantLoad > 0.3 && <span className="font-mono text-[8px] text-yellow-400/60">Σ{Math.round(sibilantLoad*100)}%</span>}
            {expanded ? <ChevronUp className="w-3 h-3 text-white/20" /> : <ChevronDown className="w-3 h-3 text-white/20" />}
          </div>
        </button>
        <button
          type="button"
          onClick={startEdit}
          className="shrink-0 px-2 text-white/30 hover:text-cyan-300 transition-colors"
          title="Edit line"
        >
          <Pencil className="w-3 h-3" />
        </button>
      </div>

      {expanded && suggestion && (
        <div className="px-3 pb-3 space-y-2 border-t border-white/5 pt-2">
          {/* Clash badge */}
          <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border font-mono text-[9px] font-bold tracking-wider ${fixColor(suggestion.color)}`}>
            <Zap className="w-2.5 h-2.5" />
            {suggestion.fix} — {suggestion.label}
          </div>
          {/* Directive */}
          <p className="font-mono text-[9px] text-white/50 leading-relaxed">{suggestion.directive}</p>
          {/* Suno tag */}
          <div className="flex items-center gap-2">
            <span className="font-mono text-[8px] text-cyan-400/60 border border-cyan-500/20 bg-cyan-900/10 px-2 py-0.5 rounded">
              {suggestion.tag}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Apply all fixes to lyrics ────────────────────────────────────────────────
function applyAllFixes(lyrics, analyses) {
  const lines = lyrics.split('\n');
  // Build a map from original line text → patched line
  const patchMap = new Map();
  for (const a of analyses) {
    if (a.clash !== 'ok' && a.suggestion) {
      patchMap.set(a.line, `${a.line} ${a.suggestion.tag}`);
    }
  }
  return lines.map(line => patchMap.has(line) ? patchMap.get(line) : line).join('\n');
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function PhoneticHeatMap({ lyrics, bpm, mood, onApplyFixes }) {
  const [open, setOpen] = useState(false);
  const [applied, setApplied] = useState(false);

  // Inline lyric-edit sink — second entry point into the same lyrics state the
  // vault textarea and "Apply All Fixes" write to (onApplyFixes = update('lyrics')).
  // lineNum is the ORIGINAL 1-based line index (a.idx + 1), so edits land on the
  // right line even when blank/bracket/parenthetical lines are filtered from the
  // analyses array.
  const handleEditLine = (lineNum, newText) => {
    if (!lyrics) return;
    const lines = lyrics.split('\n');
    lines[lineNum - 1] = newText;
    onApplyFixes?.(lines.join('\n'));
  };

  const bpmNum = parseInt(bpm) || 120;

  const moodRange = useMemo(() => {
    if (!mood) return MOOD_DENSITY['default'];
    const lower = mood.toLowerCase();
    for (const [key, range] of Object.entries(MOOD_DENSITY)) {
      if (lower.includes(key)) return range;
    }
    return MOOD_DENSITY['default'];
  }, [mood]);

  const analyses = useMemo(() => {
    if (!lyrics?.trim()) return [];
    return lyrics
      .split('\n')
      .map((line, i) => analyzeLine(line, bpmNum, moodRange, i))
      .filter(Boolean);
  }, [lyrics, bpmNum, moodRange]);

  const clashCount = analyses.filter(a => a.clash !== 'ok').length;
  const avgHeat = analyses.length
    ? (analyses.reduce((s, a) => s + a.heat, 0) / analyses.length)
    : 0;

  const headerHeatColor =
    avgHeat >= 0.7 ? 'text-red-400' :
    avgHeat >= 0.4 ? 'text-orange-400' :
    avgHeat >= 0.2 ? 'text-yellow-400' :
    'text-[#00ff00]/70';

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 border-b border-[#00ff00]/10"
      >
        <div className="flex items-center gap-2">
          <Flame className={`w-4 h-4 ${headerHeatColor}`} />
          <span className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">PHONETIC HEAT MAP</span>
          <span className="font-mono text-[9px] text-[#00ff00]/30">— Density clash + auto-fix suggestions</span>
        </div>
        <div className="flex items-center gap-3">
          {analyses.length > 0 && (
            <>
              <span className={`font-mono text-[10px] font-bold ${headerHeatColor}`}>
                {clashCount} clash{clashCount !== 1 ? 'es' : ''}
              </span>
              <div className="w-20">
                <MiniHeatBar analyses={analyses} />
              </div>
            </>
          )}
          <span className="font-mono text-[9px] text-[#00ff00]/40">{open ? '▲' : '▼'}</span>
        </div>
      </button>

      {open && (
        <div className="px-4 py-4 space-y-4">
          {/* Stats bar */}
          {analyses.length > 0 && (
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: 'Lines', value: analyses.length },
                { label: 'Clashes', value: clashCount, hot: clashCount > 0 },
                { label: 'Avg Heat', value: `${Math.round(avgHeat * 100)}%`, hot: avgHeat > 0.5 },
                { label: 'Mood Range', value: `${moodRange[0]}–${moodRange[1]} spb` },
              ].map(s => (
                <div key={s.label} className="bg-black/40 border border-white/5 rounded px-2 py-2 text-center">
                  <p className={`font-mono text-sm font-bold ${s.hot ? 'text-red-400' : 'text-[#00ff00]/80'}`}>{s.value}</p>
                  <p className="font-mono text-[8px] text-white/25 tracking-widest uppercase mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
          )}

          {/* Full heat bar */}
          {analyses.length > 0 && (
            <div className="space-y-1">
              <p className="font-mono text-[8px] text-white/20 tracking-widest uppercase">LINE DENSITY MAP</p>
              <div className="flex gap-px rounded overflow-hidden" style={{ height: 14 }}>
                {analyses.map((a, i) => (
                  <div
                    key={i}
                    className="flex-1 transition-all"
                    style={{ background: a ? heatColor(a.heat).bar : '#ffffff08', opacity: 0.75 }}
                    title={`L${i+1}: ${a.spb.toFixed(1)} spb — ${a.clash}`}
                  />
                ))}
              </div>
              <div className="flex justify-between">
                <span className="font-mono text-[7px] text-white/15">L1</span>
                <span className="font-mono text-[7px] text-white/15">L{analyses.length}</span>
              </div>
            </div>
          )}

          {/* Apply All Fixes button */}
          {clashCount > 0 && onApplyFixes && (
            <button
              onClick={() => {
                const patched = applyAllFixes(lyrics, analyses);
                onApplyFixes(patched);
                setApplied(true);
                setTimeout(() => setApplied(false), 2000);
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded border border-orange-500/40 bg-orange-900/20 text-orange-300 font-mono text-xs font-bold tracking-wider hover:bg-orange-900/30 transition-all"
            >
              <Wrench className="w-3.5 h-3.5" />
              {applied ? '✓ FIXES APPLIED' : `APPLY ALL FIXES (${clashCount} lines)`}
            </button>
          )}

          {/* Line-by-line breakdown */}
          {analyses.length > 0 ? (
            <div className="space-y-1.5 max-h-96 overflow-y-auto pr-1">
              {analyses.map((a, i) => (
                <LineRow key={i} analysis={a} lineNum={a.idx + 1} onEditLine={handleEditLine} />
              ))}
            </div>
          ) : (
            <p className="font-mono text-[9px] text-white/20 text-center py-4">
              Add lyrics above to run phonetic density analysis
            </p>
          )}

          {/* Legend */}
          <div className="flex flex-wrap gap-3 pt-2 border-t border-white/5">
            {[
              { bar: '#ef4444', label: 'Machete overload (>3.2 spb)' },
              { bar: '#f97316', label: 'Dense for mood' },
              { bar: '#facc15', label: 'Sibilant friction' },
              { bar: '#3b82f6', label: 'Sparse for mood' },
              { bar: '#00ff00', label: 'Clean grid lock' },
            ].map(({ bar, label }) => (
              <div key={label} className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-sm" style={{ background: bar }} />
                <span className="font-mono text-[9px] text-white/30">{label}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}