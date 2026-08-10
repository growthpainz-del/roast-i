import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * Weekly Analysis Summary Report
 *
 * Every Friday: aggregates all Analysis entities created in the past 7 days
 * and writes a summary report to SessionLibrary.
 */

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  let user = null;
  try {
    user = await base44.auth.me();
  } catch {
    // no session — treated as unauthenticated below
  }

  // Require an authenticated admin. Without this, an unauthenticated request
  // (callerRole === null) would bypass the role check and run privileged
  // service-role DB writes. The Base44 scheduler has no user session, so it
  // must be re-triggered manually by an admin if needed.
  if (!user || user.role !== 'admin') {
    return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
  }

  const db = base44.asServiceRole;

  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const weekLabel = `${cutoff.slice(0, 10)} → ${new Date().toISOString().slice(0, 10)}`;

  const allAnalyses = await db.entities.Analysis.list('-created_date', 500);
  const weeklyAnalyses = allAnalyses.filter(a => a.created_date >= cutoff);

  const total = weeklyAnalyses.length;
  const remixes = weeklyAnalyses.filter(a => a.is_remix).length;
  const originals = total - remixes;

  // Verdict breakdown
  const verdictCounts = {};
  for (const a of weeklyAnalyses) {
    const v = a.verdict || 'No Verdict';
    verdictCounts[v] = (verdictCounts[v] || 0) + 1;
  }

  // Top tracks by commentary volume
  const byCommentary = [...weeklyAnalyses]
    .sort((a, b) => (b.commentary?.length || 0) - (a.commentary?.length || 0))
    .slice(0, 5)
    .map(a => ({
      track_name: a.track_name,
      commentary_items: a.commentary?.length || 0,
      is_remix: a.is_remix || false,
    }));

  // Unique track names
  const uniqueTracks = [...new Set(weeklyAnalyses.map(a => a.track_name).filter(Boolean))];

  const reportData = {
    week: weekLabel,
    total_analyses: total,
    originals,
    remixes,
    unique_tracks: uniqueTracks.length,
    track_names: uniqueTracks,
    verdict_breakdown: verdictCounts,
    top_by_commentary: byCommentary,
    generated_at: new Date().toISOString(),
  };

  await db.entities.SessionLibrary.create({
    session_type: 'analysis',
    track_name: `[WEEKLY_SUMMARY] ${weekLabel} — ${total} analyses (${originals} original, ${remixes} remix)`,
    session_date: new Date().toISOString(),
    user_name: 'SYSTEM_REPORTER',
    report_data: reportData,
  });

  return Response.json({
    status: 'REPORT_GENERATED',
    week: weekLabel,
    total_analyses: total,
    originals,
    remixes,
    unique_tracks: uniqueTracks.length,
    verdict_breakdown: verdictCounts,
    report_saved_to: 'SessionLibrary',
  });
});