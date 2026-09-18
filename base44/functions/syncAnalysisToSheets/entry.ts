import { createClientFromRequest } from 'npm:@base44/sdk@0.8.38';

const SHEET_TITLE = 'Roast-i Mix Audit History';
const SHEET_NAME = 'Analyses';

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

async function findSpreadsheetId(accessToken) {
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    `name='${SHEET_TITLE}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`
  )}&fields=files(id,name)`;

  const res = await fetch(url, {
    headers: { 'Authorization': `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;

  const data = await res.json();
  return data.files?.[0]?.id || null;
}

async function createSpreadsheet(accessToken) {
  // Create the file via Drive API (uses drive scope directly)
  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: SHEET_TITLE,
      mimeType: 'application/vnd.google-apps.spreadsheet',
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to create spreadsheet via Drive API: ${errText}`);
  }

  const file = await createRes.json();
  const spreadsheetId = file.id;

  // Write headers via Sheets API
  const headerRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${SHEET_NAME}!A1:O1?valueInputOption=RAW`,
    {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [HEADERS] }),
    },
  );

  if (!headerRes.ok) {
    const errText = await headerRes.text();
    throw new Error(`Failed to write headers: ${errText}`);
  }

  return spreadsheetId;
}

async function appendRow(accessToken, spreadsheetId, row) {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${SHEET_NAME}!A:A/append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [row] }),
    },
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to append row: ${errText}`);
  }

  return await res.json();
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Writes rows to the owner's audit spreadsheet and reads Analysis records
    // via the service role — admin-only on every path (direct ID, inline
    // data, automation payload). Anonymous callers must not be able to forge
    // audit rows or read arbitrary records.
    let user = null;
    try { user = await base44.auth.me(); } catch { user = null; }
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Admin access required' }, { status: user ? 403 : 401 });
    }

    const body = await req.json().catch(() => ({}));

    // Resolve the analysis record — from automation payload, direct ID, or inline data.
    // Resolve the analysis record — from inline data, direct ID, or
    // automation payload. Every path passed the admin gate above.
    let analysis = body.data;
    if (!analysis && body.analysis_id) {
      analysis = await base44.asServiceRole.entities.Analysis.get(body.analysis_id);
    }
    if (!analysis && body.event?.entity_id) {
      analysis = await base44.asServiceRole.entities.Analysis.get(body.event.entity_id);
    }

    if (!analysis) {
      return Response.json({ error: 'No analysis data provided' }, { status: 400 });
    }

    // googledrive connector has full drive scope, which covers the Sheets API
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');

    let spreadsheetId = await findSpreadsheetId(accessToken);
    let created = false;

    if (!spreadsheetId) {
      spreadsheetId = await createSpreadsheet(accessToken);
      created = true;
    }

    const result = await appendRow(accessToken, spreadsheetId, buildRow(analysis));

    return Response.json({
      status: created ? 'spreadsheet_created_and_row_appended' : 'row_appended',
      spreadsheet_id: spreadsheetId,
      spreadsheet_url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
      track: analysis.track_name,
      updated_range: result.updates?.updatedRange,
    });
  } catch (error) {
    console.error('syncAnalysisToSheets error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});