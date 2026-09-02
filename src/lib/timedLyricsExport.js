// One-click timed-lyrics export for a track: fetch the latest DeclaredIntent that
// has lyrics + BPM + delivery anchors, build the PSDS delivery prediction, and
// trigger an .SRT download. Reuses the same export pipeline as the Vocal DAWgI
// captions panel (buildDeliveryPrediction -> buildCaptions -> toSRT) so the
// file is identical to what the graph produces — per-word pacing, anchor
// interpolation, estimated lines skipped by default (anchored/interpolated only).
import { base44 } from '@/api/base44Client';
import { buildDeliveryPrediction } from '@/lib/deliveryPrediction';
import { buildCaptions, toSRT, downloadCaptions } from '@/lib/captionsExport';

// `fallbackIntent` (optional) — the roast record's own declared_intent
// (SessionLibrary.report_data.declared_intent). Render candidates carry the
// render's Suno title as Analysis.track_name, but the roast's embedded
// declared_intent.track_name is the canonical song name the intent was filed
// under. Resolve by THAT (stable) name, not the render title — so a render
// titled "Fly daddy official1" still finds the "Fly Daddy, Give Me Wings"
// DeclaredIntent with its 45 anchors. suno_link is null across this catalog,
// so it can't be the key; the canonical name embedded in the roast is the
// stable identifier that actually exists in the data.
export async function downloadTimedLyricsSrt(trackName, fallbackIntent) {
  if (!trackName) return { ok: false, reason: 'no-track' };
  const canonicalName = (fallbackIntent && fallbackIntent.track_name) || trackName;
  let intents = [];
  let fetchFailed = false;
  try {
    intents = await base44.entities.DeclaredIntent.filter({ track_name: canonicalName }, '-created_date', 20);
  } catch (_) {
    fetchFailed = true;
  }
  // No DeclaredIntent under the canonical name (or lookup threw) — fall back to
  // the roast's own embedded declared_intent. It carries exactly what the
  // roast was scored against (lyrics, BPM, and roast-time anchors).
  if ((!intents || !intents.length) && fallbackIntent && fallbackIntent.lyrics && fallbackIntent.bpm) {
    intents = [fallbackIntent];
  }
  if ((!intents || !intents.length) && fetchFailed) return { ok: false, reason: 'fetch-failed' };
  if (!intents || !intents.length) return { ok: false, reason: 'no-intent' };

  // Prefer the most recent intent that has anchors + lyrics + BPM; fall back to
  // the newest with lyrics + BPM (bar-math only — will yield 0 usable cues, but
  // the caller can surface that).
  const usable =
    intents.find(i => i.lyrics && i.bpm && Array.isArray(i.delivery_anchors) && i.delivery_anchors.length > 0) ||
    intents.find(i => i.lyrics && i.bpm);
  if (!usable) return { ok: false, reason: 'no-lyrics-or-bpm' };

  const prediction = buildDeliveryPrediction({
    lyrics: usable.lyrics,
    bpm: usable.bpm,
    arrangementStructure: usable.arrangement_structure,
    trackName,
    anchors: usable.delivery_anchors,
    // Feed the persisted line_ids so the engine resolves anchors by their
    // stable identity (applyAnchors keys line_id first). Without this the
    // engine mints 'L'+ordinal fallback ids — a newly-inserted line carrying
    // its real line_id would miss idToIndex and fall back to line_index,
    // which is exactly when an inserted line can silently vanish from the
    // export after the line order shifts.
    lineIds: Array.isArray(usable.line_ids) ? usable.line_ids : null,
    sectionBoundaries: Array.isArray(usable.section_boundaries) ? usable.section_boundaries : undefined,
  });
  if (!prediction) return { ok: false, reason: 'prediction-failed' };

  // Default pass ships anchored/interpolated lines only. When the track has no
  // anchors yet, that yields 0 cues and no file downloads — frustrating for a
  // user who just wants the timed lyrics. Fall back to including estimated
  // (bar-math) lines so an SRT always lands; the caller notes they're estimates.
  let captions = buildCaptions(prediction);
  let usedEstimated = false;
  if (!captions.cues.length) {
    captions = buildCaptions(prediction, { includeEstimated: true });
    usedEstimated = true;
  }
  if (!captions.cues.length) return { ok: false, reason: 'no-usable-lines', skipped: captions.skipped, total: captions.total, audit: captions.audit || [] };

  const srt = toSRT(captions);
  const base = (trackName || 'track').replace(/[^a-z0-9_-]+/gi, '_').toLowerCase() || 'track';
  downloadCaptions(srt, `${base}.srt`, 'text/plain');
  return {
    ok: true,
    lines: captions.total,
    usable: captions.cues.filter(c => c.usable).length,
    skipped: captions.skipped,
    estimated: usedEstimated,
    flagged: captions.flagged || [],
    audit: captions.audit || [],
    version: usable.version,
  };
}