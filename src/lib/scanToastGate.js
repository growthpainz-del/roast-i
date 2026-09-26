// Scan-sourced spectral toasts for the co-listen room.
//
// Toasts (buried-vocal, low-mid mud) come ONLY from a SCAN result — the
// queue-time Spec-Sight Lab scan saved on the submission, or the in-browser
// Spec-Sight scan — never from the 250ms live analyzer, which stays
// display/timing only. The gate replays the scan's per-element time series
// at the playhead position and steps the SAME policy state machine the live
// analyzer path used (spectralFlagGate): relative vocal share-of-mix with a
// 2s sustain + 30s cooldown, and episode-gated mud.
//
// Series shapes handled (mirrors spectralSeparability's alignment rules):
//  - plain numeric arrays — in-browser Spec-Sight scans (250ms windows) and
//    saved scans (1s windows, per window_sec)
//  - {timestamp, energy} entries — Spec-Sight Lab server scans
//
// Energy scale: the vocal-share gate is RELATIVE (raw values, both sides of
// the ratio share the engine's scale). The mud gate is ABSOLUTE — server
// (specno-2026-09-26*) zone energies are normalized to approximate browser
// scale before hitting the 0.75 bar (engineEnergyScale).

import { stepSpectralFlags } from '@/lib/spectralFlagGate';
import { normalizeEnergy } from '@/lib/engineEnergyScale';
import { effectiveInseparablePairs } from '@/lib/spectralSeparability';

const entryEnergy = (p) => (typeof p === 'number' ? p : Number(p?.energy));

export function scanWindowSec(scan) {
  const w = Number(scan?.window_sec);
  return Number.isFinite(w) && w > 0 ? w : 0.25;
}

// An element/zone series energy at playhead time (seconds). Timestamped
// entries resolve to the latest entry at-or-before t; numeric arrays index
// by t / window_sec. Returns 0 outside the scan (before start / past end).
export function energyAt(series, tSec, winSec = 0.25) {
  if (!Array.isArray(series) || series.length === 0) return 0;
  if (series[0] && typeof series[0] === 'object' && series[0].timestamp != null) {
    let val = 0;
    for (const p of series) {
      if (!p || p.timestamp == null) continue;
      if (Number(p.timestamp) <= tSec + 1e-6) val = entryEnergy(p);
    }
    return Number.isFinite(val) ? val : 0;
  }
  const idx = Math.floor(tSec / winSec);
  if (idx < 0 || idx >= series.length) return 0;
  const v = entryEnergy(series[idx]);
  return Number.isFinite(v) ? v : 0;
}

// Stepped per playhead update while the track plays. `state` is caller-owned
// and mutated in place: { buriedState: {}, mudArmed: false }.
// Returns the newly fired flags (may be empty).
export function stepScanToastGate({ specScan, currentTime, playing, state, now = Date.now() }) {
  if (!specScan || !playing) return [];
  const winSec = scanWindowSec(specScan);
  const engineVersion = specScan.engine_version || null;
  const elements = (Array.isArray(specScan.elements) ? specScan.elements : []).filter(
    (e) => e && e.element && Array.isArray(e.time_series)
  );
  const elementMeasurements = elements.map((e) => ({
    element: e.element,
    measured_energy: energyAt(e.time_series, currentTime, winSec),
  }));
  // Mud only when the scan carries a low-mid zone series (native scans do;
  // slim saves keep zones when the lab sent them). Engine-normalized so a
  // hot server scan never false-saturates the browser-calibrated 0.75 bar.
  const lowMid = (Array.isArray(specScan.zones) ? specScan.zones : []).find(
    (z) => z && z.zone === 'low_mid' && Array.isArray(z.time_series)
  );
  const zoneData = lowMid
    ? [{ zone: 'low_mid', energy: normalizeEnergy(energyAt(lowMid.time_series, currentTime, winSec), engineVersion) }]
    : null;
  const { newFlags, mudArmed } = stepSpectralFlags({
    elementMeasurements,
    zoneData,
    currentTime,
    playing,
    buriedState: state.buriedState,
    mudArmed: state.mudArmed,
    now,
    // A scan with no readings over time falls back to declared-range overlap,
    // so a peak-and-energy-only lab scan can't back a pairwise toast.
    inseparablePairs: effectiveInseparablePairs(specScan),
  });
  state.mudArmed = mudArmed;
  return newFlags;
}