import { createClientFromRequest } from 'npm:@base44/sdk@0.8.41';
import { resolveRoasterSubfolder, findFile, uploadJsonFile, snakeName, DRIVE_ROOTS } from '../../shared/driveFolders.ts';

// Backs up the calling user's saved ArchitectProject records to Google Drive as
// JSON text files under GrowthpAInz/Roaster/Architects/. Idempotent: re-running
// overwrites the same file (found by name) so the Drive backup always mirrors the
// latest saved state rather than accumulating copies.

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const projects = await base44.entities.ArchitectProject.filter(
      { created_by_id: user.id }, '-created_date', 200
    );

    const folderPath = `GrowthpAInz/Roaster/${DRIVE_ROOTS.ARCHITECTS}`;
    if (!projects.length) {
      return Response.json({ synced: 0, total: 0, errors: [], folder: folderPath, message: 'No saved projects to sync' });
    }

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };
    const folder = await resolveRoasterSubfolder(auth, DRIVE_ROOTS.ARCHITECTS);

    let synced = 0;
    const errors = [];

    for (const p of projects) {
      const fileName = `architect_${snakeName(p.project_name)}.json`;
      try {
        const existing = await findFile(auth, fileName, folder.id);
        const payload = {
          id: p.id,
          arch_id: p.arch_id,
          project_name: p.project_name,
          status: p.status,
          sub_genre: p.sub_genre,
          bpm: p.bpm,
          mood: p.mood,
          created_date: p.created_date,
          updated_date: p.updated_date,
          project_data: p.project_data,
        };
        const res = await uploadJsonFile(auth, fileName, folder.id, payload, existing?.id);
        if (res.error) errors.push({ name: fileName, error: res.error });
        else synced++;
      } catch (e) {
        errors.push({ name: fileName, error: String(e?.message || e) });
      }
    }

    return Response.json({ synced, total: projects.length, errors, folder: folderPath });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}