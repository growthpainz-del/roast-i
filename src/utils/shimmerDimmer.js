// ─── SHIMMER DIMMER — "Buried Air Is Not a Defect" ──────────────────────────
//
// STANDING PRODUCTION RULE (cross-track; persists without a fresh ruling
// per roast — same principle as the global trigger_word_ban list and the
// remix_exclude list: a standing production preference, not a per-track
// override).
//
// Across the artist's catalog the `air` band (10,000–20,000Hz) consistently
// measures low energy (0.02–0.03, ~9–10% of track max) and is ruled
// INTENTIONAL every time: pulling air back lets the vocal read stronger and
// cleaner (less sibilance / breath / shimmer competing for space, more
// presence and control on the vocal itself — especially in mixes with
// kalimba, hand drums, and layered percussion already occupying the
// upper-mid / high range). This is a deliberate mix signature, NOT a mixing
// mistake.
//
// Therefore the Suggestion Engine must NOT auto-generate an
// "ENERGY_FIX — Boost Air Gain" suggestion for low air energy. The air band
// is removed from the LLM's issue context (protection by omission — never
// instruct the LLM to "ignore" air, just keep it out of the context) and any
// air-boost suggestion that slips through is post-filtered.
//
// Role Boundary preserved: this rule only suppresses the Suggestion Engine's
// auto-fix. The Roaster's editorial commentary may still mention air energy
// as an informational note; it simply no longer becomes an actionable fix.

const AIR_KEYWORDS = ['air', 'shimmer', 'brilliance', 'sparkle', 'high air', 'air band'];

// Detect an air-band spectral element by name or by frequency band.
export function isAirBandElement(el) {
  if (!el) return false;
  const name = String(el.element || '').toLowerCase();
  if (AIR_KEYWORDS.some(k => name.includes(k))) return true;
  const peak = typeof el.measured_peak_hz === 'number' ? el.measured_peak_hz : 0;
  const range = Array.isArray(el.declared_range) ? el.declared_range : [];
  const rangeMin = typeof range[0] === 'number' ? range[0] : 0;
  return peak >= 10000 || rangeMin >= 8000;
}

// A Shimmer-Dimmer-suppressed element: air-band AND measured energy below
// the 0.15 threshold.
export function isShimmerDimmerSuppressed(el) {
  if (!isAirBandElement(el)) return false;
  const energy = typeof el.measured_energy === 'number' ? el.measured_energy : 0;
  return energy < 0.15;
}

// Does a commentary/flag message reference the (suppressed) air band?
// If the track has a suppressed air element, any flag mentioning an air
// keyword is treated as an informational note, not an actionable fix.
export function messageReferencesSuppressedAir(message, elements) {
  if (!message || !Array.isArray(elements)) return false;
  if (!elements.some(isShimmerDimmerSuppressed)) return false;
  const msg = String(message).toLowerCase();
  return AIR_KEYWORDS.some(k => msg.includes(k));
}

// Post-filter: drop an LLM suggestion that is an air-boost (mentions the air
// band AND is about raising/boosting/increasing energy). Safety net for the
// context scrub.
export function isAirBoostSuggestion(s) {
  if (!s) return false;
  const hay = [s.label, s.action, s.tag, s.trigger, s.type]
    .map(x => String(x || '').toLowerCase())
    .join(' ');
  const mentionsAir = /air|shimmer|brilliance|sparkle|10[,\s]?000\s?hz|10k\s?hz|high\s?air/.test(hay);
  const isEnergyBoost = /energy_fix|boost|raise|increase|lift|gain/.test(hay);
  return mentionsAir && isEnergyBoost;
}