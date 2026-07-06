import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { analysis_id } = await req.json();
    if (!analysis_id) return Response.json({ error: 'analysis_id required' }, { status: 400 });

    // Fetch the analysis record
    const analysis = await base44.asServiceRole.entities.Analysis.get(analysis_id);
    if (!analysis) return Response.json({ error: 'Analysis not found' }, { status: 404 });

    const lyrics = analysis.lyrics || (analysis.declared_intent && analysis.declared_intent.lyrics) || (analysis.declared_intent && analysis.declared_intent._lyrics);
    if (!lyrics || !lyrics.trim()) {
      return Response.json({ error: 'No lyrics found on this analysis — cannot extract phonetics' }, { status: 400 });
    }

    const trackName = analysis.track_name || 'unknown';
    const bpm = analysis.bpm || (analysis.metrics && analysis.metrics.detected_bpm) || (analysis.declared_intent && analysis.declared_intent.bpm) || 90;
    const subgenre = (analysis.declared_intent && analysis.declared_intent.subgenre) || '';
    const styleSpec = (analysis.declared_intent && analysis.declared_intent.style_spec) || '';
    const vocalStyle = (analysis.declared_intent && analysis.declared_intent.vocal_style) || '';

    // ─── LLM extraction ────────────────────────────────────────────
    const prompt = `You are a phonetic analysis expert for a music production system called the AI Roaster.

Given song lyrics that contain deliberately phonetically-spelled words (mutations of standard English), your job is to extract every phonetic word→override pair.

A phonetic mutation is a word or phrase in the lyrics that has been deliberately respelled from standard English to achieve a specific vocal effect when sung. These are NOT typos — they are intentional artistic choices.

TYPES OF PHONETIC MUTATIONS:
1. Vowel substitutions: "thah" instead of "the", "thingz" instead of "things"
2. Hyphenated syllable breakdowns: "Stih-KEE" instead of "sticky", "An-tiss-ih-pay-tin" instead of "anticipating"
3. Mixed-case stress markers: "hART" instead of "heart", "LiffT'ehd" instead of "lifted"
4. Apostrophe elisions: "dream'n" instead of "dreaming", "for'ver" instead of "forever"
5. Extended sibilance: "Blit-sssssssss" instead of "blitz"
6. Glottal stops: "l'ittle" instead of "little"
7. Stutter/glitch: "Sh-sh-sh-Shiver" instead of "shiver"
8. Phrase-level mutations: "In-thah-Blitz" instead of "In the Blitz", "Riden-Undah" instead of "Riding under"
9. Consonant mutations: "ree-vigh-vull" instead of "revival", "voh-eece" instead of "voice"

DO NOT INCLUDE:
- Standard contractions (don't, can't, it's, I'm, you're, we've, they'd, etc.)
- Common slang that isn't a phonetic respelling (yo, gonna, gotta, kinda)
- Bracket prompts [Verse], [Chorus], [Intro], [Bridge], [Outro]
- Stage directions or production notes in parentheses (Uh-huh), (Mmm)
- Onomatopoeia (woo, ah, mmm) unless clearly mutated
- Normal English words that happen to be capitalized at sentence start
- Pronouns, articles, conjunctions unless they are mutated (e.g. "thah" for "the" IS a mutation)
- Words that only have an 's' added for pluralization without other mutation

For each mutation found, provide:
- input_word: the standard English word or phrase it derives from (lowercase unless proper noun)
- phonetic_override: the exact mutated text as it appears in the lyrics (preserve case, hyphens, apostrophes)
- sonic_effect: a brief description of the vocal/sonic effect (e.g., "vowel elongation for island drawl", "glottal stop", "percussive consonant anchor", "hyphenated syllable breakdown", "apostrophe elision for rhythmic compression")
- use_case: one of: CHOP (staccato/percussive hit), FLOW (smooth elision), PUNCH (stress/emphasis marker), CORE_FLOW (main rhythmic anchor), VOCAL_CHOP (vocal technique/glitch)

TRACK CONTEXT:
- Track: ${trackName}
- BPM: ${bpm}
- Subgenre: ${subgenre}
- Style spec: ${styleSpec}
- Vocal style: ${vocalStyle}

LYRICS:
${lyrics}

Extract ALL phonetic mutations from the lyrics above. Be thorough — every mutated word or phrase should be captured. For each, figure out what standard English word or phrase it derives from using context. If you cannot determine the original word, skip it. Return as a JSON object with a "candidates" array.`;

    const llmResult = await base44.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: "object",
        properties: {
          candidates: {
            type: "array",
            items: {
              type: "object",
              properties: {
                input_word: { type: "string", description: "The standard English word or phrase" },
                phonetic_override: { type: "string", description: "The mutated version as it appears in lyrics" },
                sonic_effect: { type: "string", description: "Brief description of the vocal/sonic effect" },
                use_case: { type: "string", description: "CHOP, FLOW, PUNCH, CORE_FLOW, or VOCAL_CHOP" }
              }
            }
          }
        }
      }
    });

    const candidates = (llmResult && llmResult.candidates) || [];

    // ─── Dedup against existing MPL ─────────────────────────────────
    const existingMpl = await base44.asServiceRole.entities.MasterPhoneticLibrary.list();
    const existingOverrides = new Set(
      existingMpl.map(e => (e.phonetic_override || '').toLowerCase().trim())
    );
    const existingInputs = new Set(
      existingMpl.map(e => (e.input_word || '').toLowerCase().trim())
    );

    const annotated = candidates
      .filter(c => c.phonetic_override && c.phonetic_override.trim())
      .map(c => {
        const overrideKey = (c.phonetic_override || '').toLowerCase().trim();
        const inputKey = (c.input_word || '').toLowerCase().trim();
        return {
          input_word: c.input_word || '(unknown)',
          phonetic_override: c.phonetic_override.trim(),
          sonic_effect: c.sonic_effect || '',
          use_case: c.use_case || 'FLOW',
          source_type: 'soul_harvest',
          source_name: trackName,
          project_name: trackName,
          bpm_context: bpm,
          already_in_mpl: existingOverrides.has(overrideKey),
          input_already_in_mpl: existingInputs.has(inputKey),
        };
      });

    // Dedup within this batch (same override appearing twice)
    const seen = new Set();
    const deduped = annotated.filter(c => {
      const key = (c.phonetic_override || '').toLowerCase().trim();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return Response.json({
      track_name: trackName,
      analysis_id: analysis.id,
      bpm,
      subgenre,
      total_candidates: deduped.length,
      new_candidates: deduped.filter(c => !c.already_in_mpl).length,
      already_exists: deduped.filter(c => c.already_in_mpl).length,
      candidates: deduped,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});