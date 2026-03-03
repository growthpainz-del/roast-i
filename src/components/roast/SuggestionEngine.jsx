import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';

function parseSuggestions(commentary = []) {
  const suggestions = [];
  const seen = new Set();

  commentary.forEach(item => {
    const msg = item.message?.toLowerCase() || '';

    if ((msg.includes('hz') || msg.includes('mud') || msg.includes('boomy') || msg.includes('frequency')) && !seen.has('TONE_FIX')) {
      seen.add('TONE_FIX');
      suggestions.push({
        id: 'TONE_FIX',
        type: 'TONE_FIX',
        label: 'MUD CLEANER',
        action: 'Apply -5dB cut at 300Hz + high-pass at 80Hz',
        tag: '[MUD_CLEAN]',
        color: '#ff4444',
        fixedColor: '#CCFF00',
        trigger: item.message,
      });
    }

    if ((msg.includes('bpm') || msg.includes('tempo') || msg.includes('dragging') || msg.includes('slow') || msg.includes('speed')) && !seen.has('TEMPO_FIX')) {
      seen.add('TEMPO_FIX');
      suggestions.push({
        id: 'TEMPO_FIX',
        type: 'ARCHITECTURE_FIX',
        label: 'TEMPO SYNC',
        action: 'Shift to 143 BPM (Tribal-Chrome Standard)',
        tag: '[143BPM_LOCK]',
        color: '#ff8800',
        fixedColor: '#CCFF00',
        trigger: item.message,
      });
    }

    if ((msg.includes('kick') || msg.includes('snare') || msg.includes('drum') || msg.includes('loop') || msg.includes('generic')) && !seen.has('RHYTHM_FIX')) {
      seen.add('RHYTHM_FIX');
      suggestions.push({
        id: 'RHYTHM_FIX',
        type: 'RHYTHM_FIX',
        label: 'RHYTHM INJECT',
        action: 'Inject [STACCATO] energy tags + tighter kick sidechain',
        tag: '[STACCATO_ENERGY]',
        color: '#cc44ff',
        fixedColor: '#CCFF00',
        trigger: item.message,
      });
    }


  });

  return suggestions;
}

// Count syllables in a line (simple heuristic)
function countSyllables(word) {
  word = word.toLowerCase().replace(/[^a-z]/g, '');
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '');
  word = word.replace(/^y/, '');
  const m = word.match(/[aeiouy]{1,2}/g);
  return m ? m.length : 1;
}
function lineSyllableCount(line) {
  return line.trim().split(/\s+/).filter(Boolean).reduce((acc, w) => acc + countSyllables(w), 0);
}

function LiveAuditPanel({ activeArchDna, onLyricsChanged }) {
  const [lyrics, setLyrics] = useState('');
  const [auditResult, setAuditResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [appliedTrimmed, setAppliedTrimmed] = useState(false);

  const cap = activeArchDna?.syllableTrimConfig?.targetCap;
  const flex = activeArchDna?.flexibility_index;
  const flexLabel = flex <= 0.3 ? 'SYLLABLE SURGEON' : flex >= 0.7 ? 'FLOW COACH' : 'HYBRID MODE';
  const flexColor = flex <= 0.3 ? '#ff4444' : flex >= 0.7 ? '#44ff99' : '#ffaa00';

  const stripTags = (line) => line.replace(/\[.*?\]/g, '').trim();

  const runAudit = async () => {
    if (!lyrics.trim() || !cap) return;
    setIsRunning(true);
    setAppliedTrimmed(false);

    const lines = lyrics.split('\n').filter(l => l.trim());
    const flagged = lines.map(line => {
      const stripped = stripTags(line);
      const count = lineSyllableCount(stripped);
      return { line, count, over: count > cap };
    });

    const overLines = flagged.filter(f => f.over);

    if (overLines.length === 0) {
      setAuditResult({ flagged, suggestions: [], pass: true });
      setIsRunning(false);
      return;
    }

    const archInfo = activeArchDna ? `Architecture: ${activeArchDna.bpm}BPM, targetCap=${cap}, mode=${flexLabel}, primaryDriver=${activeArchDna.dnaMapping?.primaryDriver || 'unknown'}` : '';

    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `You are a syllable architect for AI music production. Your goal is RADIO-READY flow first, syllable count second.
${archInfo}

These lyric lines exceed the target cap of ${cap} syllables:
${overLines.map(o => `"${o.line}" (${o.count} syllables)`).join('\n')}

For each line, suggest a minimal trim — drop "The", "And", elide a word, or compress a multi-syllable word. Do NOT rewrite the whole meaning. Just tighten to fit under ${cap} syllables.
Mode is ${flexLabel}: ${flex <= 0.3 ? 'be strict, cut aggressively.' : flex >= 0.7 ? 'be gentle, only cut the worst offenders.' : 'HYBRID MODE: Prioritize natural speech rhythm and radio-hit cadence. A line at cap+1 with great flow beats a robotic line at cap-2. Only cut when the line feels cluttered, not just to hit the lowest count possible.'}`,
      response_json_schema: {
        type: 'object',
        properties: {
          suggestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                original: { type: 'string' },
                trimmed: { type: 'string' },
                cut: { type: 'string' },
                syllables_after: { type: 'number' }
              },
              required: ['original', 'trimmed', 'cut']
            }
          }
        },
        required: ['suggestions']
      }
    });

    setAuditResult({ flagged, suggestions: result.suggestions || [], pass: false });
    setIsRunning(false);
  };

  if (!activeArchDna || !cap) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-3 px-3 py-3 rounded"
      style={{ background: 'rgba(0,0,0,0.5)', border: '1px solid rgba(204,255,0,0.2)' }}
    >
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <span className="font-mono text-[10px] tracking-widest uppercase" style={{ color: '#CCFF00' }}>
          ⬡ LIVE SYLLABLE AUDIT
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[9px] px-2 py-0.5 rounded" style={{ background: 'rgba(204,255,0,0.1)', color: '#CCFF00', border: '1px solid rgba(204,255,0,0.3)' }}>
            CAP: {cap} syl
          </span>
          <span className="font-mono text-[9px] px-2 py-0.5 rounded font-black" style={{ color: flexColor, border: `1px solid ${flexColor}55`, background: `${flexColor}11` }}>
            [{flexLabel}]
          </span>
        </div>
      </div>

      <textarea
        value={lyrics}
        onChange={e => { setLyrics(e.target.value); setAuditResult(null); }}
        placeholder={"Paste lyrics here to audit against the active arch...\nEach line will be checked against the target cap."}
        rows={5}
        className="w-full bg-black border rounded px-3 py-2 font-mono text-xs text-[#CCFF00]/80 resize-none focus:outline-none placeholder-white/20 leading-relaxed"
        style={{ borderColor: 'rgba(204,255,0,0.2)' }}
      />

      {/* Per-line live counter */}
      {lyrics.trim() && !auditResult && (
        <div className="space-y-1">
          {lyrics.split('\n').filter(l => l.trim()).map((line, i) => {
            const count = lineSyllableCount(stripTags(line));
            const over = count > cap;
            return (
              <div key={i} className="flex items-center gap-2 justify-between">
                <span className="font-mono text-[9px] text-white/40 truncate flex-1">{line.slice(0, 50)}{line.length > 50 ? '…' : ''}</span>
                <span className="font-mono text-[9px] font-black shrink-0" style={{ color: over ? '#ff4444' : '#44ff99' }}>
                  {count}syl {over ? `▲+${count - cap}` : '✓'}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <button
        onClick={runAudit}
        disabled={!lyrics.trim() || isRunning}
        className="w-full py-1.5 font-mono text-[10px] uppercase tracking-widest transition-all disabled:opacity-30"
        style={{ background: 'rgba(204,255,0,0.15)', border: '1px solid rgba(204,255,0,0.4)', color: '#CCFF00', borderRadius: 2 }}
      >
        {isRunning ? '⟳ AUDITING...' : 'RUN ARCH AUDIT'}
      </button>

      {/* Results */}
      {auditResult && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-2">
          {auditResult.pass ? (
            <p className="font-mono text-[10px] text-[#44ff99] tracking-widest">✓ ALL LINES PASS — UNDER {cap} SYLLABLES</p>
          ) : (
            <>
              <p className="font-mono text-[9px] text-red-400/70 uppercase tracking-widest">
                ⚠ {auditResult.flagged.filter(f => f.over).length} LINE{auditResult.flagged.filter(f => f.over).length > 1 ? 'S' : ''} EXCEED CAP
              </p>
              <div className="space-y-2">
                {auditResult.suggestions.map((s, i) => (
                  <div key={i} className="px-2 py-2 rounded space-y-1" style={{ background: 'rgba(255,0,0,0.06)', border: '1px solid rgba(255,60,60,0.2)' }}>
                    <p className="font-mono text-[9px] text-red-400/70 line-through leading-snug">{s.original}</p>
                    <p className="font-mono text-[10px] text-[#CCFF00] font-bold leading-snug">{s.trimmed}</p>
                    <p className="font-mono text-[9px] text-white/40 italic">✂ {s.cut}{s.syllables_after ? ` → ${s.syllables_after}syl` : ''}</p>
                  </div>
                ))}
              </div>
              {auditResult.suggestions.length > 0 && (
                <button
                  disabled={appliedTrimmed}
                  onClick={() => {
                    let updated = lyrics;
                    auditResult.suggestions.forEach(s => {
                      if (s.original && s.trimmed) {
                        updated = updated.replace(s.original, s.trimmed);
                      }
                    });
                    setLyrics(updated);
                    setAuditResult(null);
                    setAppliedTrimmed(true);
                    if (onLyricsChanged) onLyricsChanged(updated);
                  }}
                  className="w-full py-1.5 font-mono text-[10px] uppercase tracking-widest transition-all"
                  style={{
                    background: appliedTrimmed ? 'rgba(0,255,0,0.2)' : 'rgba(204,255,0,0.2)',
                    border: `1px solid ${appliedTrimmed ? '#44ff99' : 'rgba(204,255,0,0.5)'}`,
                    color: appliedTrimmed ? '#44ff99' : '#CCFF00',
                    borderRadius: 2
                  }}
                >
                  {appliedTrimmed ? '✓ TRIMS APPLIED' : '⚡ APPLY AUDIT TRIMS'}
                </button>
              )}
            </>
          )}
        </motion.div>
      )}
    </motion.div>
  );
}

export default function SuggestionEngine({ commentary = [], remixPrompt, onApplyAll, onLyricsChanged, activeArchDna = null }) {
  const suggestions = useMemo(() => parseSuggestions(commentary), [commentary]);
  const [fixed, setFixed] = useState({});
  const [expanded, setExpanded] = useState(null);

  // Reset fixed state whenever commentary changes (new analysis loaded)
  React.useEffect(() => { setFixed({}); }, [commentary]);

  const syllableTrims = activeArchDna?.syllableTrims || [];
  const archApplyAllTag = activeArchDna?.applyAllTags || '';

  if (suggestions.length === 0 && syllableTrims.length === 0) return null;

  const allFixed = suggestions.every(s => fixed[s.id]);

  const handleFix = (id) => {
    setFixed(prev => ({ ...prev, [id]: true }));
    setExpanded(null);
  };

  const handleApplyAll = () => {
    const allFixed = {};
    suggestions.forEach(s => { allFixed[s.id] = true; });
    setFixed(allFixed);
    const baseTags = suggestions.map(s => s.tag).join(' ');
    const finalTags = archApplyAllTag ? `${baseTags} ${archApplyAllTag}`.trim() : baseTags;
    if (onApplyAll) onApplyAll(finalTags);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full space-y-2"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <motion.div
            animate={allFixed ? {} : { opacity: [1, 0.3, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
            className="w-2 h-2 rounded-full"
            style={{ background: allFixed ? '#CCFF00' : '#ff4444' }}
          />
          <span className="font-mono text-[10px] tracking-widest text-white/50 uppercase">
            {allFixed ? 'ALL FIXES APPLIED' : `SUGGESTION ENGINE — ${suggestions.length} FIX${suggestions.length > 1 ? 'ES' : ''} DETECTED`}
          </span>
        </div>
        {!allFixed && (
          <button
            onClick={handleApplyAll}
            className="px-3 py-1 font-mono text-[10px] font-black uppercase tracking-widest transition-all"
            style={{
              background: '#CCFF00',
              color: '#000',
              boxShadow: '0 3px 0 #9ec200',
            }}
            onMouseDown={e => e.currentTarget.style.transform = 'translateY(2px)'}
            onMouseUp={e => e.currentTarget.style.transform = ''}
          >
            APPLY ALL
          </button>
        )}
      </div>

      {/* Architecture DNA tag */}
      {activeArchDna && (
        <div className="px-2 py-1 rounded font-mono text-[9px]"
          style={{ background: 'rgba(204,255,0,0.05)', border: '1px solid rgba(204,255,0,0.2)', color: 'rgba(204,255,0,0.5)' }}>
          ARCH_DNA: {activeArchDna.bpm}BPM — {archApplyAllTag}
        </div>
      )}

      {/* Suggestion cards */}
      <div className="grid grid-cols-2 gap-2">
        {suggestions.map(s => {
          const isDone = fixed[s.id];
          const isOpen = expanded === s.id;

          return (
            <div key={s.id}>
              <motion.button
                onClick={() => !isDone && setExpanded(isOpen ? null : s.id)}
                className="w-full p-3 border text-left transition-all"
                style={{
                  background: isDone ? 'rgba(204,255,0,0.05)' : 'rgba(0,0,0,0.6)',
                  borderColor: isDone ? '#CCFF00' : s.color,
                  boxShadow: isDone ? '0 0 8px rgba(204,255,0,0.15)' : `0 0 8px ${s.color}22`,
                }}
                animate={isDone ? {} : { borderColor: [s.color, `${s.color}55`, s.color] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className="font-mono text-[9px] font-black tracking-widest"
                    style={{ color: isDone ? '#CCFF00' : s.color }}
                  >
                    {isDone ? '✓ FIXED' : s.type}
                  </span>
                  <span
                    className="font-mono text-[9px] px-1"
                    style={{ background: isDone ? '#CCFF00' : s.color, color: '#000', fontWeight: 900 }}
                  >
                    {s.label}
                  </span>
                </div>
                <p className="font-mono text-[10px] text-white/60 leading-tight">
                  {isDone ? s.tag : s.action}
                </p>
              </motion.button>

              <AnimatePresence>
                {isOpen && !isDone && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="p-3 border-x border-b bg-black/80"
                      style={{ borderColor: s.color }}>
                      <p className="font-mono text-[9px] text-white/40 mb-1 uppercase tracking-widest">Trigger:</p>
                      <p className="font-mono text-[10px] text-white/60 italic mb-3 line-clamp-2">"{s.trigger}"</p>
                      <button
                        onClick={() => handleFix(s.id)}
                        className="w-full py-2 font-mono text-[10px] font-black uppercase tracking-widest transition-all"
                        style={{ background: s.color, color: '#000', boxShadow: `0 3px 0 ${s.color}88` }}
                      >
                        APPLY {s.label}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* Live Syllable Audit Panel */}
      <LiveAuditPanel activeArchDna={activeArchDna} onLyricsChanged={onLyricsChanged} />

      {/* Syllable Trims from active Architecture DNA */}
      {syllableTrims.length > 0 && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="space-y-2 px-3 py-2 rounded"
          style={{ background: 'rgba(0,255,0,0.04)', border: '1px solid rgba(0,255,0,0.2)' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] tracking-widest uppercase" style={{ color: '#CCFF00' }}>
              SYLLABLE_TRIMS ({syllableTrims.length}) — {activeArchDna?.bpm}BPM
            </span>
            <div className="flex items-center gap-2">
              {activeArchDna?.syllableTrimConfig?.targetCap && (
                <span className="font-mono text-[9px] text-white/40">
                  CAP: {activeArchDna.syllableTrimConfig.targetCap}syl
                </span>
              )}
              {activeArchDna?.flexibility_index !== undefined && (
                <span className="font-mono text-[9px]" style={{
                  color: activeArchDna.flexibility_index <= 0.3 ? '#ff4444' :
                         activeArchDna.flexibility_index >= 0.7 ? '#44ff99' : '#ffaa00'
                }}>
                  FLEX:{activeArchDna.flexibility_index.toFixed(1)} {
                    activeArchDna.flexibility_index <= 0.3 ? '✦ SURGEON' :
                    activeArchDna.flexibility_index >= 0.7 ? '✦ FLOW COACH' : '✦ HYBRID'
                  }
                </span>
              )}
            </div>
          </div>
          <div className="space-y-2 mt-1">
            {syllableTrims.map((trim, idx) => (
              <div key={idx} className="px-2 py-1 rounded" style={{ background: 'rgba(0,255,0,0.05)', border: '1px solid rgba(0,255,0,0.1)' }}>
                <div className="flex items-center gap-2">
                  <p className="font-mono text-[10px] text-red-400/70 line-through">{trim.original}</p>
                  <span className="font-mono text-[9px] text-white/30">→</span>
                  <p className="font-mono text-[10px] text-[#00ff00] font-bold">{trim.trimmed}</p>
                </div>
                <p className="font-mono text-[9px] text-[#00ff00]/50 italic mt-0.5">{trim.emphasis}</p>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}