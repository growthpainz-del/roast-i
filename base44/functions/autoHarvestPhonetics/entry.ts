import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * Auto-Harvest Phonetics — fires when a DeclaredIntent is locked in.
 *
 * Extracts phonetic mutations from the intent's lyrics via LLM, deduplicates
 * against the MasterPhoneticLibrary, and bulk-inserts only new entries.
 * Source type: 'soul_harvest' — same as the manual candidate flow, but
 * committed automatically on lock-in.
 */

// Shared secret presented by the platform workflow that invokes this handler
// (base44/workflows/Auto-Harvest Phonetics on Intent Lock.jsonc). Anonymous
// HTTP callers cannot know it; authenticated admins bypass it.
const INTERNAL_AUTOMATION_KEY = 'rik_2026_automation_b39d7f2a5c4e8f1a6d0b';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const db = base44.asServiceRole;

  const body = await req.json();

  // Auth gate: platform-internal entity-automation invocation (internal key)
  // or an authenticated admin. Anonymous callers must not trigger LLM
  // harvests or MasterPhoneticLibrary writes.
  let user = null;
  try { user = await base44.auth.me(); } catch { user = null; }
  if (body.internal_key !== INTERNAL_AUTOMATION_KEY && (!user || user.role !== 'admin')) {
    return Response.json({ error: 'Forbidden' }, { status: user ? 403 : 401 });
  }

  const intent = body.data;

  // Fire whenever a non-draft intent is current (locked in)
  if (intent?.is_current !== true) {
    return Response.json({ status: 'SKIPPED', reason: 'Intent not current' });
  }
  if (intent?.is_draft === true) {
    return Response.json({ status: 'SKIPPED', reason: 'Intent is a draft' });
  }

  // Pull lyrics from the intent directly
  let lyrics = intent.lyrics || (intent.declared_intent && intent.declared_intent.lyrics) || '';
  if (!lyrics || !lyrics.trim()) {
    return Response.json({ status: 'SKIPPED', reason: 'No lyrics on this intent' });
  }

  const trackName = intent.track_name || 'unknown';
  const bpm = intent.bpm || 90;
  const subgenre = intent.subgenre || '';
  const styleSpec = intent.style_spec || '';
  const vocalStyle = (intent.vocal_style && intent.vocal_style.join(', ')) || '';

  // ─── LLM extraction (same prompt as extractPhoneticCandidates) ───────────
  const prompt = `You are a phonetic analysis expert for a music production system called the AI Roaster.

Given song lyrics that contain deliberately phonetically-spelled words (mutations of standard English), your job is to extract every phonetic word→override pair.

A phonetic mutation is a word or phrase in the lyrics that has been deliberately respelled from standard English to achieve a specific vocal effect when sung. These are NOT typos — they are intentional artistic choices.

TYPES OF PHONETIC MUTATIONS:
1. Vowel substitutions: "thah" instead of "the", "thingz" instead of "things"
2. Hyphenated syllable breakdowns: "Stih-KEE" instead of "sticky"
3. Mixed-case stress markers: "hART" instead of "heart"
4. Apostrophe elisions: "dream'n" instead of "dreaming"
5. Extended sibilance: "Blit-sssssssss" instead of "blitz"
6. Glottal stops: "l'ittle" instead of "little"
7. Stutter/glitch: "Sh-sh-sh-Shiver" instead of "shiver"
8. Phrase-level mutations: "In-thah-Blitz" instead of "In the Blitz"
9. Consonant mutations: "ree-vigh-vull" instead of "revival"

DO NOT INCLUDE:
- Standard contractions (don't, can't, it's, I'm, you're, we've, they'd)
- Common slang that isn't a phonetic respelling (yo, gonna, gotta, kinda)
- Bracket prompts [Verse], [Chorus], [Intro], [Bridge], [Outro]
- Stage directions or production notes in parentheses (Uh-huh), (Mmm)
- Onomatopoeia (woo, ah, mmm) unless clearly mutated
- Normal English words that happen to be capitalized at sentence start
- Words that only have an 's' added for pluralization without other mutation

For each mutation found, provide:
- input_word: the standard English word or phrase it derives from
- phonetic_override: the exact mutated text as it appears in the lyrics (preserve case, hyphens, apostrophes)
- sonic_effect: a brief description of the vocal/sonic effect
- use_case: one of: CHOP (staccato/percussive hit), FLOW (smooth elision), PUNCH (stress/emphasis marker), CORE_FLOW (main rhythmic anchor), VOCAL_CHOP (vocal technique/glitch)

TRACK CONTEXT:
- Track: ${trackName}
- BPM: ${bpm}
- Subgenre: ${subgenre}
- Style spec: ${styleSpec}
- Vocal style: ${vocalStyle}

LYRICS:
${lyrics}

Extract ALL phonetic mutations from the lyrics above. Return as a JSON object with a "candidates" array.`;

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
              input_word: { type: "string" },
              phonetic_override: { type: "string" },
              sonic_effect: { type: "string" },
              use_case: { type: "string" }
            }
          }
        }
      }
    }
  });

  const candidates = (llmResult && llmResult.candidates) || [];
  if (candidates.length === 0) {
    return Response.json({ status: 'NO_CANDIDATES', track_name: trackName });
  }

  // ─── Dedup against existing MPL ─────────────────────────────────────────
  const existingMpl = await db.entities.MasterPhoneticLibrary.list();
  const existingKeys = new Set(
    existingMpl.map(e => `${(e.input_word || '').toLowerCase().trim()}::${(e.phonetic_override || '').toLowerCase().trim()}`)
  );

  const seen = new Set();
  const newEntries = candidates
    .filter(c => c.phonetic_override && c.phonetic_override.trim())
    .filter(c => {
      const key = `${(c.input_word || '').toLowerCase().trim()}::${c.phonetic_override.toLowerCase().trim()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return !existingKeys.has(key);
    })
    .map(c => ({
      input_word: c.input_word || '(unknown)',
      phonetic_override: c.phonetic_override.trim(),
      sonic_effect: c.sonic_effect || '',
      use_case: c.use_case || 'FLOW',
      source_type: 'soul_harvest',
      source_name: trackName,
      project_name: trackName,
      bpm_context: bpm,
    }));

  if (newEntries.length === 0) {
    return Response.json({
      status: 'ALL_DUPLICATES',
      track_name: trackName,
      candidates_found: candidates.length,
      new_entries: 0,
    });
  }

  await db.entities.MasterPhoneticLibrary.bulkCreate(newEntries);

  return Response.json({
    status: 'HARVESTED',
    track_name: trackName,
    candidates_found: candidates.length,
    new_entries: newEntries.length,
    duplicates_skipped: candidates.length - newEntries.length,
  });
});