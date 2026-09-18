import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { resolveRoasterSubfolder, uploadJsonNew, snakeName } from '../../shared/driveFolders.ts';
import { buildRoastArchivePayload } from '../../shared/roastArchive.ts';

// Shared secret presented by the platform workflows that invoke this handler
// (Archive Roast Report to Drive / Archive Re-Roast to Drive). Anonymous HTTP
// callers cannot know it; authenticated admins bypass it.
const INTERNAL_AUTOMATION_KEY = 'rik_2026_automation_b39d7f2a5c4e8f1a6d0b';

// Archives every generated roast report to a permanent Google Drive folder:
//   GrowthpAInz/Roaster/Roasts/roast_<snake_name>_<timestamp>.json
//
// Fired by an entity automation on Analysis create — catches every roast
// regardless of entry path (single, bulk, reanalyze all create new records).
// Runs server-side with the service role; no user session required.

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);

    // Entity-automation payload: { event, data, old_data, payload_too_large }
    const body = await req.json().catch(() => ({}));

    // Auth gate: platform-internal automation invocation (internal key, set by
    // the Archive workflows) or an authenticated admin. Anonymous HTTP callers
    // must not reach the service-role read/update or the Drive upload.
    let user = null;
    try { user = await base44.auth.me(); } catch { user = null; }
    if (body?.internal_key !== INTERNAL_AUTOMATION_KEY && (!user || user.role !== 'admin')) {
      return Response.json({ error: 'Forbidden' }, { status: user ? 403 : 401 });
    }

    let analysis = body?.data;
    const entityId = body?.event?.entity_id;

    // If the record was too large to inline, fetch it.
    if ((!analysis || body?.payload_too_large) && entityId) {
      analysis = await base44.asServiceRole.entities.Analysis.get(entityId);
    }
    if (!analysis) {
      return Response.json({ error: 'no analysis data in payload' }, { status: 400 });
    }

    const trackName = analysis.track_name || 'untitled';
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `roast_${snakeName(trackName)}_${stamp}.json`;

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };

    const roastsFolder = await resolveRoasterSubfolder(auth, 'Roasts');

    // Permanent archive payload — full roast report (verdict, commentary,
    // metrics, delta, remix prompts, declared intent, spectral data, lyrics)
    // wrapped with archive provenance. Built by the shared payload builder so
    // live archives and the historical backfill emit identical shapes.
    const archivePayload = buildRoastArchivePayload(
      analysis,
      `archiveRoastToDrive automation (Analysis ${body?.event?.type || 'create'})`
    );

    const created = await uploadJsonNew(auth, fileName, roastsFolder.id, archivePayload);
    if (created.error) {
      return Response.json({ error: 'drive upload failed', detail: created.error }, { status: 502 });
    }
    const driveLink = created.id ? `https://drive.google.com/file/d/${created.id}/view` : null;

    // Write the link back onto the Analysis record itself. Previously this
    // was only ever returned in the function response and discarded — the
    // record never carried its own archive link. drive_archived_at lets a
    // record that failed to archive be distinguished from one still pending.
    let writtenBack = false;
    if (analysis.id && driveLink) {
      try {
        await base44.asServiceRole.entities.Analysis.update(analysis.id, {
          drive_link: driveLink,
          drive_file_id: created.id,
          drive_archived_at: new Date().toISOString(),
        });
        writtenBack = true;
      } catch (updateError) {
        // Archive itself succeeded — don't fail the whole automation over a
        // write-back error, but surface it so it doesn't fail silently.
        console.error('[archiveRoastToDrive] Drive upload succeeded but write-back to Analysis failed:', updateError?.message || updateError);
      }
    }

    return Response.json({
      status: 'ok',
      archived: true,
      track_name: trackName,
      analysis_id: analysis.id,
      file_name: fileName,
      file_id: created.id || null,
      drive_link: driveLink,
      analysis_updated: writtenBack,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}