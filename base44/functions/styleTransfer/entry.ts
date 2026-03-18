import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { referenceUrl, referenceText } = await req.json();

    const input = referenceUrl
      ? `Reference track URL: ${referenceUrl}`
      : `Reference track description: ${referenceText}`;

    const prompt = `You are Archi — an expert music producer and Suno prompt engineer.
Analyze the following reference track and extract its core stylistic DNA.

${input}

Return ONLY a valid JSON object with these exact keys:
{
  "analysis": {
    "genre": "string — main genre",
    "sub_genre": "string — specific sub-genre or hybrid",
    "mood": "string — emotional feel and energy",
    "bpm": number — estimated BPM,
    "vocal_style": "string — how vocals sound",
    "instrumentation": ["array", "of", "key", "instruments/sounds"],
    "production_techniques": ["array", "of", "production", "notes"],
    "era": "string — decade or era influence"
  },
  "patch": {
    "bpm": number,
    "mood": "string",
    "sub_genre": "string",
    "vocal_persona": "string — a persona that matches this style",
    "phonetic": {
      "brand_tag": "string — stylized phonetic brand name fitting the style",
      "staccato_locks": ["array", "of", "2-3", "phonetic locks"],
      "vowel_spells": {},
      "hook_extension": "string — a signature hook phrase in this style"
    }
  },
  "suno_prompt": "string — a complete, copy-ready Suno prompt that replicates this style. Format: [genre] track at [bpm] bpm, [key instruments], [mood/energy], [vocal style], [production notes]. Keep it under 200 characters.",
  "summary": "string — 2 sentence summary of what makes this style unique and how the DNA captures it"
}

Do NOT return markdown, code fences, or any text outside the JSON object.`;

    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.5, maxOutputTokens: 1500 }
    };

    const res = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const cleaned = raw.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    return Response.json(parsed);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});