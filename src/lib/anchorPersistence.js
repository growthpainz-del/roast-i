import { base44 } from '@/api/base44Client';

// Shared anchor persistence — used by the DAWgI Active Anchor guide's
// delete/edit actions (the graph keeps its own in-component copy keyed to
// 'graph_tap' method; this one tags guide-origin changes 'guide'/'guide_edit').
//
// resolveWriteTargetId mirrors the graph's logic: prefer arch_id, fall back to
// track_name, both scoped to is_current + non-draft. Never trust the loaded id
// alone — after a version bump the wizard mints a new is_current record and the
// loaded id goes stale (the 2026-08-06 anchor-loss root cause).
export async function resolveWriteTargetId(intentMeta) {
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
  return intentMeta?.id || null;
}

// Append-only audit entries for the transition from -> to. predictedByLine is
// an optional Map<line_index, predicted_start_sec>; when present each 'set'
// entry freezes the drift datum (predicted vs anchored) at apply time, per the
// anchor_history schema. Method defaults to 'guide' for guide-origin changes.
export function auditEntriesFor(from, to, now, predictedByLine, trackName) {
  // Key by line_id (stable) when present, fall back to a line_index synthetic
  // key for legacy anchors minted before the line_id migration — same
  // transition-tolerant rule as applyAnchors. Keying by line_index alone here
  // would silently corrupt the audit trail once delivery_anchors moves to
  // line_id-keyed storage (the quiet bug this migration exists to prevent):
  // a re-pin would look like a remove+set pair under the wrong key, inflating
  // anchor_history with phantom entries instead of one clean 'set'.
  const anchorKey = a => {
    if (!a) return null;
    if (a.line_id != null) return a.line_id;
    if (a.line_index != null) return `__li:${a.line_index}`;
    return null;
  };
  const fromMap = new Map((from || []).map(a => [anchorKey(a), a]).filter(([k]) => k != null));
  const toMap = new Map((to || []).map(a => [anchorKey(a), a]).filter(([k]) => k != null));
  const entries = [];
  for (const a of (from || [])) {
    if (!toMap.has(anchorKey(a))) {
      const pred = predictedByLine?.get(a.line_index);
      entries.push({
        line_id: a.line_id ?? null, line_index: a.line_index, action: 'remove',
        anchored_start_sec: null, prev_start_sec: a.anchored_start_sec ?? null,
        predicted_start_sec: pred ?? null, delta_sec: null,
        set_by: 'artist', set_at: now, method: 'guide', track_name: trackName || '',
      });
    }
  }
  for (const a of (to || [])) {
    const f = fromMap.get(anchorKey(a));
    const isNew = !f;
    const isChanged = !!f && (f.anchored_start_sec ?? null) !== (a.anchored_start_sec ?? null);
    if (isNew || isChanged) {
      const pred = predictedByLine?.get(a.line_index);
      const delta = (pred != null && a.anchored_start_sec != null)
        ? Math.round((a.anchored_start_sec - pred) * 1000) / 1000 : null;
      entries.push({
        line_id: a.line_id ?? null, line_index: a.line_index, action: 'set',
        anchored_start_sec: a.anchored_start_sec,
        prev_start_sec: f ? (f.anchored_start_sec ?? null) : null,
        predicted_start_sec: pred ?? null, delta_sec: delta,
        set_by: 'artist', set_at: now, method: a.method || 'guide', track_name: trackName || '',
      });
    }
  }
  return entries.sort((a, b) => (a.line_index ?? 0) - (b.line_index ?? 0));
}

// Persist nextAnchors + appended audit entries to the resolved intent record.
// Returns { targetId, delivery_anchors, anchor_history } so the caller can
// update its local intentMeta snapshot in lockstep.
export async function persistAnchors({ intentMeta, prevAnchors, prevHistory, nextAnchors, predictedByLine }) {
  const now = new Date().toISOString();
  const trackName = intentMeta?.track_name || '';
  const taggedNext = (nextAnchors || []).map(a => ({
    ...a,
    set_by: a.set_by || 'artist',
    set_at: a.set_at || now,
    method: a.method || 'guide',
  }));
  const entries = auditEntriesFor(prevAnchors, taggedNext, now, predictedByLine, trackName);
  const targetId = await resolveWriteTargetId(intentMeta);
  if (!targetId) throw new Error('No intent record found to save anchors to');
  const update = { delivery_anchors: taggedNext };
  if (entries.length) update.anchor_history = [...(prevHistory || []), ...entries];
  await base44.entities.DeclaredIntent.update(targetId, update);
  return {
    targetId,
    delivery_anchors: taggedNext,
    anchor_history: update.anchor_history || (prevHistory || []),
  };
}

// Persist an edited full lyrics string to the resolved intent record, same
// arch_id-first / track_name-fallback / is_current+non-draft resolution as
// persistAnchors above (never trust a stale loaded id after a version bump).
// Snapshots the PREVIOUS lyrics into lyrics_version_history before
// overwriting — append-only, mirrors anchor_history — so an edit made from
// the Vocal DAWgI graph's inline line-editing gets the same safety net as
// edits made from the roast's VAULT LYRICS panel, tagged with a distinct
// source so the two origins stay distinguishable in the history.
export async function persistLyricEdits({ intentMeta, prevLyrics, nextLyrics }) {
  if (nextLyrics === prevLyrics) return { targetId: null, lyrics: prevLyrics, lyrics_version_history: intentMeta?.lyrics_version_history || [] };
  const now = new Date().toISOString();
  const targetId = await resolveWriteTargetId(intentMeta);
  if (!targetId) throw new Error('No intent record found to save lyrics to');
  const priorHistory = Array.isArray(intentMeta?.lyrics_version_history) ? intentMeta.lyrics_version_history : [];
  const snapshot = {
    lyrics: prevLyrics || '',
    version_label: intentMeta?.version || null,
    changed_at: now,
    source: 'dawgi_graph_line_edit',
  };
  const update = {
    lyrics: nextLyrics,
    lyrics_version_history: [...priorHistory, snapshot],
  };
  await base44.entities.DeclaredIntent.update(targetId, update);
  return { targetId, lyrics: nextLyrics, lyrics_version_history: update.lyrics_version_history };
}

// Persist an inserted lyric line: writes lyrics + line_ids ATOMICALLY (one
// update call — the two fields must never be written separately or they can
// desync, same bug class as piano lingering in style_spec after lock_map
// removal). Snapshots the PREVIOUS lyrics (and its line_ids) into
// lyrics_version_history (source 'dawgi_insert') so an insert is recoverable
// like any other lyric edit. Returns the new values so the graph can update
// its local intentMeta snapshot in lockstep.
export async function persistLyricLineInsert({ intentMeta, prevLyrics, nextLyrics, prevLineIds, nextLineIds }) {
  const now = new Date().toISOString();
  const targetId = await resolveWriteTargetId(intentMeta);
  if (!targetId) throw new Error('No intent record found to save insert to');
  const priorHistory = Array.isArray(intentMeta?.lyrics_version_history) ? intentMeta.lyrics_version_history : [];
  const snapshot = {
    lyrics: prevLyrics || '',
    line_ids: Array.isArray(prevLineIds) ? prevLineIds : [],
    version_label: intentMeta?.version || null,
    changed_at: now,
    source: 'dawgi_insert',
  };
  const update = {
    lyrics: nextLyrics,
    line_ids: nextLineIds,
    lyrics_version_history: [...priorHistory, snapshot],
  };
  await base44.entities.DeclaredIntent.update(targetId, update);
  return { targetId, lyrics: nextLyrics, line_ids: nextLineIds, lyrics_version_history: update.lyrics_version_history };
}

// Persist a Refresh Order: writes lyrics + line_ids + re-keyed delivery_anchors
// ATOMICALLY (one update — the three fields must never be written separately or
// they desync, same bug class as the insert's lyrics/line_ids pair). Anchors
// keep their line_id (stable) and pinned time; only line_index moves to the new
// position. Snapshots the PREVIOUS lyrics + line_ids into lyrics_version_history
// (source 'dawgi_refresh_order') so a reorder is recoverable like any lyric
// edit. anchor_history is NOT touched — Refresh Order changes line positions,
// not pinned times (no set/remove), so there is no artist-pin event to audit.
export async function persistRefreshOrder({ intentMeta, prevLyrics, nextLyrics, prevLineIds, nextLineIds, prevAnchors, nextAnchors }) {
  const now = new Date().toISOString();
  const targetId = await resolveWriteTargetId(intentMeta);
  if (!targetId) throw new Error('No intent record found to save refresh order to');
  const priorHistory = Array.isArray(intentMeta?.lyrics_version_history) ? intentMeta.lyrics_version_history : [];
  const snapshot = {
    lyrics: prevLyrics || '',
    line_ids: Array.isArray(prevLineIds) ? prevLineIds : [],
    version_label: intentMeta?.version || null,
    changed_at: now,
    source: 'dawgi_refresh_order',
  };
  const update = {
    lyrics: nextLyrics,
    line_ids: nextLineIds,
    delivery_anchors: nextAnchors,
    lyrics_version_history: [...priorHistory, snapshot],
  };
  await base44.entities.DeclaredIntent.update(targetId, update);
  return {
    targetId,
    lyrics: nextLyrics,
    line_ids: nextLineIds,
    delivery_anchors: nextAnchors,
    lyrics_version_history: update.lyrics_version_history,
  };
}