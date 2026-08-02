// One-click timed-lyrics export for a track: fetch the latest DeclaredIntent that
// has lyrics + BPM + delivery anchors, build the PSDS delivery prediction, and
// trigger an .SRT download. Reuses the same export pipeline as the Vocal DAWgI
// captions panel (buildDeliveryPrediction -> buildCaptions -> toSRT) so the
// file is identical to what the graph produces — per-word pacing, anchor
// interpolation, estimated lines skipped by default (anchored/interpolated only).
import { base44 } from '@/api/base44Client';
import { buildDeliveryPrediction } from '@/lib/deliveryPrediction';
import { buildCaptions, toSRT, downloadCaptions } from '@/lib/captionsExport';

export async function downloadTimedLyricsSrt(trackName) {
  if (!trackName) return { ok: false, reason: 'no-track' };
  let intents = [];
  try {
    intents = await base44.entities.DeclaredIntent.filter({ track_name: trackName }, '-created_date', 20);
  } catch (_) {
    return { ok: false, reason: 'fetch-failed' };
  }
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