import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { recordConcededFingerprint } from '../../shared/concededFingerprints.ts';
import { fetchPhoneticPairs, buildPhoneticContextBlock } from '../../shared/mplPhoneticContext.ts';

const PERSONALITY_PROMPTS = {
  // BRUTAL is retired — sessions still stored with ai_personality='brutal'
  // fall through the lookup below to the sarcastic prompt, never brutal.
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

    const { session_id, recent_comments, current_timestamp, challenge } = await req.json();

    // Get session details
    const session = await base44.entities.Session.get(session_id);
    if (!session) {
      return Response.json({ error: 'Session not found' }, { status: 404 });
    }

    // Build context from recent comments
    const commentContext = (recent_comments || [])
      .slice(-5)
      .map(c => `[${c.timestamp}s] ${c.user_name}: ${c.message}`)
      .join('\n');

    const personalityPrompt = PERSONALITY_PROMPTS[session.ai_personality] || PERSONALITY_PROMPTS.sarcastic;
    // Registered phonetic respellings for this track — the live roaster
    // recognizes locked spellings instead of roasting them as misspellings.
    const phoneticBlock = buildPhoneticContextBlock(
      await fetchPhoneticPairs(base44, session.track_name)
    );
    const lyricsBlock = session.lyrics
      ? `

The track's lyrics (reference the ACTUAL words when relevant):
${session.lyrics.slice(0, 2500)}${phoneticBlock}`
      : `${phoneticBlock}`;

    // Protocol block — the same discipline the room commentary and the live
    // call agent already run under (honesty contract + settled arguments):
    // the free-form chat agent invents evidence without it. Conceded
    // fingerprints persist on the session, so every room listener's DJ
    // learns what's already settled.
    const conceded = (session.conceded_fingerprints || []).filter(Boolean);
    const protocolBlock = `

ROOM RULES (hard rules, no exceptions):
- Only critique what your context actually states. NEVER invent measurements, timestamps, Hz, or "buried / masked / drowned" claims you don't have evidence for.
- An issue already conceded to a listener is SETTLED — never raise, re-phrase, or call it back.${conceded.length ? ` Already conceded (stay off these): ${conceded.join(', ')}.` : ''}
- Never roast the listeners, and never the artist by name — only the track's choices.
- Don't claim an element is missing unless the arrangement clearly declares it belongs there.`;

    // CHALLENGE MODE: a user is disputing a specific prior AI roaster comment.
    // The AI must engage the user's argument honestly and "come to terms" —
    // concede, hold firm, or compromise — based on the actual merit of the challenge.
    if (challenge) {
      const originalComment = await base44.entities.Comment.get(challenge.original_comment_id);
      if (!originalComment) {
        return Response.json({ error: 'Original comment not found' }, { status: 404 });
      }

      const challengeResponse = await base44.integrations.Core.InvokeLLM({
        prompt: `${personalityPrompt}

You are in a live listening session for "${session.track_name}" by ${session.artist_name || 'Unknown'}.

A listener just CHALLENGED one of your earlier roaster comments. You must engage their argument honestly — not defensively. If they have a point, concede it. If you still disagree, hold firm with reasoning. If they're partly right, meet in the middle. This is about coming to terms, not winning.

YOUR ORIGINAL COMMENT:
"${originalComment.message}"

THE LISTENER'S CHALLENGE:
"${challenge.challenge_text}"${lyricsBlock}${protocolBlock}

Respond in 1-2 sentences, 25 words TOTAL max — spoken-word punchy, no lists, no semicolons. Stay in character but be genuine — a good critic respects a real counter-argument. Reference the specific point they made.`,
        response_json_schema: {
          type: "object",
          properties: {
            message: {
              type: "string",
              "description": "Your reconciliation response (1-2 sentences, 25 words max)"
            },
            resolution: {
              type: "string",
              "enum": ["concede", "hold_firm", "compromise"],
              "description": "concede = you were wrong / they proved it; hold_firm = you stand by the call; compromise = they have a point but you partly hold"
            }
          },
          required: ["message", "resolution"]
        }
      });

      const reconciliationComment = await base44.entities.Comment.create({
        session_id: session_id,
        user_name: "AI DJ",
        message: challengeResponse.message,
        timestamp: current_timestamp,
        is_ai_commentary: true,
        commentary_type: "reconciliation",
        reply_to: challenge.original_comment_id,
        resolution: challengeResponse.resolution
      });

      // Concession persistence: a conceded issue is settled for the WHOLE room
      // — the roast engine must not raise it again on the next play, and every
      // listener's room (plus the live call agent) learns it via the session
      // record's conceded list. The challenger may not own the session, so the
      // write goes through the service role; the fingerprint comes from the
      // challenged comment itself (legacy comments without one are skipped).
      if (challengeResponse.resolution === 'concede' && originalComment.issue_fingerprint) {
        try {
          await recordConcededFingerprint(base44.asServiceRole, session_id, originalComment.issue_fingerprint);
        } catch (e) {
          console.error('Failed to record the concession on the session:', e);
        }
      }

      return Response.json({ success: true, comment: reconciliationComment });
    }

    // Generate AI response based on conversation context
    const response = await base44.integrations.Core.InvokeLLM({
      prompt: `${personalityPrompt}

You're in a live listening session for "${session.track_name}" by ${session.artist_name || 'Unknown'}.

Current playback time: ${current_timestamp}s${lyricsBlock}${protocolBlock}

Recent chat messages:
${commentContext}

Generate ONE witty spoken line, 20 words MAX — like a producer talking over the track, not a review. It must:
1. Reference what users just said
2. Add your own savage take on the track at this timestamp
3. Stay in character for your personality

IMPORTANT: You are SPEAKING OUT LOUD in a live room. One punchy sentence. Fragments are fine. No semicolons, no numbers, no review language. This is live chat, not an essay.`,
      response_json_schema: {
        type: "object",
        properties: {
          message: {
            type: "string",
            "description": "Your AI response message (ONE sentence, 20 words max)"
          },
          commentary_type: {
            type: "string",
            "enum": ["roast", "analysis", "praise", "technical", "vibe_check"],
            "description": "Type of commentary"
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