import React, { useState, useMemo, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { extractVocalEnergySeries } from '@/lib/vocalDeliveryCurve';
import { detectVocalGaps, deriveSectionWindow } from '@/lib/arrangementVerifier';
import { applyManualReorder, buildDeliveryPrediction, applyLyricLineEdits, checkLineIdsIntegrity, insertLineAtPlayhead, mintLineIdsForLyrics, normSection, refreshOrderWithinSections } from '@/lib/deliveryPrediction';
import { gapsToPhrases, computeAllDivergences } from '@/lib/anchorTelemetry';
import { persistLyricEdits, persistLyricLineInsert, persistRefreshOrder } from '@/lib/anchorPersistence';
import LineIdsIntegrityBanner from '@/components/trainer/LineIdsIntegrityBanner';
import SectionPinControls from '@/components/trainer/SectionPinControls';
import LyricLinesColumn from '@/components/trainer/LyricLinesColumn';
import { DragDropContext, Droppable } from '@hello-pangea/dnd';
import { Anchor, Crosshair, Maximize2, AlertTriangle, X, Undo2, Check, Play, Pause, RotateCcw, Pencil, RefreshCw, Plus, ArrowUpDown } from 'lucide-react';

// Vocal DAWgI Graph + Anchoring — Item 3 of the PSDS build plan.
// The input tool the artist uses to set real timing anchors on the vocal curve.
//
// Reads: vocal energy time-series (live autoSample results) + the declared intent
//        (lyrics, bpm, arrangement_structure, delivery_anchors).
// Shows: single dedicated lead_vocal energy lane, lyric lines positioned by
//        predicted_onset_sec (dashed = predicted), measured phrase windows as
//        filled bands (the reality check), divergence flags where predicted
//        onsets sit outside their nearest phrase window.
// Input: tap a lyric line → tap the curve → anchor persists to
//        DeclaredIntent.delivery_anchors; the prediction interpolates between
//        anchors and per-line confidence upgrades (estimated → interpolated → anchored).

const LANE_H = 170;
const LABEL_H = 58;
const WORD_ROW_H = 26;
const WORD_LABEL_THRESHOLD_SEC = 30; // per-word labels only when zoom window < this
const DIVERGENCE_SEC = 1.0;
const PHRASE_H = 14; // dedicated measured-phrase band strip (Lane A) — separate from the energy curve and lyric text
const SECTION_H = 22; // artist-pinnable section window strip (Lane S) — section-level sibling of the line-anchor lane

const CONFIDENCE_STYLE = {
  anchored:     { color: '#22d3ee', dash: '0',    label: 'ANCHORED' },
  interpolated: { color: '#60a5fa', dash: '4 3',  label: 'INTERP' },
  extrapolated: { color: '#fbbf24', dash: '6 2',  label: 'EXTRAP' },
  estimated:   { color: 'rgba(255,255,255,0.35)', dash: '2 3', label: 'EST' },
};

function fmt(sec) {
  if (sec == null || !isFinite(sec)) return '--';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// Repeated lyric text (every chorus repeat, refrains) is the single biggest
// cause of mis-tapped anchors: two rows read identically, the artist clicks
// the wrong one, and one bad anchored_start_sec then drags its neighbors out
// of order via applyAnchors' interpolation. Since the tap tool already binds
// clicks to a specific line_index (not text), the fix is purely presentational
// — make duplicate-text rows visually distinguishable so a mis-click is much
// harder to make in the first place. Returns a Map<line_index, {occurrence,
// total, section}> for every line whose normalized text appears 2+ times.
function buildOccurrenceLabels(lines) {
  const map = new Map();
  if (!Array.isArray(lines) || !lines.length) return map;
  const norm = (t) => String(t || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const groups = new Map(); // normalized text -> line objects in original order
  for (const l of lines) {
    const key = norm(l.text);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(l);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue; // unique line — no label needed
    group.forEach((l, i) => {
      map.set(l.line_index, { occurrence: i + 1, total: group.length, section: l.section || null });
    });
  }
  return map;
}

// Short display suffix for a duplicate line, e.g. " · 3/4 Chorus" — occurrence
// count first (always correct even when section is missing), section name as
// a bonus when the arrangement declares one for this line.
function occurrenceSuffix(info) {
  if (!info) return '';
  const sect = info.section ? ` ${info.section}` : '';
  return ` · ${info.occurrence}/${info.total}${sect}`;
}

export default function VocalDawgiGraph({ autoSampleResults, duration, playhead, onSeek, intentMeta, onPrediction, isPlaying, onPlayPause, onRestart, onAnchorsChanged }) {
  const containerRef = useRef(null);
  const [zoom, setZoom] = useState(null);     // { start, end } or null = full
  const [placing, setPlacing] = useState(null); // line_index being placed
  const [anchors, setAnchors] = useState([]);
  const [saving, setSaving] = useState(null);   // 'saving' | 'saved' | 'error' | null
  const [hoverPct, setHoverPct] = useState(null);
  const [labelMode, setLabelMode] = useState('current'); // 'current' = one readable line + ticks; 'all' = staggered rows
  const stripRef = useRef(null);
  const [stripW, setStripW] = useState(0);
  const [undoStack, setUndoStack] = useState([]); // pre-change anchor snapshots, for UNDO
  const [history, setHistory] = useState([]); // append-only audit log of every anchor change
  const [candidates, setCandidates] = useState([]); // per-render anchor snapshots (candidate_anchors)
  const [selCand, setSelCand] = useState(0); // selected candidate index in the picker
  const [candStatus, setCandStatus] = useState(null); // 'saving' | 'saved' | 'loaded' | 'error' | null
  // Artist-pinned section windows (section lane). Local state mirrors
  // intentMeta.section_boundaries and persists through the same serialized write
  // queue as anchors — a pinned start/end overrides the prediction's estimated
  // section windows (pinned > declared hint > cumulative bar-math).
  const [boundaries, setBoundaries] = useState([]);
  const [placingSection, setPlacingSection] = useState(null); // section_key selected in the section lane
  const [secStatus, setSecStatus] = useState(null); // 'saving' | 'saved' | 'error' | null
  // Inline lyric line editing — click the pencil on the current-line label to
  // rewrite that line's text in place. Edits accumulate locally (dirtyLines)
  // until SYNC LYRICS is pressed, so a slip of the finger never half-writes
  // the intent; nothing is persisted until the artist explicitly confirms.
  const [dirtyLines, setDirtyLines] = useState(new Map()); // line_index -> edited text
  const [editingLine, setEditingLine] = useState(null); // line_index currently being typed, or null
  const [editDraft, setEditDraft] = useState('');
  const [lyricSyncStatus, setLyricSyncStatus] = useState(null); // 'saving' | 'saved' | 'error' | null
  const [insertStatus, setInsertStatus] = useState(null); // 'saving' | 'saved' | 'repaired' | 'error' | null
  const [refreshStatus, setRefreshStatus] = useState(null); // 'saving' | 'refreshed' | 'nochange' | 'error' | null

  const intentId = intentMeta?.id;
  useEffect(() => {
    setAnchors(Array.isArray(intentMeta?.delivery_anchors) ? intentMeta.delivery_anchors : []);
    setHistory(Array.isArray(intentMeta?.anchor_history) ? intentMeta.anchor_history : []);
    setCandidates(Array.isArray(intentMeta?.candidate_anchors) ? intentMeta.candidate_anchors : []);
    setBoundaries(Array.isArray(intentMeta?.section_boundaries) ? intentMeta.section_boundaries : []);
    setPlacingSection(null);
    setSelCand(0);
    setZoom(null);
    setPlacing(null);
    setDirtyLines(new Map());
    setEditingLine(null);
  }, [intentId]);

  // Apply all pending line edits to intentMeta.lyrics and persist. Uses the
  // same arch_id/track_name resolution as anchor persistence, so an edit made
  // right after a version bump still lands on the live record, not a stale
  // cached id. Clears dirtyLines only on success — a failed sync leaves the
  // edits in place so nothing the artist typed is lost, and the button stays
  // available to retry.
  const handleSyncLyrics = async () => {
    if (dirtyLines.size === 0 || !intentMeta?.lyrics) return;
    setLyricSyncStatus('saving');
    try {
      const nextLyrics = applyLyricLineEdits(intentMeta.lyrics, dirtyLines);
      const result = await persistLyricEdits({ intentMeta, prevLyrics: intentMeta.lyrics, nextLyrics });
      // Reflect the new lyrics into the local intentMeta copy the graph reads
      // from, so the prediction re-parses against the edited text immediately
      // instead of showing the old lines until the parent re-fetches.
      intentMeta.lyrics = result.lyrics;
      intentMeta.lyrics_version_history = result.lyrics_version_history;
      setDirtyLines(new Map());
      setEditingLine(null);
      setLyricSyncStatus('saved');
      setTimeout(() => setLyricSyncStatus(null), 2000);
    } catch (err) {
      console.warn('[lyric-sync] failed:', err.message);
      setLyricSyncStatus('error');
    }
  };

  // INSERT AT PLAYHEAD — mint a new line_id + splice lyrics/line_ids, written
  // atomically. The new line lands right after the line nearest the playhead
  // (or before the first line if the playhead precedes everything), with a
  // '(new line)' placeholder the artist then edits via the pencil + SYNC.
  // Gated by integrity: a line_ids/lyrics length mismatch REFUSES the insert
  // and surfaces LineIdsIntegrityBanner with a repair action — never a silent
  // no-op and never a guess that papers over an upstream desync.
  const nearestLineIndexToPlayhead = () => {
    const lines = prediction?.lines || [];
    if (!lines.length) return -1;
    const refSec = (playhead != null && playhead >= 0 && playhead <= timelineDuration) ? playhead : 0;
    if (refSec < (lines[0].predicted_start_sec ?? 0)) return -1;
    let best = lines[0], bestD = Infinity;
    for (const l of lines) {
      const d = Math.abs((l.predicted_start_sec ?? 0) - refSec);
      if (d < bestD) { bestD = d; best = l; }
    }
    return best.line_index;
  };

  const handleInsertAtPlayhead = async () => {
    if (!intentMeta?.lyrics) { setInsertStatus('error'); return; }
    if (integrity.mismatch) return; // banner already visible — refuse, don't guess
    const after = nearestLineIndexToPlayhead();
    const res = insertLineAtPlayhead({
      lyrics: intentMeta.lyrics,
      lineIds: intentMeta.line_ids,
      afterLineIndex: after,
      newText: '(new line)',
      knownSections,
    });
    if (!res.ok) { setInsertStatus('error'); return; }
    setInsertStatus('saving');
    try {
      const result = await persistLyricLineInsert({
        intentMeta,
        prevLyrics: intentMeta.lyrics,
        nextLyrics: res.lyrics,
        prevLineIds: Array.isArray(intentMeta.line_ids) ? intentMeta.line_ids : [],
        nextLineIds: res.lineIds,
      });
      // Reflect into the local intentMeta copy so the prediction re-parses
      // with the new line immediately (no reload needed), then auto-select
      // the new line so the artist can anchor / type it next.
      intentMeta.lyrics = result.lyrics;
      intentMeta.line_ids = result.line_ids;
      setPlacing(res.newLineIndex);
      setInsertStatus('saved');
      setTimeout(() => setInsertStatus(null), 2000);
    } catch (err) {
      console.warn('[insert] failed:', err.message);
      setInsertStatus('error');
      setTimeout(() => setInsertStatus(null), 2400);
    }
  };

  // Repair a desynced line_ids array: re-mint L0..Ln-1 from the current lyrics
  // and re-key existing anchors by ordinal. Explicit (the banner's action),
  // never automatic — re-minting discards the old (broken) identities, so the
  // artist confirms via the button after the warning makes the tradeoff clear.
  const repairLineIds = async () => {
    if (!intentMeta?.lyrics) return;
    const fresh = mintLineIdsForLyrics(intentMeta.lyrics, knownSections);
    const reStamped = (Array.isArray(intentMeta.delivery_anchors) ? intentMeta.delivery_anchors : [])
      .map(a => ({ ...a, line_id: (a.line_index != null && fresh[a.line_index] != null) ? fresh[a.line_index] : (a.line_id ?? null) }));
    setInsertStatus('saving');
    try {
      const targetId = await resolveWriteTargetId();
      if (!targetId) { setInsertStatus('error'); return; }
      await base44.entities.DeclaredIntent.update(targetId, { line_ids: fresh, delivery_anchors: reStamped });
      intentMeta.line_ids = fresh;
      intentMeta.delivery_anchors = reStamped;
      setAnchors(reStamped);
      setInsertStatus('repaired');
      setTimeout(() => setInsertStatus(null), 2000);
    } catch (err) {
      console.warn('[repair-line-ids] failed:', err.message);
      setInsertStatus('error');
      setTimeout(() => setInsertStatus(null), 2400);
    }
  };

  // REFRESH ORDER — re-sort ANCHORED lines chronologically within each
  // section. Unanchored lines stay in their exact positions (the system never
  // repositions a line the artist didn't pin — predicted_start_sec is an
  // estimate, not ground truth), and sections never reorder (a chorus line
  // pinned early stays in the chorus, so arrangement_structure / gap_authoring
  // section identity is never corrupted). Writes lyrics + line_ids + re-keyed
  // delivery_anchors atomically; anchors keep line_id, only line_index moves.
  // Refuses on a line_ids/lyrics mismatch (the integrity banner handles that).
  const handleRefreshOrder = async () => {
    if (!intentMeta?.lyrics) { setRefreshStatus('error'); setTimeout(() => setRefreshStatus(null), 2400); return; }
    if (integrity.mismatch) return;
    setRefreshStatus('saving');
    try {
      const res = refreshOrderWithinSections({
        lyrics: intentMeta.lyrics,
        lineIds: intentMeta.line_ids,
        anchors: intentMeta.delivery_anchors,
        knownSections,
      });
      if (!res.ok) { setRefreshStatus('error'); setTimeout(() => setRefreshStatus(null), 2400); return; }
      if (!res.changed) { setRefreshStatus('nochange'); setTimeout(() => setRefreshStatus(null), 2000); return; }
      const result = await persistRefreshOrder({
        intentMeta,
        prevLyrics: intentMeta.lyrics, nextLyrics: res.lyrics,
        prevLineIds: Array.isArray(intentMeta.line_ids) ? intentMeta.line_ids : [], nextLineIds: res.lineIds,
        prevAnchors: intentMeta.delivery_anchors, nextAnchors: res.anchors,
      });
      intentMeta.lyrics = result.lyrics;
      intentMeta.line_ids = result.line_ids;
      intentMeta.delivery_anchors = result.delivery_anchors;
      setAnchors(result.delivery_anchors);
      setPlacing(null);
      setDirtyLines(new Map());
      setRefreshStatus('refreshed');
      setTimeout(() => setRefreshStatus(null), 2000);
    } catch (err) {
      console.warn('[refresh-order] failed:', err.message);
      setRefreshStatus('error');
      setTimeout(() => setRefreshStatus(null), 2400);
    }
  };

  // MANUAL REORDER (drag-and-drop from the lyric-lines column) — the artist
  // explicitly moves ONE line to a new position within its own section. Same
  // atomic persistence path as REFRESH ORDER (lyrics + line_ids + re-keyed
  // anchors in one write); cross-section drops refuse and spring back.
  const handleManualReorder = async (fromIndex, toIndex) => {
    if (!intentMeta?.lyrics) { setRefreshStatus('error'); setTimeout(() => setRefreshStatus(null), 2400); return; }
    if (integrity.mismatch) return;
    setRefreshStatus('saving');
    try {
      const res = applyManualReorder({
        lyrics: intentMeta.lyrics,
        lineIds: intentMeta.line_ids,
        anchors: intentMeta.delivery_anchors,
        fromIndex, toIndex,
        knownSections,
      });
      if (!res.ok && res.error === 'cross_section') {
        setRefreshStatus('cross_section');
        setTimeout(() => setRefreshStatus(null), 2600);
        return;
      }
      if (!res.ok) { setRefreshStatus('error'); setTimeout(() => setRefreshStatus(null), 2400); return; }
      if (!res.changed) { setRefreshStatus('nochange'); setTimeout(() => setRefreshStatus(null), 2000); return; }
      const result = await persistRefreshOrder({
        intentMeta,
        prevLyrics: intentMeta.lyrics, nextLyrics: res.lyrics,
        prevLineIds: Array.isArray(intentMeta.line_ids) ? intentMeta.line_ids : [], nextLineIds: res.lineIds,
        prevAnchors: intentMeta.delivery_anchors, nextAnchors: res.anchors,
      });
      intentMeta.lyrics = result.lyrics;
      intentMeta.line_ids = result.line_ids;
      intentMeta.delivery_anchors = result.delivery_anchors;
      setAnchors(result.delivery_anchors);
      setPlacing(null);
      setDirtyLines(new Map());
      setRefreshStatus('refreshed');
      setTimeout(() => setRefreshStatus(null), 2000);
    } catch (err) {
      console.warn('[manual-reorder] failed:', err.message);
      setRefreshStatus('error');
      setTimeout(() => setRefreshStatus(null), 2400);
    }
  };

  // ── Drag-and-drop wiring (one DragDropContext, two gestures) ──────────
  //  · drop a line ONTO THE TIMELINE LANE → pin it at the dropped time
  //    (same setAnchor path as select + APPLY — the drop x is the artist's
  //    ear ruling, persisted verbatim like any graph tap)
  //  · drop a line ONTO ANOTHER ROW in the column → manual reorder within
  //    the section (cross-section drops refuse and spring back)
  // hello-pangea doesn't expose pointer coordinates in onDragEnd, so track the
  // pointer x during the drag and convert it to a time against the lane rect.
  const pointerXRef = useRef(null);
  const trackPointerX = (e) => { pointerXRef.current = e.clientX; };
  const handleDragStart = () => {
    pointerXRef.current = null;
    window.addEventListener('pointermove', trackPointerX);
  };
  const handleDragEnd = (result) => {
    window.removeEventListener('pointermove', trackPointerX);
    const { source, destination } = result;
    if (!destination) return;
    if (destination.droppableId === 'dawgi-timeline') {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = (pointerXRef.current != null) ? pointerXRef.current : rect.left + rect.width / 2;
      const pct = ((x - rect.left) / rect.width) * 100;
      const sec = Math.max(0, Math.min(timelineDuration, pctToSec(pct)));
      if (onSeek) onSeek(sec);
      setAnchor(source.index, sec);
      return;
    }
    if (destination.droppableId === 'lyric-column' && source.index !== destination.index) {
      handleManualReorder(source.index, destination.index);
    }
  };

  // Measure the lyric strip width so 'all' (staggered) mode can assign rows
  // without label overlap. ResizeObserver keeps it current across zoom/resize.
  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;
    const update = () => setStripW(el.getBoundingClientRect().width || 0);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const vocalSeries = useMemo(() => extractVocalEnergySeries(autoSampleResults), [autoSampleResults]);
  const hasVocal = !!vocalSeries && vocalSeries.timeSeries.length > 0;

  const prediction = useMemo(() => {
    if (!intentMeta?.lyrics || !intentMeta?.bpm) return null;
    return buildDeliveryPrediction({
      lyrics: intentMeta.lyrics,
      bpm: intentMeta.bpm,
      arrangementStructure: intentMeta.arrangement_structure,
      trackName: intentMeta.track_name,
      anchors,
      // Pass the persisted line_ids so every prediction line carries its
      // stable identity — setAnchor reads it to stamp line_id on new pins,
      // and a freshly-inserted line's prediction line gets its minted id.
      lineIds: Array.isArray(intentMeta.line_ids) ? intentMeta.line_ids : null,
      // Artist-pinned section windows override the estimated section anchors
      // (pinned start > declared start_sec hint > cumulative bar-math).
      sectionBoundaries: boundaries,
    });
  }, [intentMeta, anchors, boundaries]);

  // Timeline span must cover every predicted line, even when the extrapolated
  // tail runs past the measured spectral audio — lines beyond the scan were
  // silently clipped (the "lyrics stop at #49" symptom), leaving the artist
  // no way to see or pin the outro lines. Measured-energy features (vocal
  // curve, phrase bands) still use the real audio duration.
  const timelineDuration = useMemo(() => {
    let last = 0;
    for (const l of (prediction?.lines || [])) {
      const end = l.predicted_end_sec ?? l.predicted_start_sec ?? 0;
      if (end > last) last = end;
    }
    return Math.max(duration || 0, last);
  }, [prediction, duration]);

  const zStart = zoom?.start ?? 0;
  const zEnd = zoom?.end ?? timelineDuration;
  const zSpan = Math.max(0.001, zEnd - zStart);

  // Known section names (normalized) so insertLineAtPlayhead parses the
  // lyrics with the SAME knownSections the prediction used — line counts
  // must agree or the minted line_ids would desync immediately.
  const knownSections = useMemo(() => {
    const arr = Array.isArray(intentMeta?.arrangement_structure) ? intentMeta.arrangement_structure : [];
    return new Set(arr.map(s => normSection(s?.name)).filter(Boolean));
  }, [intentMeta?.arrangement_structure]);

  // Load-time integrity: line_ids vs parseLines(lyrics). A mismatch is a
  // prior-write desync — the insert path refuses and the banner surfaces it
  // with a repair action instead of minting against a broken array.
  const integrity = useMemo(
    () => checkLineIdsIntegrity(intentMeta?.lyrics, intentMeta?.line_ids, knownSections),
    [intentMeta?.lyrics, intentMeta?.line_ids, knownSections]
  );

  // Per-line predicted onset at the current anchor state — captured into each
  // audit entry at apply time so the drift (predicted vs anchored) is frozen
  // before the new anchor re-interpolates the prediction around it.
  const predictedByLine = useMemo(() => {
    const m = new Map();
    for (const l of (prediction?.lines || [])) m.set(l.line_index, l.predicted_start_sec);
    return m;
  }, [prediction]);

  // Lift the live prediction (with current anchors applied) to the parent so the
  // caption bar + export panel reflect anchor changes without a reload.
  useEffect(() => {
    if (onPrediction) onPrediction(prediction);
  }, [prediction, onPrediction]);

  const phrases = useMemo(() => {
    if (!hasVocal || !duration) return [];
    const gaps = detectVocalGaps(vocalSeries, 0, duration);
    return gapsToPhrases(gaps, duration);
  }, [vocalSeries, duration, hasVocal]);

  const divergences = useMemo(() => {
    if (!prediction || !phrases.length) return [];
    return computeAllDivergences(prediction.lines, phrases);
  }, [prediction, phrases]);

  // Section groups for the section lane — consecutive prediction lines sharing
  // a section_key (the prediction stamps occurrence keys: 'hook#2' …). Each
  // group's ESTIMATED window is the min/max of its lines' predicted onsets; an
  // artist-pinned boundary with the same key overrides it.
  const sectionGroups = useMemo(() => {
    const out = [];
    let cur = null;
    for (const l of (prediction?.lines || [])) {
      if (!l.section_key) { cur = null; continue; }
      if (!cur || cur.key !== l.section_key) {
        cur = { key: l.section_key, label: l.section || l.section_key, start: l.predicted_start_sec, end: l.predicted_end_sec };
        out.push(cur);
      } else if (l.predicted_end_sec > cur.end) {
        cur.end = l.predicted_end_sec;
      }
    }
    return out;
  }, [prediction]);
  const boundaryBySection = useMemo(() => new Map(boundaries.map(b => [b.section_key, b])), [boundaries]);
  // Overlap warning — pinned windows that cross show amber in the lane,
  // never block: cross-section drift can be the art.
  const pinnedOverlap = useMemo(() => {
    const p = boundaries.filter(b => b.start_sec != null && b.end_sec != null).sort((a, b) => a.start_sec - b.start_sec);
    for (let i = 0; i < p.length - 1; i++) {
      if (p[i + 1].start_sec < p[i].end_sec - 0.01) return [p[i], p[i + 1]];
    }
    return null;
  }, [boundaries]);

  // Energy area path (viewBox 0..1000 wide, preserveAspectRatio none).
  // Computed BEFORE the no-vocal early return so hook order stays stable
  // across every render (rules-of-hooks). Guarded for null vocalSeries.
  const energyPath = useMemo(() => {
    const series = vocalSeries?.timeSeries || [];
    const winSec = vocalSeries?.windowSeconds || 0.25;
    const pts = [];
    for (let i = 0; i < series.length; i++) {
      const t = i * winSec;
      if (t < zStart || t > zEnd) continue;
      const x = ((t - zStart) / zSpan) * 1000;
      const y = LANE_H - (series[i] * (LANE_H - 6)) - 3;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    if (pts.length < 2) return null;
    return `M0,${LANE_H} L` + pts.join(' L') + ` L1000,${LANE_H} Z`;
  }, [vocalSeries, zStart, zSpan, zEnd]);

  // no-vocal: render prediction-only — the energy lane stays empty but the
  // prediction overlay, anchoring (APPLY), and SRT export all work from
  // lyrics + BPM alone. Lets the artist build timing BEFORE a spectral scan.

  const secToPct = (sec) => ((sec - zStart) / zSpan) * 100;
  const pctToSec = (pct) => zStart + (pct / 100) * zSpan;

  // Continuous zoom — same +/- pattern as the main DAWgI timeline. Narrows /
  // widens the window around the playhead (or window center when the playhead
  // is outside the view), clamped to the track bounds. Zooming out past the
  // full span resets to full-track.
  const fullSpan = timelineDuration;
  const zoomLevel = fullSpan > 0 ? fullSpan / zSpan : 1;
  const zoomBy = (factor) => {
    const center = (playhead != null && playhead >= zStart && playhead <= zEnd) ? playhead : (zStart + zEnd) / 2;
    const newSpan = Math.max(2, zSpan * factor);
    if (!fullSpan || newSpan >= fullSpan) { setZoom(null); return; }
    let s = center - newSpan / 2;
    s = Math.max(0, Math.min(s, fullSpan - newSpan));
    setZoom({ start: s, end: s + newSpan });
  };

  // Build append-only audit entries for the transition from `from` → `to`.
  // One entry per line that was added, removed, or had its time changed — with
  // the previous value preserved so the full sync timeline survives overwrites.
  // Build append-only audit entries for the transition from `from` → `to`.
  // Each 'set' entry freezes the prediction's onset for that line at apply
  // time (predicted_start_sec) and the drift (delta_sec = anchored - predicted)
  // BEFORE the new anchor re-interpolates the prediction around it — so the
  // PSDS drift datum is captured as a byproduct of normal anchoring, not
  // recomputed (unrecoverably) later.
  const auditEntriesFor = (from, to, now, predictedByLine) => {
    // Key by line_id (stable across inserts/reorders) with a line_index
    // fallback for legacy anchors — same transition-tolerant rule as the
    // shared anchorPersistence.auditEntriesFor. Keying by line_index alone
    // would make a re-pin of an inserted line look like a remove+set pair
    // under a shifted index, inflating anchor_history with phantom entries.
    const anchorKey = a => {
      if (!a) return null;
      if (a.line_id != null) return a.line_id;
      if (a.line_index != null) return `__li:${a.line_index}`;
      return null;
    };
    const fromMap = new Map((from || []).map(a => [anchorKey(a), a]).filter(([k]) => k != null));
    const toMap = new Map((to || []).map(a => [anchorKey(a), a]).filter(([k]) => k != null));
    const trackName = intentMeta?.track_name || '';
    const entries = [];
    for (const a of (from || [])) {
      if (!toMap.has(anchorKey(a))) {
        const pred = predictedByLine?.get(a.line_index);
        entries.push({ line_id: a.line_id ?? null, line_index: a.line_index, action: 'remove', anchored_start_sec: null, prev_start_sec: a.anchored_start_sec ?? null, predicted_start_sec: pred ?? null, delta_sec: null, set_by: 'artist', set_at: now, method: 'graph_tap', track_name: trackName });
      }
    }
    for (const a of (to || [])) {
      const f = fromMap.get(anchorKey(a));
      const isNew = !f;
      const isChanged = !!f && (f.anchored_start_sec ?? null) !== (a.anchored_start_sec ?? null);
      if (isNew || isChanged) {
        const pred = predictedByLine?.get(a.line_index);
        const delta = (pred != null && a.anchored_start_sec != null) ? Math.round((a.anchored_start_sec - pred) * 1000) / 1000 : null;
        entries.push({ line_id: a.line_id ?? null, line_index: a.line_index, action: 'set', anchored_start_sec: a.anchored_start_sec, prev_start_sec: f ? (f.anchored_start_sec ?? null) : null, predicted_start_sec: pred ?? null, delta_sec: delta, set_by: 'artist', set_at: now, method: a.method || 'graph_tap', track_name: trackName });
      }
    }
    return entries.sort((a, b) => (a.line_index ?? 0) - (b.line_index ?? 0));
  };

  // Persist the new anchor set + append audit entries to anchor_history on the
  // intent. delivery_anchors holds the current state; anchor_history holds the
  // append-only timeline so the sync can be re-loaded or audited later without
  // losing the trail to overwrites.
  // Resolve the write target for anchor persistence (§1.1). The intentId
  // loaded in the graph can go stale after a version bump (the wizard mints a
  // NEW is_current record; the graph may still hold the prior id) or be null
  // (draft not yet saved). Always write to the live is_current record for the
  // track so anchors land on the record the roast actually reads. Prefer
  // arch_id (§2 lifecycle) once present; fall back to track_name matching
  // against is_current records until arch_id rolls out. Never trust the raw
  // loaded id alone — that is the 2026-08-06 anchor-loss root cause.
  const resolveWriteTargetId = async () => {
    if (intentMeta?.arch_id) {
      try {
        const recs = await base44.entities.DeclaredIntent.filter(
          { arch_id: intentMeta.arch_id, is_current: true, is_draft: false },
          '-created_date', 1
        );
        if (recs && recs[0]?.id) return recs[0].id;
      } catch { /* fall through */ }
    }
    if (intentMeta?.track_name) {
      try {
        const recs = await base44.entities.DeclaredIntent.filter(
          { track_name: intentMeta.track_name, is_current: true, is_draft: false },
          '-created_date', 1
        );
        if (recs && recs[0]?.id) return recs[0].id;
      } catch { /* fall through */ }
    }
    return intentId;
  };

  // Serializes every DB write from this graph (APPLY, UNDO, removeAnchor, any
  // future caller) into a strict promise chain, so writes always land in the
  // order they were INVOKED, never in whatever order their network responses
  // happen to resolve. Without this, a fast mis-tap-then-undo can fire two
  // overlapping DeclaredIntent.update() calls; if the mis-tap's response
  // arrives after the undo's, it silently overwrites the correction in the
  // DB even though the UI already shows the reverted state — looks fixed,
  // then desyncs on reload. Chaining off a ref (not state) survives re-renders
  // and never needs a UI-disabling flicker; the user can keep tapping freely,
  // each write just waits its turn.
  const writeQueueRef = useRef(Promise.resolve());

  const persistAnchors = async (next, now, pushUndo = true) => {
    const ts = now || new Date().toISOString();
    const entries = auditEntriesFor(anchors, next, ts, predictedByLine);
    if (pushUndo) setUndoStack(s => [...s, anchors]);
    setAnchors(next);
    let nextHistory = history;
    if (entries.length) {
      nextHistory = [...history, ...entries];
      setHistory(nextHistory);
    }
    setSaving('saving');
    // Chain this write behind whatever is already queued. entries/nextHistory
    // are captured now (correct relative to the anchors state at call time);
    // resolveWriteTargetId is re-run per write since a version bump between
    // queued writes could change which record is live.
    const runWrite = async () => {
      try {
        const targetId = await resolveWriteTargetId();
        if (!targetId) { setSaving('error'); setTimeout(() => setSaving(null), 2200); return; }
        const update = { delivery_anchors: next };
        if (entries.length) update.anchor_history = nextHistory;
        await base44.entities.DeclaredIntent.update(targetId, update);
        setSaving('saved');
        // Lift the persisted anchor state to the parent so the Active Anchor guide
        // (which reads intentMeta.delivery_anchors) stays current after in-graph
        // pin/remove actions — without this the guide goes stale vs the graph.
        if (onAnchorsChanged) onAnchorsChanged({ delivery_anchors: next, anchor_history: nextHistory });
        setTimeout(() => setSaving(null), 1400);
      } catch (e) {
        setSaving('error');
        setTimeout(() => setSaving(null), 2200);
      }
    };
    writeQueueRef.current = writeQueueRef.current.then(runWrite);
    return writeQueueRef.current;
  };

  // Load a saved candidate's anchors into the ACTIVE slot (delivery_anchors),
  // which is the only field the roast reads. The candidate stays in the store
  // untouched — loading is a copy, not a move. Logged to anchor_history like any
  // other anchor change so the swap is auditable.
  const loadCandidate = (idx) => {
    const c = candidates[idx];
    if (!c || !Array.isArray(c.anchors) || !c.anchors.length) return;
    const now = new Date().toISOString();
    setSelCand(idx);
    persistAnchors(c.anchors, now);
    setCandStatus('loaded');
    setTimeout(() => setCandStatus(null), 1400);
  };

  // Snapshot the current delivery_anchors as a new candidate tagged to this
  // intent's suno_link (or an auto-label when no link is set). Lets the artist
  // pin timing against render 1, save, then re-pin against render 2 without
  // losing the first set.
  const saveCandidate = async () => {
    if (!anchors.length) return;
    if (!intentId) { setCandStatus('error'); return; }
    const now = new Date().toISOString();
    const label = `Candidate ${candidates.length + 1}`;
    const newC = {
      suno_link: intentMeta?.suno_link || '',
      label,
      anchors,
      saved_at: now,
    };
    const next = [...candidates, newC];
    setCandStatus('saving');
    try {
      await base44.entities.DeclaredIntent.update(intentId, { candidate_anchors: next });
      setCandidates(next);
      setSelCand(next.length - 1);
      setCandStatus('saved');
      setTimeout(() => setCandStatus(null), 1400);
    } catch (e) {
      setCandStatus('error');
      setTimeout(() => setCandStatus(null), 2200);
    }
  };

  const setAnchor = (lineIndex, sec) => {
    const now = new Date().toISOString();
    // Stamp the stable line_id from the prediction line so applyAnchors keys
    // this pin by identity, not a position that shifts on the next insert.
    const lineId = (prediction?.lines?.find(l => l.line_index === lineIndex))?.line_id ?? null;
    const existing = anchors.filter(a => a.line_index !== lineIndex);
    const next = [...existing, {
      line_id: lineId,
      line_index: lineIndex,
      anchored_start_sec: Math.round(sec * 100) / 100,
      set_by: 'artist',
      set_at: now,
      method: 'graph_tap',
    }].sort((a, b) => a.line_index - b.line_index);
    persistAnchors(next, now);
    setPlacing(null);
  };

  const removeAnchor = (lineIndex, e) => {
    e.stopPropagation();
    const now = new Date().toISOString();
    persistAnchors(anchors.filter(a => a.line_index !== lineIndex), now);
  };

  // Revert the most recent anchor change and re-persist it (the reversal itself
  // is logged as audit entries so undo is part of the history).
  const undoAnchor = () => {
    if (!undoStack.length) return;
    const now = new Date().toISOString();
    const prev = undoStack[undoStack.length - 1];
    setUndoStack(undoStack.slice(0, -1));
    persistAnchors(prev, now, false);
    setPlacing(null);
  };

  // APPLY: anchor the currently-active line at the playhead — scrub/play to
  // where you hear the lyric start, then hit APPLY.
  // Monotonicity guard: the two-step select→Apply flow lets you pin ANY line
  // at ANY playhead, so a scrub-back (or applying lines out of song order)
  // silently creates an out-of-order anchor that drags the whole
  // interpolation span backward/forward — the "line N shows up way early"
  // symptom. Catch it at the tap, not in the roast: warn before accepting a
  // pin that breaks time order against its nearest neighbor anchors. The
  // artist can override (legit cross-rhythm / deliberate reorder), but never
  // silently.
  const applyAnchor = () => {
    if (placing == null) return;
    const sec = (playhead != null && playhead >= 0 && playhead <= timelineDuration) ? playhead : (zStart + zEnd) / 2;
    // Overlap-friendly: pin at whatever the playhead is, no time-order dialog.
    // Song order is preserved by the line_index sort in the lyric lane; lines
    // that share/cross times simply stack at the same x instead of being blocked.
    setAnchor(placing, sec);
  };

  // ── Section-lane pinning (same two-step doctrine as line anchors):
  // select a section band, scrub the playhead to where the section really
  // starts / ends, then PIN START / PIN END. Persists through the same
  // serialized write queue + live-record target resolution as anchors, so a
  // fast double-pin never races the DB. Overlaps warn, never block.
  const playheadSec = () => (playhead != null && playhead >= 0 && playhead <= timelineDuration) ? playhead : (zStart + zEnd) / 2;
  const persistBoundaries = (next) => {
    setBoundaries(next);
    intentMeta.section_boundaries = next;
    setSecStatus('saving');
    const runWrite = async () => {
      try {
        const targetId = await resolveWriteTargetId();
        if (!targetId) { setSecStatus('error'); setTimeout(() => setSecStatus(null), 2200); return; }
        await base44.entities.DeclaredIntent.update(targetId, { section_boundaries: next });
        if (onAnchorsChanged) onAnchorsChanged({ section_boundaries: next });
        setSecStatus('saved');
        setTimeout(() => setSecStatus(null), 1400);
      } catch {
        setSecStatus('error');
        setTimeout(() => setSecStatus(null), 2200);
      }
    };
    writeQueueRef.current = writeQueueRef.current.then(runWrite);
  };
  // Set one edge of a section window. `sec` comes from the playhead (lane pin /
  // crosshair grab, typed=false) or from a typed time in SectionPinControls
  // (typed=true; sec=null means the artist CLEARED that edge). An entry always
  // keeps a concrete start_sec (schema-required): pinning/clearing an end
  // without a pinned start seeds it from the group's estimated start. Both
  // edges null → the boundary is removed (same as UNPIN).
  const setSectionEdge = (key, field, sec, typed = false) => {
    const clamped = (sec != null) ? Math.round(Math.max(0, Math.min(timelineDuration, sec)) * 100) / 100 : null;
    const grp = sectionGroups.find(g => g.key === key);
    const prev = boundaryBySection.get(key);
    let start = (field === 'start_sec') ? clamped : (prev?.start_sec ?? null);
    let end = (field === 'end_sec') ? clamped : (prev?.end_sec ?? null);
    if (end != null && start == null) start = grp ? Math.round(grp.start * 100) / 100 : 0;
    const next = boundaries.filter(b => b.section_key !== key);
    if (start != null) {
      next.push({
        section_key: key,
        label: grp?.label || prev?.label || key,
        start_sec: start,
        end_sec: end,
        set_by: 'artist',
        set_at: new Date().toISOString(),
        method: typed ? 'section_lane_type' : 'section_lane_pin',
      });
    }
    persistBoundaries(next);
  };
  const unpinSection = (key) => persistBoundaries(boundaries.filter(b => b.section_key !== key));

  const handleCanvasClick = (e) => {
    const rect = containerRef.current.getBoundingClientRect();
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    const sec = Math.max(0, Math.min(timelineDuration, pctToSec(pct)));
    // Curve clicks always seek (scrub to where you hear the lyric), then APPLY.
    if (onSeek) onSeek(sec);
  };

  const handleMove = () => { setHoverPct(null); };

  const showWords = (zSpan < WORD_LABEL_THRESHOLD_SEC) && prediction;
  const sections = Array.isArray(intentMeta?.arrangement_structure)
    ? intentMeta.arrangement_structure.slice().sort((a, b) => (a.ordinal ?? 0) - (b.ordinal ?? 0))
    : [];
  const playheadPct = (playhead != null && playhead >= zStart && playhead <= zEnd) ? secToPct(playhead) : null;
  const divByLine = new Map(divergences.map(d => [d.line_index, d]));
  const anchorLines = new Set(anchors.map(a => a.line_index));
  const anchorTimes = new Map(anchors.map(a => [a.line_index, a.anchored_start_sec]));

  const totalH = LANE_H + PHRASE_H + LABEL_H + (showWords ? WORD_ROW_H : 0);

  return (
    <DragDropContext onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
    <div
      className="mx-4 mt-3 rounded-lg bg-[#0b0e14] border border-white/10 overflow-hidden"
      onMouseDown={(e) => {
        // Prevent clicks inside the graph from stealing focus and triggering
        // the browser's scroll-into-view — on mobile that yanked the page to
        // the bottom mid-anchoring, forcing a scroll-back-up race. Exempt
        // <select>/<input>/<textarea> so native dropdowns open and the section
        // pin inputs take focus. mousedown preventDefault does NOT cancel the
        // subsequent click, so every onClick still fires.
        if (!e.target.closest?.('select, input, textarea')) e.preventDefault();
      }}
    >
      {/* header */}
      <div className="flex items-center justify-between flex-wrap gap-y-1 px-3 py-2 border-b border-white/5">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Anchor className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="font-mono text-[10px] text-white/70 uppercase tracking-widest shrink-0">Vocal DAWgI — Delivery Graph</span>
          {prediction && (
            <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-white/5 text-white/60 shrink-0">
              {prediction.confidence.toUpperCase()} · {prediction.summary.anchored} anch · {prediction.summary.interpolated} interp · {prediction.summary.estimated} est
            </span>
          )}
          {prediction == null && (
            <span className="font-mono text-[9px] text-yellow-400/70 shrink-0">no lyrics/BPM on intent — predicted placement unavailable</span>
          )}
          {!hasVocal && prediction && (
            <span className="font-mono text-[9px] text-cyan-400/80 shrink-0">prediction-only · no energy curve (run a spectral scan to add the measured vocal lane)</span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {saving && (
            <span className={`font-mono text-[9px] ${saving === 'saving' ? 'text-white/40' : saving === 'saved' ? 'text-emerald-400' : 'text-red-400'}`}>
              {saving === 'saving' ? 'saving…' : saving === 'saved' ? 'anchored ✓' : 'save failed'}
            </span>
          )}
          <button onClick={() => setLabelMode(m => m === 'current' ? 'all' : 'current')} className="font-mono text-[9px] px-1.5 py-1 rounded border border-white/15 text-white/60 hover:bg-white/5" title="Lyric label mode: current line only / all staggered">
            {labelMode === 'current' ? 'CURRENT' : 'ALL'}
          </button>
          <div className="flex items-center gap-0.5">
            <button onClick={() => zoomBy(1 / 0.6)} className="font-mono text-[11px] w-5 h-5 rounded border border-white/15 text-white/60 hover:bg-white/5" title="Zoom out">−</button>
            <span className="font-mono text-[9px] text-white/50 w-7 text-center">{zoomLevel.toFixed(1)}×</span>
            <button onClick={() => zoomBy(0.6)} className="font-mono text-[11px] w-5 h-5 rounded border border-white/15 text-white/60 hover:bg-white/5" title="Zoom in">+</button>
          </div>
          {zoom && (
            <button onClick={() => setZoom(null)} className="flex items-center gap-1 font-mono text-[9px] px-1.5 py-1 rounded border border-white/15 text-white/60 hover:bg-white/5">
              <Maximize2 className="w-3 h-3" /> FULL
            </button>
          )}
        </div>
      </div>

      {/* line_ids integrity refusal — visible + actionable, never a silent block */}
      {integrity.mismatch && (
        <LineIdsIntegrityBanner
          expected={integrity.expected}
          actual={integrity.actual}
          onRepair={repairLineIds}
        />
      )}

      {/* section zoom buttons */}
      {sections.length > 0 && (
        <div className="flex gap-1 px-3 py-1.5 border-b border-white/5 overflow-x-auto">
          {sections.map(s => {
            const w = deriveSectionWindow(s, sections, timelineDuration);
            const active = zoom && zoom.start === w.startSec && zoom.end === w.endSec;
            return (
              <button
                key={s.ordinal}
                onClick={() => setZoom({ start: w.startSec, end: w.endSec })}
                className={`font-mono text-[9px] px-2 py-1 rounded border whitespace-nowrap ${active ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-300' : 'border-white/10 text-white/50 hover:bg-white/5'}`}
              >
                {s.name || `§${s.ordinal}`} · {s.energy || '?'}
              </button>
            );
          })}
        </div>
      )}

      {/* lanes stack + lyric-lines column side by side */}
      <div className="flex flex-col md:flex-row">
      <div className="flex-1 min-w-0">

      {/* the lane — also the drag-drop target: drop a lyric line here to pin it at the dropped time */}
      <Droppable droppableId="dawgi-timeline" type="LYRIC">
        {(provided, snapshot) => (
      <div
        ref={(el) => { containerRef.current = el; provided.innerRef(el); }}
        {...provided.droppableProps}
        className={`relative cursor-pointer ${snapshot.isDraggingOver ? 'ring-1 ring-cyan-400/70 bg-cyan-400/5' : ''}`}
        style={{ height: LANE_H }}
        onClick={handleCanvasClick}
        onMouseMove={handleMove}
        onMouseLeave={() => setHoverPct(null)}
      >
        {/* SVG: energy area + measured phrase bands (stretched, no text) */}
        <svg width="100%" height={LANE_H} viewBox={`0 0 1000 ${LANE_H}`} preserveAspectRatio="none" className="absolute inset-0">
          {energyPath && (
            <path d={energyPath} fill="rgba(34,211,238,0.16)" stroke="#22d3ee" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          )}
        </svg>

        {/* predicted line markers (HTML overlay so text stays crisp) */}
        {prediction?.lines.map(l => {
          if (l.predicted_start_sec < zStart || l.predicted_start_sec > zEnd) return null;
          const pct = secToPct(l.predicted_start_sec);
          const st = CONFIDENCE_STYLE[l.confidence_status] || CONFIDENCE_STYLE.estimated;
          const div = divByLine.get(l.line_index);
          const isPlacing = placing === l.line_index;
          const isAnchored = anchorLines.has(l.line_index);
          return (
            <div key={l.line_index} className="absolute top-0" style={{ left: `${pct}%` }}>
              {div && div.status === 'divergent' && (
                <AlertTriangle className="absolute -top-0 -translate-x-1/2 w-3 h-3 text-red-400 z-10" />
              )}
              <div style={{
                width: 0,
                height: 16,
                borderLeft: `${isPlacing ? 2 : 1}px ${isAnchored ? 'solid' : 'dashed'} ${isPlacing ? '#ffffff' : st.color}`,
                opacity: isPlacing ? 1 : 0.75,
              }} />
            </div>
          );
        })}

        {/* playhead */}
        {playheadPct != null && (
          <div className="absolute top-0 w-px h-full bg-white/70 pointer-events-none" style={{ left: `${playheadPct}%` }} />
        )}
        {/* hello-pangea placeholder — absolute + overflow-hidden so the drop-in
            spacer never disturbs the lane's fixed-height layout */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">{provided.placeholder}</div>
      </div>
        )}
      </Droppable>

      {/* Lane A: measured phrase bands — own strip, separate from the energy curve and the lyric text */}
      <div className="relative border-t border-white/5 bg-emerald-950/10" style={{ height: PHRASE_H }}>
        {phrases.map((p, i) => {
          if (p.endSec < zStart || p.startSec > zEnd) return null;
          const x = ((Math.max(p.startSec, zStart) - zStart) / zSpan) * 100;
          const w = ((Math.min(p.endSec, zEnd) - Math.max(p.startSec, zStart)) / zSpan) * 100;
          return <div key={i} className="absolute top-0 h-full bg-emerald-500/25 border-x border-emerald-500/40" style={{ left: `${x}%`, width: `${Math.max(0.3, w)}%` }} />;
        })}
      </div>

      {/* Lane S: artist-pinnable section windows — click a band to select, scrub
          the playhead, then PIN START / PIN END in the action bar. Estimated
          bands are dashed/indigo; pinned bands are solid/cyan with an anchor. */}
      {sectionGroups.length > 0 && (
        <div className="relative border-t border-white/5 bg-indigo-950/20" style={{ height: SECTION_H }}>
          {sectionGroups.map(g => {
            const b = boundaryBySection.get(g.key);
            // A pinned window overrides the estimated band position — the band
            // must sit where the ARTIST pinned it, not where the estimated lines
            // happen to fall (line anchors inside the section can sit later than
            // the pinned start, which made the pinned band render "late").
            const bandStart = b && b.start_sec != null ? b.start_sec : g.start;
            const bandEnd = b && b.end_sec != null ? b.end_sec : g.end;
            if (bandEnd < zStart || bandStart > zEnd) return null;
            const x = ((Math.max(bandStart, zStart) - zStart) / zSpan) * 100;
            const w = ((Math.min(bandEnd, zEnd) - Math.max(bandStart, zStart)) / zSpan) * 100;
            const isSel = placingSection === g.key;
            const occ = g.key.match(/#(\d+)$/);
            const shownName = `${g.label.split(/\s[-–]\s|,/)[0]}${occ && Number(occ[1]) > 1 ? ` #${occ[1]}` : ''}`;
            return (
              <button
                key={g.key}
                onClick={(e) => { e.stopPropagation(); setPlacingSection(isSel ? null : g.key); }}
                className={`absolute top-0 h-full overflow-hidden text-left ${isSel ? 'z-10 outline outline-1 outline-cyan-300' : ''}`}
                title={`${shownName} · est ${fmt(g.start)}–${fmt(g.end)}${b ? ` · PINNED ${fmt(b.start_sec)}–${b.end_sec != null ? fmt(b.end_sec) : 'open'}` : ' · click to pin'}`}
                style={{
                  left: `${x}%`, width: `${Math.max(1.2, w)}%`,
                  background: b ? 'rgba(34,211,238,0.22)' : 'rgba(99,102,241,0.10)',
                  border: `1px ${b ? 'solid' : 'dashed'} ${b ? 'rgba(34,211,238,0.55)' : 'rgba(99,102,241,0.35)'}`,
                  borderRadius: 2,
                }}
              >
                <span className="font-mono text-[8px] px-1 inline-block max-w-full truncate" style={{ color: b ? '#67e8f9' : 'rgba(165,180,252,0.8)' }}>
                  {b && <Anchor className="inline w-2 h-2 -translate-y-0.5" />}{shownName}
                </span>
              </button>
            );
          })}
          {pinnedOverlap && (
            <span className="absolute right-1 top-0.5 font-mono text-[8px] text-amber-400 z-10 pointer-events-none">
              ⚠ overlap {pinnedOverlap[0].section_key} / {pinnedOverlap[1].section_key}
            </span>
          )}
          {placingSection == null && sectionGroups.length > 0 && (
            <span className="absolute left-1 top-0.5 font-mono text-[8px] text-white/25 pointer-events-none">SECTION WINDOWS</span>
          )}
        </div>
      )}

      {/* Lane B: lyric text — clean, nothing drawn over it */}
      <div ref={stripRef} className="relative border-t border-white/5 bg-black/20" style={{ height: LABEL_H }}>
        {(() => {
          const vis = (prediction?.lines || [])
            .filter(l => l.predicted_start_sec >= zStart && l.predicted_start_sec <= zEnd)
            // Keep SONG order (line_index), not time order. When anchors overlap or
            // cross (a line pinned at the same time as, or earlier than, a line
            // before it), sorting by predicted_start_sec reorders the visible lyric
            // lane — the written order of the song visibly scrambles, which is the
            // "it rearranges when I overlap" symptom. Song order is stable: lines
            // always render in the order the artist wrote them; overlapping lines
            // just stack at the same x instead of swapping places.
            .sort((a, b) => a.line_index - b.line_index);
          if (!vis.length) return null;

          // Computed against the FULL prediction (not just the zoomed-in `vis`
          // slice) so occurrence numbers stay stable — e.g. "3/4" always means
          // the 3rd of 4 total repeats across the whole song, regardless of
          // current zoom/scroll position.
          const occMap = buildOccurrenceLabels(prediction?.lines || []);

          if (labelMode === 'current') {
            // Current-line-only: the line nearest the playhead (or window center) is
            // shown readable; every other line is a small tick mark. Guarantees no
            // text overlap at any zoom — the only way to read all lines is to scrub,
            // which matches the anchoring workflow ("which line is here now").
            const refSec = (playhead != null && playhead >= zStart && playhead <= zEnd) ? playhead : (zStart + zEnd) / 2;
            let cur = vis[0], bestD = Infinity;
            for (const l of vis) {
              const d = Math.abs(l.predicted_start_sec - refSec);
              if (d < bestD) { bestD = d; cur = l; }
            }
            // While placing an anchor, freeze the readable label on the line being
            // placed so it doesn't jump away with the playhead and stays clickable to
            // cancel / reselect.
            if (placing != null) {
              const p = vis.find(l => l.line_index === placing);
              if (p) cur = p;
            }
            // deduplicate close ticks — only render a tick if it's ≥ MIN_TICK_GAP_PX
            // from the last rendered one, so dense lyric runs don't pile on each other.
            const MIN_TICK_GAP_PX = 16;
            const tickStripW = stripW || 800;
            let lastRenderedPx = -Infinity;
            const renderable = new Set();
            for (const l of vis) {
              const px = ((l.predicted_start_sec - zStart) / zSpan) * tickStripW;
              if (l.line_index === cur.line_index || px - lastRenderedPx >= MIN_TICK_GAP_PX) {
                renderable.add(l.line_index);
                lastRenderedPx = px;
              }
            }
            return vis.filter(l => renderable.has(l.line_index)).map(l => {
              const pct = secToPct(l.predicted_start_sec);
              const st = CONFIDENCE_STYLE[l.confidence_status] || CONFIDENCE_STYLE.estimated;
              const isAnchored = anchorLines.has(l.line_index);
              const isPlacing = placing === l.line_index;
              if (l.line_index === cur.line_index) {
                const maxWPct = Math.min(62, Math.max(20, 100 - pct - 1));
                const isDirty = dirtyLines.has(l.line_index);
                const isEditingThis = editingLine === l.line_index;
                const displayText = isDirty ? dirtyLines.get(l.line_index) : l.text;
                if (isEditingThis) {
                  return (
                    <div key={l.line_index} className="absolute top-1 z-20" style={{ left: `${pct}%`, maxWidth: `${maxWPct}%`, minWidth: 160 }}
                      onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}
                    >
                      <div style={{ background: 'rgba(0,0,0,0.9)', border: '1px solid #22d3ee', borderRadius: 3, padding: '2px 4px' }}>
                        <span className="font-mono text-[8px] mr-1" style={{ color: st.color }}>#{l.line_index}</span>
                        <input
                          autoFocus
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              setDirtyLines((prev) => { const next = new Map(prev); next.set(l.line_index, editDraft); return next; });
                              setEditingLine(null);
                            } else if (e.key === 'Escape') {
                              setEditingLine(null);
                            }
                          }}
                          onBlur={() => {
                            setDirtyLines((prev) => { const next = new Map(prev); next.set(l.line_index, editDraft); return next; });
                            setEditingLine(null);
                          }}
                          className="font-mono text-[10px] bg-transparent outline-none text-white/95 w-full"
                          style={{ minWidth: 120 }}
                        />
                      </div>
                    </div>
                  );
                }
                return (
                  <div key={l.line_index} className="absolute top-1 z-10" style={{ left: `${pct}%`, maxWidth: `${maxWPct}%` }}>
                    <button
                      onMouseDown={(e) => e.preventDefault()} onClick={(e) => { e.stopPropagation(); setPlacing(isPlacing ? null : l.line_index); }}
                      className="block text-left"
                      title={displayText}
                      style={{
                        background: isPlacing ? 'rgba(34,211,238,0.18)' : (isDirty ? 'rgba(251,191,36,0.10)' : (isAnchored ? 'rgba(34,211,238,0.08)' : 'rgba(0,0,0,0.5)')),
                        border: `1px solid ${isPlacing ? '#22d3ee' : (isDirty ? 'rgba(251,191,36,0.45)' : (isAnchored ? 'rgba(34,211,238,0.4)' : 'rgba(255,255,255,0.18)'))}`,
                        borderRadius: 3,
                        padding: '2px 6px',
                      }}
                    >
                      <span className="font-mono text-[8px] mr-1" style={{ color: st.color }}>#{l.line_index}</span>
                      {occMap.has(l.line_index) && (
                        <span className="font-mono text-[8px] mr-1 px-1 rounded" style={{ color: '#fbbf24', background: 'rgba(251,191,36,0.12)' }}>
                          {occMap.get(l.line_index).occurrence}/{occMap.get(l.line_index).total}
                        </span>
                      )}
                      {isAnchored && <Anchor className="inline-block w-2.5 h-2.5 text-cyan-400 -translate-y-0.5" />}
                      {isAnchored && <X onClick={(e) => removeAnchor(l.line_index, e)} className="inline-block w-2.5 h-2.5 text-white/40 hover:text-red-400 ml-0.5 -translate-y-0.5" />}
                      <Pencil
                        onClick={(e) => { e.stopPropagation(); setEditDraft(displayText); setEditingLine(l.line_index); }}
                        className="inline-block w-2.5 h-2.5 text-white/30 hover:text-amber-400 ml-0.5 -translate-y-0.5"
                        title="Edit this line's text"
                      />
                      <span className="block font-mono text-[10px] truncate" style={{ maxWidth: '100%', color: isDirty ? '#fbbf24' : 'rgba(255,255,255,0.85)' }}>{displayText}{isDirty ? ' •' : ''}</span>
                    </button>
                  </div>
                );
              }
              // tick mark for non-current lines — clickable to start placing
              return (
                <button
                  key={l.line_index}
                  onMouseDown={(e) => e.preventDefault()} onClick={(e) => { e.stopPropagation(); setPlacing(isPlacing ? null : l.line_index); }}
                  className="absolute bottom-0 flex flex-col items-center justify-end hover:bg-white/10"
                  title={`#${l.line_index}${occurrenceSuffix(occMap.get(l.line_index))} ${l.text}`}
                  style={{ left: `${pct}%`, transform: 'translateX(-50%)', height: '100%', minWidth: 28, padding: '0 4px' }}
                >
                  <span className="font-mono text-[7px] leading-none" style={{ color: st.color }}>#{l.line_index}</span>
                  <div style={{ width: 0, height: 10, borderLeft: `1px solid ${isAnchored ? '#22d3ee' : (isPlacing ? '#ffffff' : 'rgba(255,255,255,0.35)')}` }} />
                </button>
              );
            });
          }

          // 'all' mode: staggered across 3 rows. Greedy row assignment by onset so
          // adjacent lines don't share pixels when the zoom gives them room.
          const ROWS = 3;
          const rowH = LABEL_H / ROWS;
          const rowRightPx = new Array(ROWS).fill(-Infinity);
          const GAP = 4;
          const w = stripW || 800;
          return vis.map(l => {
            const pct = secToPct(l.predicted_start_sec);
            const st = CONFIDENCE_STYLE[l.confidence_status] || CONFIDENCE_STYLE.estimated;
            const isAnchored = anchorLines.has(l.line_index);
            const isPlacing = placing === l.line_index;
            const leftPx = ((l.predicted_start_sec - zStart) / zSpan) * w;
            const labelW = Math.min(l.text.length * 4.6 + 18, 130);
            const maxW = Math.min(labelW, Math.max(40, w - leftPx - 2));
            let row = 0, bestRight = rowRightPx[0];
            for (let r = 1; r < ROWS; r++) { if (rowRightPx[r] < bestRight) { row = r; bestRight = rowRightPx[r]; } }
            rowRightPx[row] = leftPx + labelW + GAP;
            return (
              <div key={l.line_index} className="absolute" style={{ left: `${pct}%`, top: row * rowH + 2, maxWidth: maxW }}>
                <button
                  onMouseDown={(e) => e.preventDefault()} onClick={(e) => { e.stopPropagation(); setPlacing(isPlacing ? null : l.line_index); }}
                  className="block text-left"
                  title={`#${l.line_index}${occurrenceSuffix(occMap.get(l.line_index))} ${l.text}`}
                  style={{
                    background: isPlacing ? 'rgba(34,211,238,0.18)' : (isAnchored ? 'rgba(34,211,238,0.08)' : 'rgba(0,0,0,0.4)'),
                    border: `1px solid ${isPlacing ? '#22d3ee' : (isAnchored ? 'rgba(34,211,238,0.4)' : 'rgba(255,255,255,0.12)')}`,
                    borderRadius: 3,
                    padding: '1px 4px',
                  }}
                >
                  <span className="font-mono text-[7px] mr-0.5" style={{ color: st.color }}>#{l.line_index}</span>
                  {occMap.has(l.line_index) && (
                    <span className="font-mono text-[7px] mr-0.5 px-0.5 rounded" style={{ color: '#fbbf24', background: 'rgba(251,191,36,0.12)' }}>
                      {occMap.get(l.line_index).occurrence}/{occMap.get(l.line_index).total}
                    </span>
                  )}
                  {isAnchored && <Anchor className="inline-block w-2 h-2 text-cyan-400 -translate-y-0.5" />}
                  <span className="block font-mono text-[9px] text-white/75 truncate" style={{ maxWidth: maxW - 8 }}>{l.text}</span>
                </button>
              </div>
            );
          });
        })()}
        {placing != null && (
          <div className="absolute right-2 top-1 font-mono text-[9px] text-cyan-400 pointer-events-none z-20">
            <Crosshair className="inline w-3 h-3 mr-1" />hit APPLY to anchor line {placing}
          </div>
        )}
      </div>

      </div>{/* end lanes stack */}

      {/* Lyric lines column — every line (pinned + unpinned) beside the graph.
          Drag onto the timeline to pin at the dropped time; drag rows to
          reorder within a section; click to select + APPLY. */}
      {prediction && (
        <div className="shrink-0 border-t md:border-t-0 md:border-l border-white/5 md:w-[250px]">
          <LyricLinesColumn
            lines={prediction.lines}
            anchorTimes={anchorTimes}
            placing={placing}
            onSelectLine={(i) => setPlacing(p => (p === i ? null : i))}
          />
        </div>
      )}
      </div>{/* end lanes + column flex row */}

      {/* APPLY / UNDO action bar */}
      <div className="flex items-center gap-2 flex-wrap px-3 py-2 border-t border-white/5 bg-black/30">
        <button
          onClick={applyAnchor}
          disabled={placing == null}
          className={`flex items-center gap-1.5 font-mono text-[11px] font-bold px-4 py-2 rounded-md transition ${placing != null ? 'bg-emerald-500 text-black hover:bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.6)]' : 'bg-white/5 text-white/30 cursor-not-allowed'}`}
        >
          <Check className="w-4 h-4" /> APPLY
        </button>
        <button
          onClick={undoAnchor}
          disabled={!undoStack.length}
          className={`flex items-center gap-1.5 font-mono text-[10px] px-3 py-2 rounded-md border ${undoStack.length ? 'border-white/20 text-white/70 hover:bg-white/5' : 'border-white/10 text-white/25 cursor-not-allowed'}`}
        >
          <Undo2 className="w-3.5 h-3.5" /> UNDO
        </button>

        {/* Section-window pinning — active when a section band is selected in
            the section lane. START/END can be TYPED (m:ss or raw seconds,
            empty clears the edge) or grabbed at the playhead via the crosshair.
            Overlaps warn, never block. */}
        {placingSection != null && (() => {
          const g = sectionGroups.find(x => x.key === placingSection);
          if (!g) return null;
          return (
            <SectionPinControls
              sectionKey={placingSection}
              label={g.label}
              boundary={boundaryBySection.get(placingSection) || null}
              estStart={g.start}
              estEnd={g.end}
              playheadSec={playheadSec()}
              maxSec={timelineDuration}
              onCommitEdge={(field, sec, typed) => setSectionEdge(placingSection, field, sec, typed)}
              onUnpin={() => { unpinSection(placingSection); setPlacingSection(null); }}
              status={secStatus}
            />
          );
        })()}

        {/* Candidate anchors picker — swap which render's timing feeds the roast.
            delivery_anchors (the active set the roast reads) is the only thing the
            pipeline consumes; candidate_anchors is the side store of per-render
            snapshots. Load = copy a candidate into the active slot. Save current =
            snapshot the active anchors as a new candidate tagged to this render. */}
        <div className="flex items-center gap-1 ml-1 pl-2 border-l border-white/10">
          <select
            value={selCand}
            onChange={(e) => setSelCand(Number(e.target.value))}
            disabled={!candidates.length}
            className="font-mono text-[9px] bg-[#0b0e14] border border-white/15 rounded px-1.5 py-1 text-white/70 max-w-[140px]"
            title="Saved per-render anchor sets"
          >
            {!candidates.length && <option value={0}>no candidates</option>}
            {candidates.map((c, i) => {
              const tag = c.label || (c.suno_link ? c.suno_link.split('/').pop().slice(0, 12) : `Candidate ${i + 1}`);
              return <option key={i} value={i}>{tag} · {c.anchors?.length || 0}⚓</option>;
            })}
          </select>
          <button
            onClick={() => loadCandidate(selCand)}
            disabled={!candidates.length || selCand >= candidates.length}
            className="font-mono text-[9px] px-2 py-1 rounded border border-white/15 text-white/70 hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed"
            title="Load the selected candidate's anchors into the active slot"
          >
            LOAD
          </button>
          <button
            onClick={saveCandidate}
            disabled={!anchors.length}
            className="font-mono text-[9px] px-2 py-1 rounded border border-white/15 text-white/70 hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed"
            title="Save the current anchors as a new render candidate"
          >
            SAVE AS
          </button>
          {candStatus && (
            <span className={`font-mono text-[9px] ${candStatus === 'saving' ? 'text-white/40' : candStatus === 'saved' ? 'text-emerald-400' : candStatus === 'loaded' ? 'text-cyan-400' : 'text-red-400'}`}>
              {candStatus === 'saving' ? '…' : candStatus === 'saved' ? 'saved ✓' : candStatus === 'loaded' ? 'loaded ✓' : 'failed'}
            </span>
          )}

          <button
            onClick={handleInsertAtPlayhead}
            disabled={!intentMeta?.lyrics || integrity.mismatch || insertStatus === 'saving'}
            className="font-mono text-[9px] px-2 py-1 rounded border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/10 flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed"
            title="Insert a new lyric line at the playhead position (mints a stable line_id)"
          >
            <Plus className="w-2.5 h-2.5" /> INSERT
          </button>
          {insertStatus && (
            <span className={`font-mono text-[9px] ${insertStatus === 'saving' ? 'text-white/40' : insertStatus === 'saved' ? 'text-emerald-400' : insertStatus === 'repaired' ? 'text-cyan-400' : 'text-red-400'}`}>
              {insertStatus === 'saving' ? '…' : insertStatus === 'saved' ? 'inserted ✓' : insertStatus === 'repaired' ? 'repaired ✓' : 'failed'}
            </span>
          )}
          <button
            onClick={handleSyncLyrics}
            disabled={dirtyLines.size === 0 || lyricSyncStatus === 'saving'}
            className="font-mono text-[9px] px-2 py-1 rounded border flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed"
            style={{
              borderColor: dirtyLines.size > 0 ? 'rgba(251,191,36,0.5)' : 'rgba(255,255,255,0.15)',
              color: dirtyLines.size > 0 ? '#fbbf24' : 'rgba(255,255,255,0.7)',
              background: dirtyLines.size > 0 ? 'rgba(251,191,36,0.08)' : 'transparent',
            }}
            title={dirtyLines.size > 0 ? 'Sync pending lyric edits back to the intent lyrics' : 'No pending lyric edits'}
          >
            <RefreshCw className={'w-2.5 h-2.5' + (lyricSyncStatus === 'saving' ? ' animate-spin' : '')} />
            SYNC LYRICS{dirtyLines.size > 0 ? ' (' + dirtyLines.size + ')' : ''}
          </button>
          {lyricSyncStatus && (
            <span className={`font-mono text-[9px] ${lyricSyncStatus === 'saving' ? 'text-white/40' : lyricSyncStatus === 'saved' ? 'text-emerald-400' : 'text-red-400'}`}>
              {lyricSyncStatus === 'saving' ? '…' : lyricSyncStatus === 'saved' ? 'synced ✓' : 'sync failed'}
            </span>
          )}

          <button
            onClick={handleRefreshOrder}
            disabled={!intentMeta?.lyrics || integrity.mismatch || !anchors.length || anchors.length < 2 || refreshStatus === 'saving'}
            className="font-mono text-[9px] px-2 py-1 rounded border border-violet-500/40 text-violet-300 hover:bg-violet-500/10 flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed"
            title="Re-sort anchored lines chronologically within each section. Unanchored lines stay in place; sections never reorder."
          >
            <ArrowUpDown className="w-2.5 h-2.5" /> REFRESH ORDER
          </button>
          {refreshStatus && (
            <span className={`font-mono text-[9px] ${refreshStatus === 'saving' ? 'text-white/40' : refreshStatus === 'refreshed' ? 'text-emerald-400' : refreshStatus === 'nochange' ? 'text-white/40' : refreshStatus === 'cross_section' ? 'text-amber-400' : 'text-red-400'}`}>
              {refreshStatus === 'saving' ? '…' : refreshStatus === 'refreshed' ? 'reordered ✓' : refreshStatus === 'nochange' ? 'already in order' : refreshStatus === 'cross_section' ? 'same section only' : 'failed'}
            </span>
          )}
        </div>

        {/* Player console — play/pause + restart, right beside APPLY.
            Lets the artist stop/loop the song while pinning lyric anchors
            without reaching up to the full AudioPlayer bar. */}
        {onPlayPause && (
          <div className="flex items-center gap-1 ml-1 pl-2 border-l border-white/10">
            <button
              onClick={onPlayPause}
              className="flex items-center justify-center w-9 h-9 rounded-md bg-[#d4ff00] text-black hover:bg-[#bfe000] transition"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 translate-x-0.5" />}
            </button>
            <button
              onClick={onRestart}
              className="flex items-center justify-center w-9 h-9 rounded-md border border-white/20 text-white/70 hover:bg-white/5 transition"
              title="Restart from beginning"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <span className="font-mono text-[9px] text-white/40 ml-1">{fmt(playhead)}</span>
          </div>
        )}

        {placing != null ? (
          <span className="font-mono text-[9px] text-cyan-400 ml-auto">active: line {placing} · anchor at playhead</span>
        ) : (
          <span className="font-mono text-[9px] text-white/40 ml-auto">click a lyric line, scrub to where you hear it, then APPLY</span>
        )}
      </div>

      {/* per-word ticks (only when zoomed in) */}
      {showWords && (
        <div className="relative border-t border-white/5 bg-black/30" style={{ height: WORD_ROW_H }}>
          {prediction?.lines.map(l => {
            const visibleWords = (l.words || []).filter(w => w.predicted_onset_sec >= zStart && w.predicted_onset_sec <= zEnd);
            return visibleWords.map((w, wi) => {
              const pct = secToPct(w.predicted_onset_sec);
              const sigColor = {
                sustained: '#f59e0b', drawn_out: '#a78bfa', broken: '#60a5fa',
                compressed_elided: '#22d3ee', stressed_peak: '#ef4444',
                terminal_landed: '#34d399', normal: 'rgba(255,255,255,0.5)',
              }[w.predicted_signature] || 'rgba(255,255,255,0.5)';
              return (
                <div key={`${l.line_index}-${wi}`} className="absolute top-1" style={{ left: `${pct}%`, transform: 'translateX(-50%)' }}>
                  <div style={{ width: 0, height: 6, borderLeft: `1px solid ${sigColor}` }} />
                  <span className="font-mono text-[8px] whitespace-nowrap" style={{ color: sigColor }}>{w.word.slice(0, 8)}</span>
                </div>
              );
            });
          })}
        </div>
      )}

      {/* legend + divergence summary */}
      <div className="flex items-center gap-3 px-3 py-1.5 border-t border-white/5 text-[9px] font-mono flex-wrap">
        <span className="text-cyan-400">━ anchored</span>
        <span className="text-blue-400">┄ interpolated</span>
        <span className="text-white/40">┄ estimated (bar-math)</span>
        <span className="text-emerald-400">▮ measured phrase</span>
        <span className="text-cyan-300">▤ pinned section</span>
        <span className="text-red-400 flex items-center gap-0.5"><AlertTriangle className="w-2.5 h-2.5" /> divergent (&gt;{DIVERGENCE_SEC}s)</span>
        {divergences.length > 0 && (
          <span className="ml-auto text-white/50">
            {divergences.filter(d => d.status === 'aligned').length} aligned · {divergences.filter(d => d.status === 'near').length} near · {divergences.filter(d => d.status === 'divergent').length} divergent
          </span>
        )}
      </div>
    </div>
    </DragDropContext>
  );
}