// §2.2 — Element pre-scan. Browser-side band-energy pass that proposes a
// candidate element list BEFORE the artist has declared any lock_map entries.
//
// Reuses the proven autoSample DSP path (Web Audio decode + bandpass + FFT peak)
// instead of a Deno-native decoder: the browser already decodes MP3/M4A/WAV
// reliably, and the registry tables live in a frontend module a Deno function
// couldn't import. The scan feeds autoSample a SYNTHETIC lock_map built from
// FREQ_ZONES — one "element" per zone, hz_range = zone bounds — so the existing
// per-band energy + peak machinery runs unchanged with zero new DSP code.
//
// Registry match tier order (per proposed_elements schema description):
//   ratified_ground_truth → standard_range → generic_zone → unmatched
// Matches against freqData.jsx's RATIFIED_GROUND_TRUTH → VALIDATED_POCKETS.
//
// Output shape matches DeclaredIntent.proposed_elements exactly. This module
// NEVER writes to lock_map and NEVER sets proposed_range — the artist confirms
// a candidate into lock_map in the wizard, at which point proposed_range is
// stamped. Artist-sovereign: the system PROPOSES only.

import { autoSample } from '@/lib/spectralAnalysis';
import { FREQ_ZONES, VALIDATED_POCKETS, RATIFIED_GROUND_TRUTH } from '@/components/freq/freqData';

// Parse a FREQ_ZONES range string ('20–60Hz', '2kHz–5kHz', '250Hz–800Hz') → [lo, hi] in Hz.
// Handles en/em dashes and the 'k' kilo suffix per number.
function parseHzRange(rangeStr) {
  if (!rangeStr) return null;
  const norm = String(rangeStr)
    .replace(/[\u2012-\u2015]/g, '-') // en/em dashes → hyphen
    .replace(/\s+/g, '');
  const parts = norm.split('-').filter(Boolean);
  if (parts.length < 2) return null;
  const toHz = (s) => {
    const m = s.match(/([\d.]+)\s*(k)?/i);
    if (!m) return null;
    const n = parseFloat(m[1]);
    return Number.isFinite(n) ? (m[2] ? n * 1000 : n) : null;
  };
  const lo = toHz(parts[0]);
  const hi = toHz(parts[parts.length - 1]);
  if (lo == null || hi == null || hi <= lo) return null;
  return [lo, hi];
}

// Build the synthetic zone lock_map autoSample will scan against.
// One entry per FREQ_ZONES band, element name = zone name.
export function buildZoneLockMap() {
  return FREQ_ZONES.map((z) => {
    const r = parseHzRange(z.range);
    return { element: z.name, hz_range: r || [0, 0] };
  }).filter((e) => e.hz_range[1] > e.hz_range[0]);
}

// Match a measured peak against the registry tiers.
// Returns { registry_match, candidate_name, confidence_note }.
export function matchPeakToRegistry(measuredPeakHz, zoneName) {
  if (typeof measuredPeakHz !== 'number' || measuredPeakHz <= 0) {
    return {
      registry_match: 'unmatched',
      candidate_name: `${zoneName} (unconfirmed)`,
      confidence_note: 'No measurable peak in this zone.',
    };
  }

  // Tier 1 — ratified_ground_truth: an instrument whose ratified_hz_range
  // contains the measured peak AND (ideally) has a benchmark peak within ±15Hz.
  // LOCKED-status ranges with a contained peak also qualify — they're frozen
  // ground truth even without a benchmark on this exact frequency.
  const instruments = RATIFIED_GROUND_TRUTH?.instruments || {};
  let bestRatified = null;
  for (const [name, inst] of Object.entries(instruments)) {
    const rng = inst.ratified_hz_range;
    if (!Array.isArray(rng) || measuredPeakHz < rng[0] || measuredPeakHz > rng[1]) continue;
    const bench = (inst.benchmarks || []).find(
      (b) => typeof b.measured_peak_hz === 'number' && Math.abs(b.measured_peak_hz - measuredPeakHz) <= 15
    );
    if (bench || inst.verification_status === 'LOCKED') {
      // Prefer a match with a close benchmark over a generic LOCKED-range hit.
      if (!bestRatified || bench) {
        bestRatified = {
          registry_match: 'ratified_ground_truth',
          candidate_name: name,
          confidence_note: `Ratified ground-truth ${name} (${rng[0]}–${rng[1]}Hz).`,
        };
      }
    }
  }
  if (bestRatified) return bestRatified;

  // Tier 2 — standard_range: a VALIDATED_POCKETS entry whose hz_range contains the peak.
  for (const p of VALIDATED_POCKETS) {
    const [lo, hi] = p.hz_range || [];
    if (typeof lo !== 'number' || typeof hi !== 'number') continue;
    if (measuredPeakHz >= lo && measuredPeakHz <= hi) {
      return {
        registry_match: 'standard_range',
        candidate_name: p.element,
        confidence_note: `Validated pocket ${p.element} (${lo}–${hi}Hz, ${p.verdict}).`,
      };
    }
  }

  // Tier 3 — generic_zone: the peak measured cleanly inside a zone, but no
  // registry hit. The artist names the element manually on confirm.
  return {
    registry_match: 'generic_zone',
    candidate_name: `${zoneName} (unconfirmed)`,
    confidence_note: `Peak ${Math.round(measuredPeakHz)}Hz in ${zoneName} — no registry hit, name the element on confirm.`,
  };
}

// Run the full pre-scan: synthetic zone map → autoSample → registry match → proposed_elements.
// Filters out zones with no measurable peak/energy (silent bands) so the artist
// only sees candidates that actually registered in the audio.
export async function runElementPreScan(audioBuffer) {
  if (!audioBuffer) throw new Error('No audio loaded for pre-scan.');
  const zoneMap = buildZoneLockMap();
  if (zoneMap.length === 0) throw new Error('No frequency zones available for pre-scan.');

  const results = await autoSample(audioBuffer, zoneMap, 'local_dsp');
  const maxEnergy = Math.max(1e-4, ...results.map((r) => r.measured_energy || 0));

  const proposed = [];
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    const zone = FREQ_ZONES[i];
    const peak = typeof r.measured_peak_hz === 'number' ? r.measured_peak_hz : null;
    const energyPct = Math.round(((r.measured_energy || 0) / maxEnergy) * 100);
    // Skip silent bands — a zone that registered nothing isn't a candidate.
    if (peak == null || energyPct <= 0) continue;
    const match = matchPeakToRegistry(peak, zone.name);
    proposed.push({
      candidate_name: match.candidate_name,
      measured_peak_hz: peak,
      measured_energy_pct: energyPct,
      registry_match: match.registry_match,
      confidence_note: match.confidence_note,
    });
  }
  return proposed;
}