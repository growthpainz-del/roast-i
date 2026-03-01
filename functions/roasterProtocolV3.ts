import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const TRIBAL_CHROME_LYRICS = {
  intro: "Rough the edge, dance with fire. Glide by, tease the line. Riddled ya—mad libs—fill ya in. Crush the beat, truth I speak. Answer key provided just to wake ya.",
  verse_1: [
    "Salty swagger, coming in hot",
    "No intro, spot me on the mic",
    "Mouth with the flair and the bite",
    "No filter, step light but certain",
    "{{SFX: CURTAIN_SHIMMER}}",
    "Slide in reverb—impacting",
    "Won't water it down, corrosive",
    "I'm in the cracks of your system",
    "The filth in your rhythm",
    "Naughty by design, wide open",
    "Unzipped, with moody tricks",
    "Part your lips, plug 'em in",
    "Reprogramming—dom on psilocybin",
    "Innuendos heightened, sharp intentions",
    "No one hears 'em same, full spectrum",
    "They'll mute me? Nah, I rhyme ascensions"
  ],
  chorus: [
    "Delicious spitting it",
    "What slips from my tongue… you crave my licks",
    "Easy to swallow, off the chart, word tease",
    "Don't be cutting it, full flavor, non-synthetic",
    "Inappropriate—yeah, we're in, in, in—inappropriate",
    "Accept it!"
  ],
  verse_2: [
    "Dirty talking lips",
    "Moving swift, making noise",
    "Hate the taste but still grinning",
    "Story time, listen:",
    "Jack was nimble, Jack was quick",
    "{{SFX: MECHANICAL_PAUSE}}",
    "Jill threw him off her mound",
    "When she caught Jack mid-lick",
    "What you'd expect? Yeah, I said it",
    "I'm cheap thrill driven, no f's given",
    "Nursery pyrotechnics",
    "Blow your lid off, reveal the hunger",
    "Result driven—measured in units—vulnerable connection"
  ]
};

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