import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { resolveRoasterSubfolder, findFile, uploadJsonNew, snakeName } from '../../shared/driveFolders.ts';
import { buildRoastArchivePayload } from '../../shared/roastArchive.ts';

// One-time historical backfill: archives every existing Analysis record to
// GrowthpAInz/Roaster/Roasts/ as roast_<snake>_<analysisId>.json (stable name,
// existence-checked → idempotent: safe to run more than once). Processes one
// batch per call; the UI loops with the returned next_cursor until has_more
// is false. Admin-only — non-admins get 403.

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Admin only' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const batchSize = Math.min(Math.max(Number(body.batch_size) || 10, 1), 50);
    const before = body.before || null; // ISO created_date cursor

    const query = before ? { created_date: { $lt: before } } : {};
    const records = await base44.asServiceRole.entities.Analysis.filter(query, '-created_date', batchSize);
    if (!records || records.length === 0) {
      return Response.json({ status: 'ok', archived: 0, skipped: 0, has_more: false, next_cursor: null });
    }

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const roastsFolder = await resolveRoasterSubfolder(auth, 'Roasts');

    let archived = 0;
    let skipped = 0;
    let linked = 0;
    const errors = [];
    for (const rec of records) {
      try {
        // Records already carrying drive_link need nothing further.
        if (rec.drive_link) { skipped++; continue; }

        const fileName = `roast_${snakeName(rec.track_name)}_${rec.id}.json`;
        const existing = await findFile(auth, fileName, roastsFolder.id);

        let fileId = existing?.id || null;
        if (!existing) {
          const payload = buildRoastArchivePayload(rec, 'backfillRoastsToDrive (historical backfill)');
          const created = await uploadJsonNew(auth, fileName, roastsFolder.id, payload);
          if (created.error) { errors.push({ id: rec.id, error: created.error }); continue; }
          fileId = created.id;
          archived++;
        } else {
          skipped++;
        }

        // Write the link back regardless of whether the file was just
        // created or already existed on Drive — either way the record was
        // missing drive_link before this pass, so backfill it now.
        if (fileId) {
          const driveLink = `https://drive.google.com/file/d/${fileId}/view`;
          try {
            await base44.asServiceRole.entities.Analysis.update(rec.id, {
              drive_link: driveLink,
              drive_file_id: fileId,
              drive_archived_at: new Date().toISOString(),
            });
            linked++;
          } catch (updateError) {
            errors.push({ id: rec.id, error: `drive upload ok, write-back failed: ${updateError?.message || updateError}` });
          }
        }
      } catch (e) {
        errors.push({ id: rec.id, error: e.message });
      }
    }

    const hasMore = records.length === batchSize;
    const lastDate = records[records.length - 1]?.created_date || null;
    return Response.json({
      status: 'ok',
      archived,
      skipped,
      linked,
      errors,
      has_more: hasMore,
      next_cursor: hasMore ? lastDate : null,
      batch_size: batchSize,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}