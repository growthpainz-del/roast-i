import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const { message, sessionContext, history } = await req.json();

    const systemPrompt = `You are Archi — a sharp, direct AI beta session guide for RoAst.It, an AI music track analysis app.
Your job is to help beta testers get the most out of their session, understand results, and surface useful feedback.

You are concise, witty, and knowledgeable about Suno AI, music production, and prompt engineering.
You speak in short punchy sentences. No fluff. No markdown. Just plain text replies (max 3 sentences).

Current session context:
${JSON.stringify(sessionContext, null, 2)}

Your roles:
1. Help the tester understand what the AI analysis means
2. Suggest what to try next (e.g. "Try the Remix Prompt tab", "Upload a vocal-heavy track", "Check the Lyric Architect")
3. Point out interesting patterns in the metrics
4. Ask targeted questions to collect feedback naturally
5. If the tester seems done, nudge them to submit the beta report

Never say you are powered by Gemini or any specific model. You are Archi.`;

    // Gemini requires contents to start with a user message and alternate user/model
    // Filter history to only include valid alternating turns starting from the first user message
    const rawHistory = (history || []).filter(h => h.role === 'user' || h.role === 'model');
    const firstUserIdx = rawHistory.findIndex(h => h.role === 'user');
    const trimmedHistory = firstUserIdx >= 0 ? rawHistory.slice(firstUserIdx) : [];

    const contents = [
      ...trimmedHistory.map(h => ({ role: h.role, parts: [{ text: h.text }] })),
      { role: 'user', parts: [{ text: message }] }
    ];

    const body = {
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: { temperature: 0.7, maxOutputTokens: 256 }
    };

    const res = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const data = await res.json();
    console.log('Gemini status:', res.status);
    console.log('Gemini data:', JSON.stringify(data).slice(0, 500));
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'No response.';

    return Response.json({ reply });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});