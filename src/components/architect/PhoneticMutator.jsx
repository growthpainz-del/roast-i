import React, { useState } from 'react';
import { Zap, AlertTriangle, Scissors, RefreshCw, ChevronsRight } from 'lucide-react';
import { base44 } from '@/api/base44Client';

// Attitude scoring: how "Sour Cherry" is a word/line
function getAttitudeScore(text) {
  const sourCherryMarkers = /[A-Z]{2,}|'|[a-z]+N\b|[a-z]+Z\b|\b[A-Z][a-z]+[A-Z]/g;
  const matches = (text.match(sourCherryMarkers) || []).length;
  if (matches >= 3) return 'red';
  if (matches >= 1) return 'amber';
  return 'green';
}

const ATTITUDE_COLORS = {
  green:  { border: 'border-green-500/40',  label: 'text-green-400',  tag: 'CLEAN',        risk: 'High Cringe Risk' },
  amber:  { border: 'border-yellow-400/40', label: 'text-yellow-400', tag: 'ELISION',       risk: 'Moderate Attitude' },
  red:    { border: 'border-red-500/40',    label: 'text-red-400',    tag: 'SOUR CHERRY',   risk: 'Max Grit' },
};

// Machete Rule: syllable-per-beat density check
function macheteCheck(line, bpm) {
  const syllables = line.split(/\s+/).reduce((acc, w) => acc + Math.max(1, w.replace(/[^aeiouy]/gi, '').length), 0);
  const beatsPerLine = (bpm / 60) * 2; // approx 2 sec per line
  return syllables / beatsPerLine > 3.2 ? syllables : null;
}

function BoneDryEditor({ value, lyrics, selectedLine, onApply, onRevise }) {
  const [text, setText] = React.useState(value);

  const handleApply = () => {
    const lineArray = (lyrics || '').split('\n');
    const idx = lineArray.findIndex(l => l.trim() === selectedLine.trim());
    if (idx !== -1) {
      lineArray[idx] = text;
    } else {
      lineArray.push(text);
    }
    onApply(lineArray.join('\n'));
  };

  const handleApplyAll = () => {
    // Replace every non-bracket line in lyrics with mutations applied where possible
    // For now: apply this bone-dry version to the matched line, same as single apply
    handleApply();
  };

  return (
    <div className="bg-[#00ff00]/5 border border-[#00ff00]/30 rounded px-3 py-2">
      <p className="font-mono text-[#00ff00]/50 text-xs mb-1">BONE-DRY VERSION</p>
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        rows={2}
        className="w-full bg-transparent font-mono text-[#00ff00] text-sm resize-none focus:outline-none border-b border-[#00ff00]/20 pb-1 leading-relaxed"
      />
      <div className="flex items-center gap-2 mt-2 flex-wrap">
        <button
          onClick={handleApply}
          className="flex items-center gap-1.5 font-mono text-xs text-black bg-[#00ff00] px-3 py-1.5 rounded hover:bg-[#00ff00]/80 transition-all"
        >
          <ChevronsRight className="w-3 h-3" /> APPLY TO VAULT
        </button>
        <button
          onClick={onRevise}
          className="flex items-center gap-1.5 font-mono text-xs text-yellow-300 border border-yellow-400/40 bg-yellow-900/20 px-3 py-1.5 rounded hover:bg-yellow-900/40 transition-all"
        >
          <RefreshCw className="w-3 h-3" /> REVISE
        </button>
      </div>
    </div>
  );
}

export default function PhoneticMutator({ lyrics, bpm, phonetic, onApply, onUpdatePhonetic }) {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [cipherMode, setCipherMode] = useState(false);
  const [selectedLine, setSelectedLine] = useState('');
  const [revising, setRevising] = useState(false);

  const lines = (lyrics || '').split('\n').filter(l => l.trim());

  const handleRevise = async () => {
    setRevising(true);
    await analyzeLine(selectedLine, true);
    setRevising(false);
  };

  // Apply ALL bone-dry mutations across every non-bracket line in the lyrics
  // AND merge new pairs into the master Phonetic DNA vowel_spells map
  const handleApplyAll = () => {
    if (!results?.mutations?.length) return;

    // 1. Apply mutations to lyrics
    const lineArray = (lyrics || '').split('\n');
    const mutated = lineArray.map(line => {
      if (!line.trim() || line.trim().startsWith('[')) return line;
      let out = line;
      results.mutations.forEach(m => {
        if (m.original && m.phonetic) {
          const re = new RegExp(`\\b${m.original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
          out = out.replace(re, m.phonetic);
        }
      });
      return out;
    });
    onApply(mutated.join('\n'));

    // 2. Merge new mutations into master phonetic vowel_spells
    if (onUpdatePhonetic) {
      const newSpells = { ...(phonetic?.vowel_spells || {}) };
      results.mutations.forEach(m => {
        if (m.original && m.phonetic && !newSpells[m.original]) {
          newSpells[m.original] = m.phonetic;
        }
      });
      onUpdatePhonetic({ ...phonetic, vowel_spells: newSpells });
    }
  };

  const analyzeLine = async (line, isRevise = false) => {
    if (!line.trim()) return;
    if (!isRevise) setSelectedLine(line);
    setLoading(true);
    setResults(null);
    try {
      const vowelExamples = Object.entries(phonetic?.vowel_spells || {})
        .map(([k, v]) => `  "${k}" → "${v}"`)
        .join('\n');
      const staccatoExamples = (phonetic?.staccato_locks || []).join(', ');

      const res = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a Phonetic Mutation Engine for a ${bpm} BPM staccato rap architecture.

ACTIVE ARCHITECTURE PHONETIC DNA (use these as comparative style examples — match this exact logic):
Vowel Spell Map:
${vowelExamples || '  (none set)'}
Staccato Locks: ${staccatoExamples || '(none set)'}
Brand Tag: "${phonetic?.brand_tag || ''}"

Study the examples above — they define the STYLE and LOGIC of mutation for this architecture. Apply the same comparative reasoning to the target line. Do NOT generate random mutations; extrapolate the pattern.

Analyze this lyric line and return ONLY a valid JSON object:
"${line}"

Return:
{
  "mutations": [
    { "original": "word", "phonetic": "mutation", "style": "Vowel_Drag|Glottal_Stop|Letter_Spell|Elision", "benefit": "short benefit note" }
  ],
  "machete_alert": true or false,
  "attitude_tag": "CLEAN|ELISION|SOUR_CHERRY",
  "bone_dry_version": "full line rewritten with all mutations applied"
}

Rules (informed by the architecture examples above):
- Vowel_Drag: drag vowels on 1st/3rd beat words — match the style of the vowel map examples
- Glottal_Stop: kill final vowel on bar-ending words
- Letter_Spell: spell out high-impact keywords using the same phonetic notation style shown in the map
- Elision: contract syllables for machete rule — match the compression style of staccato locks
- Only mutate words that genuinely need it for rhythmic impact
- Keep mutations to max 4 per line
- Stay consistent with the brand phonetic identity shown in the examples`,
        response_json_schema: {
          type: 'object',
          properties: {
            mutations: { type: 'array', items: { type: 'object' } },
            machete_alert: { type: 'boolean' },
            attitude_tag: { type: 'string' },
            bone_dry_version: { type: 'string' }
          },
          required: ['mutations', 'machete_alert', 'attitude_tag', 'bone_dry_version']
        }
      });
      setResults(res);
    } catch (e) {
      setResults({ error: e.message });
    }
    setLoading(false);
  };

  const styleColors = {
    Vowel_Drag:   'text-purple-400',
    Glottal_Stop: 'text-red-400',
    Letter_Spell: 'text-yellow-400',
    Elision:      'text-cyan-400',
  };

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-mono text-[#00ff00] text-sm font-bold tracking-wider flex items-center gap-2">
          <Zap className="w-4 h-4" /> PHONETIC MUTATION ENGINE
        </h2>
        <button
          onClick={() => setCipherMode(v => !v)}
          className={`font-mono text-xs px-3 py-1 rounded border transition-all ${
            cipherMode
              ? 'bg-red-900/40 border-red-500/60 text-red-400'
              : 'border-[#00ff00]/30 text-[#00ff00]/50 hover:border-[#00ff00]/60'
          }`}
        >
          {cipherMode ? '[BONE-DRY] CIPHER ON' : 'CIPHER MODE'}
        </button>
      </div>

      {cipherMode ? (
        <div className="bg-red-900/10 border border-red-500/30 rounded p-3 font-mono text-xs text-red-300 leading-relaxed">
          <p className="text-red-400 font-bold mb-1">[BONE-DRY] [STACCATO_POCKET]</p>
          <p className="text-red-300/70">Cipher mode active. AI autocorrect disabled. Text treated as Raw Performance Code. All phonetic notation is executed, not interpreted.</p>
        </div>
      ) : (
        <>
          {lines.length === 0 ? (
            <p className="font-mono text-[#00ff00]/30 text-xs">Add lyrics above to enable mutation analysis.</p>
          ) : (
            <div className="space-y-1 mb-4 max-h-48 overflow-y-auto">
              {lines.map((line, i) => {
                const score = getAttitudeScore(line);
                const c = ATTITUDE_COLORS[score];
                const machete = macheteCheck(line, bpm);
                return (
                  <div
                    key={i}
                    onClick={() => analyzeLine(line)}
                    className={`border rounded px-3 py-2 cursor-pointer hover:bg-white/5 transition-all flex items-center justify-between gap-2 ${c.border} ${selectedLine === line ? 'bg-white/5' : ''}`}
                  >
                    <span className="font-mono text-white/70 text-xs truncate flex-1">{line}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      {machete && <Scissors className="w-3 h-3 text-orange-400" title={`${machete} syllables — Machete Rule triggered`} />}
                      <span className={`font-mono text-xs font-bold ${c.label}`}>{c.tag}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {loading && (
            <div className="font-mono text-[#00ff00]/50 text-xs animate-pulse">ANALYZING PHONETIC DENSITY...</div>
          )}

          {results && !results.error && (
            <div className="space-y-3 mt-2">
              {results.machete_alert && (
                <div className="flex items-center gap-2 bg-orange-900/20 border border-orange-500/40 rounded px-3 py-2">
                  <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0" />
                  <span className="font-mono text-orange-400 text-xs font-bold">MACHETE RULE — Line too wordy for {bpm} BPM grid. Trim required.</span>
                </div>
              )}

              {results.mutations?.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[#00ff00]/50 text-xs tracking-wider">SUGGESTED MUTATIONS</p>
                    <button
                      onClick={handleApplyAll}
                      className="flex items-center gap-1.5 font-mono text-[9px] text-black bg-[#00ff00] px-2.5 py-1 rounded hover:bg-[#00ff00]/80 transition-all font-bold"
                    >
                      <ChevronsRight className="w-3 h-3" /> APPLY ALL
                    </button>
                  </div>
                  {results.mutations.map((m, i) => (
                    <div key={i} className="bg-black/40 border border-white/10 rounded px-3 py-2 flex items-start gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-white/50 text-xs line-through">{m.original}</span>
                          <span className="text-[#00ff00]/40 text-xs">→</span>
                          <span className={`font-mono text-sm font-bold ${styleColors[m.style] || 'text-white'}`}>{m.phonetic}</span>
                          <span className={`font-mono text-xs ${styleColors[m.style] || 'text-white/50'}`}>[{m.style?.replace(/_/g, ' ')}]</span>
                        </div>
                        <p className="font-mono text-white/40 text-xs mt-0.5">{m.benefit}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {results.bone_dry_version && (
                <BoneDryEditor
                  value={results.bone_dry_version}
                  lyrics={lyrics}
                  selectedLine={selectedLine}
                  onApply={onApply}
                  onRevise={handleRevise}
                />
              )}
              {revising && <p className="font-mono text-yellow-300/60 text-xs animate-pulse">RE-ANALYZING LINE...</p>}
            </div>
          )}

          {results?.error && (
            <p className="font-mono text-red-400 text-xs">{results.error}</p>
          )}
        </>
      )}
    </div>
  );
}