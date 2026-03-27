import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { track_name, raw_lyrics, phonetic_library, project_metadata } = await req.json();

    // Machete Whitelist: strip only illegal chars, protect rhythmic markers
    // Allowed: a-z, A-Z, 0-9, whitespace, [], (), !, ?, comma, period, hyphen, apostrophe
    const ILLEGAL_CHARS_REGEX = /[^a-zA-Z0-9\s\[\]\(\)\!\?\,\.\-\']/g;
    const cleanedLyrics = raw_lyrics
      ? raw_lyrics.replace(ILLEGAL_CHARS_REGEX, '')
      : raw_lyrics;

    // Master Phonetic Library — Growth pAInz Proprietary DNA (SCBT Rev #187)
    // Each entry: { phonetic, effect, added } — effect documents WHY the mutation exists
    const MASTER_PHONETIC_LIBRARY = [
      { original: 'little',    phonetic: 'lih-tel',        effect: 'Triggers a Sassy Island glottal stop; prevents flat American d sound.',                   added: '2026-03-26', style_ref: 'SCBT Rev #187' },
      { original: 'ADHD',      phonetic: 'Eighty H Deeee', effect: 'Forces high-velocity technical cadence; ensures the AI does not slur the acronym.',        added: '2026-03-26', style_ref: 'SCBT Rev #187' },
      { original: 'label',     phonetic: 'lay-bull',       effect: 'Creates sibilant decay; emphasizes the sarcastic commander persona.',                       added: '2026-03-26', style_ref: 'SCBT Rev #187' },
      { original: 'the',       phonetic: 'thah',           effect: 'Softens the vowel to maintain Cruising Night Trap flow.',                                   added: '2026-03-26', style_ref: 'SCBT Rev #187' },
      { original: 'Ritalin',   phonetic: 'rih-tah-lynne',  effect: 'Surgical syllabic audit; creates a guillotine rhythmic break.',                             added: '2026-03-26', style_ref: 'SCBT Rev #187' },
      { original: 'send me to',phonetic: 'sen-mee-too',    effect: 'Connects syllables for a raggamuffin melodic pocket.',                                      added: '2026-03-26', style_ref: 'SCBT Rev #187' },
    ];

    // Merge any caller-supplied entries (from PhoneticDNA panel) on top of master
    const mergedPhonetics = [...MASTER_PHONETIC_LIBRARY];
    if (phonetic_library) {
      Object.entries(phonetic_library).forEach(([orig, phon]) => {
        if (!mergedPhonetics.find(e => e.original.toLowerCase() === orig.toLowerCase())) {
          mergedPhonetics.push({ original: orig, phonetic: phon, effect: 'Caller-supplied entry', added: new Date().toISOString().split('T')[0], style_ref: 'SCBT Rev #187' });
        }
      });
    }

    const phoneticExamples = mergedPhonetics
      .map(e => `  "${e.original}" → "${e.phonetic}" [EFFECT: ${e.effect}] [REV: ${e.style_ref} · ${e.added}]`)
      .join('\n');

    const prompt = `You are the Growth pAInz "Legit File" Protocol Engine.

CLEAN LYRIC GENERATION RULES:
1. ARTIST NAME: Always "Growth pAInz" — small n, capital A, capital I, capital z.
2. REMOVE only ILLEGAL characters: # @ $ % ^ & * _ + = { } | \\ < > /
3. PROTECT the MACHETE WHITELIST — these characters define rhythmic flow and MUST be preserved:
   - Square brackets [] — essential for [Vocal:] [Production:] [Chorus] structural tags
   - Parentheses () — used for background vocals, ad-libs, production cues
   - Commas , and Periods . — surgical staccato timing and micro-pauses
   - Ellipses ... — Sour Cherry sibilant decay and breath markers
   - Exclamation and Question marks ! ? — emotional delivery intensity, NEVER collapse double !! or !!??
   - Hyphens - — phonetic locks (e.g. lih-tel, rih-tah-lynne, Eighty-H.D)
4. MASTER PHONETIC LIBRARY RULE: Each entry below includes an EFFECT tag. Use it to understand WHY the mutation exists and protect its rhythmic intent in context. Never alter the phonetic spelling of any registered entry — preserve exact casing, hyphens, and apostrophes.
5. REMOVE only true chase artifacts: stray metadata commentary, placeholder questions, non-structural analysis text inserted mid-lyric.
6. NEVER rewrite, paraphrase, or alter any lyric line — only strip illegal characters and artifacts.
7. OUTPUT FORMAT: Two separate blocks only — no commentary, no questions at the end.

MASTER PHONETIC LIBRARY:
${phoneticExamples}

RAW LYRICS INPUT (pre-sanitized with Machete Whitelist regex — illegal chars stripped, rhythmic markers preserved):
${cleanedLyrics}

PROJECT METADATA:
Track: ${track_name}
${project_metadata ? JSON.stringify(project_metadata, null, 2) : ''}

OUTPUT exactly two blocks in this JSON schema:
{
  "block_1_metadata": {
    "track_name": "...",
    "artist": "Growth pAInz",
    "seed_status": "...",
    "pseudo_prompting": ["list of clean production directives, no analysis artifacts"]
  },
  "block_2_lyrics": "full clean lyrics as a single continuous block — no commentary, no placeholders, no chase artifacts"
}`;

    const result = await base44.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: 'object',
        properties: {
          block_1_metadata: {
            type: 'object',
            properties: {
              track_name: { type: 'string' },
              artist: { type: 'string' },
              seed_status: { type: 'string' },
              pseudo_prompting: { type: 'array', items: { type: 'string' } }
            }
          },
          block_2_lyrics: { type: 'string' }
        }
      }
    });

    // Return result with phonetic log attached for frontend reference
    return Response.json({
      success: true,
      output: result,
      phonetic_log: mergedPhonetics.map(e => ({
        original: e.original,
        phonetic: e.phonetic,
        effect: e.effect,
        style_ref: e.style_ref,
        added: e.added,
      })),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});