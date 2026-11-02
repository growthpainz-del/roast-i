import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const SHEET_TITLE = 'Roast-i Session History';
const SESSIONS_TAB = 'Sessions';
const ELEMENTS_TAB = 'Spectral Elements';
const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
const MAX_ANALYSES = 5000;
const CHUNK = 400;

const SESSION_HEADERS = [
  'Exported At',
  'Session Date',
  'Track Name',
  'Analysis ID',
  'Verdict',
  'Delta Score',
  'Deviation Class',
  'BPM',
  'Genre',
  'Feel',
  'Emotional Stage',
  'Has Spectral Data',
  'Spectral Source',
  'Spectral Element Count',
  'Measured BPM',
  'Out-of-Lock Elements',
  'Energy Level',
  'Danceability',
  'Valence',
  'Loudness (dB)',
  'Master Gate',
  'Is Remix',
  'Remix Chain Depth',
  'Build Stamp',
  'Arrangement Verdict',
  'Track URL',
  'Spectral Elements',
];

const ELEMENT_HEADERS = [
  'Session Date',
  'Track Name',
  'Analysis ID',
  'Element',
  'Declared Range',
  'Measured Peak Hz',
  'Measured Energy %',
  'Within Lock',
  'Peak Timestamp',
  'Flag',
];

function pct(v) {
  if (v === null || v === undefined || v === '') return '';
  const n = Number(v);
  if (!Number.isFinite(n)) return '';
  return Math.round((n <= 1 ? n * 100 : n) * 10) / 10;
}

function formatRange(range) {
  if (Array.isArray(range) && range.length >= 2) return `${range[0]}\u2013${range[1]}Hz`;
  return range ? String(range) : '';
}

// Sheets only accepts scalars — a nested field must reach the cell as text.
function cell(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    try {
      return JSON.stringify(v).slice(0, 400);
    } catch {
      return '';
    }
  }
  return v;
}

function pad(row, width) {
  const out = row.slice(0, width);
  while (out.length < width) out.push('');
  return out;
}

function spectralElements(a) {
  const els = a?.spectral_analysis?.elements;
  return Array.isArray(els) ? els : [];
}

function elementSummary(els) {
  if (!els.length) return '';
  return els
    .map(e => {
      const peak = e.measured_peak_hz ?? '';
      const energy = pct(e.measured_energy);
      const out = e.within_lock === false ? ' (OUT)' : '';
      return `${e.element || 'unknown'} ${peak ? `${peak}Hz` : ''}${energy !== '' ? ` ${energy}%` : ''}${out}`.trim();
    })
    .join(' · ');
}

function arrangementSummary(verdict) {
  if (!verdict) return '';
  const lines = String(verdict).split('\n').filter(Boolean);
  return lines.slice(0, 2).join(' | ').slice(0, 400);
}

function buildSessionRow(a) {
  const els = spectralElements(a);
  const sa = a?.spectral_analysis || {};
  const outOfLock = els.filter(e => e.within_lock === false).length;
  return pad([
    new Date().toISOString(),
    a.created_date || '',
    a.track_name || '',
    a.id || '',
    a.verdict || '',
    a.delta?.delta_score ?? '',
    a.delta?.deviation_classification || '',
    a.bpm || a.metrics?.detected_bpm || '',
    cell(a.declared_intent?.genre),
    cell(a.declared_intent?.feel),
    a.declared_intent?.emotional_stage ?? '',
    a.has_spectral_data ? 'TRUE' : 'FALSE',
    cell(sa.source),
    els.length,
    sa.measured_bpm ?? '',
    els.length ? outOfLock : '',
    pct(a.metrics?.energy_level ?? a.metrics?.energy),
    pct(a.metrics?.danceability),
    pct(a.metrics?.valence),
    cell(a.metrics?.loudness),
    a.master_gate?.status || 'PENDING',
    a.is_remix ? 'TRUE' : 'FALSE',
    a.remix_chain_depth ?? 0,
    cell(a.build_stamp),
    arrangementSummary(sa.arrangement_verdict),
    cell(a.track_url || sa.suno_link),
    elementSummary(els),
  ], SESSION_HEADERS.length);
}

function buildElementRows(a) {
  const els = spectralElements(a);
  if (!els.length) return [];
  return els.map(e => pad([
    a.created_date || '',
    a.track_name || '',
    a.id || '',
    cell(e.element),
    formatRange(e.declared_range),
    cell(e.measured_peak_hz),
    pct(e.measured_energy),
    e.within_lock === false ? 'OUT' : (e.within_lock ? 'IN' : ''),
    cell(e.peak_timestamp),
    cell(e.shared_peak_warning || e.note),
  ], ELEMENT_HEADERS.length));
}

async function api(url, token, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Sheets ${opts.method || 'GET'} failed (${res.status}): ${text.slice(0, 240)}`);
  }
  if (res.status === 204) return {};
  return res.json();
}

async function findSpreadsheetId(accessToken) {
  const q = encodeURIComponent(
    `name='${SHEET_TITLE}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&orderBy=createdTime`,
    { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(15000) }
  );
  if (!res.ok) return null;
  const data = await res.json();
  return data.files?.[0]?.id || null;
}

async function createSpreadsheet(accessToken) {
  const res = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: SHEET_TITLE, mimeType: 'application/vnd.google-apps.spreadsheet' }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Could not create the spreadsheet (${res.status}): ${text.slice(0, 240)}`);
  }
  const file = await res.json();
  return file.id;
}

// The spreadsheet is created through the Drive API (the Sheets create endpoint
// has been refused under the shared scope), which leaves a default "Sheet1".
// Rename it to the Sessions tab and add the spectral tab when they're missing.
async function ensureTabs(token, spreadsheetId) {
  const meta = await api(
    `${SHEETS}/${spreadsheetId}?fields=sheets(properties(sheetId,title))`,
    token
  );
  const sheets = meta.sheets || [];
  const titles = sheets.map(s => s.properties?.title);
  const requests = [];

  if (!titles.includes(SESSIONS_TAB)) {
    const onlyDefault = sheets.length === 1 && !titles.includes(ELEMENTS_TAB);
    if (onlyDefault) {
      requests.push({
        updateSheetProperties: {
          properties: { sheetId: sheets[0].properties.sheetId, title: SESSIONS_TAB },
          fields: 'title',
        },
      });
    } else {
      requests.push({ addSheet: { properties: { title: SESSIONS_TAB } } });
    }
  }
  if (!titles.includes(ELEMENTS_TAB)) {
    requests.push({ addSheet: { properties: { title: ELEMENTS_TAB } } });
  }

  if (requests.length) {
    await api(`${SHEETS}/${spreadsheetId}:batchUpdate`, token, {
      method: 'POST',
      body: JSON.stringify({ requests }),
    });
  }
}

async function readHeaderRow(token, spreadsheetId, tab) {
  const range = encodeURIComponent(`'${tab}'!A1:ZZ1`);
  const data = await api(`${SHEETS}/${spreadsheetId}/values/${range}`, token);
  return data.values?.[0] || [];
}

function headersMatch(existing, expected) {
  if (!existing.length) return false;
  return expected.every((h, i) => String(existing[i] || '') === h);
}

async function writeHeader(token, spreadsheetId, tab, headers) {
  const range = encodeURIComponent(`'${tab}'!A1`);
  await api(`${SHEETS}/${spreadsheetId}/values/${range}?valueInputOption=RAW`, token, {
    method: 'PUT',
    body: JSON.stringify({ values: [headers] }),
  });
}

async function clearTab(token, spreadsheetId, tab) {
  const range = encodeURIComponent(`'${tab}'`);
  await api(`${SHEETS}/${spreadsheetId}/values/${range}:clear`, token, { method: 'POST', body: '{}' });
}

// A fresh tab starts at ~1000 rows; a full history is longer than that, and values
// writes will not extend the grid on their own.
async function ensureRows(token, spreadsheetId, tab, needed) {
  const meta = await api(
    `${SHEETS}/${spreadsheetId}?fields=sheets(properties(sheetId,title,gridProperties(rowCount)))`,
    token
  );
  const sheet = (meta.sheets || []).find(s => s.properties?.title === tab);
  if (!sheet) return;
  const current = sheet.properties?.gridProperties?.rowCount || 0;
  if (needed <= current) return;
  await api(`${SHEETS}/${spreadsheetId}:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          appendDimension: {
            sheetId: sheet.properties.sheetId,
            dimension: 'ROWS',
            length: needed - current,
          },
        },
      ],
    }),
  });
}

async function writeRows(token, spreadsheetId, tab, rows, startRow) {
  let row = startRow;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const range = encodeURIComponent(`'${tab}'!A${row}`);
    await api(`${SHEETS}/${spreadsheetId}/values/${range}?valueInputOption=RAW`, token, {
      method: 'PUT',
      body: JSON.stringify({ values: chunk }),
    });
    row += chunk.length;
  }
}

async function appendRows(token, spreadsheetId, tab, rows) {
  if (!rows.length) return;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    const range = encodeURIComponent(`'${tab}'!A:A`);
    await api(
      `${SHEETS}/${spreadsheetId}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      token,
      { method: 'POST', body: JSON.stringify({ values: chunk }) }
    );
  }
}

async function ensureHeaders(token, spreadsheetId) {
  const [sessionHeader, elementHeader] = await Promise.all([
    readHeaderRow(token, spreadsheetId, SESSIONS_TAB),
    readHeaderRow(token, spreadsheetId, ELEMENTS_TAB),
  ]);
  const writes = [];
  if (!headersMatch(sessionHeader, SESSION_HEADERS)) {
    writes.push(writeHeader(token, spreadsheetId, SESSIONS_TAB, SESSION_HEADERS));
  }
  if (!headersMatch(elementHeader, ELEMENT_HEADERS)) {
    writes.push(writeHeader(token, spreadsheetId, ELEMENTS_TAB, ELEMENT_HEADERS));
  }
  await Promise.all(writes);
}

async function loadAllAnalyses(base44) {
  const all = [];
  let cursor = null;
  while (all.length < MAX_ANALYSES) {
    const page = await base44.asServiceRole.entities.Analysis.filter(
      {},
      { sort: 'created_date', limit: 500, ...(cursor ? { cursor } : {}) }
    );
    const items = Array.isArray(page) ? page : (page?.items || []);
    all.push(...items);
    if (Array.isArray(page) || !page?.has_more || !page?.next_cursor) break;
    cursor = page.next_cursor;
  }
  return all.slice(0, MAX_ANALYSES);
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // Writes into the owner's spreadsheet and reads Analysis records through the
    // service role — admin-only on every path (single roast, inline data, history).
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Admin access required' }, { status: user ? 403 : 401 });
    }

    const body = await req.json().catch(() => ({}));
    const mode = body.mode === 'history' ? 'history' : 'single';

    // googledrive carries the full drive scope, which also covers the Sheets API.
    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');

    let spreadsheetId = await findSpreadsheetId(accessToken);
    let created = false;
    if (!spreadsheetId) {
      spreadsheetId = await createSpreadsheet(accessToken);
      created = true;
    }
    await ensureTabs(accessToken, spreadsheetId);

    if (mode === 'history') {
      const analyses = await loadAllAnalyses(base44);
      const sessionRows = analyses.map(buildSessionRow);
      const elementRows = analyses.flatMap(buildElementRows);

      const sessionValues = [SESSION_HEADERS, ...sessionRows];
      const elementValues = [ELEMENT_HEADERS, ...elementRows];

      await clearTab(accessToken, spreadsheetId, SESSIONS_TAB);
      await clearTab(accessToken, spreadsheetId, ELEMENTS_TAB);
      await ensureRows(accessToken, spreadsheetId, SESSIONS_TAB, sessionValues.length + 1);
      await ensureRows(accessToken, spreadsheetId, ELEMENTS_TAB, elementValues.length + 1);
      await writeRows(accessToken, spreadsheetId, SESSIONS_TAB, sessionValues, 1);
      await writeRows(accessToken, spreadsheetId, ELEMENTS_TAB, elementValues, 1);

      return Response.json({
        status: created ? 'history_written_new_sheet' : 'history_written',
        spreadsheet_id: spreadsheetId,
        spreadsheet_url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
        sessions_written: sessionRows.length,
        element_rows_written: elementRows.length,
      });
    }

    let analysis = body.data;
    if (!analysis && body.analysis_id) {
      analysis = await base44.asServiceRole.entities.Analysis.get(body.analysis_id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    }
    if (!analysis && body.event?.entity_id) {
      analysis = await base44.asServiceRole.entities.Analysis.get(body.event.entity_id)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    }
    if (!analysis) {
      return Response.json({ error: 'No analysis data provided' }, { status: 400 });
    }

    await ensureHeaders(accessToken, spreadsheetId);
    await appendRows(accessToken, spreadsheetId, SESSIONS_TAB, [buildSessionRow(analysis)]);
    const elementRows = buildElementRows(analysis);
    await appendRows(accessToken, spreadsheetId, ELEMENTS_TAB, elementRows);

    return Response.json({
      status: created ? 'spreadsheet_created_and_row_appended' : 'row_appended',
      spreadsheet_id: spreadsheetId,
      spreadsheet_url: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
      track: analysis.track_name,
      spectral_elements_written: elementRows.length,
    });
  } catch (error) {
    console.error('syncAnalysisToSheets error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}