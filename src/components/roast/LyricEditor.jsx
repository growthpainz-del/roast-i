import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Pencil, Eye, RotateCcw, Copy, Check, ShieldAlert, X } from 'lucide-react';
import { detectPacing } from '@/utils/phoneticsEngine';
import { hasVowelStretch } from '@/lib/pacingLadder';

/** Transform stored lyrics into clean paste-ready text for Suno */
function cleanLyricsForSuno(raw) {
  if (!raw) return '';
  let text = raw;

  // 1. Strip JSON wrapper if it leaked in: "_lyrics": "..." or leading key/quote
  text = text.replace(/^["']?_lyrics["']?\s*:\s*["']/, '');
  // Strip trailing stray quote that was the JSON string close
  text = text.replace(/["']$/, '');

  // 2. Convert literal \n escape sequences into real newlines
  //    (handles both \\n in JS string and the literal two-char sequence in stored text)
  text = text.replace(/\\n/g, '\n');

  // 3. Collapse runs of 3+ consecutive newlines down to 2 (one blank line between sections)
  text = text.replace(/\n{3,}/g, '\n\n');

  // 4. Strip any leading whitespace before the first [ tag or first word
  text = text.replace(/^[\s\n]+/, '');

  // 5. Trim trailing whitespace
  text = text.trim();

  return text;
}

function getAlerts(commentary = []) {
  const alerts = { mud: false, tempo: false, sub: false };
  commentary.forEach(c => {
    const m = c.message?.toLowerCase() || '';
    if (m.includes('200') || m.includes('300') || m.includes('400') || m.includes('muddy') || m.includes('mud')) alerts.mud = true;
    if (m.includes('bpm') || m.includes('dragging') || m.includes('tempo') || m.includes('lag')) alerts.tempo = true;
    if (m.includes('60 hz') || m.includes('sub') || m.includes('missing body') || m.includes('808')) alerts.sub = true;
  });
  return alerts;
}

/** Renders lyrics with per-line change highlighting */
function DiffView({ original, current }) {
  const origLines = (original || '').split('\n');
  const currLines = (current || '').split('\n');
  const maxLen = Math.max(origLines.length, currLines.length);

  return (
    <div
      className="w-full bg-[#0a0a0a] border border-[#00ff00]/20 rounded p-3 
                 font-mono text-xs leading-relaxed overflow-y-auto"
      style={{ minHeight: '10rem', maxHeight: '28rem' }}
    >
      {Array.from({ length: maxLen }, (_, i) => {
        const orig = origLines[i] ?? '';
        const curr = currLines[i] ?? '';
        const changed = curr !== orig;
        const isNew = i >= origLines.length;
        const isSection = /^\[.+\]$/.test(curr.trim());

        return (
          <div key={i} className="relative group">
            {changed && (
              <span
                className="absolute left-0 top-0 bottom-0 w-0.5 rounded-full"
                style={{ background: isNew ? '#a78bfa' : '#facc15' }}
              />
            )}
            <p
              className={`pl-3 whitespace-pre-wrap break-words leading-relaxed ${
                isSection
                  ? 'text-[#00ff00]/40 text-[10px] tracking-widest pt-2'
                  : changed
                  ? isNew
                    ? 'text-purple-300'
                    : 'text-yellow-300'
                  : 'text-[#c8ff00]/80'
              }`}
            >
              {curr || '\u00A0'}
            </p>
          </div>
        );
      })}
    </div>
  );
}

// Phonetic-protect guard for APPLY FIXES. A suggestion.original is protected when
// ANY token carries a phonetic-system marker (internal apostrophe, hyphen, ellipsis,
// mid-word capitalization, or repeated-letter vowel/consonant stretch). Protected
// suggestions are SKIPPED and surfaced, never auto-substituted — respellings are never
// auto-corrected (standing rule). Brew'zens / an'hour / Hardt'oo stay byte-identical.
function isPhoneticProtected(token) {
  if (!token) return false;
  return String(token).split(/\s+/).filter(Boolean).some(p => {
    const pacing = detectPacing(p);
    if (pacing.rung !== 'normal' || pacing.flag === 'apostrophe_ambiguity') return true;
    if (hasVowelStretch(p)) return true;
    if (/[a-z][A-Z]/.test(p)) return true; // mid-word capitalization
    return false;
  });
}

export default function LyricEditor({ commentary = [], lyrics: initialLyrics = '', onLyricsSaved, suggestions = [] }) {
  const [lyrics, setLyrics] = useState(initialLyrics);
  const [originalLyrics, setOriginalLyrics] = useState(initialLyrics);
  const [editMode, setEditMode] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sunoCopied, setSunoCopied] = useState(false);
  const [review, setReview] = useState(null);

  const handleCopyForSuno = () => {
    const clean = cleanLyricsForSuno(lyrics);
    navigator.clipboard.writeText(clean);
    setSunoCopied(true);
    setTimeout(() => setSunoCopied(false), 2000);
  };
  const originalSetRef = useRef(false);

  useEffect(() => {
    if (initialLyrics) {
      setLyrics(initialLyrics);
      // Only set original once — the first time AI lyrics arrive
      if (!originalSetRef.current) {
        setOriginalLyrics(initialLyrics);
        originalSetRef.current = true;
      }
    }
  }, [initialLyrics]);

  const alerts = useMemo(() => getAlerts(commentary), [commentary]);

  const changedLineCount = useMemo(() => {
    const o = (originalLyrics || '').split('\n');
    const c = (lyrics || '').split('\n');
    const max = Math.max(o.length, c.length);
    let count = 0;
    for (let i = 0; i < max; i++) {
      if ((o[i] ?? '') !== (c[i] ?? '')) count++;
    }
    return count;
  }, [lyrics, originalLyrics]);

  // APPLY FIXES — two-phase: PLAN → CONFIRM. Nothing is rewritten sight-unseen.
  // Phonetic-protected suggestions are surfaced as skipped, never applied.
  const handlePlanSuggestions = () => {
    if (suggestions.length === 0) return;
    const applied = [];
    const skipped = [];
    suggestions.forEach(s => {
      if (!s.original || !s.replacement) return;
      if (isPhoneticProtected(s.original)) {
        skipped.push({ original: s.original, replacement: s.replacement, reason: 'phonetic-protected respelling — skipped' });
      } else {
        applied.push(s);
      }
    });
    setReview({ applied, skipped });
  };

  const handleConfirmApply = () => {
    if (!review) return;
    let updated = lyrics;
    review.applied.forEach(s => {
      const escaped = s.original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      updated = updated.replace(new RegExp(escaped, 'g'), s.replacement);
    });
    setLyrics(updated);
    setSaved(false);
    setReview(null);
  };

  const handleCancelReview = () => setReview(null);

  const handleRevert = () => {
    setLyrics(originalLyrics);
    setSaved(false);
  };

  const handleSave = () => {
    if (onLyricsSaved) onLyricsSaved(lyrics);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-black border border-[#00ff00]/20 rounded-lg overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[#00ff00]/20">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[#00ff00]/70 text-xs tracking-widest">LYRIC_EDITOR.exe</span>
          {changedLineCount > 0 && !editMode && (
            <span className="font-mono text-[9px] px-1.5 py-0.5 rounded border text-yellow-400 border-yellow-500/30 bg-yellow-500/10">
              {changedLineCount} edit{changedLineCount !== 1 ? 's' : ''}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {alerts.mud && (
            <motion.span
              animate={{ opacity: [1, 0.2, 1] }}
              transition={{ duration: 0.6, repeat: Infinity }}
              className="font-mono text-[10px] px-2 py-0.5 bg-red-600/20 border border-red-500 text-red-400 rounded"
            >
              ⚠ MUD_300Hz
            </motion.span>
          )}
          {alerts.tempo && (
            <motion.span
              animate={{ x: [0, -2, 2, -1, 1, 0] }}
              transition={{ duration: 0.4, repeat: Infinity, repeatDelay: 1 }}
              className="font-mono text-[10px] px-2 py-0.5 bg-red-600/20 border border-red-500 text-red-400 rounded"
            >
              ⚠ BPM_LAG
            </motion.span>
          )}
          {alerts.sub && (
            <motion.span
              animate={{ opacity: [1, 0.4, 1] }}
              transition={{ duration: 1, repeat: Infinity }}
              className="font-mono text-[10px] px-2 py-0.5 bg-[#c8ff00]/10 border border-[#c8ff00]/60 text-[#c8ff00] rounded"
            >
              ↑ BOOST_SUB
            </motion.span>
          )}
          {/* Edit / View toggle */}
          <button
            onClick={() => setEditMode(m => !m)}
            className={`flex items-center gap-1 px-2 py-1 rounded font-mono text-[9px] border transition-all ${
              editMode
                ? 'bg-yellow-500/20 border-yellow-500/40 text-yellow-300'
                : 'bg-[#00ff00]/10 border-[#00ff00]/30 text-[#00ff00]/60 hover:text-[#00ff00]'
            }`}
          >
            {editMode ? <><Pencil className="w-3 h-3" /> EDITING</> : <><Eye className="w-3 h-3" /> VIEW</>}
          </button>
        </div>
      </div>

      {/* Alert bar */}
      {(alerts.mud || alerts.tempo || alerts.sub) && (
        <div className="px-4 py-2 bg-red-950/30 border-b border-red-500/20">
          <p className="font-mono text-red-400 text-[10px] tracking-wide">
            ROASTER DETECTED ISSUES — Fix your lyrics/arrangement to address the flagged problems above.
          </p>
        </div>
      )}

      {/* Legend (only when there are edits in view mode) */}
      {!editMode && changedLineCount > 0 && (
        <div className="flex items-center gap-4 px-4 py-1.5 bg-black/40 border-b border-[#00ff00]/10">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-[#c8ff00]/70" />
            <span className="font-mono text-[9px] text-[#00ff00]/40">original AI</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-yellow-400" />
            <span className="font-mono text-[9px] text-yellow-400/70">your edit</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-purple-400" />
            <span className="font-mono text-[9px] text-purple-400/70">new line</span>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="p-4">
        <AnimatePresence mode="wait">
          {editMode ? (
            <motion.div key="edit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <textarea
                value={lyrics}
                onChange={e => { setLyrics(e.target.value); setSaved(false); }}
                placeholder={"Paste your lyrics here...\n\n[VERSE 1]\n...\n\n[CHORUS]\n..."}
                rows={10}
                className="w-full bg-[#0a0a0a] border border-yellow-500/30 rounded p-3 
                           font-mono text-yellow-200 text-xs leading-relaxed resize-y
                           focus:outline-none focus:border-yellow-400/60 placeholder-[#00ff00]/20"
              />
            </motion.div>
          ) : (
            <motion.div key="view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <DiffView original={originalLyrics} current={lyrics} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* APPLY FIXES review — plan + confirm, phonetic-protected items skipped */}
      <AnimatePresence>
        {review && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="border-t border-purple-500/30 bg-purple-950/10 overflow-hidden"
          >
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-purple-300 tracking-widest uppercase flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" /> Review substitutions before applying
                </span>
                <button onClick={handleCancelReview} className="text-white/40 hover:text-white/70">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {review.applied.length > 0 && (
                <div className="space-y-1">
                  <p className="font-mono text-[9px] text-[#00ff00]/50 uppercase">Will apply ({review.applied.length})</p>
                  {review.applied.map((s, i) => (
                    <div key={i} className="font-mono text-[11px] text-white/70 flex items-center gap-2 flex-wrap">
                      <span className="text-white/40 line-through">{s.original}</span>
                      <span className="text-[#00ff00]/60">→</span>
                      <span className="text-[#c8ff00]">{s.replacement}</span>
                    </div>
                  ))}
                </div>
              )}
              {review.skipped.length > 0 && (
                <div className="space-y-1">
                  <p className="font-mono text-[9px] text-yellow-400/70 uppercase">Skipped — phonetic-protected ({review.skipped.length})</p>
                  {review.skipped.map((s, i) => (
                    <div key={i} className="font-mono text-[11px] text-yellow-400/60 flex items-center gap-2 flex-wrap">
                      <span className="text-white/50">{s.original}</span>
                      <span className="text-yellow-400/40">kept as-is · {s.reason}</span>
                    </div>
                  ))}
                </div>
              )}
              {review.applied.length === 0 && review.skipped.length > 0 && (
                <p className="font-mono text-[10px] text-yellow-400/60">All suggestions are phonetic-protected — nothing will be changed.</p>
              )}
              <div className="flex gap-2 justify-end pt-1">
                <button onClick={handleCancelReview} className="px-3 py-1.5 font-mono text-[10px] rounded border border-white/20 text-white/50 hover:bg-white/5">CANCEL</button>
                {review.applied.length > 0 && (
                  <button onClick={handleConfirmApply} className="px-3 py-1.5 font-mono text-[10px] rounded tracking-widest bg-purple-500/20 border border-purple-500/50 text-purple-200 hover:bg-purple-500/30">[ CONFIRM APPLY ]</button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <div className="px-4 pb-4 flex gap-2 justify-end flex-wrap items-center">
        {changedLineCount > 0 && (
          <button
            onClick={handleRevert}
            className="flex items-center gap-1 px-3 py-2 font-mono text-[10px] rounded tracking-widest transition-all
                       bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20"
          >
            <RotateCcw className="w-3 h-3" /> REVERT
          </button>
        )}
        {suggestions.length > 0 && !review && (
          <button
            onClick={handlePlanSuggestions}
            className="px-4 py-2 font-mono text-xs rounded tracking-widest transition-all
                       bg-purple-500/10 border border-purple-500/40 text-purple-400 
                       hover:bg-purple-500/20"
          >
            [ APPLY FIXES ]
          </button>
        )}
        {lyrics.trim() && (
          <button
            onClick={handleCopyForSuno}
            className={`flex items-center gap-1.5 px-4 py-2 font-mono text-xs rounded tracking-widest transition-all ${
              sunoCopied
                ? 'bg-orange-400/30 border-2 border-orange-400 text-orange-300'
                : 'bg-orange-500/10 border border-orange-500/40 text-orange-400 hover:bg-orange-500/20'
            }`}
          >
            {sunoCopied ? <><Check className="w-3 h-3" /> COPIED</> : <><Copy className="w-3 h-3" /> COPY FOR SUNO</>}
          </button>
        )}
        <button
          onClick={handleSave}
          disabled={!lyrics.trim()}
          className={`px-4 py-2 font-mono text-xs rounded tracking-widest transition-all
            ${saved
              ? 'bg-[#c8ff00]/30 border-2 border-[#c8ff00] text-[#c8ff00]'
              : 'bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] hover:bg-[#00ff00]/20 disabled:opacity-30'
            }`}
        >
          {saved ? '[ VAULTED ✓ ]' : '[ VAULT LYRICS ]'}
        </button>
      </div>
    </motion.div>
  );
}