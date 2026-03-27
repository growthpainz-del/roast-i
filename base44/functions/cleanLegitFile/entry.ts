import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { track_name, raw_lyrics, phonetic_library, project_metadata } = await req.json();

    const phoneticExamples = phonetic_library
      ? Object.entries(phonetic_library).map(([k, v]) => `  "${k}" → "${v}"`).join('\n')
      : '  (none provided)';

    const prompt = `You are the Growth pAInz "Legit File" Protocol Engine.

CLEAN LYRIC GENERATION RULES:
1. ARTIST NAME: Always "Growth pAInz" — small n, capital A, capital I, capital z.
2. REMOVE all "chase file" artifacts: leading ellipses (…), trailing double periods (..), mid-sentence analysis commas, metadata markers, placeholder text, commentary, or questions.
3. NEVER alter any word in the lyrics without explicit approval — only remove artifacts, never rewrite.
4. MAINTAIN 100% consistency with the Master Phonetic Library (see below).
5. OUTPUT FORMAT: Two separate blocks only — no commentary, no questions at the end.

MASTER PHONETIC LIBRARY:
${phoneticExamples}

RAW LYRICS INPUT:
${raw_lyrics}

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

    return Response.json({ success: true, output: result });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});