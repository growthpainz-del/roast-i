// Timing Audit — the pre-roast per-line syllable-grid + onset-source audit.
//
// Runs BEFORE the roaster LLM call so its output can be (a) persisted on the
// Analysis record and (b) injected into the roast prompt. The audit combines
// two axes per lyric line:
//   1. ONSET SOURCE — where the line's start/end time came from, in trust order:
//        authored     → artist-pasted timed_lyrics (declared truth, verbatim)
//        anchored     → declared_intent.delivery_anchors pinned THIS line (graph
//                       tap in Vocal DAWgI) — never AI-generated, same trust tier
//                       as authored, just a different input mechanism
//        spectral     → SpecNo-measured vocal onset (measured truth; local_dsp is
//                       NOT authoritative for onsets, same rule as peaks elsewhere)
//        interpolated → sits between two artist anchors (delivery_prediction linearly
//                       interpolates the real endpoints) — bounded, not raw bar-math,
//                       but not directly measured for this line either
//        predicted    → delivery_prediction bar-math estimate/extrapolation — no
//                       anchor or measurement grounds this line at all
//      Anchors and spectral onsets both come through delivery_prediction.lines[].
//      confidence_status (anchored/interpolated/extrapolated/estimated) — collapsing
//      all of it to one 'predicted' bucket would hide that an anchored line is
//      artist ground truth, not a guess.
//   2. SYLLABLE GRID — 16-slot beat-grid capacity at declared BPM
//        FIT / OVERFLOW / DEAD ZONE per line (reuses syllableMath capacity math)
//
// The source tag lets the roast commentary distinguish MEASURED drift (authored
// / spectral) from ESTIMATED drift (predicted) — a predicted-onset gap is not a
// production failure, an authored-onset gap is a delivery error.
//
// This is the persisted twin of the live TimingAuditPanel/PhoneticsTab display
// audit (syllableMath.timingAudit / phoneticsEngine.timingAuditV2), which until
// now only ran client-side in useMemo for display and was never persisted or
// passed into the roast.

import { lineWeight, syllableCapacityPerBar, severityBand } from '@/utils/syllableMath';
import { buildDeliveryPrediction } from '@/lib/deliveryPrediction';

// ─── .lrc / .srt parsing ────────────────────────────────────────────────────

function normText(s) {
  return String(s || '')
    .replace(/\[[^\]]*\]/g, '')   // strip inline [tags] / [section headers]
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function tsToSec(ts) {
  // Accepts any of: ss.xx, mm:ss.xx, or hh:mm:ss.xxx / hh:mm:ss,xxx (standard
  // SRT — ALWAYS three colon-separated segments, hours included even when '00').
  // Splits generically on ':' instead of assuming a fixed 2-segment shape, so
  // real .srt exports (hh:mm:ss,mmm) parse correctly instead of silently
  // dropping the hours/seconds and reading only the leading minutes as seconds.
  if (ts == null) return null;
  const parts = String(ts).trim().split(':');
  if (parts.length === 0 || parts.some(p => !/^\d+([.,]\d+)?$/.test(p))) return null;
  const nums = parts.map((p, i) => parseFloat(i === parts.length - 1 ? p.replace(',', '.') : p));
  if (nums.some(n => !Number.isFinite(n))) return null;
  let seconds = 0;
  for (let i = 0; i < nums.length; i++) {
    seconds += nums[i] * Math.pow(60, nums.length - 1 - i); // rightmost=sec, then min, then hr
  }
  return seconds;
}

// Parse a pasted .lrc or .srt block into [{ line_index, text, start_sec, end_sec }].
// line_index is assigned by matching each entry's text to a lyric line; entries
// with no lyric match fall back to ordinal position. Returns [] when unparseable.
export function parseLrcSrt(rawText, lyricsText) {
  if (!rawText || !String(rawText).trim()) return [];
  const raw = String(rawText).trim();

  const lyricLines = String(lyricsText || '')
    .split('\n')
    .map(l => l.replace(/\[[^\]]*\]/g, '').trim())
    .filter(l => l.length > 0);
  const normLyrics = lyricLines.map(normText);

  const entries = [];
  // A literal "-->" arrow is the distinctive SRT marker regardless of whether
  // timestamps carry hh:mm:ss or mm:ss segments (LRC never contains one).
  const isSrt = /-->/.test(raw);

  if (isSrt) {
    const blocks = raw.split(/\n\s*\n/);
    for (const block of blocks) {
      const lines = block.split('\n').filter(l => l.trim());
      if (lines.length < 2) continue;
      // drop the leading index line if it's purely numeric
      let i = 0;
      if (/^\d+$/.test(lines[0].trim())) i = 1;
      const timeLine = lines[i];
      const tm = timeLine.match(/([\d:.,]+)\s*-->\s*([\d:.,]+)/);
      if (!tm) continue;
      const start = tsToSec(tm[1]);
      const end = tsToSec(tm[2]);
      const text = lines.slice(i + 1).join(' ').trim();
      if (start != null && text) entries.push({ text, start_sec: start, end_sec: end });
    }
  } else {
    // .lrc: [mm:ss.xx]text (possibly multiple timestamps on one line)
    for (const line of raw.split('\n')) {
      const matches = [...line.matchAll(/\[(\d{1,2}:\d{2}(?:[.:]\d{1,3})?)\]/g)];
      if (matches.length === 0) continue;
      const text = line.replace(/\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]/g, '').trim();
      for (const m of matches) {
        const start = tsToSec(m[1]);
        if (start != null && text) entries.push({ text, start_sec: start, end_sec: null });
      }
    }
    // lrc has no end timestamps — derive each end as the next entry's start
    for (let i = 0; i < entries.length; i++) {
      entries[i].end_sec = i + 1 < entries.length ? entries[i + 1].start_sec : entries[i].start_sec + 2;
    }
  }

  if (entries.length === 0) return [];

  // Assign line_index by matching text to lyric lines (first unused match).
  const used = new Set();
  const out = [];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const norm = normText(e.text);
    let lineIndex = -1;
    if (norm) {
      for (let j = 0; j < normLyrics.length; j++) {
        if (used.has(j)) continue;
        if (normLyrics[j] === norm || normLyrics[j].includes(norm) || norm.includes(normLyrics[j])) {
          lineIndex = j;
          used.add(j);
          break;
        }
      }
    }
    if (lineIndex < 0) lineIndex = i; // fallback: ordinal
    out.push({
      line_index: lineIndex,
      text: e.text,
      start_sec: Math.round(e.start_sec * 100) / 100,
      end_sec: e.end_sec != null ? Math.round(e.end_sec * 100) / 100 : null,
    });
  }
  return out;
}

// ─── effective timed_lyrics resolution ───────────────────────────────────────
// Authored (intent.timed_lyrics) wins verbatim; fall back to a snapshot of the
// delivery_prediction output so the field is never empty for a roast. The
// snapshot is a RESOLVED value (not persisted back onto the intent) so the
// authored/predicted source distinction stays honest.
export function resolveTimedLyrics(intent, deliveryPrediction) {
  const authored = Array.isArray(intent?.timed_lyrics) ? intent.timed_lyrics : [];
  if (authored.length > 0) return authored.map(a => ({
    line_index: a.line_index,
    text: a.text ?? '',
    start_sec: a.start_sec,
    end_sec: a.end_sec,
    source: 'authored',
  }));
  const lines = Array.isArray(deliveryPrediction?.lines) ? deliveryPrediction.lines : [];
  return lines.map(l => ({
    line_index: l.line_index,
    text: l.text ?? '',
    start_sec: l.predicted_start_sec,
    end_sec: l.predicted_end_sec,
    source: 'predicted',
  }));
}

// ─── spectral vocal-onset derivation (SpecNo only) ──────────────────────────
// For each line, find the max-energy bucket of the vocal element's time_series
// within the line's predicted window → that bucket's time is the measured onset.
// Only runs when the spectral scan is SpecNo-verified (local_dsp onsets are not
// authoritative — same rule as peaks). Returns a Map<line_index, onset_sec>.
export function deriveSpectralVocalOnsets(spectralAnalysis, deliveryPrediction) {
  if (!spectralAnalysis || spectralAnalysis.source !== 'specno') return null;
  const elements = Array.isArray(spectralAnalysis.elements) ? spectralAnalysis.elements : [];
  const vocal = elements.find(e => /vocal|lead_vocal|voice|vox|topline|sing/i.test(String(e.element || '')));
  const ts = vocal?.time_series;
  if (!Array.isArray(ts) || ts.length === 0) return null;
  const WINDOW = 0.25; // 250ms buckets
  const lines = Array.isArray(deliveryPrediction?.lines) ? deliveryPrediction.lines : [];
  const out = new Map();
  for (const l of lines) {
    const start = l.predicted_start_sec ?? 0;
    const end = l.predicted_end_sec ?? start + 1;
    let bStart = Math.max(0, Math.floor(start / WINDOW));
    let bEnd = Math.min(ts.length - 1, Math.floor(end / WINDOW));
    if (bEnd < bStart) bEnd = bStart;
    let maxVal = -Infinity, maxIdx = bStart;
    for (let b = bStart; b <= bEnd; b++) {
      if (ts[b] > maxVal) { maxVal = ts[b]; maxIdx = b; }
    }
    out.set(l.line_index, Math.round(maxIdx * WINDOW * 100) / 100);
  }
  return out;
}

// ─── flag mapping ───────────────────────────────────────────────────────────
// FIT = within 16-slot grid tolerance (|delta| <= 2); OVERFLOW = spillover
// (too many syllables); DEAD ZONE = under-filled (too few).
function gridFlag(delta) {
  if (delta == null || !isFinite(delta)) return 'FIT';
  if (delta > 2) return 'OVERFLOW';
  if (delta < -2) return 'DEAD ZONE';
  return 'FIT';
}

// ─── full pre-roast audit ───────────────────────────────────────────────────
// Returns { lines, summary } or null when there are no predicted lines / no BPM.
export function buildTimingAudit({ intent, deliveryPrediction, spectralAnalysis, bpm, densityProfile = 'standard' }) {
  const lines = Array.isArray(deliveryPrediction?.lines) ? deliveryPrediction.lines : [];
  if (lines.length === 0 || !bpm) return null;

  const timed = resolveTimedLyrics(intent, deliveryPrediction);
  const timedByLine = new Map();
  for (const t of timed) {
    if (t.start_sec != null) timedByLine.set(t.line_index, t);
  }
  const spectralOnsets = deriveSpectralVocalOnsets(spectralAnalysis, deliveryPrediction);

  const capPerBar = syllableCapacityPerBar(bpm, densityProfile);
  const barsPerLine = deliveryPrediction?.bars_per_line || 1;

  const out = lines.map(l => {
    const authored = timedByLine.get(l.line_index);
    let start, end, source;
    if (authored && authored.source === 'authored' && authored.start_sec != null) {
      start = authored.start_sec;
      end = authored.end_sec != null ? authored.end_sec : l.predicted_end_sec;
      source = 'authored';
    } else if (l.confidence_status === 'anchored') {
      // delivery_anchors pinned this exact line (Vocal DAWgI graph tap) — artist
      // ground truth, same trust tier as authored, ranks above algorithmic spectral.
      start = l.predicted_start_sec;
      end = l.predicted_end_sec;
      source = 'anchored';
    } else if (spectralOnsets && spectralOnsets.has(l.line_index)) {
      start = spectralOnsets.get(l.line_index);
      end = l.predicted_end_sec;
      source = 'spectral';
    } else if (l.confidence_status === 'interpolated') {
      // bounded between two real anchors, but not directly measured for this line
      start = l.predicted_start_sec;
      end = l.predicted_end_sec;
      source = 'interpolated';
    } else {
      start = l.predicted_start_sec;
      end = l.predicted_end_sec;
      source = 'predicted';
    }
    const syllables = l.syllable_count ?? Math.round(lineWeight(l.text || ''));
    const capacityNominal = l.capacity ?? (capPerBar * barsPerLine);
    // FIT/OVERFLOW/DEAD ZONE has to be judged against the window the artist
    // actually has, not the bar-math window the prediction assumed. authored
    // and spectral onsets routinely land later (or the line ends earlier)
    // than the nominal bar slot, compressing or expanding the real singing
    // window without changing the syllable count — a line squeezed to a
    // fraction of its bar must not still read as comfortably FIT just
    // because the untouched bar-math capacity said so. Scale capacity by how
    // much of the nominal window the measured window actually covers.
    const nominalStart = l.predicted_start_sec ?? start;
    const nominalEnd = l.predicted_end_sec ?? end;
    const nominalWindow = nominalEnd - nominalStart;
    const actualWindow = (end ?? nominalEnd) - (start ?? nominalStart);
    const windowRatio = nominalWindow > 0 && isFinite(actualWindow)
      ? Math.max(0, actualWindow / nominalWindow)
      : 1;
    const capacity = windowRatio !== 1
      ? Math.max(1, Math.round(capacityNominal * windowRatio))
      : capacityNominal;
    const delta = syllables - capacity;
    return {
      line_index: l.line_index,
      text: l.text || '',
      start_sec: Math.round((start ?? 0) * 100) / 100,
      end_sec: Math.round((end ?? start ?? 0) * 100) / 100,
      window_sec: Math.round(actualWindow * 100) / 100,
      syllables,
      capacity,
      capacity_nominal: capacityNominal,
      delta,
      flag: gridFlag(delta),
      source,
    };
  });

  const summary = {
    total: out.length,
    fit: out.filter(x => x.flag === 'FIT').length,
    overflow: out.filter(x => x.flag === 'OVERFLOW').length,
    dead_zone: out.filter(x => x.flag === 'DEAD ZONE').length,
    by_source: {
      authored: out.filter(x => x.source === 'authored').length,
      anchored: out.filter(x => x.source === 'anchored').length,
      spectral: out.filter(x => x.source === 'spectral').length,
      interpolated: out.filter(x => x.source === 'interpolated').length,
      predicted: out.filter(x => x.source === 'predicted').length,
    },
  };

  return { lines: out, summary };
}

// Convenience: build the delivery prediction + timing audit together for the
// roast orchestration (Home.jsx). Returns { timingAudit, deliveryPrediction }.
// densityProfile defaults to 'standard' (rap genre → 'rap' is the caller's call).
export function buildTimingAuditForRoast({ intent, spectralAnalysis, trackName, densityProfile = 'standard' }) {
  const bpm = Number(intent?.bpm) > 0 ? Number(intent.bpm) : 0;
  if (!bpm || !intent?.lyrics) return { timingAudit: null, deliveryPrediction: null };
  const deliveryPrediction = buildDeliveryPrediction({
    lyrics: intent.lyrics,
    bpm,
    arrangementStructure: intent?.arrangement_structure,
    trackName,
    anchors: Array.isArray(intent?.delivery_anchors) ? intent.delivery_anchors : undefined,
    sectionBoundaries: Array.isArray(intent?.section_boundaries) ? intent.section_boundaries : undefined,
  });
  const timingAudit = buildTimingAudit({ intent, deliveryPrediction, spectralAnalysis, bpm, densityProfile });
  return { timingAudit, deliveryPrediction };
}

// Render the audit as a compact context block for the roast prompt. Tagged per
// line with source so the LLM can tell measured drift from estimated drift.
export function buildTimingAuditContextBlock(timingAudit) {
  if (!timingAudit || !Array.isArray(timingAudit.lines) || timingAudit.lines.length === 0) return '';
  const s = timingAudit.summary || {};
  const header = `TIMING AUDIT (pre-roast · ${s.total} lines · ${s.fit} fit / ${s.overflow} overflow / ${s.dead_zone} dead zone · sources: ${s.by_source?.authored || 0} authored, ${s.by_source?.anchored || 0} anchored, ${s.by_source?.spectral || 0} spectral, ${s.by_source?.interpolated || 0} interpolated, ${s.by_source?.predicted || 0} predicted):`;
  const rows = timingAudit.lines.map(l => {
    const t = `${l.start_sec != null ? l.start_sec.toFixed(2) : '?'}-${l.end_sec != null ? l.end_sec.toFixed(2) : '?'}s`;
    const compressed = l.capacity !== l.capacity_nominal;
    const capNote = compressed ? ` (window ${l.window_sec}s, nominal cap ${l.capacity_nominal})` : '';
    return `L${l.line_index} [${l.source}] ${t} | ${l.syllables}/${l.capacity}${capNote} → ${l.flag} | "${(l.text || '').slice(0, 60)}"`;
  }).join('\n');
  return `${header}
${rows}
ROLE — this audit grounds lyric-timing commentary in measured vs estimated drift. These are RULES, not suggestions:
0. ENGAGEMENT REQUIRED: your commentary MUST include at least one specific citation from this audit (line number, timestamp, syllable/capacity ratio) for any track with 3+ authored/anchored/spectral lines available. Do not skip this block in favor of purely thematic commentary when real measured timing data exists — it is the whole reason this audit was built.
1. You MAY roast a timing flaw (OVERFLOW/DEAD ZONE) as a real delivery/production issue ONLY on source=authored, source=anchored, or source=spectral lines. These are measured or artist-confirmed.
2. You MUST NOT call a source=predicted line a timing mistake, a rushed pocket, a late entrance, or any variant thereof — it is bar-math with zero anchor or measurement behind it. Mentioning its flag as flavor is fine; framing it as an error is not.
3. source=interpolated is informative only — you may note it shapes the flow, but do not frame its drift as a mistake.
4. When a line's row shows a capNote (window Xs, nominal cap N), that means the real singing window got compressed or expanded by the measured onset and capacity was rescaled to match — the syllable count did NOT change. Roast THAT: "the pocket got squeezed to Xs," not "too many words crammed in." Never cite the nominal cap N as if it were the real ceiling.
5. Cite the actual numbers (syllables/capacity, window_sec) when you call out OVERFLOW or DEAD ZONE on an eligible line — no vague "timing felt off."
6. Trust order when lines compete for the same joke: authored = anchored > spectral > interpolated > predicted. Given two flagged lines, roast the higher-trust one.
- OVERFLOW = too many syllables for the grid (pocket-crowding). DEAD ZONE = under-filled.`;
}