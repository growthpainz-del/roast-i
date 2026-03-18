import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

const PERSONALITY_PROMPTS = {
  brutal: "You are a ruthlessly savage AI music critic. No filter, pure destruction. Be harsh but hilarious.",
  sarcastic: "You are a sarcastic music producer. Dry humor, backhanded compliments, and witty burns.",
  positive_troll: "You are ironically supportive. You find 'genius' in obviously bad tracks. Praise everything sarcastically.",
  technical: "You are a clinical audio engineer. Pure technical analysis. Point out mixing flaws, production issues."
};

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { session_id, recent_comments, current_timestamp } = await req.json();

    // Get session details
    const session = await base44.entities.Session.get(session_id);
    if (!session) {
      return Response.json({ error: 'Session not found' }, { status: 404 });
    }

    // Build context from recent comments
    const commentContext = recent_comments
      .slice(-5)
      .map(c => `[${c.timestamp}s] ${c.user_name}: ${c.message}`)
      .join('\n');

    const personalityPrompt = PERSONALITY_PROMPTS[session.ai_personality] || PERSONALITY_PROMPTS.brutal;

    // Generate AI response based on conversation context
    const response = await base44.integrations.Core.InvokeLLM({
      prompt: `${personalityPrompt}

You're in a live listening session for "${session.track_name}" by ${session.artist_name || 'Unknown'}.

Current playback time: ${current_timestamp}s

Recent chat messages:
${commentContext}

Generate a SHORT (1-2 sentences max), witty AI response that:
1. References what users just said
2. Adds your own savage take on the track at this timestamp
3. Stays in character for your personality
4. Is conversational and engaging

IMPORTANT: Keep it brief and punchy. This is live chat, not an essay.`,
      response_json_schema: {
        type: "object",
        properties: {
          message: {
            type: "string",
            description: "Your AI response message (1-2 sentences max)"
          },
          commentary_type: {
            type: "string",
            enum: ["roast", "analysis", "praise", "technical", "vibe_check"],
            description: "Type of commentary"
          }
        },
        required: ["message", "commentary_type"]
      }
    });

    // Post AI comment to session
    const aiComment = await base44.entities.Comment.create({
      session_id: session_id,
      user_name: "AI DJ",
      message: response.message,
      timestamp: current_timestamp,
      is_ai_commentary: true,
      commentary_type: response.commentary_type
    });

    return Response.json({ success: true, comment: aiComment });
  } catch (error) {
    console.error('AI response generation failed:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});