import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';
import { recordConcededFingerprint } from '../../shared/concededFingerprints.ts';
import { fetchPhoneticPairs, buildPhoneticContextBlock } from '../../shared/mplPhoneticContext.ts';
import { toneDirectiveFor, inferChatFingerprint, buildPhoneticProtectBlock } from '../../shared/frenzyRules.ts';

// Frenzy's chat path — the free-form replies AND challenge reconciliations in
// a co-listen room. ONE persona across every Frenzy surface: the voice comes
// from the room's tone mode (session.ai_personality), the discipline from the
// same policy the room's measured engine runs under (evidence, fingerprints,
// conceded list, phonetic protect). The retired "AI DJ" personalities and the
// "AI DJ" signature are gone — she signs 🔥 FRENZY like everywhere else.
const FRENZY_PERSONA = 'You are FRENZY 🔥 — a live AI music critic hosting a co-listen roast room. Everything submitted here is AI music (Suno etc.) — critique it as an AI render: prompt choices, what the model did with them, mix, arrangement, lyrics. Everything you say is SPOKEN, on air, in character.';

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

    // The track's declared intent — phonetic protect flags + lock-map element
    // names for issue fingerprints. Best effort: a room with no resolvable
    // intent just runs without these extras.
    let intent = null;
    try {
      if (session.intent_id) {
        intent = await base44.entities.DeclaredIntent.get(session.intent_id).catch(() => null);
      }
      if (!intent) {
        const rows = await base44.entities.DeclaredIntent.filter({ track_name: session.track_name }, '-created_date', 5);
        intent = (rows || []).find((r) => r.is_current) || (rows || [])[0] || null;
      }
    } catch (_) {}
    const elementNames = ((intent && intent.lock_map) || []).map((e) => String((e && e.element) || '')).filter(Boolean);

    // MEASURED SPECTRAL CONTEXT — the room's Spec-Sight scan (the submission's
    // for fan rooms, the session's saved scan for own-track rooms), digested
    // around the current playhead. Without this, a chat question about the mix
    // can only be answered "I can't see that" — the honesty contract forbids
    // inventing numbers, so the numbers must be handed to her.
    const buildSpectralDigest = (scan, atSec) => {
      const els = (scan && scan.elements || []).filter((e) => Array.isArray(e && e.time_series) && e.time_series.length > 0);
      if (!els.length) return null;
      const win = Number(scan && scan.window_sec) > 0 ? Number(scan.window_sec) : 0.25;
      const len = els[0].time_series.length;
      const idx = (s) => Math.max(0, Math.min(len - 1, Math.floor(s / win)));
      const pctv = (v) => Math.round(Math.max(0, Math.min(1, v)) * 100);
      const lines = [];
      // 10s chunks over [now-10s, now+10s] — what just happened + what's landing now.
      for (let start = Math.max(0, Math.floor(atSec) - 10); start < Math.floor(atSec) + 10; start += 10) {
        const a = idx(start);
        const b = Math.max(a + 1, idx(start + 10));
        const parts = els.map((el) => {
          const max = Math.max(...el.time_series, 1e-9);
          const slice = el.time_series.slice(a, b);
          const avg = slice.length ? slice.reduce((x, y) => x + y, 0) / slice.length : 0;
          const own = avg / max;
          return `${el.element} ${pctv(own)} (mix ${pctv(own * (el.measured_energy || 0))})`;
        });
        lines.push(`${start}-${start + 10}s: ${parts.join(', ')}`);
      }
      const collisions = (scan.collisions || [])
        .filter((c) => Number(current_timestamp) >= (c.start_sec || 0) - 15 && Number(current_timestamp) <= (c.end_sec || 0) + 15)
        .slice(0, 3)
        .map((c) => `${Math.floor(c.start_sec)}s: ${(c.elements || []).join(' + ')}`);
      return 'MEASURED SPECTRAL CONTEXT (Spec-Sight scan - level 0-100 vs each element\'s own loudest moment, (mix N) rough share of the mix. Ground mix claims in THESE numbers; never invent measurements beyond them):\n' +
        lines.join('\n') +
        (collisions.length ? '\nCollisions near now: ' + collisions.join('; ') : '');
    };
    let roomScan = session.spec_sight_scan || null;
    if (!roomScan && session.live_submission_id) {
      try {
        const sub = await base44.entities.LiveSubmission.get(session.live_submission_id);
        roomScan = (sub && sub.spec_sight_scan) || null;
      } catch (_) {}
    }
    const spectralBlock = roomScan ? buildSpectralDigest(roomScan, Number(current_timestamp) || 0) : null;

    // Build context from recent comments
    const commentContext = (recent_comments || [])
      .slice(-5)
      .map(c => `[${c.timestamp}s] ${c.user_name}: ${c.message}`)
      .join('\n');

    // Registered phonetic respellings + the declared/detected phonetic protect
    // block — intentional respellings are never roasted as misspellings.
    const phoneticBlock =
      buildPhoneticContextBlock(await fetchPhoneticPairs(base44, session.track_name)) +
      buildPhoneticProtectBlock({
        phonetic_protect: intent ? intent.phonetic_protect : undefined,
        phonetic_system: intent ? intent.phonetic_system : undefined,
        lyrics: session.lyrics,
      });
    const lyricsBlock = session.lyrics
      ? `

The track's lyrics (reference the ACTUAL words when relevant):
${session.lyrics.slice(0, 2500)}${phoneticBlock}`
      : phoneticBlock;

    // Protocol block — the same discipline the room commentary and the live
    // call agent run under (honesty contract + settled arguments): the
    // free-form chat agent invents evidence without it. Conceded
    // fingerprints persist on the session, so every room listener's DJ
    // learns what's already settled.
    const conceded = (session.conceded_fingerprints || []).filter(Boolean);
    const protocolBlock = `

ROOM RULES (hard rules, no exceptions):
- Only critique what your context actually states. NEVER invent measurements, timestamps, Hz, or "buried / masked / drowned" claims you don't have evidence for.
- An issue already conceded to a listener is SETTLED — never raise, re-phrase, or call it back.${conceded.length ? ` Already conceded (stay off these): ${conceded.join(', ')}.` : ''}
- Never roast the listeners, and never the artist by name — only the track's choices.
- Don't claim an element is missing unless the arrangement clearly declares it belongs there.`;

    // CHALLENGE MODE: a user is disputing a specific prior Frenzy comment.
    // She must engage the user's argument honestly and "come to terms" —
    // concede, hold firm, or compromise — based on the actual merit of the
    // challenge. A reply may NEVER say it doesn't need proof.
    if (challenge) {
      const originalComment = await base44.entities.Comment.get(challenge.original_comment_id);
      if (!originalComment) {
        return Response.json({ error: 'Original comment not found' }, { status: 404 });
      }

      const challengeResponse = await base44.integrations.Core.InvokeLLM({
        prompt: `${FRENZY_PERSONA}

You are in a live listening session for "${session.track_name}" by ${session.artist_name || 'Unknown'}.

A listener just CHALLENGED one of your earlier comments. You must engage their argument honestly — not defensively. If they have a point, concede it. If you still disagree, hold firm with reasoning grounded in the evidence in your context. If they're partly right, meet in the middle. This is about coming to terms, not winning.

YOUR ORIGINAL COMMENT:
"${originalComment.message}"

THE LISTENER'S CHALLENGE:
"${challenge.challenge_text}"${lyricsBlock}${spectralBlock ? '\n' + spectralBlock : ''}${protocolBlock}

${toneDirectiveFor(session.ai_personality)}

Respond in 1-2 sentences, 25 words TOTAL max — spoken-word punchy, no lists, no semicolons. Stay in character but be genuine — a good critic respects a real counter-argument. Reference the specific point they made. NEVER say you don't need proof — your claims stand on your context's evidence or you concede.`,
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
        user_name: "🔥 FRENZY",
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
      // challenged comment itself (legacy comments without one are skipped —
      // including lyrics:* fingerprints minted on lyric critiques).
      if (challengeResponse.resolution === 'concede' && originalComment.issue_fingerprint) {
        try {
          await recordConcededFingerprint(base44.asServiceRole, session_id, originalComment.issue_fingerprint);
        } catch (e) {
          console.error('Failed to record the concession on the session:', e);
        }
      }

      return Response.json({ success: true, comment: reconciliationComment });
    }

    // Generate Frenzy's chat reply based on conversation context
    const response = await base44.integrations.Core.InvokeLLM({
      prompt: `${FRENZY_PERSONA}

You're in a live listening session for "${session.track_name}" by ${session.artist_name || 'Unknown'}.

Current playback time: ${current_timestamp}s${lyricsBlock}${spectralBlock ? '\n' + spectralBlock : ''}${protocolBlock}

${toneDirectiveFor(session.ai_personality)}

Recent chat messages:
${commentContext}

Generate ONE witty spoken line, 20 words MAX — like a producer talking over the track, not a review. It must:
1. Reference what users just said
2. Add your own take on the track at this timestamp
3. Stay inside your tone mode's voice

IMPORTANT: You are SPEAKING OUT LOUD in a live room. One punchy sentence. Fragments are fine. No semicolons, no numbers, no review language. This is live chat, not an essay.`,
      response_json_schema: {
        type: "object",
        properties: {
          message: {
            type: "string",
            "description": "Your response (ONE sentence, 20 words max)"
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

    // A reply that voices an issue carries its fingerprint (lyrics:* for
    // writing critiques, element:issue for production takes) — so a listener
    // challenge that ends in a concession settles that exact issue room-wide.
    const fingerprint = inferChatFingerprint(response.message, elementNames);

    // Post the comment to session — signed FRENZY like every other surface.
    const aiComment = await base44.entities.Comment.create({
      session_id: session_id,
      user_name: "🔥 FRENZY",
      message: response.message,
      timestamp: current_timestamp,
      is_ai_commentary: true,
      commentary_type: response.commentary_type,
      ...(fingerprint ? { issue_fingerprint: fingerprint } : {})
    });

    return Response.json({ success: true, comment: aiComment });
  } catch (error) {
    console.error('Frenzy chat response failed:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});