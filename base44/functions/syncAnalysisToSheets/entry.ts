import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const HEADERS = [
  'Timestamp',
  'Track Name',
  'Analysis ID',
  'Verdict',
  'Delta Score',
  'BPM',
  'Deviation Class',
  'Spectral Anchor',
  'Has Spectral Data',
  'Phonetic Protect',
  'Is Remix',
  'Remix Chain Depth',
  'Schema Version',
  'Remix Prompt',
  'Remix Exclude',
];

function buildRow(a) {
  return [
    new Date().toISOString(),
    a.track_name || '',
    a.id || '',
    a.verdict || '',
    a.delta?.delta_score ?? '',
    a.bpm || a.metrics?.detected_bpm || '',
    a.delta?.deviation_classification || '',
    a.delta?.SPECTRAL_ANCHOR_ACTIVE ? 'TRUE' : 'FALSE',
    a.has_spectral_data ? 'TRUE' : 'FALSE',
    a.delta?.phonetic_protect ? 'TRUE' : 'FALSE',
    a.is_remix ? 'TRUE' : 'FALSE',
    a.remix_chain_depth ?? 0,
    a.schema_version || '',
    a.remix_prompt || '',
    a.remix_exclude || '',
  ];
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Entity automation payload: { event, data, payload_too_large }
    // Direct API call: { analysis_id, ... } or full analysis object
    const body = await req.json().catch(() => ({}));

    let analysis = body.data;
    if (!analysis && body.analysis_id) {
      analysis = await base44.asServiceRole.entities.Analysis.get(body.analysis_id);
    }
    // If entity automation fired but payload was too large, fetch it
    if (!analysis && body.event?.entity_id) {
      analysis = await base44.asServiceRole.entities.Analysis.get(body.event.entity_id);
    }

    if (!analysis) {
      return Response.json({ error: 'No analysis data provided' }, { status: 400 });
    }

    // Use googledrive connector token — its drive scope covers the Sheets API
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');

    const spreadsheetId = Deno.env.get('SHEETS_SPREADSHEET_ID');
    const sheetName = 'Analyses';

    // First run: create the spreadsheet with headers
    if (!spreadsheetId) {
      const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          properties: { title: 'Roast-i Mix Audit History' },
          sheets: [{
            properties: { title: sheetName },
            data: [{
              rowData: [{
                values: HEADERS.map(h => ({ userEnteredValue: { stringValue: h } })),
              }],
            }],
          }],
        }),
      });

      if (!createRes.ok) {
        const errText = await createRes.text();
        return Response.json({ error: 'Failed to create spreadsheet', details: errText }, { status: 500 });
      }

      const sheet = await createRes.json();
      const newId = sheet.spreadsheetId;

      // Append the first data row
      await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${newId}/values/${sheetName}!A2:append?valueInputOption=RAW`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [buildRow(analysis)] }),
      });

      return Response.json({
        status: 'spreadsheet_created',
        spreadsheet_id: newId,
        spreadsheet_url: `https://docs.google.com/spreadsheets/d/${newId}/edit`,
        message: 'Save this spreadsheet_id as SHEETS_SPREADSHEET_ID in app secrets to reuse for future entries.',
      });
    }

    // Subsequent runs: append a row
    const appendRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${sheetName}!A:A/append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [buildRow(analysis)] }),
      },
    );

    if (!appendRes.ok) {
      const errText = await appendRes.text();
      return Response.json({ error: 'Failed to append row', details: errText }, { status: 500 });
    }

    const result = await appendRes.json();
    return Response.json({
      status: 'appended',
      track: analysis.track_name,
      updated_range: result.updates?.updatedRange,
      rows_added: result.updates?.updatedRows,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});