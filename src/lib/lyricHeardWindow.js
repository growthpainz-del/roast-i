// Lyric heard-window for the co-listen room.
//
// Frenzy's lyric commentary must never get ahead of the playback: a hook that
// lands at 2:10 is off-limits while the playhead sits in verse 1. This cuts
// the lyric text the room shows her to what has actually been HEARD:
//  - TIMED source (preferred): the intent's timed_lyrics entries — a line is
//    heard once its start_sec has played.
//  - ESTIMATE fallback: no timing data exists, so lines are assumed to spread
//    evenly across the track (line i of C ≈ i/C). Labeled estimate and it
//    errs SHORT (floor), so an unheard tail line never slips through.
// Structural markers ([Verse], [Chorus], [SFX: ...]) are kept for context up
// to the last heard content line — future-section markers are dropped.

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const isStructural = (line) => /^\s*\[.*\]\s*$/.test(String(line || ''));

// heardLyricsUpTo({ lyrics, playheadSec, durationSec, timedLyrics }) → string | null
// Null = nothing heard yet (or no way to know) — the room shows NO lyric block,
// so no lyric commentary can exist.
export function heardLyricsUpTo({ lyrics, playheadSec, durationSec, timedLyrics }) {
  if (!lyrics) return null;
  const rawLines = String(lyrics).split('\n');
  const contentIdx = [];
  rawLines.forEach((l, i) => {
    if (!isStructural(l) && String(l).trim()) contentIdx.push(i);
  });
  if (contentIdx.length === 0) return null;

  const heardRaw = new Set();
  if (Array.isArray(timedLyrics) && timedLyrics.length > 0) {
    // Authored/predicted timing: a line is heard once its start has played
    // (+0.5s grace so the line currently being sung counts as heard).
    const heardTexts = new Set(
      timedLyrics
        .filter((t) => t && Number.isFinite(Number(t.start_sec)) && Number(t.start_sec) <= playheadSec + 0.5)
        .map((t) => norm(t.text))
    );
    contentIdx.forEach((ri) => {
      if (heardTexts.has(norm(rawLines[ri]))) heardRaw.add(ri);
    });
  } else if (Number.isFinite(durationSec) && durationSec > 0) {
    // ESTIMATE — no timing data: lines spread evenly across the track.
    const C = contentIdx.length;
    const heardCount = Math.floor((Math.max(0, playheadSec) / durationSec) * C);
    for (let k = 0; k < heardCount && k < C; k++) heardRaw.add(contentIdx[k]);
  } else {
    return null; // no duration and no timing — show nothing rather than everything
  }
  if (heardRaw.size === 0) return null;

  let last = -1;
  contentIdx.forEach((ri) => { if (heardRaw.has(ri)) last = ri; });
  const cut = rawLines
    .slice(0, last + 1)
    .filter((l, i) => heardRaw.has(i) || isStructural(l))
    .join('\n')
    .trim();
  return cut || null;
}