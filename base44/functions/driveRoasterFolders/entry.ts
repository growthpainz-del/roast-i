import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const ROOT_NAME = 'GrowthpAInz';
const ROASTER_NAME = 'Roaster';
const SUBFOLDERS = { spectral: 'Spectral', intent: 'Archetypes', roast: 'Sessions', phonetics: 'Phonetics' };
const API_VERSION = '1.0.0';

function snake(name) {
  return String(name || '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'untitled';
}

function fileNameFor(kind, trackName) {
  const s = snake(trackName);
  if (kind === 'spectral') return `spectral_${s}.json`;
  if (kind === 'intent') return `intent_${s}.json`;
  if (kind === 'roast') return `roast_${s}_${Date.now()}.json`;
  return `${s}.json`;
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
};

function corsResponse(body, status = 200) {
  return Response.json(body, { status, headers: corsHeaders });
}

Deno.serve(async (req) => {
  try {
    // OPTIONS preflight
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(req.url);
    const actionParam = url.searchParams.get('action');

    // api_status discovery — no auth required
    if (req.method === 'GET' && actionParam === 'api_status') {
      return corsResponse({
        status: 'live',
        api: 'Roaster API',
        endpoint: 'driveRoasterFolders',
        version: API_VERSION,
        methods: ['GET', 'POST', 'OPTIONS'],
        actions: ['api_status', 'setup_folders', 'save_spectral', 'pull_spectral', 'save_intent', 'save_roast', 'list_spectral', 'save_phonetics', 'pull_phonetics'],
        auth: 'Base44 session token in Authorization header (Bearer <token>)',
        cors: true,
      });
    }

    // Authenticate
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return corsResponse({ error: 'Unauthorized — provide a Base44 session token in the Authorization header' }, 401);

    // Parse action + params from GET query or POST body
    let action = null;
    let body = {};

    if (req.method === 'GET') {
      action = actionParam;
      for (const [k, v] of url.searchParams.entries()) {
        if (k !== 'action') body[k] = v;
      }
    } else if (req.method === 'POST') {
      body = await req.json().catch(() => ({}));
      action = body.action || actionParam;
    } else {
      return corsResponse({ error: 'Method not allowed' }, 405);
    }

    if (!action) return corsResponse({ error: 'Missing action. Use ?action=api_status for discovery.' }, 400);

    // Read-only: api_status, pull_spectral, list_spectral. Write: setup_folders, save_*. 
    const isReadOnly = action === 'pull_spectral' || action === 'list_spectral';
    if (!isReadOnly && user.role !== 'admin') {
      return corsResponse({ error: 'Admin only for write operations' }, 403);
    }

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googledrive');
    const auth = { Authorization: `Bearer ${accessToken}` };

    const findFolder = async (name, parentId) => {
      const q = parentId
        ? `name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${parentId}' in parents`
        : `name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
      const url = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=1`;
      const res = await fetch(url, { headers: auth });
      const data = await res.json();
      return data.files && data.files[0] ? data.files[0] : null;
    };

    const createFolder = async (name, parentId) => {
      const res = await fetch(`${DRIVE_API}/files?fields=id,name`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: parentId ? [parentId] : undefined }),
      });
      return await res.json();
    };

    const findOrCreateFolder = async (name, parentId) => {
      const existing = await findFolder(name, parentId);
      if (existing) return existing;
      return await createFolder(name, parentId);
    };

    const findFile = async (name, folderId) => {
      const q = `name='${name}' and trashed=false and '${folderId}' in parents`;
      const url = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name,modifiedTime)&pageSize=1`;
      const res = await fetch(url, { headers: auth });
      const data = await res.json();
      return data.files && data.files[0] ? data.files[0] : null;
    };

    const downloadFile = async (id) => {
      const res = await fetch(`${DRIVE_API}/files/${id}?alt=media`, { headers: auth });
      return await res.text();
    };

    const uploadFile = async (name, folderId, contentObj, existingId) => {
      const content = JSON.stringify(contentObj, null, 2);
      if (existingId) {
        const res = await fetch(`${UPLOAD_API}/files/${existingId}?uploadType=media&fields=id,name`, {
          method: 'PATCH',
          headers: { ...auth, 'Content-Type': 'application/json' },
          body: content,
        });
        if (!res.ok) return { error: await res.text() };
        return await res.json();
      }
      const metadata = { name, parents: [folderId] };
      const boundary = 'roaster_' + Math.random().toString(36).slice(2);
      const bodyParts = [
        `--${boundary}`,
        'Content-Type: application/json; charset=UTF-8',
        '',
        JSON.stringify(metadata),
        `--${boundary}`,
        'Content-Type: application/json',
        '',
        content,
        `--${boundary}--`,
        '',
      ].join('\r\n');
      const res = await fetch(`${UPLOAD_API}/files?uploadType=multipart&fields=id,name`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': `multipart/related; boundary=${boundary}` },
        body: bodyParts,
      });
      if (!res.ok) return { error: await res.text() };
      return await res.json();
    };

    const renameFile = async (id, newName) => {
      const res = await fetch(`${DRIVE_API}/files/${id}?fields=id,name`, {
        method: 'PATCH',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName }),
      });
      if (!res.ok) return { error: await res.text() };
      return await res.json();
    };

    const findByContent = async (folderId, name) => {
      const q = `trashed=false and '${folderId}' in parents`;
      const url = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name,modifiedTime)&pageSize=100`;
      const res = await fetch(url, { headers: auth });
      const data = await res.json();
      const files = data.files || [];
      for (const f of files) {
        try {
          const raw = await downloadFile(f.id);
          const parsed = JSON.parse(raw);
          const names = [
            parsed.track_name,
            parsed.track_id,
            ...(Array.isArray(parsed.previous_names) ? parsed.previous_names : []),
          ].filter(Boolean);
          if (names.includes(name)) return { file: f, content: parsed };
        } catch { /* skip non-JSON */ }
      }
      return null;
    };

    // Resolve the spectral folder (lazy-create the tree).
    const getSpectralFolder = async () => {
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      return await findOrCreateFolder(SUBFOLDERS.spectral, roaster.id);
    };
    const getIntentFolder = async () => {
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      return await findOrCreateFolder(SUBFOLDERS.intent, roaster.id);
    };
    const getRoastFolder = async () => {
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      return await findOrCreateFolder(SUBFOLDERS.roast, roaster.id);
    };
    const getPhoneticsFolder = async () => {
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      return await findOrCreateFolder(SUBFOLDERS.phonetics, roaster.id);
    };

    // --- api_status ---
    if (action === 'api_status') {
      return corsResponse({
        status: 'live',
        api: 'Roaster API',
        endpoint: 'driveRoasterFolders',
        version: API_VERSION,
        methods: ['GET', 'POST', 'OPTIONS'],
        actions: ['api_status', 'setup_folders', 'save_spectral', 'pull_spectral', 'save_intent', 'save_roast', 'list_spectral', 'save_phonetics', 'pull_phonetics'],
        auth: 'Base44 session token in Authorization header (Bearer <token>)',
        cors: true,
      });
    }

    // --- setup_folders ---
    if (action === 'setup_folders') {
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      const spectral = await findOrCreateFolder(SUBFOLDERS.spectral, roaster.id);
      const intent = await findOrCreateFolder(SUBFOLDERS.intent, roaster.id);
      const roast = await findOrCreateFolder(SUBFOLDERS.roast, roaster.id);
      const phonetics = await findOrCreateFolder(SUBFOLDERS.phonetics, roaster.id);
      return corsResponse({ status: 'ok', folders: { root, roaster, spectral, intent, roast, phonetics } });
    }

    // --- save_spectral ---
    if (action === 'save_spectral') {
      const { track_name, spectral_data } = body;
      if (!track_name) return corsResponse({ status: 'error', error: 'track_name required' }, 400);
      if (!spectral_data) return corsResponse({ status: 'error', error: 'spectral_data required' }, 400);
      const folder = await getSpectralFolder();
      const fileName = fileNameFor('spectral', track_name);

      let existing = await findFile(fileName, folder.id);
      let previousNames = Array.isArray(body.previous_names) ? [...body.previous_names] : [];
      let foundByContent = false;

      if (!existing) {
        const found = await findByContent(folder.id, track_name);
        if (found) {
          existing = found.file;
          foundByContent = true;
          const oldName = found.content?.track_name || found.content?.track_id;
          if (oldName && oldName !== track_name && !previousNames.includes(oldName)) previousNames.push(oldName);
          if (Array.isArray(found.content?.previous_names)) {
            for (const pn of found.content.previous_names) { if (!previousNames.includes(pn)) previousNames.push(pn); }
          }
        }
      } else {
        try {
          const parsed = JSON.parse(await downloadFile(existing.id));
          if (Array.isArray(parsed.previous_names)) {
            for (const pn of parsed.previous_names) { if (!previousNames.includes(pn)) previousNames.push(pn); }
          }
        } catch { /* ignore */ }
      }

      if (foundByContent) await renameFile(existing.id, fileName);
      const dataToSave = { ...spectral_data, track_name, previous_names: previousNames };
      const saved = await uploadFile(fileName, folder.id, dataToSave, existing ? existing.id : null);
      return corsResponse({ status: 'ok', file: saved, overwritten: !!existing, renamed: foundByContent, previous_names: previousNames, fileName });
    }

    // --- pull_spectral ---
    if (action === 'pull_spectral') {
      const { track_name } = body;
      if (!track_name) return corsResponse({ status: 'error', error: 'track_name required' }, 400);
      const folder = await getSpectralFolder();
      const fileName = fileNameFor('spectral', track_name);
      let existing = await findFile(fileName, folder.id);
      if (!existing) {
        const found = await findByContent(folder.id, track_name);
        if (found) existing = found.file;
      }
      if (!existing) return corsResponse({ status: 'SPECTRAL_DATA_MISSING', searched: fileName });
      const raw = await downloadFile(existing.id);
      let parsed;
      try { parsed = JSON.parse(raw); } catch { parsed = raw; }
      return corsResponse({ status: 'ok', spectral: parsed, fileName });
    }

    // --- save_intent ---
    if (action === 'save_intent') {
      const { track_name, intent_data, confirm_overwrite } = body;
      if (!track_name) return corsResponse({ status: 'error', error: 'track_name required' }, 400);
      if (!intent_data) return corsResponse({ status: 'error', error: 'intent_data required' }, 400);
      const folder = await getIntentFolder();
      const fileName = fileNameFor('intent', track_name);

      let existing = await findFile(fileName, folder.id);
      let previousNames = Array.isArray(body.previous_names) ? [...body.previous_names] : [];
      let foundByContent = false;

      if (!existing) {
        const found = await findByContent(folder.id, track_name);
        if (found) {
          existing = found.file;
          foundByContent = true;
          const oldName = found.content?.track_name || found.content?.track_id;
          if (oldName && oldName !== track_name && !previousNames.includes(oldName)) previousNames.push(oldName);
          if (Array.isArray(found.content?.previous_names)) {
            for (const pn of found.content.previous_names) { if (!previousNames.includes(pn)) previousNames.push(pn); }
          }
        }
      } else {
        try {
          const parsed = JSON.parse(await downloadFile(existing.id));
          if (Array.isArray(parsed.previous_names)) {
            for (const pn of parsed.previous_names) { if (!previousNames.includes(pn)) previousNames.push(pn); }
          }
        } catch { /* ignore */ }
      }

      // Archetype protection
      if (existing && !confirm_overwrite) {
        return corsResponse({ status: 'ARCHETYPE_EXISTS_REQUIRES_CONFIRM', existing, previous_names: previousNames, fileName });
      }

      if (foundByContent) await renameFile(existing.id, fileName);
      const dataToSave = { ...intent_data, track_name, previous_names: previousNames };
      const saved = await uploadFile(fileName, folder.id, dataToSave, existing ? existing.id : null);
      return corsResponse({ status: 'ok', file: saved, overwritten: !!existing, renamed: foundByContent, previous_names: previousNames, fileName });
    }

    // --- save_roast ---
    if (action === 'save_roast') {
      const { track_name, roast_data } = body;
      if (!track_name) return corsResponse({ status: 'error', error: 'track_name required' }, 400);
      if (!roast_data) return corsResponse({ status: 'error', error: 'roast_data required' }, 400);
      const folder = await getRoastFolder();
      const fileName = fileNameFor('roast', track_name);
      // Roast files are timestamped — no overwrite protection needed.
      const dataToSave = { ...roast_data, track_name, previous_names: Array.isArray(body.previous_names) ? body.previous_names : [] };
      const saved = await uploadFile(fileName, folder.id, dataToSave, null);
      return corsResponse({ status: 'ok', file: saved, fileName });
    }

    // --- list_spectral ---
    if (action === 'list_spectral') {
      const folder = await getSpectralFolder();
      const q = `trashed=false and '${folder.id}' in parents`;
      const listUrl = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name,modifiedTime)&pageSize=100`;
      const res = await fetch(listUrl, { headers: auth });
      const data = await res.json();
      return corsResponse({ status: 'ok', files: data.files || [] });
    }

    // --- save_phonetics ---
    if (action === 'save_phonetics') {
      const { phonetics_data } = body;
      if (!phonetics_data) return corsResponse({ status: 'error', error: 'phonetics_data required' }, 400);
      const folder = await getPhoneticsFolder();
      const fileName = 'master_phonetics.json';
      const existing = await findFile(fileName, folder.id);
      const payload = {
        generated_at: new Date().toISOString(),
        proprietary_asset_id: 'PHONO-MASTER-ALL',
        project_owner: 'Growth pAInz',
        total_entries: Array.isArray(phonetics_data.entries) ? phonetics_data.entries.length : 0,
        entries: phonetics_data.entries || [],
      };
      const saved = await uploadFile(fileName, folder.id, payload, existing ? existing.id : null);
      return corsResponse({ status: 'ok', file: saved, overwritten: !!existing, fileName, total_entries: payload.total_entries });
    }

    // --- pull_phonetics ---
    if (action === 'pull_phonetics') {
      const folder = await getPhoneticsFolder();
      const fileName = 'master_phonetics.json';
      const existing = await findFile(fileName, folder.id);
      if (!existing) return corsResponse({ status: 'PHONETICS_DATA_MISSING', searched: fileName });
      const raw = await downloadFile(existing.id);
      let parsed;
      try { parsed = JSON.parse(raw); } catch { parsed = raw; }
      return corsResponse({ status: 'ok', phonetics: parsed, fileName });
    }

    return corsResponse({ error: 'Unknown action. Use ?action=api_status for discovery.' }, 400);
  } catch (error) {
    return corsResponse({ status: 'error', error: error.message }, 500);
  }
});