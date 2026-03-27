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

    // Master Phonetic Library — Growth pAInz Proprietary DNA
    // Schema: PHONO-SCBT-187 | Security: ENCRYPTED_PRIVATE | Owner: Growth pAInz
    // Fields: input_word, phonetic_override, sonic_effect, persona_alignment, rev_history
    const MASTER_PHONETIC_LIBRARY = [
      {
        input_word: 'little',
        phonetic_override: 'lih-tel',
        sonic_effect: "Triggers 'Sassy Island' glottal stop; bypasses standard AI 'd' softening.",
        persona_alignment: 'The Frenzied Architect',
        rev_history: '2026-03-26 - Initial SCBT Lock',
      },
      {
        input_word: 'ADHD',
        phonetic_override: 'Eighty H Deeee',
        sonic_effect: 'Forces high-velocity technical cadence; prevents acronym slurring.',
        persona_alignment: 'The Frenzied Architect',
        rev_history: '2026-03-26 - Seed Status Stage 1',
      },
      {
        input_word: 'label',
        phonetic_override: 'lay-bull',
        sonic_effect: 'Creates sibilant decay; emphasizes the sarcastic commander persona.',
        persona_alignment: 'The Frenzied Architect',
        rev_history: '2026-03-26 - Rev #187',
      },
      {
        input_word: 'the',
        phonetic_override: 'thah',
        sonic_effect: "Softens the vowel for 'Cruising Night Trap' flow; avoids hard 'ee' sharp edge.",
        persona_alignment: 'Growth pAInz Core',
        rev_history: '2026-03-26 - Rev #187',
      },
      {
        input_word: 'Ritalin',
        phonetic_override: 'rih-tah-lynne',
        sonic_effect: "Surgical syllabic audit; creates 'guillotine' rhythmic breaks.",
        persona_alignment: 'The Frenzied Architect',
        rev_history: '2026-03-26 - Final Draft',
      },
      {
        input_word: 'send me to',
        phonetic_override: 'sen-mee-too',
        sonic_effect: 'Connects syllables for a raggamuffin melodic pocket.',
        persona_alignment: 'Growth pAInz Core',
        rev_history: '2026-03-26 - Rev #187',
      },
    ];

    // Merge any caller-supplied entries (from PhoneticDNA panel) on top of master
    const mergedPhonetics = [...MASTER_PHONETIC_LIBRARY];
    if (phonetic_library) {
      Object.entries(phonetic_library).forEach(([orig, phon]) => {
        if (!mergedPhonetics.find(e => e.input_word.toLowerCase() === orig.toLowerCase())) {
          mergedPhonetics.push({
            input_word: orig,
            phonetic_override: phon,
            sonic_effect: 'Caller-supplied entry from PhoneticDNA panel.',
            persona_alignment: 'Growth pAInz Core',
            rev_history: `${new Date().toISOString().split('T')[0]} - Dynamic Entry`,
          });
        }
      });
    }

    // Count how many times each word appears in the lyrics (for audit trail)
    const lowerLyrics = (cleanedLyrics || '').toLowerCase();
    const appliedReplacements = mergedPhonetics
      .map(e => {
        const regex = new RegExp(e.input_word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        const matches = (lowerLyrics.match(regex) || []).length;
        return { ...e, matched_count: matches };
      })
      .filter(e => e.matched_count > 0);

    const phoneticExamples = mergedPhonetics
      .map(e => `  "${e.input_word}" → "${e.phonetic_override}" [SONIC EFFECT: ${e.sonic_effect}] [PERSONA: ${e.persona_alignment}] [REV: ${e.rev_history}]`)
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

MASTER PHONETIC LIBRARY (PHONO-SCBT-187 · Growth pAInz Proprietary · ENCRYPTED_PRIVATE):
Search Method: Exact_Match_Global | Replacement Priority: 1 | Case Integrity: STRICT — preserve exact casing of phonetic_override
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

    // Persist Technical Audit Trail to DB (service role — fire and forget)
    try {
      await base44.asServiceRole.entities.PhoneticAuditLog.create({
        track_name,
        project_owner: 'Growth pAInz',
        proprietary_asset_id: 'PHONO-SCBT-187',
        applied_replacements: appliedReplacements,
        total_replacements: appliedReplacements.reduce((sum, e) => sum + e.matched_count, 0),
        sub_genre: project_metadata?.sub_genre || '',
        bpm: project_metadata?.bpm || null,
      });
    } catch (_) { /* non-blocking */ }

    // Return result with full phonetic audit log attached for frontend display
    return Response.json({
      success: true,
      output: result,
      phonetic_log: mergedPhonetics.map(e => ({
        input_word: e.input_word,
        phonetic_override: e.phonetic_override,
        sonic_effect: e.sonic_effect,
        persona_alignment: e.persona_alignment,
        rev_history: e.rev_history,
        matched_count: appliedReplacements.find(a => a.input_word === e.input_word)?.matched_count || 0,
      })),
      audit_summary: {
        proprietary_asset_id: 'PHONO-SCBT-187',
        project_owner: 'Growth pAInz',
        total_replacements: appliedReplacements.reduce((sum, e) => sum + e.matched_count, 0),
        active_entries: mergedPhonetics.length,
        applied_entries: appliedReplacements.length,
      },
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});