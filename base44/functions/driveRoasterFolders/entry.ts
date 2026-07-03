import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const ROOT_NAME = 'GrowthpAInz';
const ROASTER_NAME = 'Roaster';
const SUBFOLDERS = { spectral: 'Spectral', archetypes: 'Archetypes', sessions: 'Sessions' };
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
  if (kind === 'session') return `roast_${s}_${Date.now()}.json`;
  return `${s}.json`;
}

function folderNameFor(kind) {
  if (kind === 'spectral') return SUBFOLDERS.spectral;
  if (kind === 'intent') return SUBFOLDERS.archetypes;
  if (kind === 'session') return SUBFOLDERS.sessions;
  return null;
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

    // api_status discovery — no auth required
    const url = new URL(req.url);
    const actionParam = url.searchParams.get('action');

    if (req.method === 'GET' && actionParam === 'api_status') {
      return corsResponse({
        status: 'live',
        api: 'Roaster API',
        endpoint: 'driveRoasterFolders',
        version: API_VERSION,
        methods: ['GET', 'POST', 'OPTIONS'],
        actions: ['pull_spectral', 'list', 'save', 'ensure_folders', 'api_status'],
        auth: 'Base44 session token in Authorization header (Bearer <token>)',
        cors: true,
      });
    }

    // Authenticate — works for both internal SDK calls and external Bearer token
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return corsResponse({ error: 'Unauthorized — provide a Base44 session token in the Authorization header' }, 401);

    // Determine mode/action from GET query or POST body
    let mode = null;
    let body = {};

    if (req.method === 'GET') {
      mode = actionParam;
      // pass-through query params as body fields
      for (const [k, v] of url.searchParams.entries()) {
        if (k !== 'action') body[k] = v;
      }
    } else if (req.method === 'POST') {
      body = await req.json().catch(() => ({}));
      mode = body.mode || actionParam;
    } else {
      return corsResponse({ error: 'Method not allowed' }, 405);
    }

    if (!mode) return corsResponse({ error: 'Missing action/mode. Use ?action=api_status for discovery.' }, 400);

    // Read-only modes available to any authenticated user; write modes admin-only
    const isReadOnly = mode === 'pull_spectral' || mode === 'list' || mode === 'api_status';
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

    // --- ensure_folders ---
    if (mode === 'ensure_folders') {
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      const spectral = await findOrCreateFolder(SUBFOLDERS.spectral, roaster.id);
      const archetypes = await findOrCreateFolder(SUBFOLDERS.archetypes, roaster.id);
      const sessions = await findOrCreateFolder(SUBFOLDERS.sessions, roaster.id);
      return corsResponse({ status: 'ok', folders: { root, roaster, spectral, archetypes, sessions } });
    }

    // --- save ---
    if (mode === 'save') {
      const { kind, track_name, data, force } = body;
      if (!folderNameFor(kind)) return corsResponse({ error: 'Invalid kind (spectral|intent|session)' }, 400);
      if (!track_name) return corsResponse({ error: 'track_name required' }, 400);
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      const folder = await findOrCreateFolder(folderNameFor(kind), roaster.id);
      const fileName = fileNameFor(kind, track_name);

      let existing = await findFile(fileName, folder.id);
      let previousNames = Array.isArray(body.previous_names) ? [...body.previous_names] : [];
      let foundByContent = false;

      if (!existing) {
        const found = await findByContent(folder.id, track_name);
        if (found) {
          existing = found.file;
          foundByContent = true;
          const oldContent = found.content || {};
          const oldName = oldContent.track_name || oldContent.track_id;
          if (oldName && oldName !== track_name && !previousNames.includes(oldName)) {
            previousNames.push(oldName);
          }
          if (Array.isArray(oldContent.previous_names)) {
            for (const pn of oldContent.previous_names) {
              if (!previousNames.includes(pn)) previousNames.push(pn);
            }
          }
        }
      } else {
        try {
          const raw = await downloadFile(existing.id);
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.previous_names)) {
            for (const pn of parsed.previous_names) {
              if (!previousNames.includes(pn)) previousNames.push(pn);
            }
          }
        } catch { /* ignore */ }
      }

      if (kind === 'intent' && existing && !force) {
        const msg = foundByContent
          ? 'Archetype already exists (under a previous name). Confirm to overwrite.'
          : 'Archetype already exists in Archetypes/. Confirm to overwrite.';
        return corsResponse({ blocked: true, existing, message: msg, previous_names: previousNames });
      }

      if (foundByContent) {
        await renameFile(existing.id, fileName);
      }

      const dataToSave = { ...data, track_name, previous_names: previousNames };
      const saved = await uploadFile(fileName, folder.id, dataToSave, existing ? existing.id : null);
      return corsResponse({ status: 'ok', file: saved, overwritten: !!existing, renamed: foundByContent, previous_names: previousNames, fileName });
    }

    // --- pull_spectral (GET or POST) ---
    if (mode === 'pull_spectral') {
      const { track_name } = body;
      if (!track_name) return corsResponse({ error: 'track_name required' }, 400);
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      const folder = await findOrCreateFolder(SUBFOLDERS.spectral, roaster.id);
      const fileName = fileNameFor('spectral', track_name);
      let existing = await findFile(fileName, folder.id);
      if (!existing) {
        const found = await findByContent(folder.id, track_name);
        if (found) existing = found.file;
      }
      if (!existing) return corsResponse({ found: false, warning: 'SPECTRAL_DATA_MISSING', fileName });
      const raw = await downloadFile(existing.id);
      let parsed;
      try { parsed = JSON.parse(raw); } catch { parsed = raw; }
      return corsResponse({ found: true, file: existing, data: parsed, fileName });
    }

    // --- list ---
    if (mode === 'list') {
      const { kind } = body;
      if (!folderNameFor(kind)) return corsResponse({ error: 'Invalid kind' }, 400);
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      const folder = await findOrCreateFolder(folderNameFor(kind), roaster.id);
      const q = `trashed=false and '${folder.id}' in parents`;
      const url = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name,modifiedTime)&pageSize=100`;
      const res = await fetch(url, { headers: auth });
      const data = await res.json();
      return corsResponse({ status: 'ok', files: data.files || [] });
    }

    return corsResponse({ error: 'Unknown action. Use ?action=api_status for discovery.' }, 400);
  } catch (error) {
    return corsResponse({ error: error.message }, 500);
  }
});