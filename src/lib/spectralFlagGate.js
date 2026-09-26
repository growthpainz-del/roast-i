// Spectral flag gate — the buried-vocal and mud toasts for the live room.
//
// Buried-vocal doctrine (2026-09-26 rework — the ~1s pop-up machine gun):
//  - RELATIVE measure: the vocal band's SHARE of the whole mix, not an
//    absolute level. "Buried" means the mix drowned it; a quiet mix or a
//    natural phrase gap never reads as burial just because the number is low.
//  - SUSTAINED dip: the share must hold below the bar for >= 2s. The gap
//    between phrases (~0.5-1s) re-arms nothing — it never gets that far.
//  - COOLDOWN: after a toast the element stays quiet for 30s, even across
//    separate dips.
//  - POLICY GATES live in the room (CoListenRoom): section-aware checks (no
//    toast in a non-vocal or unknown-timing section), one toast per
//    fingerprint per listen, and conceded issues stay dead — the same
//    discipline Frenzy's spoken lines obey (frenzyCommentPolicy.js).
//  - HOST-ONLY: the room only renders toasts for the host, never for fans.
// Mud stays episode-based (arm → hold → hysteresis re-arm); pause silence is
// never a burial — flags only fire while the track plays.
// Pure state machine — the hook owns the state and steps it per sample.
//
// SEPARABILITY (Spec-Sight parity): elements whose series correlate with the
// vocal at r >= 0.9 are the vocal's own energy measured through an overlapping
// filter — counting them as "the rest of the mix" deflates the vocal's share
// and fakes burial. They are excluded from the share denominator.

import { isInseparable } from '@/lib/spectralSeparability';

export const VOCAL_SHARE_THRESHOLD = 0.15; // vocal band must hold >= 15% of mix energy
export const VOCAL_SHARE_RECOVERY = 0.05;  // must clear the bar by this much to re-arm
export const BURIED_SUSTAIN_MS = 2000;     // dip must last this long before it counts
export const BURIED_COOLDOWN_MS = 30000;   // one toast per element per 30s
export const MIN_MIX_ENERGY = 0.05;         // below this the mix is quiet/paused, not burying

export const MUD_THRESHOLD = 0.75;
export const MUD_RECOVERY = 0.05;

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// buriedState is MUTATED in place (caller-owned object):
//   elName -> { dipSince: ms|null, lastFiredAt: ms|null }
// mudArmed is returned.
export function stepSpectralFlags({
  elementMeasurements,
  zoneData,
  currentTime,
  playing,
  buriedState,
  mudArmed,
  now,
  inseparablePairs = [],
}) {
  const newFlags = [];
  let mudArmedNext = !!mudArmed;
  if (!playing) return { newFlags, mudArmed: mudArmedNext };

  // Relative measure: the vocal band's share of the TOTAL measured energy.
  // With no other elements in the map there is nothing that could bury it,
  // and the share can never drop — so single-element maps never flag.
  // Elements inseparable from THIS vocal (r >= 0.9) are excluded from its
  // denominator — they are the same blob, not the drowning mix.
  const energyOf = (el) => Number(el.measured_energy) || 0;

  for (const el of elementMeasurements || []) {
    const elName = String(el.element || '').toLowerCase();
    if (!/vocal|voice|lead|rap|whisper|chant/.test(elName)) continue;
    const st = buriedState[elName] || (buriedState[elName] = { dipSince: null, lastFiredAt: null });
    const denom = (elementMeasurements || []).reduce(
      (sum, other) =>
        other === el || isInseparable(inseparablePairs, other.element, el.element)
          ? sum
          : sum + energyOf(other),
      energyOf(el)
    );
    const mixAudible = denom >= MIN_MIX_ENERGY;
    if (!mixAudible) { st.dipSince = null; continue; } // silence is not burial
    const share = energyOf(el) / denom;
    if (share < VOCAL_SHARE_THRESHOLD) {
      if (st.dipSince == null) st.dipSince = now; // dip starts now — no toast yet
      const sustained = now - st.dipSince >= BURIED_SUSTAIN_MS;
      const offCooldown = st.lastFiredAt == null || now - st.lastFiredAt >= BURIED_COOLDOWN_MS;
      if (sustained && offCooldown) {
        st.lastFiredAt = now;
        newFlags.push({
          id: `buried_vocal_${elName}_${now}`,
          type: 'buried_vocal',
          element: el.element,
          share,
          timestamp: currentTime,
          message: `Vocals fell to ${Math.round(share * 100)}% of the mix for 2s+ at ${formatTime(currentTime)}`,
        });
      }
    } else if (share >= VOCAL_SHARE_THRESHOLD + VOCAL_SHARE_RECOVERY) {
      st.dipSince = null; // recovered — a later dip starts its own 2s clock
    }
  }

  const lowMid = (zoneData || []).find((z) => z.zone === 'low_mid');
  if (lowMid) {
    const e = Number(lowMid.energy);
    if (e > MUD_THRESHOLD) {
      if (!mudArmedNext) {
        newFlags.push({
          id: `mud_${now}`,
          type: 'mud',
          zone: 'low_mid',
          energy: e,
          timestamp: currentTime,
          message: `Low-mid zone ${(e * 100).toFixed(0)}% saturated at ${formatTime(currentTime)}`,
        });
      }
      mudArmedNext = true;
    } else if (e < MUD_THRESHOLD - MUD_RECOVERY) {
      mudArmedNext = false; // cleared — a later re-saturation may flag again
    }
  }

  return { newFlags, mudArmed: mudArmedNext };
}