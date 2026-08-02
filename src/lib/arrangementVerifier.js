// Arrangement Structure Verifier — pure logic for checking a declared section
// timeline + gap slots against measured per-element 250ms windowed energy.
// Mirrors vocalDeliveryCurve.js: extract → compute → assess → table → summary.
//
// Consumes autoSample results (elements carrying .time_series) + the declared
// arrangement_structure sections + BPM. Produces a deterministic verdict table
// the roast prompt ingests as ground truth (so "brass punches land in the gaps"
// is something the system can actually check, not an LLM guess).
//
// Ordinal position is the stable key. start_sec/end_sec are optional hints;
// when absent the verifier splits the track duration proportionally across
// sections by ordinal order (Suno render lengths drift between takes, but
// section order stays stable).

import { extractVocalEnergySeries } from './vocalDeliveryCurve';

const WINDOW_SECONDS = 0.250;

// Fuzzy-match an element by name from autoSample results (case-insensitive).
export function findElementSeries(autoSampleResults, elementName) {
  if (!autoSampleResults || !elementName) return null;
  const target = elementName.toLowerCase().trim();
  const tokens = target.split(/\s+/).filter(w => w.length > 2);
  const direct =
    autoSampleResults.find(r => (r.element || '').toLowerCase() === target) ||
    autoSampleResults.find(r => (r.element || '').toLowerCase().includes(target)) ||
    (tokens.length
      ? autoSampleResults.find(r => {
          const el = (r.element || '').toLowerCase();
          return tokens.some(t => el.includes(t));
        })
      : null);
  if (!direct) return null;
  return { element: direct.element, timeSeries: direct.time_series || [], windowSeconds: WINDOW_SECONDS };
}

// Derive a section's time window (seconds). Three timing sources, in priority
// order, so the verdict never silently inherits drift from a declared structure
// that doesn't match the rendered audio:
//   1. transcript_verified — a synced lyric transcript gave this section a REAL
//      per-line onset (anchored/interpolated line). Ground truth.
//   2. declared            — the artist's start_sec/end_sec hint. An estimate that
//      drifts when the render length differs from what was declared.
//   3. estimated           — no hint; split the measured audio duration
//      proportionally across sections by ordinal order.
export function deriveSectionWindow(section, sections, durationSec, transcriptStart = null) {
  if (transcriptStart != null && Number.isFinite(transcriptStart)) {
    const end = section.end_sec != null && Number.isFinite(section.end_sec)
      ? Math.min(section.end_sec, durationSec)
      : durationSec;
    return {
      startSec: transcriptStart,
      endSec: Math.max(end, transcriptStart + WINDOW_SECONDS),
      timingSource: 'transcript_verified',
    };
  }
  if (
    section.start_sec != null && section.end_sec != null &&
    section.end_sec > section.start_sec
  ) {
    return { startSec: section.start_sec, endSec: Math.min(section.end_sec, durationSec), timingSource: 'declared' };
  }
  const sorted = [...sections].sort((a, b) => (a.ordinal ?? 0) - (b.ordinal ?? 0));
  const idx = Math.max(0, sorted.findIndex(s => s.ordinal === section.ordinal));
  const n = sorted.length || 1;
  return { startSec: (idx / n) * durationSec, endSec: ((idx + 1) / n) * durationSec, timingSource: 'estimated' };
}

// Normalize a section name for matching: lowercase, strip non-alphanumerics.
function normSection(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}
// Base name with trailing ordinal number stripped, so "chorus" / "chorus 2" /
// "pre-chorus 3" share the base "chorus" / "prechorus" for occurrence matching.
function baseSectionName(s) {
  return normSection(s).replace(/\d+$/, '');
}

// Map declared arrangement sections to real per-line onsets from a synced
// transcript (delivery_prediction.lines), using OCCURRENCE-BASED matching so
// repeated sections line up correctly even when the lyrics reuse the same
// [header]. The Nth transcript group whose base name matches maps to the Nth
// arrangement section with that base (by ordinal order) — so the 1st lyric
// [CHORUS] maps to arrangement "chorus" and the 2nd to "chorus 2", even though
// the lyrics say [CHORUS] both times. Only anchored/interpolated lines (real
// timestamps) upgrade the timing source; estimated/extrapolated lines carry
// the same drift as the declared structure and are skipped.
export function buildTranscriptSectionMap(sections, transcriptLines) {
  const map = new Map();
  if (!Array.isArray(sections) || !Array.isArray(transcriptLines) || !transcriptLines.length) return map;

  // Arrangement sections grouped by base name, each group ordered by ordinal so
  // occurrence index maps to ordinal order.
  const arrByBase = new Map();
  sections.forEach(s => {
    if (!s?.name) return;
    const base = baseSectionName(s.name);
    if (!arrByBase.has(base)) arrByBase.set(base, []);
    arrByBase.get(base).push(s);
  });
  for (const arr of arrByBase.values()) arr.sort((a, b) => (a.ordinal ?? 0) - (b.ordinal ?? 0));

  // Walk transcript lines; a group boundary = the section string changes. The
  // first line of each group carries that group's onset.
  let curSection = null;
  const occByBase = new Map();
  for (const l of transcriptLines) {
    if (!l || l.section == null) continue;
    if (l.section !== curSection) {
      curSection = l.section;
      const base = baseSectionName({ name: l.section });
      const occ = (occByBase.get(base) || 0) + 1;
      occByBase.set(base, occ);
      const arr = arrByBase.get(base);
      const arrSection = arr && arr[occ - 1];
      if (arrSection && (l.confidence_status === 'anchored' || l.confidence_status === 'interpolated') && Number.isFinite(l.predicted_start_sec)) {
        map.set(String(arrSection.name).toLowerCase(), l.predicted_start_sec);
      }
    }
  }
  return map;
}

function seriesWindowIndices(series, startSec, endSec) {
  const startIdx = Math.max(0, Math.floor(startSec / WINDOW_SECONDS));
  const endIdx = Math.min(series.length - 1, Math.ceil(endSec / WINDOW_SECONDS));
  return { startIdx, endIdx };
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

// Detect vocal low-energy windows (gaps) within a section window.
// A gap = vocal energy below 60% of the section's median vocal energy, held
// for at least one window. Returns array of { startSec, endSec }.
export function detectVocalGaps(vocalSeries, startSec, endSec) {
  if (!vocalSeries || vocalSeries.timeSeries.length === 0) return [];
  const series = vocalSeries.timeSeries;
  const { startIdx, endIdx } = seriesWindowIndices(series, startSec, endSec);
  const slice = series.slice(startIdx, endIdx + 1);
  if (slice.length < 2) return [];
  const med = median(slice);
  const floor = med * 0.6;
  const gaps = [];
  let inGap = false;
  let gapStart = 0;
  for (let i = 0; i < slice.length; i++) {
    if (slice[i] < floor) {
      if (!inGap) { inGap = true; gapStart = i; }
    } else if (inGap) {
      const gs = (startIdx + gapStart) * WINDOW_SECONDS;
      const ge = (startIdx + i) * WINDOW_SECONDS;
      if (ge - gs >= WINDOW_SECONDS) gaps.push({ startSec: gs, endSec: ge });
      inGap = false;
    }
  }
  if (inGap) {
    const gs = (startIdx + gapStart) * WINDOW_SECONDS;
    const ge = (startIdx + slice.length) * WINDOW_SECONDS;
    if (ge - gs >= WINDOW_SECONDS) gaps.push({ startSec: gs, endSec: ge });
  }
  return gaps;
}

// Check whether a fill element's energy peaks land inside the vocal gap windows.
// Returns { status, note, peakCount, inGapCount }.
export function checkFillLandsInGap(fillSeries, gapWindows, startSec, endSec) {
  if (!fillSeries || fillSeries.timeSeries.length === 0) {
    return { status: 'FAIL', note: 'Fill element not found in spectral data', peakCount: 0, inGapCount: 0 };
  }
  if (gapWindows.length === 0) {
    return { status: 'N/A', note: 'No vocal gaps detected in section — fill landing not checkable', peakCount: 0, inGapCount: 0 };
  }
  const series = fillSeries.timeSeries;
  const { startIdx, endIdx } = seriesWindowIndices(series, startSec, endSec);
  const slice = series.slice(startIdx, endIdx + 1);
  if (slice.length < 2) {
    return { status: 'N/A', note: 'Section window too short to measure', peakCount: 0, inGapCount: 0 };
  }
  const med = median(slice);
  const peakThreshold = Math.max(med * 1.6, 0.02);
  let peakCount = 0;
  let inGapCount = 0;
  for (let i = 0; i < slice.length; i++) {
    if (slice[i] >= peakThreshold) {
      peakCount++;
      const t = (startIdx + i) * WINDOW_SECONDS;
      const inGap = gapWindows.some(g => t >= g.startSec - WINDOW_SECONDS && t <= g.endSec + WINDOW_SECONDS);
      if (inGap) inGapCount++;
    }
  }
  if (peakCount === 0) {
    return { status: 'FAIL', note: 'Fill element never fires in this section', peakCount: 0, inGapCount: 0 };
  }
  const ratio = inGapCount / peakCount;
  if (ratio >= 0.6) return { status: 'PASS', note: `${inGapCount}/${peakCount} fill peaks land in vocal gaps`, peakCount, inGapCount };
  if (ratio >= 0.3) return { status: 'WARN', note: `Only ${inGapCount}/${peakCount} fill peaks land in gaps — some fire over the vocal`, peakCount, inGapCount };
  return { status: 'FAIL', note: `${inGapCount}/${peakCount} fill peaks in gaps — fill fires mostly over the vocal, not in the gaps`, peakCount, inGapCount };
}

// Section energy expectations: declared character → expected mean-energy band
// (relative to the loudest element in the section).
const ENERGY_BANDS = {
  sparse: [0, 0.25],
  simmer: [0.15, 0.45],
  full: [0.35, 0.8],
  build: [0.2, 0.7],
  explode: [0.6, 1.1],
  breakdown: [0.05, 0.3],
  drift: [0.1, 0.4],
};

// Assess a section's measured energy against its declared character.
export function assessSectionEnergy(section, allSeries, startSec, endSec) {
  if (!allSeries.length) return { status: 'N/A', note: 'No spectral data' };
  const measured = allSeries.map(s => {
    const { startIdx, endIdx } = seriesWindowIndices(s.timeSeries, startSec, endSec);
    const slice = s.timeSeries.slice(startIdx, endIdx + 1);
    if (!slice.length) return 0;
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  });
  const mean = measured.reduce((a, b) => a + b, 0) / measured.length;
  const max = Math.max(...measured, 0.001);
  const rel = mean / max;
  const band = ENERGY_BANDS[section.energy] || [0, 1.1];
  if (rel >= band[0] && rel <= band[1]) {
    return { status: 'PASS', note: `measured density ${rel.toFixed(2)} matches "${section.energy}" band`, rel };
  }
  if (rel < band[0]) {
    return { status: 'WARN', note: `measured density ${rel.toFixed(2)} sparser than declared "${section.energy}"`, rel };
  }
  return { status: 'WARN', note: `measured density ${rel.toFixed(2)} denser than declared "${section.energy}"`, rel };
}

// Build the full arrangement table: per-section energy + per-gap-slot fill landing.
// `transcript` is an optional delivery_prediction object (or its `lines` array).
// When its lines carry real (anchored/interpolated) per-line onsets, section
// boundaries are derived from those onsets instead of the declared start_sec —
// killing the drift that grows across the track when the render length doesn't
// match the declared structure. Each row carries a `timing_source` flag so
// downstream consumers know which windows to trust.
export function buildArrangementTable(sections, autoSampleResults, transcript = null) {
  if (!Array.isArray(sections) || sections.length === 0 || !autoSampleResults || autoSampleResults.length === 0) return [];
  const durationSec = (autoSampleResults[0]?.time_series?.length || 0) * WINDOW_SECONDS;
  if (durationSec <= 0) return [];
  const transcriptLines = transcript?.lines || (Array.isArray(transcript) ? transcript : null);
  const transcriptStartBySection = buildTranscriptSectionMap(sections, transcriptLines);
  const vocal = extractVocalEnergySeries(autoSampleResults);
  const allSeries = autoSampleResults
    .map(r => ({ element: r.element, timeSeries: r.time_series || [] }))
    .filter(s => s.timeSeries.length);
  const table = sections
    .slice()
    .sort((a, b) => (a.ordinal ?? 0) - (b.ordinal ?? 0))
    .map(section => {
      const tStart = transcriptStartBySection.get(String(section.name || '').toLowerCase()) ?? null;
      const { startSec, endSec, timingSource } = deriveSectionWindow(section, sections, durationSec, tStart);
      const energy = assessSectionEnergy(section, allSeries, startSec, endSec);
      const gaps = vocal ? detectVocalGaps(vocal, startSec, endSec) : [];
      const gapChecks = (section.gap_slots || []).map(slot => {
        const fillSeries = findElementSeries(autoSampleResults, slot.fill_element);
        const landing = checkFillLandsInGap(fillSeries, gaps, startSec, endSec);
        return { ...slot, fillFound: !!fillSeries, landing };
      });
      return {
        ordinal: section.ordinal,
        name: section.name || `Section ${section.ordinal}`,
        energy: section.energy || null,
        window: { startSec: round(startSec), endSec: round(endSec) },
        timing_source: timingSource || 'estimated',
        declared_end_sec: (section.end_sec != null && Number.isFinite(section.end_sec)) ? round(section.end_sec) : null,
        energyCheck: energy,
        gapCount: gaps.length,
        gapChecks,
      };
    });
  return table;
}

// Aggregate summary for header cards. Includes the runtime mismatch block
// (declared total vs measured audio duration) and an overall timing_source so
// downstream consumers know whether the section windows are transcript-verified
// or estimated.
export function buildArrangementSummary(table) {
  if (!table || table.length === 0) {
    return { sections: 0, energyPass: 0, gapPass: 0, gapFail: 0, gapWarn: 0, gapNA: 0, timing_source: 'estimated', runtime: null };
  }
  let energyPass = 0, gapPass = 0, gapWarn = 0, gapFail = 0, gapNA = 0;
  let verifiedCount = 0, declaredCount = 0;
  for (const s of table) {
    if (s.energyCheck?.status === 'PASS') energyPass++;
    if (s.timing_source === 'transcript_verified') verifiedCount++;
    else if (s.timing_source === 'declared') declaredCount++;
    for (const g of s.gapChecks) {
      const st = g.landing?.status;
      if (st === 'PASS') gapPass++;
      else if (st === 'WARN') gapWarn++;
      else if (st === 'FAIL') gapFail++;
      else gapNA++;
    }
  }
  const measuredTotal = Math.max(...table.map(s => s.window?.endSec ?? 0));
  const declaredTotal = Math.max(0, ...table.map(s => s.declared_end_sec ?? 0));
  const mismatch = declaredTotal - measuredTotal;
  const timing_source = verifiedCount === table.length
    ? 'transcript_verified'
    : (verifiedCount > 0 ? 'mixed' : (declaredCount === table.length ? 'declared' : 'estimated'));
  return {
    sections: table.length,
    energyPass, gapPass, gapWarn, gapFail, gapNA,
    timing_source,
    runtime: {
      declared_total_sec: round(declaredTotal),
      measured_total_sec: round(measuredTotal),
      mismatch_sec: round(mismatch),
      mismatch_flag: Math.abs(mismatch) > 2,
    },
  };
}

// Render a compact verdict string for the roast prompt (deterministic ground truth).
export function renderArrangementVerdict(table) {
  if (!table || table.length === 0) return '';
  const sum = buildArrangementSummary(table);
  const lines = table.map(s => {
    const e = s.energyCheck;
    const ts = s.timing_source === 'transcript_verified' ? ' [TRANSCRIPT-VERIFIED]'
      : s.timing_source === 'declared' ? ' [DECLARED-ESTIMATE]'
      : ' [ESTIMATED]';
    const gaps = s.gapChecks
      .map(g => `    • ${g.fill_element}${g.character ? ` (${g.character})` : ''}: ${g.landing.status} — ${g.landing.note}`)
      .join('\n');
    return `  [${s.ordinal}] ${s.name} (${s.energy || '?'}) window ${s.window.startSec}-${s.window.endSec}s${ts} | energy ${e.status} — ${e.note}${s.gapChecks.length ? '\n' + gaps : ''}`;
  });
  const runtimeLine = sum.runtime ? `
- RUNTIME: declared ${sum.runtime.declared_total_sec}s vs measured ${sum.runtime.measured_total_sec}s (mismatch ${sum.runtime.mismatch_sec > 0 ? '+' : ''}${sum.runtime.mismatch_sec}s${sum.runtime.mismatch_flag ? ' — DRIFT > 2s, declared structure does not match rendered audio; section windows above use measured timing' : ''}). timing_source: ${sum.timing_source}` : '';
  return `DETERMINISTIC ARRANGEMENT VERIFIER (measured against 250ms per-element time-series):
- Sections checked: ${sum.sections} | section-energy PASS: ${sum.energyPass} | timing_source: ${sum.timing_source}
- Gap-slot fill landing → PASS: ${sum.gapPass} · WARN: ${sum.gapWarn} · FAIL: ${sum.gapFail} · N/A: ${sum.gapNA}${runtimeLine}
- Per section:
${lines.join('\n')}
VERIFIER DIRECTIVE: These are deterministic measurements, not LLM estimates. Section windows marked [TRANSCRIPT-VERIFIED] are pinned to real lyric onsets from a synced transcript — trust them. Windows marked [DECLARED-ESTIMATE] or [ESTIMATED] derive from the declared structure or proportional split and may drift from the render; weigh flags from those windows accordingly. A FAIL on a gap slot means the fill element's measured energy peaks do NOT land in the section's vocal low-energy windows — flag as production_issue with against_declared_intent: true, citing the measured peak/gap ratio. A PASS means the fill lands correctly — do not flag it. Do not contradict these measurements with editorial guesses.`;
}

function round(n) {
  return Math.round(n * 10) / 10;
}