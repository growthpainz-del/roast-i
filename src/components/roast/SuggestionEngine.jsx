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

export default function SuggestionEngine({ commentary = [], remixPrompt, onApplyAll, activeArchDna = null }) {
  const suggestions = useMemo(() => parseSuggestions(commentary), [commentary]);
  const [fixed, setFixed] = useState({});
  const [expanded, setExpanded] = useState(null);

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