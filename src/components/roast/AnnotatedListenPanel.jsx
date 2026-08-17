import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, Flame, Heart, Zap, TrendingUp, Activity, Plus, Send, X } from 'lucide-react';

const commentaryIcons = {
  analysis: Activity,
  roast: Flame,
  praise: Heart,
  technical: Zap,
  vibe_check: TrendingUp,
};

const commentaryColors = {
  analysis: 'text-cyan-500',
  roast: 'text-orange-500',
  praise: 'text-green-500',
  technical: 'text-purple-500',
  vibe_check: 'text-yellow-500',
};

const flagLabels = {
  production_issue: '[production_issue]',
  delta_mismatch: '[delta_mismatch]',
  intentional: '[intentional]',
  praise: '[praise]',
};

const flagColors = {
  production_issue: 'text-red-500',
  delta_mismatch: 'text-yellow-500',
  intentional: 'text-green-500',
  praise: 'text-cyan-400',
};

function formatTs(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const LISTEN_MODE_KEY = 'home_listeningMode';

export default function AnnotatedListenPanel({ commentary = [], currentTime = 0, onSeek, onCatalystCapture }) {
  const [mode, setMode] = useState(() => {
    try { return sessionStorage.getItem(LISTEN_MODE_KEY) || 'annotated'; } catch { return 'annotated'; }
  });

  const [revealed, setRevealed] = useState([]);
  const [amendingTs, setAmendingTs] = useState(null); // timestamp being amended
  const [amendText, setAmendText] = useState('');
  const feedRef = useRef(null);
  const prevTimeRef = useRef(0);

  // Sort commentary chronologically up front so the feed reveals entries in
  // playback order, not array order. Out-of-order anchor pins (or LLM
  // timestamps that don't monotonically increase) used to make the feed
  // "jump around" — entries would appear in whatever order the roast emitted
  // them rather than in the order the listener hears them. Display-only sort;
  // the underlying commentary array is not mutated (artist-sovereign: anchor
  // times are never rewritten here).
  const sortedCommentary = useMemo(() =>
    Array.isArray(commentary) ? [...commentary].sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0)) : []
  , [commentary]);

  // Persist mode selection
  const switchMode = (m) => {
    try { sessionStorage.setItem(LISTEN_MODE_KEY, m); } catch {}
    setMode(m);
  };

  // Reveal logic: sync revealed entries to currentTime
  useEffect(() => {
    if (mode !== 'annotated' || !sortedCommentary.length) return;

    const movedBack = currentTime < prevTimeRef.current - 1;
    prevTimeRef.current = currentTime;

    if (movedBack) {
      setRevealed(sortedCommentary.filter(c => c.timestamp <= currentTime));
      return;
    }

    const newEntries = sortedCommentary.filter(
      c => c.timestamp <= currentTime && !revealed.find(r => r.timestamp === c.timestamp)
    );
    if (newEntries.length > 0) {
      setRevealed(prev => [...prev, ...newEntries]);
    }
  }, [currentTime, sortedCommentary, mode, revealed]);

  // Auto-scroll to newest entry
  useEffect(() => {
    if (feedRef.current && mode === 'annotated') {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [revealed, mode]);

  // CATALYST CAPTURE: routes artist argument to the pending ruling pipeline,
  // NOT to remix_prompt. The flag object (comment) is captured verbatim as
  // flag_ref; the artist's text is captured verbatim. No [Amendment at]
  // string is ever appended to a render-bound field.
  const handleAmendSubmit = (comment) => {
    if (!amendText.trim()) { setAmendingTs(null); return; }
    onCatalystCapture?.({
      flag_ref: comment,
      artist_text: amendText.trim(),
      captured_at: new Date().toISOString(),
    });
    setAmendText('');
    setAmendingTs(null);
  };

  return (
    <div className="bg-black/60 border border-[#00ff00]/30 rounded-lg overflow-hidden">
      {/* Mode toggle header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#00ff00]/20 bg-black/40">
        <div className="flex items-center gap-1">
          <Bot className="w-4 h-4 text-[#00ff00]/60" />
          <span className="text-[#00ff00]/70 font-mono text-xs">LISTEN MODE</span>
        </div>
        <div className="flex items-center gap-1 bg-black border border-[#00ff00]/20 rounded p-0.5">
          <button
            onClick={() => switchMode('silent')}
            className={`px-3 py-1 rounded font-mono text-[10px] transition-all ${
              mode === 'silent'
                ? 'bg-[#00ff00]/20 text-[#00ff00] border border-[#00ff00]/40'
                : 'text-[#00ff00]/40 hover:text-[#00ff00]/70'
            }`}
          >
            SILENT
          </button>
          <button
            onClick={() => switchMode('annotated')}
            className={`px-3 py-1 rounded font-mono text-[10px] transition-all ${
              mode === 'annotated'
                ? 'bg-[#00ff00]/20 text-[#00ff00] border border-[#00ff00]/40'
                : 'text-[#00ff00]/40 hover:text-[#00ff00]/70'
            }`}
          >
            ANNOTATED
          </button>
        </div>
      </div>

      {/* Silent mode: original LiveCommentaryDisplay-style minimal view */}
      {mode === 'silent' && (
        <div className="p-4 flex items-center justify-center h-32">
          <p className="text-[#00ff00]/20 font-mono text-xs text-center leading-relaxed">
            SILENT LISTEN MODE ACTIVE<br />
            <span className="text-[10px] text-[#00ff00]/15">Switch to Annotated to see AI commentary during playback</span>
          </p>
        </div>
      )}

      {/* Annotated mode: full feed */}
      {mode === 'annotated' && (
        <div>
          {/* Live feed */}
          <div
            ref={feedRef}
            className="h-80 overflow-y-auto p-3 space-y-2"
            style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(0,255,0,0.15) transparent' }}
          >
            <AnimatePresence initial={false}>
              {revealed.map((comment, idx) => {
                const isNewest = idx === revealed.length - 1;
                const Icon = commentaryIcons[comment.type] || Activity;
                const color = commentaryColors[comment.type] || 'text-[#00ff00]/60';
                const flagLabel = comment.flag_type ? flagLabels[comment.flag_type] : null;
                const flagColor = comment.flag_type ? flagColors[comment.flag_type] : null;
                const isAmending = amendingTs === comment.timestamp;

                return (
                  <motion.div
                    key={`${comment.timestamp}-${idx}`}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3 }}
                    className={`border-l-2 rounded-r px-3 py-2 transition-all ${
                      isNewest
                        ? 'border-[#00ff00] bg-[#00ff00]/5 shadow-[0_0_12px_rgba(0,255,0,0.1)]'
                        : 'border-[#00ff00]/25 bg-black/30'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <Icon className={`w-3.5 h-3.5 mt-0.5 flex-shrink-0 ${isNewest ? color : 'text-[#00ff00]/30'}`} />
                      <div className="flex-1 min-w-0">
                        {/* Row 1: timestamp + type + flag */}
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <button
                            onClick={() => onSeek?.(comment.timestamp)}
                            className={`font-mono text-[10px] underline decoration-dotted hover:decoration-solid transition-colors ${
                              isNewest ? 'text-[#00ff00]' : 'text-[#00ff00]/40 hover:text-[#00ff00]/70'
                            }`}
                            title="Seek to this moment"
                          >
                            {formatTs(comment.timestamp)}
                          </button>
                          <span className={`font-mono text-[9px] uppercase ${isNewest ? color : 'text-[#00ff00]/25'}`}>
                            {comment.type?.replace('_', ' ')}
                          </span>
                          {flagLabel && (
                            <span className={`font-mono text-[9px] ${isNewest ? flagColor : 'text-[#00ff00]/25'}`}>
                              {flagLabel}
                            </span>
                          )}
                        </div>

                        {/* Row 2: message */}
                        <p className={`font-mono text-xs leading-relaxed ${isNewest ? 'text-[#00ff00]' : 'text-[#00ff00]/40'}`}>
                          {comment.message}
                        </p>

                        {/* Row 3: amend prompt inline */}
                        {isAmending ? (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="mt-2 flex items-center gap-2"
                          >
                            <input
                              autoFocus
                              value={amendText}
                              onChange={e => setAmendText(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') handleAmendSubmit(comment);
                                if (e.key === 'Escape') { setAmendingTs(null); setAmendText(''); }
                              }}
                              placeholder={`At ${formatTs(comment.timestamp)}: `}
                              className="flex-1 bg-black border border-[#00ff00]/30 rounded px-2 py-1 text-[#00ff00] font-mono text-[10px] focus:border-[#00ff00]/60 focus:outline-none placeholder-[#00ff00]/20"
                            />
                            <button
                              onClick={() => handleAmendSubmit(comment)}
                              className="p-1 text-[#00ff00]/60 hover:text-[#00ff00] transition-colors"
                              title="Submit amendment"
                            >
                              <Send className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => { setAmendingTs(null); setAmendText(''); }}
                              className="p-1 text-[#00ff00]/30 hover:text-red-400 transition-colors"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </motion.div>
                        ) : (
                          <button
                            onClick={() => { setAmendingTs(comment.timestamp); setAmendText(''); }}
                            className="mt-1.5 flex items-center gap-1 text-[9px] font-mono text-[#00ff00]/25 hover:text-[#00ff00]/60 transition-colors"
                          >
                            <Plus className="w-2.5 h-2.5" />
                            argue this flag
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {revealed.length === 0 && (
              <div className="flex items-center justify-center h-full">
                <p className="text-[#00ff00]/20 font-mono text-xs text-center">
                  AI commentary ready.<br />
                  <span className="text-[10px] text-[#00ff00]/15">Press play — entries reveal in real time.</span>
                </p>
              </div>
            )}
          </div>

          {/* Counter footer */}
          <div className="px-3 py-1.5 border-t border-[#00ff00]/10 bg-black/40">
            <span className="font-mono text-[9px] text-[#00ff00]/25">
              {revealed.length} / {commentary.length} entries revealed
            </span>
          </div>
        </div>
      )}
    </div>
  );
}