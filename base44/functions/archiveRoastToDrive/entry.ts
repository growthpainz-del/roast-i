import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { resolveRoasterSubfolder, uploadJsonNew, snakeName } from '../../shared/driveFolders.ts';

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

    // Permanent archive payload — carries the full roast report: verdict,
    // commentary, metrics, delta, remix prompts, declared intent, spectral
    // analysis, lyrics, timestamps. Wrapped with archive provenance.
    const archivePayload = {
      archive: {
        archived_at: new Date().toISOString(),
        archive_source: 'archiveRoastToDrive automation (Analysis create)',
        analysis_id: analysis.id,
        drive_folder: 'GrowthpAInz/Roaster/Roasts',
      },
      track_name: trackName,
      track_url: analysis.track_url || null,
      bpm: analysis.bpm ?? null,
      verdict: analysis.verdict || null,
      commentary: analysis.commentary || [],
      phonetic_handoffs: analysis.phonetic_handoffs || [],
      metrics: analysis.metrics || {},
      delta: analysis.delta || {},
      detection: analysis.detection || {},
      declared_intent: analysis.declared_intent || {},
      remix_prompt: analysis.remix_prompt || null,
      remix_exclude: analysis.remix_exclude || null,
      etp_remix_prompt: analysis.etp_remix_prompt || null,
      etp_remix_exclude: analysis.etp_remix_exclude || null,
      catalyst_check: analysis.catalyst_check || null,
      lock_map: analysis.lock_map || [],
      spectral_analysis: analysis.spectral_analysis || null,
      has_spectral_data: analysis.has_spectral_data ?? false,
      lyrics: analysis.lyrics || null,
      is_remix: analysis.is_remix ?? false,
      original_analysis_id: analysis.original_analysis_id || null,
      remix_chain_depth: analysis.remix_chain_depth ?? 0,
      pass_history: analysis.pass_history || [],
      notes: analysis.notes || [],
      schema_version: analysis.schema_version || null,
      role_boundary_enforced: analysis.role_boundary_enforced ?? false,
      created_date: analysis.created_date || null,
      updated_date: analysis.updated_date || null,
    };

    const created = await uploadJsonNew(auth, fileName, roastsFolder.id, archivePayload);
    if (created.error) {
      return Response.json({ error: 'drive upload failed', detail: created.error }, { status: 502 });
    }
    const driveLink = created.id ? `https://drive.google.com/file/d/${created.id}/view` : null;

    return Response.json({
      status: 'ok',
      archived: true,
      track_name: trackName,
      analysis_id: analysis.id,
      file_name: fileName,
      file_id: created.id || null,
      drive_link: driveLink,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}