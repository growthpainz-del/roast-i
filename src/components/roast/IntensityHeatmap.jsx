import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronUp, Flame } from 'lucide-react';
import { timingAudit, lineWeight } from '@/utils/syllableMath';

/**
 * Phonetic friction score per line:
 * High friction = many hard consonant clusters, apostrophes, elongations, staccato cues.
 * Returns 0–1.
 */
function phoneticFriction(text) {
  if (!text) return 0;
  const words = text.trim().split(/\s+/);
  let score = 0;
  for (const word of words) {
    const w = word.toLowerCase().replace(/[^a-z']/g, '');
    // Hard stop clusters: plosive+fricative, affricate, or stop+stop combinations
    // that are genuinely difficult to deliver at speed.
    // Literal strings only — no broad char-class repetition.
    // Regex: /ck|tch|tz|pf|kz|gz|bz|dz|xt|xk|nz|nk|nch|mpt|mpf|pps|ss|zz|tt|dd|bb/
    const hardClusters = (w.match(/ck|tch|tz|pf|kz|gz|bz|dz|xt|xk|nz|nk|nch|mpt|mpf|pps|ss|zz|tt|dd|bb/g) || []);
    score += hardClusters.length * 0.3;
    // Apostrophe slurs = friction (contraction-slurred delivery)
    const apostrophes = (word.match(/'/g) || []).length;
    score += apostrophes * 0.3;
    // Staccato cue markers: trailing ! or - scores +0.25 (hard stop).
    // Internal hyphens (syllable-break convention, e.g. "Con-va-say-shunns") score +0.15 each.
    // Strip trailing hyphen before counting so the same character isn't scored by both rules.
    const trailingHyphen = word.endsWith('-');
    if (word.endsWith('!') || trailingHyphen) score += 0.25;
    const wordForInternalCount = trailingHyphen ? word.slice(0, -1) : word;
    const internalHyphens = (wordForInternalCount.match(/-/g) || []).length;
    if (internalHyphens > 0) score += internalHyphens * 0.15;
    // Mixed-case mid-word = intentional stress marker. Two directions:
    //   perFECT  → lowercase-then-uppercase: /[a-z][A-Z]/
    //   PERfect  → uppercase-then-lowercase mid-word: /[A-Z]{2,}[a-z]/ (run of caps drops to lower)
    if (/[a-z][A-Z]/.test(word) || /[A-Z]{2,}[a-z]/.test(word)) score += 0.2;
  }
  // Normalise by word count (plain average per word).
  // Sqrt was removed: with the narrow explicit-cluster regex, padding words score exactly 0
  // so they still dilute dense single-word content when surrounded by neutral words.
  // Known open risk: "precipiss'hitz and the" → 0.9/3 = 0.30 (borderline, not flagged).
  // Cluster weight 0.3 is the consolidated value from merging two prior rules (0.2 + 0.25),
  // set to their midpoint. No other rule uses this constant.
  return Math.min(1, score / Math.max(1, words.length));
}

/**
 * Rhythm looseness score per line (0–1).
 * Derived from the timing delta — dead zone = loose, spillover = tight (different problem).
 * Loose = negative delta relative to capacity (too few syllables = dead zone).
 */
function rhythmLooseness(line) {
  if (!line || line.capacity <= 0) return 0;
  const delta = line.delta ?? 0;
  if (delta >= 0) return 0; // tight or locked — not loose
  // dead zone: delta is negative
  return Math.min(1, Math.abs(delta) / line.capacity);
}

/**
 * Returns a CSS background color string blending from:
 *   looseness  → cyan/blue  (#00cfff)
 *   friction   → orange/red (#ff6b00)
 *   both high  → white flash
 *   both low   → dark base
 */
function cellColor(friction, looseness, intentional) {
  if (intentional) return 'rgba(0,255,0,0.08)';
  if (friction < 0.05 && looseness < 0.05) return 'rgba(0,255,0,0.04)'; // near-zero — dim green

  // Blend: friction → warm, looseness → cool
  const r = Math.round(friction * 255);
  const g = Math.round((1 - Math.max(friction, looseness)) * 80);
  const b = Math.round(looseness * 255);
  const a = Math.max(0.1, Math.min(0.85, (friction + looseness) * 0.6));
  return `rgba(${r},${g},${b},${a})`;
}

function HeatRow({ line, intentional, onToggle }) {
  const friction = useMemo(() => phoneticFriction(line.text), [line.text]);
  const looseness = useMemo(() => rhythmLooseness(line), [line]);
  const bg = cellColor(friction, looseness, intentional);

  const dominantLabel =
    intentional ? 'INTENTIONAL'
    : friction > 0.4 && looseness > 0.3 ? 'FRICTION + LOOSE'
    : friction > 0.4 ? 'HIGH FRICTION'
    : looseness > 0.3 ? 'LOOSE POCKET'
    : line.band === 'red' && line.delta > 0 ? 'TIGHT / SPILLOVER'
    : 'OK';

  const labelColor =
    intentional ? 'text-green-400/60'
    : friction > 0.4 && looseness > 0.3 ? 'text-white/80'
    : friction > 0.4 ? 'text-orange-400'
    : looseness > 0.3 ? 'text-cyan-400'
    : line.band === 'red' && line.delta > 0 ? 'text-red-400'
    : 'text-[#00ff00]/40';

  return (
    <motion.div
      initial={{ opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      className="relative flex items-center gap-2 rounded px-2 py-1.5 cursor-pointer group transition-all"
      style={{ background: bg, border: '1px solid rgba(255,255,255,0.04)' }}
      onClick={() => line.band !== 'green' && onToggle(line.idx)}
      title={intentional ? 'Click to unmark intentional' : line.band !== 'green' ? 'Click to mark intentional' : ''}
    >
      {/* Heat intensity bar (left edge) */}
      <div
        className="absolute left-0 top-0 bottom-0 w-0.5 rounded-l"
        style={{
          background: friction > looseness
            ? `rgba(255,107,0,${friction})`
            : `rgba(0,207,255,${looseness})`
        }}
      />

      <span className="font-mono text-[9px] text-[#00ff00]/30 w-6 flex-shrink-0 pl-1">
        L{line.n}
      </span>

      <p className="font-mono text-[10px] text-white/70 flex-1 truncate leading-snug">
        {line.text}
      </p>

      <div className="flex items-center gap-2 flex-shrink-0">
        {/* Mini friction / looseness indicators */}
        <div className="flex items-center gap-1">
          <div className="w-10 h-1.5 bg-black/40 rounded-full overflow-hidden">
            <div className="h-full rounded-full bg-orange-500/80" style={{ width: `${friction * 100}%` }} />
          </div>
          <div className="w-10 h-1.5 bg-black/40 rounded-full overflow-hidden">
            <div className="h-full rounded-full bg-cyan-500/80" style={{ width: `${looseness * 100}%` }} />
          </div>
        </div>

        <span className={`font-mono text-[8px] w-28 text-right ${labelColor}`}>
          {dominantLabel}
        </span>
      </div>
    </motion.div>
  );
}

// 2026-08-10: this heatmap was ALWAYS running its own synthetic bar-math via
// utils/syllableMath's timingAudit — a completely separate implementation from
// lib/timingAudit.js, which is what actually powers delivery_prediction and the
// real timing_audit shown elsewhere in the roast. That second, real implementation
// incorporates Vocal DAWgI delivery_anchors (artist ground truth) and interpolated/
// spectral timing; this heatmap never saw any of it, no matter how much alignment
// work was done. It would show the same synthetic estimate whether a track had
// zero anchors or fifty. Now accepts the real per-line data (matching field shape:
// capacity/delta/flag/source) as `realLines` and prefers it when present, falling
// back to the old synthetic path only when no roast/real timing data exists yet.
// 2026-08-11: two real gaps found and fixed here.
// (1) INTENTIONAL marks were a bare useState with zero persistence — confirmed
// no write call to any entity anywhere in this file. A mark made in one session
// vanished on reload or re-roast, unlike sanctioned_collisions (the equivalent
// artist-ruling mechanism for spectral collisions), which does persist. Now
// accepts initialIntentionalLines (from Analysis.heatmap_intentional_lines) and
// calls onIntentionalChange(lineIndices) on every toggle so the caller can save it.
// (2) Once a track has anchored timing, this heatmap shows realLines — a frozen
// snapshot captured at roast time. Editing lyrics afterward updates the lyrics
// prop but NOT realLines, so the heatmap kept showing stale per-line text/timing
// under the "anchored/measured" badge with no indication anything was out of
// sync. Now diffs each real line's captured text against the live lyrics prop by
// position and shows a visible staleness warning instead of a silent mismatch.
export default function IntensityHeatmap({ lyrics, bpm, densityProfile = 'standard', realLines = null, initialIntentionalLines = [], onIntentionalChange = null }) {
  const [open, setOpen] = useState(false);
  const [intentional, setIntentional] = useState(() => {
    const init = {};
    (Array.isArray(initialIntentionalLines) ? initialIntentionalLines : []).forEach(i => { init[i] = true; });
    return init;
  });

  const synthetic = useMemo(
    () => timingAudit(lyrics || '', bpm, { densityProfile }),
    [lyrics, bpm, densityProfile]
  );

  const usingRealData = Array.isArray(realLines) && realLines.length > 0;

  // Real timing_audit.lines shape: {line_index, text, capacity, delta, flag, source, ...}.
  // HeatRow expects the OLDER synthetic shape's field names (idx, n, band, text) —
  // normalize real lines into that shape rather than touching HeatRow itself, so
  // both data sources render through the same component unchanged.
  const normalizedRealLines = useMemo(() => {
    if (!usingRealData) return [];
    return realLines
      .filter(l => l?.text && !/^\[.*\]$/.test(l.text.trim()))
      .map((l, i) => ({
        idx: l.line_index ?? i,
        n: (l.line_index ?? i) + 1,
        text: l.text,
        capacity: l.capacity,
        delta: l.delta,
        band: l.flag === 'FIT' ? 'green' : 'red',
        isHeader: false,
        isEmpty: false,
        _source: l.source, // anchored/interpolated/spectral/authored/predicted — available for future display
      }));
  }, [usingRealData, realLines]);

  // Rows actually rendered (includes header/section markers for the synthetic
  // path so section grouping still shows; real data has no header lines to begin
  // with, dawgi_srt/timing_audit only cover content lines).
  const displayLines = usingRealData ? normalizedRealLines : synthetic.lines;

  // Content-only lines, used for aggregate friction/looseness stats up top.
  const contentLines = usingRealData
    ? normalizedRealLines
    : synthetic.lines.filter(l => !l.isHeader && !l.isEmpty);

  // Aggregate stats
  const frictionScores = useMemo(() => contentLines.map(l => phoneticFriction(l.text)), [contentLines]);
  const looseScores = useMemo(() => contentLines.map(l => rhythmLooseness(l)), [contentLines]);

  const highFriction = frictionScores.filter(s => s > 0.4).length;
  const loosePocket = looseScores.filter(s => s > 0.3).length;

  const hasData = lyrics?.trim()?.length > 0 && bpm > 0 && contentLines.length > 0;

  const toggleIntentional = (idx) => {
    setIntentional(prev => {
      const next = { ...prev, [idx]: !prev[idx] };
      if (onIntentionalChange) {
        onIntentionalChange(Object.keys(next).filter(k => next[k]).map(Number));
      }
      return next;
    });
  };

  // Staleness check: when using realLines (anchored/spectral timing from a
  // past roast), diff each real line's captured text against the live lyrics
  // text at the same position. A mismatch means the lyric was edited after
  // that roast ran, so the timing shown is for words that no longer exist.
  const liveContentLines = useMemo(() => {
    if (!usingRealData) return [];
    return (lyrics || '').split('\n').map(l => l.trim()).filter(l => l && !/^\[.*\]$/.test(l));
  }, [usingRealData, lyrics]);
  const isStale = useMemo(() => {
    if (!usingRealData) return false;
    return normalizedRealLines.some((rl, i) => liveContentLines[i] !== undefined && liveContentLines[i] !== rl.text.trim());
  }, [usingRealData, normalizedRealLines, liveContentLines]);

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#00ff00]/5 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-orange-400/70" />
          <span className="font-mono text-xs text-[#00ff00]/80">INTENSITY HEATMAP</span>
          <span className="font-mono text-[9px] text-[#00ff00]/30 border border-[#00ff00]/20 rounded px-1.5 py-0.5">
            friction · pocket
          </span>
          <span className={`font-mono text-[9px] border rounded px-1.5 py-0.5 ${usingRealData ? 'text-[#00ff00] border-[#00ff00]/40 bg-[#00ff00]/10' : 'text-white/30 border-white/15'}`}>
            {usingRealData ? 'anchored/measured' : 'estimated (no anchors yet)'}
          </span>
          {isStale && (
            <span className="font-mono text-[9px] border rounded px-1.5 py-0.5 text-amber-400 border-amber-500/40 bg-amber-500/10" title="Lyrics were edited after this roast ran — timing shown is for the old text. Re-roast to refresh.">
              ⚠ lyrics edited since roast — re-roast to refresh
            </span>
          )}
          {hasData && (
            <div className="flex items-center gap-1.5 ml-1">
              {highFriction > 0 && (
                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded border text-orange-400 border-orange-500/30 bg-orange-500/10">
                  🔥 {highFriction} friction
                </span>
              )}
              {loosePocket > 0 && (
                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded border text-cyan-400 border-cyan-500/30 bg-cyan-500/10">
                  〜 {loosePocket} loose
                </span>
              )}
            </div>
          )}
        </div>
        {open ? <ChevronUp className="w-3.5 h-3.5 text-[#00ff00]/40" /> : <ChevronDown className="w-3.5 h-3.5 text-[#00ff00]/40" />}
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
            <div className="px-4 pb-4 space-y-3 border-t border-[#00ff00]/10 pt-3">

              {/* Legend */}
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-sm" style={{ background: 'rgba(255,107,0,0.7)' }} />
                  <span className="font-mono text-[9px] text-orange-400/80">high phonetic friction</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-sm" style={{ background: 'rgba(0,207,255,0.7)' }} />
                  <span className="font-mono text-[9px] text-cyan-400/80">loose pocket / dead zone</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-sm" style={{ background: 'rgba(255,255,255,0.6)' }} />
                  <span className="font-mono text-[9px] text-white/60">both — resolve first</span>
                </div>
                <span className="font-mono text-[9px] text-[#00ff00]/20 ml-auto">click flagged row to mark intentional</span>
              </div>

              {/* Mini bar labels */}
              <div className="flex items-center gap-2 px-8">
                <div className="flex items-center gap-1 flex-1">
                  <div className="w-10 h-1.5 bg-orange-500/40 rounded-full" />
                  <span className="font-mono text-[8px] text-orange-400/50">friction</span>
                </div>
                <div className="flex items-center gap-1 flex-1">
                  <div className="w-10 h-1.5 bg-cyan-500/40 rounded-full" />
                  <span className="font-mono text-[8px] text-cyan-400/50">looseness</span>
                </div>
              </div>

              {!hasData && (
                <p className="font-mono text-[10px] text-yellow-400/60 bg-yellow-500/10 border border-yellow-500/20 rounded px-3 py-2">
                  Requires lyrics + BPM to render heatmap.
                </p>
              )}

              {hasData && (
                <div
                  className="space-y-0.5 max-h-[420px] overflow-y-auto pr-1"
                  style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(0,255,0,0.1) transparent' }}
                >
                  {displayLines.map((line, i) => {
                    if (line.isHeader) {
                      return (
                        <div key={i} className="font-mono text-[9px] text-[#00ff00]/30 pt-2 pb-0.5 uppercase tracking-wider pl-2">
                          [{line.section}]
                        </div>
                      );
                    }
                    if (line.isEmpty) return <div key={i} className="h-1" />;

                    return (
                      <HeatRow
                        key={i}
                        line={line}
                        intentional={!!intentional[line.idx]}
                        onToggle={toggleIntentional}
                      />
                    );
                  })}
                </div>
              )}

              <p className="font-mono text-[9px] text-[#00ff00]/15 pt-1">
                Friction derived from consonant clusters, contractions & staccato markers. Looseness from syllable deficit vs. capacity.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}