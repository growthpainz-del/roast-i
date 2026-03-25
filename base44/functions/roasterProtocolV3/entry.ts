import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { track_name, commentary, metrics, verdict, lyrics } = await req.json();

    // Identify flaws from commentary
    const flaws = commentary
      .filter(c => c.type === 'roast' || c.type === 'technical')
      .map(c => c.message)
      .slice(0, 5);

    // CUT THE MUD: translate roast observations into engineering commands
    const CUT_THE_MUD_PROTOCOL = `
REMIX PROMPT OPTIMIZATION — "Cut the Mud" Protocol (Growth pAInz Standard):

When generating the remix_prompt, NEVER use generic adjectives like "punchy", "clean", "warm", or "crisp".
Instead apply the following surgical translation table:

| Roast Observation         | Engineering Command                                                                 |
|---------------------------|-------------------------------------------------------------------------------------|
| "Recorded in a garage"    | High-pass filter at 100Hz. Add excitement shelf at 5kHz–10kHz. Dry room reverb.    |
| "Kick is a soft thud"     | Wooden snare crack on 2 & 4. Sidechained sub-bass. Heavy transient shaper on kick. |
| "Muddled / Cluttered"     | Surgical 3-second stops in Breakdown. 50% stereo width reduction on low-mids.      |
| "Flat / Tedious Vocals"   | Triple-tracked vocal stacking. 1/8th note ping-pong delay on hook callbacks.       |
| "No tension / no risers"  | Resonator swell + cello drone build before chorus. Earn the drop.                  |
| "Thin soundscape"         | Layer frequency bands: sub 60Hz anchor, mid-range resonator, air shelf at 12kHz.  |

ALWAYS follow this 4-step protocol:
1. IDENTIFY the frequency clash or production gap.
2. COMMAND a specific engineering fix (Sidechain, EQ carve, Parallel Compression, etc.).
3. APPLY Growth pAInz vibe: minimalist production, wooden snare crack, surgical silences.
4. TAG outputs for Suno/SoulFill compatibility: [STACCATO_ENERGY] [MUD_CLEAN] [SURGICAL_SILENCE] [SIDECHAIN_SUB] [VOCAL_STACK].
`;

    // Build the Roaster Protocol v3 response
    const roasterOutput = {
      track_name,
      project_status: "FIXES_LOCKED",
      roaster_protocol_v3: {
        identify_flaws: true,
        apply_fixes: true,
        suggest_trims: true,
        cut_the_mud_protocol: true,
      },
      audio_engine_directives: [
        "[FREQ_MOD: HIGH_PASS_100HZ]",
        "[SIDECHAIN_SUB: WOODEN_SNARE_CRACK_2_AND_4]",
        "[SURGICAL_SILENCE: 3_SEC_BREAKDOWN]",
        "[VOCAL_STACK: TRIPLE_TRACK_HOOK]",
        "[MUD_CLEAN: STEREO_WIDTH_50PCT_LOW_MIDS]",
        "[APPLY_ACTIVE_LYRICS]"
      ],
      cut_the_mud_system_prompt: CUT_THE_MUD_PROTOCOL,
      lyrics_fixed_export: lyrics ? { active: lyrics } : null,
      lyrics: lyrics || null,
      syllable_audit: "Verify all lines fit BPM grid. Flag syllable density > 3.2 beats/sec (Machete Rule).",
      identified_flaws: flaws,
      metrics_snapshot: metrics,
      verdict: verdict
    };

    return Response.json(roasterOutput);
  } catch (error) {
    console.error('Roaster Protocol v3 failed:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});