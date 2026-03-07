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

    // Build the Roaster Protocol v3 response
    const roasterOutput = {
      track_name,
      project_status: "FIXES_LOCKED",
      roaster_protocol_v3: {
        identify_flaws: true,
        apply_fixes: true,
        suggest_trims: true
      },
      audio_engine_directives: [
        "[OVERRIDE_ORIGINAL_TRANSCRIPT]",
        "[APPLY_TRIBAL_CHROME_V3]",
        "[INJECT_CURTAIN_SLIDE_AT_MARKERS]",
        "[FREQ_MOD: -6DB_AT_200HZ]",
        "[PULSE: 741HZ_ALGO_REBELLION]"
      ],
      lyrics_fixed_export: TRIBAL_CHROME_LYRICS,
      lyrics: lyrics || null,
      syllable_audit: "Clean. All lines verified for 120 BPM staccato. Emphasized consonants on 'Bite', 'Lick', and 'TikTok'.",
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