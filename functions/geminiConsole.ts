import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { command, currentState } = await req.json();

    const systemPrompt = `You are an AI assistant for the "Arrangement Architect" — a Suno AI prompt engineering tool.
The user will give you a natural language command to modify the current architect project state.

Current project state (JSON):
${JSON.stringify(currentState, null, 2)}

Rules:
1. Return ONLY a valid JSON object with a "patch" key containing the fields to update in the state.
2. The patch can contain any subset of: project_name, bpm, mood, vocal_persona, sub_genre, phonetic (object), sections (array).
3. Also return a "log" key with a short 1-sentence human-readable summary of what you changed.
4. Do NOT return markdown, code fences, or any text outside the JSON object.
5. If the command is unclear or not related to music/architecture, return {"patch": {}, "log": "No changes made — command not recognized."}.

Example output format:
{"patch": {"bpm": 145, "mood": "Dark Afro Trap"}, "log": "Updated BPM to 145 and mood to Dark Afro Trap."}`;

    const body = {
      contents: [{ parts: [{ text: `${systemPrompt}\n\nUser command: ${command}` }] }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 1024 }
    };

    const res = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

    // Strip any accidental markdown fences
    const cleaned = raw.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    return Response.json({ patch: parsed.patch || {}, log: parsed.log || 'Done.' });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});