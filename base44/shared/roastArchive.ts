// Builds the permanent archive payload for a roast report. Shared between
// the live create/update automation (archiveRoastToDrive) and the one-time
// historical backfill (backfillRoastsToDrive) so both emit identical archive
// payloads — single source of truth for the roast report shape.

export function buildRoastArchivePayload(analysis, sourceLabel) {
  return {
    archive: {
      archived_at: new Date().toISOString(),
      archive_source: sourceLabel || 'archiveRoastToDrive',
      analysis_id: analysis.id,
      drive_folder: 'GrowthpAInz/Roaster/Roasts',
    },
    track_name: analysis.track_name || 'untitled',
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
}