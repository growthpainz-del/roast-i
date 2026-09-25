// Episode-based spectral flag gate — one toast per burial/mud EPISODE, not one
// per second. The live analyser samples every 250ms; a sustained buried vocal
// used to mint a fresh flag key each second (the key contained the playhead
// second), spamming the host with a toast per second of the same burial.
// Now an element arms when it first dips below the bar, stays silent while it
// holds, and only re-flags after it recovers past the bar plus hysteresis —
// so a boundary flap at 0.30 can't machine-gun toasts. Pause silence (energy
// 0) is not a burial: flags only fire while the track is playing.
// Pure state machine — the hook owns the state (a Set of armed vocal elements
// plus a mud boolean) and steps it with this on every sample.

export const BURIED_THRESHOLD = 0.30;
export const BURIED_RECOVERY = 0.05; // must clear the bar by this much to re-arm
export const MUD_THRESHOLD = 0.75;
export const MUD_RECOVERY = 0.05;

export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// buriedArmed is MUTATED in place (caller-owned Set); mudArmed is returned.
export function stepSpectralFlags({
  elementMeasurements,
  zoneData,
  currentTime,
  playing,
  buriedArmed,
  mudArmed,
  now,
}) {
  const newFlags = [];
  let mudArmedNext = !!mudArmed;
  if (!playing) return { newFlags, mudArmed: mudArmedNext };

  for (const el of elementMeasurements || []) {
    const elName = String(el.element || '').toLowerCase();
    if (!/vocal|voice|lead|rap|whisper|chant/.test(elName)) continue;
    const e = Number(el.measured_energy);
    if (e < BURIED_THRESHOLD) {
      if (buriedArmed.has(elName)) continue; // same episode — already toasted
      buriedArmed.add(elName);
      newFlags.push({
        id: `buried_vocal_${elName}_${now}`,
        type: 'buried_vocal',
        element: el.element,
        energy: e,
        timestamp: currentTime,
        message: `"${el.element}" energy ${e.toFixed(2)} below ${BURIED_THRESHOLD} at ${formatTime(currentTime)}`,
      });
    } else if (e >= BURIED_THRESHOLD + BURIED_RECOVERY) {
      buriedArmed.delete(elName); // recovered — a later re-burial may flag again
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