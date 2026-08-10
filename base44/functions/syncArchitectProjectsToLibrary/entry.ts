import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

/**
 * Daily Sync: ArchitectProject → SessionLibrary
 *
 * Scans for ArchitectProject entries created in the last 25 hours
 * (slightly wider than 24h to avoid missing entries due to timing drift),
 * and creates a corresponding SessionLibrary entry for each new one
 * that doesn't already have a record.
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

  // Cutoff: last 25 hours to cover any timing drift
  const cutoff = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();

  // Load new ArchitectProjects and existing SessionLibrary analysis entries in parallel
  const [allProjects, existingLibrary] = await Promise.all([
    db.entities.ArchitectProject.list('-created_date', 200),
    db.entities.SessionLibrary.filter({ session_type: 'analysis' }, '-created_date', 500),
  ]);

  // Filter to projects created since cutoff
  const newProjects = allProjects.filter(p => p.created_date >= cutoff);

  if (newProjects.length === 0) {
    return Response.json({
      status: 'NO_NEW_PROJECTS',
      message: 'No new ArchitectProject entries found in the last 25 hours.',
      synced: 0,
    });
  }

  // Build a set of already-synced arch_ids to avoid duplicates
  const syncedArchIds = new Set(
    existingLibrary
      .filter(e => e.track_name?.startsWith('[ARCH_SYNC]'))
      .map(e => {
        const match = e.track_name?.match(/\[ARCH_SYNC\] (.+?) —/);
        return match?.[1];
      })
      .filter(Boolean)
  );

  const toSync = newProjects.filter(p => {
    const key = p.arch_id || p.project_name || p.id;
    return !syncedArchIds.has(key);
  });

  if (toSync.length === 0) {
    return Response.json({
      status: 'ALREADY_SYNCED',
      message: 'All new ArchitectProject entries are already in SessionLibrary.',
      synced: 0,
    });
  }

  // Create SessionLibrary entries for each new project
  const created = await Promise.all(
    toSync.map(p => {
      const key = p.arch_id || p.project_name || p.id;
      const label = `[ARCH_SYNC] ${key} — ${p.project_name || 'Unnamed Project'}`;
      return db.entities.SessionLibrary.create({
        session_type: 'analysis',
        track_name: label,
        session_date: p.created_date || new Date().toISOString(),
        user_name: 'SYSTEM_ARCH_SYNC',
        analysis_id: p.id,
        report_data: {
          source: 'ArchitectProject',
          arch_id: p.arch_id || null,
          project_name: p.project_name || null,
          sub_genre: p.sub_genre || null,
          bpm: p.bpm || null,
          mood: p.mood || null,
          synced_at: new Date().toISOString(),
          project_data_keys: p.project_data ? Object.keys(p.project_data) : [],
        },
      });
    })
  );

  return Response.json({
    status: 'SYNCED',
    synced: created.length,
    projects: toSync.map(p => ({
      id: p.id,
      project_name: p.project_name,
      arch_id: p.arch_id,
      created_date: p.created_date,
    })),
  });
});