import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

const AGENT_SYSTEM = `You are ARCHI SUPERAGENT — an autonomous multi-step music production AI for Growth pAInz.
You run full production pipelines: audit → phonetics → arrangement → lyrics → final prompt.
You are surgical, brutal, specific. No filler. No flattery. Engineering commands only.

PHONETIC RULES (PHONO-SCBT-187 — ABSOLUTE):
- little → lih-tel | ADHD → Eighty H Deeee | label → lay-bull | the → thah | Ritalin → rih-tah-lynne | send me to → sen-mee-too

MACHETE RULE: Flag any line >3.2 syllables/beat. Apply elision. Remove filler. Staccato lock.
STRICT PHONETIC ADHERENCE: Never revert to standard spelling. Overrides are sonic law.

AVAILABLE STATE FIELDS TO PATCH:
project_name, bpm, mood, vocal_persona, sub_genre, lyrics (string), 
phonetic { brand_tag, staccato_locks (array), vowel_spells (object), hook_extension },
sections (array of { id, type, label, energy, vocal_style, production (array) })

You will be given a TASK and current PROJECT STATE.
Return ONLY valid JSON — no markdown, no code fences, no text outside the object:
{
  "patch": { ...state fields to update },
  "summary": "one brutal line summarizing what you did",
  "details": ["bullet 1", "bullet 2", "bullet 3"]
}`;

async function callGemini(prompt) {
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.3, maxOutputTokens: 4096 }
  };
  const res = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) {
    console.error('Gemini API error:', res.status, JSON.stringify(data).slice(0, 300));
    throw new Error(`Gemini API ${res.status}: ${data?.error?.message || 'unknown error'}`);
  }
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!raw) {
    console.error('Gemini empty response:', JSON.stringify(data));
    return { patch: {}, summary: 'No response from Gemini.', details: [] };
  }
  const cleaned = raw.replace(/```json\n?|```/g, '').trim();
  // Find first { to last } in case there's surrounding text
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) {
    console.error('No JSON found in response:', cleaned.slice(0, 200));
    return { patch: {}, summary: cleaned.slice(0, 150), details: [] };
  }
  return JSON.parse(cleaned.slice(start, end + 1));
}

const STEPS = [
  {
    id: 'audit',
    label: 'PROJECT AUDIT',
    task: (state) => `TASK: AUDIT this project state. Identify every production flaw — BPM mismatch, missing phonetics, weak sections, generic mood/persona. Be brutal. Patch bpm, mood, sub_genre, vocal_persona if wrong. Do NOT touch lyrics or sections yet.\n\nSTATE:\n${JSON.stringify(state, null, 2)}`
  },
  {
    id: 'phonetics',
    label: 'PHONETIC DNA INJECTION',
    task: (state) => `TASK: INJECT PHONETIC DNA. Based on the sub_genre, bpm, and vocal_persona in this state, generate a complete phonetic object: brand_tag, staccato_locks (min 6), vowel_spells (min 8 key→override pairs), hook_extension. Apply PHONO-SCBT-187 overrides where applicable. Be surgical and genre-specific.\n\nSTATE:\n${JSON.stringify(state, null, 2)}`
  },
  {
    id: 'sections',
    label: 'ARRANGEMENT BUILD',
    task: (state) => `TASK: BUILD ARRANGEMENT. Generate a complete sections array for this track. Minimum 5 sections (intro, verse, pre-chorus or bridge, chorus, outro). Each section needs: id (unique slug), type, label, energy (engineering-grade description), vocal_style (phonetic locks and delivery mode), production (array of specific SFX/engineering tags). Make it genre-authentic for the sub_genre and BPM.\n\nSTATE:\n${JSON.stringify(state, null, 2)}`
  },
  {
    id: 'lyrics',
    label: 'LYRIC MACHETE AUDIT',
    task: (state) => `TASK: LYRIC MACHETE AUDIT. ${state.lyrics?.trim() ? `Audit and rewrite the existing lyrics applying: all phonetic overrides from the vowel_spells map, Machete Rule (flag/trim lines >3.2 syllables/beat at ${state.bpm} BPM), glottal stops on weak line endings, staccato locks from the phonetic DNA. Return the full rewritten lyrics in the patch.` : `Generate complete lyrics for this track. Apply all phonetic overrides, Machete Rule at ${state.bpm} BPM, include all section labels as markers. Minimum 3 verses + 2 choruses. Return full lyrics string in the patch.`}\n\nSTATE:\n${JSON.stringify(state, null, 2)}`
  },
  {
    id: 'finalize',
    label: 'FINAL LOCK',
    task: (state) => `TASK: FINAL LOCK. Review the complete state and apply any remaining fixes: hook_extension punch-up, project_name if generic, any phonetic locks missing from lyrics. Make it production-ready. Small targeted patches only — the heavy lifting is done.\n\nSTATE:\n${JSON.stringify(state, null, 2)}`
  }
];

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { currentState, stepId } = await req.json();

    // Run a single step (frontend calls each step individually for streaming UX)
    const step = STEPS.find(s => s.id === stepId);
    if (!step) return Response.json({ error: `Unknown step: ${stepId}` }, { status: 400 });

    const prompt = `${AGENT_SYSTEM}\n\n${step.task(currentState)}`;
    const result = await callGemini(prompt);

    return Response.json({
      stepId,
      label: step.label,
      patch: result.patch || {},
      summary: result.summary || 'Step complete.',
      details: result.details || []
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});