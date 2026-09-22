// Question derivation for the fan ear-verify wizard (step 3 of the
// intent → scan → ear-verify completion sequence).
//
// Reads ONLY the stored per-zone auto_sample_results the browser scan produced
// at submit time — the shared pre-scan (elementPreScan/autoSample) is never
// touched. Each zone with a real measured peak becomes one candidate question;
// a clean high-confidence read (an overwhelmingly dominant zone) never becomes
// a question; inaudible zones (relative energy under 12%) are skipped; the
// list is capped at 8 questions.

export const GENERIC_OPTIONS = ['vocals', 'drums', 'bass', 'melodic', 'other'];

export const ZONE_LABELS = {
  sub_bass: 'SUB-BASS',
  bass: 'BASS',
  low_mid: 'LOW-MID',
  mid: 'MID',
  hi_mid: 'HI-MID',
  presence: 'PRESENCE',
  air: 'AIR',
};

export function zoneLabel(zone) {
  return ZONE_LABELS[zone] || String(zone || '').toUpperCase();
}

// seconds → "01:24.5" (mm:ss.tenths) for the question header.
export function formatTimestamp(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${String(m).padStart(2, '0')}:${r < 10 ? '0' : ''}${r.toFixed(1)}`;
}

export function formatHz(hz) {
  if (typeof hz !== 'number' || hz <= 0) return '—';
  return hz >= 1000 ? `${(hz / 1000).toFixed(1)}kHz` : `${Math.round(hz)}Hz`;
}

export function deriveEarQuestions(autoSampleResults, options) {
  const opts =
    Array.isArray(options) && options.length > 0 ? options.map((o) => String(o).trim()).filter(Boolean) : GENERIC_OPTIONS;
  const zones = (Array.isArray(autoSampleResults) ? autoSampleResults : []).filter(
    (r) =>
      r &&
      typeof r.measured_peak_hz === 'number' &&
      r.measured_peak_hz > 0 &&
      typeof r.peak_timestamp === 'number' &&
      r.peak_timestamp >= 0 &&
      typeof r.measured_energy === 'number' &&
      r.measured_energy > 0 &&
      Array.isArray(r.declared_range) &&
      r.declared_range[1] > r.declared_range[0]
  );
  if (zones.length === 0) return [];
  const sorted = [...zones].sort((a, b) => b.measured_energy - a.measured_energy);
  const maxE = sorted[0].measured_energy;

  // Clean high-confidence read: the top zone is overwhelmingly dominant (2x the
  // next) — the scan already knows what that is; it never becomes a question.
  const clean =
    sorted.length > 1 && sorted[0].measured_energy >= 2 * sorted[1].measured_energy ? sorted[0] : null;

  let picked = sorted.filter((z) => z !== clean && z.measured_energy / maxE >= 0.12).slice(0, 8);

  // Keep the wizard worth the fan's time: at least 4 questions when the audio
  // actually has that many faint-but-audible zones.
  if (picked.length < 4) {
    for (const z of sorted) {
      if (picked.length >= 4) break;
      if (z === clean || picked.includes(z)) continue;
      if (z.measured_energy / maxE >= 0.05) picked.push(z);
    }
    picked.sort((a, b) => b.measured_energy - a.measured_energy);
  }

  return picked.map((z) => ({
    zone: z.element,
    label: zoneLabel(z.element),
    peak_timestamp: z.peak_timestamp,
    measured_peak_hz: z.measured_peak_hz,
    measured_energy: z.measured_energy,
    energy_pct: Math.round((z.measured_energy / maxE) * 100),
    hz_range: z.declared_range,
    time_series: Array.isArray(z.time_series) ? z.time_series : [],
    options: opts,
  }));
}