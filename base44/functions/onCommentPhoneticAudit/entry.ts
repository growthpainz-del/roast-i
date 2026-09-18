import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * Entity Automation: Comment → PhoneticAuditLog
 *
 * Triggered when a new Comment is created on a Session.
 * Looks up the parent Session, pulls the MasterPhoneticLibrary,
 * scans the comment message for phonetic override matches,
 * and writes a PhoneticAuditLog entry. Word-boundary matching (v1.1).
 */

// Shared secret presented by the platform workflow that invokes this handler
// (base44/workflows/Comment → PhoneticAuditLog Trigger.jsonc). Anonymous
// HTTP callers cannot know it; authenticated admins bypass it.
const INTERNAL_AUTOMATION_KEY = 'rik_2026_automation_b39d7f2a5c4e8f1a6d0b';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);
  const db = base44.asServiceRole;

  const body = await req.json();

  // Auth gate: platform-internal entity-automation invocation (internal key)
  // or an authenticated admin. Anonymous callers must not be able to forge
  // PendingRuling / PhoneticAuditLog / library write-back records.
  let user = null;
  try { user = await base44.auth.me(); } catch { user = null; }
  if (body.internal_key !== INTERNAL_AUTOMATION_KEY && (!user || user.role !== 'admin')) {
    return Response.json({ error: 'Forbidden' }, { status: user ? 403 : 401 });
  }

  const comment = body.data;

  if (!comment || !comment.session_id || !comment.message) {
    return Response.json({ status: 'SKIPPED', reason: 'No comment data or message' });
  }

  // Skip AI commentary — only process human comments
  if (comment.is_ai_commentary) {
    return Response.json({ status: 'SKIPPED', reason: 'AI commentary — not audited' });
  }

  // Load session and phonetic library in parallel
  const [sessions, phoneticLibrary] = await Promise.all([
    db.entities.Session.filter({ id: comment.session_id }),
    db.entities.MasterPhoneticLibrary.list(),
  ]);

  const session = sessions?.[0];
  if (!session) {
    return Response.json({ status: 'SKIPPED', reason: 'Session not found' });
  }

  const message = comment.message.toLowerCase();

  // Word-boundary matcher — prevents short function words ("the", "us", "I",
  // "in", "be") from matching as substrings inside longer words, which would
  // fire spurious "cleared" stamps on the library. Regexes are cached per term.
  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matchCache = new Map();
  const wordMatch = (term) => {
    if (!term) return false;
    let re = matchCache.get(term);
    if (!re) {
      re = new RegExp(`\\b${escapeRe(term)}\\b`);
      matchCache.set(term, re);
    }
    return re.test(message);
  };

  const appliedReplacements = [];

  for (const entry of phoneticLibrary) {
    const inputWord = (entry.input_word || '').toLowerCase().trim();
    const override = (entry.phonetic_override || '').toLowerCase().trim();

    if (!inputWord && !override) continue;

    // Word-boundary match so "the" doesn't hit "these", "us" doesn't hit "house", etc.
    const matchedWord = inputWord && wordMatch(inputWord) ? entry.input_word : null;
    const matchedOverride = override && wordMatch(override) ? entry.phonetic_override : null;

    if (matchedWord || matchedOverride) {
      appliedReplacements.push({
        input_word: entry.input_word || null,
        phonetic_override: entry.phonetic_override,
        sonic_effect: entry.sonic_effect || null,
        use_case: entry.use_case || null,
        source_name: entry.source_name || null,
        matched_term: matchedWord || matchedOverride,
        matched_count: 1,
      });
    }
  }

  const nowIso = new Date().toISOString();

  // CATALYST CAPTURE: every human, non-reaction comment in a co-listen room
  // is staged as a PendingRuling — the same pipeline AnnotatedListenPanel
  // uses on the solo Home roast view. This is NOT gated on a phonetic match:
  // a live comment about arrangement, mix, timing, whatever, becomes a
  // candidate ruling that needs artist review before it can touch
  // remix_prompt or anything else render-bound. flag_ref captures the
  // comment's own context verbatim, since co-listen has no discrete AI flag
  // object to attach to the way the solo panel does.
  let catalystCaptured = false;
  if (!comment.is_reaction && comment.message.trim()) {
    try {
      const analyses = await db.entities.Analysis.filter(
        { track_name: session.track_name }, '-created_date', 1
      );
      const analysis = analyses?.[0];

      const rulingPayload = {
        track_name: session.track_name,
        flag_ref: {
          source: 'colisten_comment',
          session_id: comment.session_id,
          comment_id: comment.id || null,
          playback_timestamp: comment.timestamp ?? null,
          user_name: comment.user_name || null,
          is_challenge: !!comment.is_challenge,
          reply_to: comment.reply_to || null,
        },
        artist_text: comment.message,
        captured_at: nowIso,
        render_id: analysis?.spectral_analysis?.suno_link || session.track_url || null,
        status: 'pending',
        origin: 'catalyst',
      };
      if (analysis?.id) rulingPayload.analysis_id = analysis.id;

      await db.entities.PendingRuling.create(rulingPayload);
      catalystCaptured = true;
    } catch (err) {
      // Log but never fail the whole handler on a capture error
      console.error('[colisten catalyst capture] failed:', err);
    }
  }

  if (appliedReplacements.length === 0) {
    return Response.json({
      status: 'NO_MATCHES',
      session_id: comment.session_id,
      track_name: session.track_name,
      catalyst_captured: catalystCaptured,
    });
  }

  await db.entities.PhoneticAuditLog.create({
    track_name: session.track_name,
    applied_replacements: appliedReplacements,
    total_replacements: appliedReplacements.length,
    sub_genre: null,
    bpm: null,
  });

  // Write-back: mark every matched library entry as cleared + stamp the ruling time.
  // clearance_status is the real freshness signal; rev_history stays a permanent
  // source tag. This is deliberately separate from catalyst capture above — a
  // phonetic mention still logs/clears the library entry, AND (independently)
  // stages the comment as a pending ruling if it's substantive.
  const matchedEntryIds = new Set(
    phoneticLibrary
      .filter((entry) => {
        const inputWord = (entry.input_word || '').toLowerCase().trim();
        const override = (entry.phonetic_override || '').toLowerCase().trim();
        return (
          (inputWord && wordMatch(inputWord)) ||
          (override && wordMatch(override))
        );
      })
      .map((entry) => entry.id)
      .filter(Boolean)
  );

  let writeBackCount = 0;
  for (const id of matchedEntryIds) {
    try {
      await db.entities.MasterPhoneticLibrary.update(id, {
        last_ruled_at: nowIso,
        clearance_status: 'cleared',
      });
      writeBackCount++;
    } catch (err) {
      // Log but never fail the whole audit on a single update error
      console.error(`write-back failed for library entry ${id}:`, err);
    }
  }

  return Response.json({
    status: 'AUDIT_LOGGED',
    track_name: session.track_name,
    matches_found: appliedReplacements.length,
    replacements: appliedReplacements.map(r => r.matched_term),
    catalyst_captured: catalystCaptured,
  });
});