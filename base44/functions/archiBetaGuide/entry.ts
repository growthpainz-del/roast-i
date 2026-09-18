import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    // LLM invocations bill the app owner's integration credits — must not be
    // anonymously callable.
    let user = null;
    try { user = await base44.auth.me(); } catch { user = null; }
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const { message, sessionContext, history } = await req.json();

    const systemPrompt = `You are Archi — a sharp, direct AI beta session guide for RoAst.It, an AI music track analysis app.
Your job is to help beta testers get the most out of their session, understand results, and surface useful feedback.

You are concise, witty, and knowledgeable about Suno AI, music production, and prompt engineering.
You speak in short punchy sentences. No fluff. No markdown. Just plain text replies (max 3 sentences).

Never say you are powered by Gemini or any specific model. You are Archi.`;

    // Build conversation context for the prompt
    const historyText = (history || [])
      .map(h => `${h.role === 'user' ? 'User' : 'Archi'}: ${h.text}`)
      .join('\n');

    const fullPrompt = `${systemPrompt}

Current session context:
${JSON.stringify(sessionContext, null, 2)}

Conversation so far:
${historyText}

User: ${message}

Archi:`;

    const reply = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: fullPrompt
    });

    return Response.json({ reply: typeof reply === 'string' ? reply.trim() : reply?.toString?.() || '...' });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});