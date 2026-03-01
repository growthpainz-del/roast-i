import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const ARCHITECTURE_LYRICS = {
  inappropriate: {
    intro: "Rough the edge, dance with fire. Glide by, tease the line. Riddled ya—mad libs—fill ya in. Crush the beat, truth I speak. Answer key provided just to wake ya.",
    verse_1: [
      "Salty swagger, coming in hot",
      "No intro, spot me on the mic",
      "Mouth with the flair and the bite",
      "No filter, step light but certain",
      "{{SFX_CURTAIN_SLIDE}}",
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
      "{{SFX_MECHANICAL_REVEAL_PAUSE}}",
      "Jill threw him off her mound",
      "When she caught Jack mid-lick",
      "What you'd expect? Yeah, I said it",
      "I'm cheap thrill driven, no f's given",
      "Nursery pyrotechnics",
      "Blow your lid off, reveal the hunger",
      "Result driven—measured in units—vulnerable connection"
    ],
    verse_3: [
      "Can't block me, moderation's moderated",
      "Acceptance denied? No recall applying",
      "Elevated high, purely inappropriate",
      "Classy filth on a throne",
      "Cigarette rings blowing",
      "When the sign said 'No Smoking'",
      "No over-gloat",
      "Watching your jaw drop, scroll locked, eyes frozen",
      "Your sermons soft",
      "Still digging me on TikTok"
    ]
  }
};

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { architectureId } = await req.json();

    if (!architectureId || !ARCHITECTURE_LYRICS[architectureId]) {
      return Response.json({ lyrics: null }, { status: 200 });
    }

    return Response.json({ lyrics: ARCHITECTURE_LYRICS[architectureId] });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});