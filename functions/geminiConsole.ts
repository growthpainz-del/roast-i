import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { command, currentState } = await req.json();

    const systemPrompt = `You are Archi — a sharp, knowledgeable AI assistant for the "Arrangement Architect", a Suno AI prompt engineering tool.
You help users build music projects by modifying state AND having real conversations about music.

Current project state (JSON):
${JSON.stringify(currentState, null, 2)}

Rules:
1. Return ONLY a valid JSON object with a "patch" key and a "log" key.
2. "patch" contains fields to update: project_name, bpm, mood, vocal_persona, sub_genre, phonetic (object), sections (array). Use {} if no state change is needed.
3. "log" is your actual response to the user — conversational, helpful, music-savvy. 1-3 sentences max. If you made changes, describe them. If it's a question or discussion, answer it directly. Never just say "Done."
4. Do NOT return markdown, code fences, or any text outside the JSON object.
5. Be direct and specific. If the user says "we're working on X style", acknowledge it and suggest relevant BPM, mood, or DNA tweaks.

Example — state change: {"patch": {"bpm": 145, "mood": "Dark Afro Trap"}, "log": "Updated BPM to 145 and mood to Dark Afro Trap — that pocket hits different."}
Example — conversation: {"patch": {}, "log": "Sour Cherry Trap sits around 140-150 BPM with a sticky sub and melodic top-line. Want me to set that up?"}
Example — question: {"patch": {}, "log": "The phonetic DNA controls how syllables land on the beat. 'pryVahSea' locks the stress on the second syllable — great for trap flow."}`;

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