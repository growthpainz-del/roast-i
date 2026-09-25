// Master Gate rules — mg-v1 threshold evaluation. Pure functions: they turn
// the engine's measurements + the file header into the per-check breakdown
// and the overall verdict. Only true peak and clipping can FAIL, because only
// those damage the audio; every other check is a WARN the artist can rule
// intentional (artist ears sovereign, same rule as lock_map).

const HARD_CUT_RE = /hard[\s-]*cut/i;
const LOSSY_FORMATS = new Set(['mp3', 'm4a', 'aac', 'ogg', 'oga', 'opus', 'wma']);

const round2 = (v) => (typeof v === 'number' && isFinite(v) ? Math.round(v * 100) / 100 : v);

export function overallStatus(checks) {
  if ((checks || []).some((c) => c.result === 'FAIL')) return 'FAIL';
  if ((checks || []).some((c) => c.result === 'WARN' && !c.artist_ruled_intentional)) return 'WARN';
  return 'PASS';
}

export function evaluateMasterGate(measurements, sourceFile, opts = {}) {
  const lufs = measurements?.loudness?.integrated_lufs;
  const lra = measurements?.loudness?.lra_lu;
  const tp = measurements?.peaks?.true_peak_dbtp;
  const clip = measurements?.peaks || {};
  const silence = measurements?.silence || {};
  const fmt = sourceFile?.format;
  const hardCut = HARD_CUT_RE.test(String(opts.endingType ?? ''));
  const checks = [];
  const push = (c) => checks.push(c);

  // Integrated loudness
  if (typeof lufs === 'number' && isFinite(lufs)) {
    if (lufs < -16) {
      push({
        id: 'integrated_loudness', label: 'INTEGRATED LOUDNESS', target: '-16 to -9 LUFS',
        value: round2(lufs), result: 'WARN',
        message: `${round2(lufs)} LUFS — below the -16 LUFS floor; it will play quieter than neighbouring tracks.`,
        fix: 'Quiet master — streaming plays it softer than other tracks. Push the final limiter so the master lands around -14 LUFS and re-export.',
      });
    } else if (lufs > -9) {
      push({
        id: 'integrated_loudness', label: 'INTEGRATED LOUDNESS', target: '-16 to -9 LUFS',
        value: round2(lufs), result: 'WARN',
        message: `${round2(lufs)} LUFS — above the -9 LUFS ceiling; platforms will turn it down and it likely sounds over-compressed.`,
        fix: 'Very hot master — normalizers will turn it down and it will sound flat. Pull the limiter gain back 3-5 dB and re-export.',
      });
    } else {
      push({
        id: 'integrated_loudness', label: 'INTEGRATED LOUDNESS', target: '-16 to -9 LUFS',
        value: round2(lufs), result: 'PASS',
        message: `${round2(lufs)} LUFS — inside the streaming sweet spot.`,
      });
    }
  }

  // True peak
  if (typeof tp === 'number' && isFinite(tp)) {
    if (tp > -1.0) {
      push({
        id: 'true_peak', label: 'TRUE PEAK', target: '≤ -1.0 dBTP (≤ -2.0 when louder than -14 LUFS)',
        value: round2(tp), result: 'FAIL',
        message: `${round2(tp)} dBTP — above -1.0 dBTP.`,
        fix: `True peak ${round2(tp)} dBTP: lower the limiter ceiling to -1.0 dBTP and re-export — peaks above -1.0 distort after lossy encoding.`,
      });
    } else if (tp > -2.0 && typeof lufs === 'number' && lufs > -14) {
      push({
        id: 'true_peak', label: 'TRUE PEAK', target: '≤ -1.0 dBTP (≤ -2.0 when louder than -14 LUFS)',
        value: round2(tp), result: 'WARN',
        message: `${round2(tp)} dBTP with loudness above -14 LUFS — the ceiling should sit at -2.0 dBTP for this loudness.`,
        fix: 'Set the limiter ceiling to -2.0 dBTP for a master this loud and re-export.',
      });
    } else {
      push({
        id: 'true_peak', label: 'TRUE PEAK', target: '≤ -1.0 dBTP (≤ -2.0 when louder than -14 LUFS)',
        value: round2(tp), result: 'PASS',
        message: `${round2(tp)} dBTP — safe headroom for lossy encoding.`,
      });
    }
  }

  // Loudness range
  if (typeof lra === 'number' && isFinite(lra)) {
    if (lra < 3) {
      push({
        id: 'loudness_range', label: 'LOUDNESS RANGE', target: '3 to 15 LU',
        value: round2(lra), result: 'WARN',
        message: `${round2(lra)} LU — below the 3 LU floor; dynamics are squashed.`,
        fix: 'Dynamics are squashed — ease off the compression/limiting so the track breathes, then re-export.',
      });
    } else if (lra > 15) {
      push({
        id: 'loudness_range', label: 'LOUDNESS RANGE', target: '3 to 15 LU',
        value: round2(lra), result: 'WARN',
        message: `${round2(lra)} LU — above the 15 LU ceiling; very uneven loudness.`,
        fix: 'Very uneven loudness — even out the levels between sections and re-export.',
      });
    } else {
      push({
        id: 'loudness_range', label: 'LOUDNESS RANGE', target: '3 to 15 LU',
        value: round2(lra), result: 'PASS',
        message: `${round2(lra)} LU — healthy dynamic spread.`,
      });
    }
  }

  // Clipping
  const run = clip.longest_clip_run || 0;
  const clipped = clip.clipped_samples || 0;
  if (run >= 3) {
    push({
      id: 'clipping', label: 'CLIPPING', target: 'no consecutive full-scale samples',
      value: run, result: 'FAIL',
      message: `${clipped} full-scale sample${clipped === 1 ? '' : 's'}, longest run ${run} — hard clipping.`,
      fix: 'Hard clipping — 3+ consecutive samples at full scale. Lower the master bus / limiter ceiling and re-export.',
      timestamps: clip.clip_timestamps || [],
    });
  } else if (clipped > 0) {
    push({
      id: 'clipping', label: 'CLIPPING', target: 'no consecutive full-scale samples',
      value: clipped, result: 'WARN',
      message: `${clipped} isolated full-scale sample${clipped === 1 ? '' : 's'} — no run of 3+.`,
      fix: 'Isolated full-scale samples — likely digital clipping. Lower the output ceiling slightly and re-export.',
      timestamps: clip.clip_timestamps || [],
    });
  } else {
    push({
      id: 'clipping', label: 'CLIPPING', target: 'no consecutive full-scale samples',
      value: 0, result: 'PASS', message: 'No samples at full scale.',
    });
  }

  // Head silence
  const head = silence.head_sec;
  if (typeof head === 'number') {
    if (head > 1.0) {
      push({
        id: 'head_silence', label: 'HEAD SILENCE', target: '≤ 1.0 s before audio',
        value: round2(head), result: 'WARN',
        message: `${round2(head)} s of silence before the audio starts.`,
        fix: `${round2(head)} s of dead head — trim the head to ~0.2 s so the track starts clean.`,
      });
    } else {
      push({
        id: 'head_silence', label: 'HEAD SILENCE', target: '≤ 1.0 s before audio',
        value: round2(head), result: 'PASS',
        message: `${round2(head)} s of head — clean start.`,
      });
    }
  }

  // Tail
  const deadAir = silence.tail_dead_air_sec;
  if (typeof deadAir === 'number') {
    if (!silence.tail_decay_ok && !hardCut) {
      push({
        id: 'tail', label: 'TAIL', target: 'decays below -60 dBFS, ≤ 3 s dead air',
        value: 0, result: 'WARN',
        message: 'The ending cuts off above -60 dBFS — the decay is truncated.',
        fix: 'The ending is cut off mid-decay. Add a short fade-out and re-export.',
      });
    } else if (deadAir > 3) {
      push({
        id: 'tail', label: 'TAIL', target: 'decays below -60 dBFS, ≤ 3 s dead air',
        value: round2(deadAir), result: 'WARN',
        message: `${round2(deadAir)} s of dead air at the end.`,
        fix: `${round2(deadAir)} s of dead air at the end — trim the tail.`,
      });
    } else {
      push({
        id: 'tail', label: 'TAIL', target: 'decays below -60 dBFS, ≤ 3 s dead air',
        value: round2(deadAir), result: 'PASS',
        message: hardCut
          ? 'Hard cut declared in the intent — tail cutoff exempt.'
          : `Decays cleanly; ${round2(deadAir)} s of tail air.`,
      });
    }
  }

  // Mid-track gaps
  const gaps = Array.isArray(silence.gaps) ? silence.gaps : [];
  if (gaps.length > 0) {
    push({
      id: 'mid_track_gaps', label: 'MID-TRACK GAPS', target: 'none ≥ 0.5 s below -45 dBFS',
      value: gaps.length, result: 'WARN',
      message: `${gaps.length} silence gap${gaps.length === 1 ? '' : 's'} of 0.5 s or more.`,
      fix: "Dead air mid-track. If it's an intentional breakdown, mark it intentional; otherwise tighten the edit.",
      timestamps: gaps.map((g) => g.start_sec),
    });
  } else {
    push({
      id: 'mid_track_gaps', label: 'MID-TRACK GAPS', target: 'none ≥ 0.5 s below -45 dBFS',
      value: 0, result: 'PASS', message: 'No mid-track silence gaps.',
    });
  }

  // File format
  const lossy = !!sourceFile?.lossy || LOSSY_FORMATS.has(fmt);
  if (lossy) {
    push({
      id: 'file_format', label: 'FILE FORMAT', target: 'WAV or FLAC, 44.1/48 kHz, 16/24-bit',
      value: fmt || 'lossy', result: 'WARN',
      message: `${(fmt || 'lossy').toUpperCase()} — lossy; fine for checking, not for upload.`,
      fix: 'This is a lossy file — fine for checking, but export a WAV or FLAC (44.1/48 kHz, 16/24-bit) for the upload.',
    });
  } else {
    push({
      id: 'file_format', label: 'FILE FORMAT', target: 'WAV or FLAC, 44.1/48 kHz, 16/24-bit',
      value: fmt || 'wav', result: 'PASS',
      message: `${((fmt || 'wav')).toUpperCase()}, ${sourceFile?.sample_rate ? (sourceFile.sample_rate / 1000).toFixed(1) + ' kHz' : '?'}${sourceFile?.bit_depth ? `, ${sourceFile.bit_depth}-bit` : ''} — good for upload.`,
    });
  }

  return { checks, status: overallStatus(checks) };
}