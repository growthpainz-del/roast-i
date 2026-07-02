import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const ROOT_NAME = 'GrowthpAInz';
const ROASTER_NAME = 'Roaster';
const SUBFOLDERS = { spectral: 'Spectral', archetypes: 'Archetypes', sessions: 'Sessions' };

// snake_case track name for file naming convention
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

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const mode = body.mode;

    // Read-only modes (pull_spectral, list) are available to any authenticated user
    // — the pre-roast spectral pull needs to work for all users, not just admins.
    // Write modes (save, ensure_folders) remain admin-only.
    const isReadOnly = mode === 'pull_spectral' || mode === 'list';
    if (!isReadOnly && user.role !== 'admin') {
      return Response.json({ error: 'Admin only' }, { status: 403 });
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
      // Update existing file: media-only upload replaces content (metadata untouched).
      if (existingId) {
        const res = await fetch(`${UPLOAD_API}/files/${existingId}?uploadType=media&fields=id,name`, {
          method: 'PATCH',
          headers: { ...auth, 'Content-Type': 'application/json' },
          body: content,
        });
        if (!res.ok) return { error: await res.text() };
        return await res.json();
      }
      // New file: multipart metadata + media.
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

    if (mode === 'ensure_folders') {
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      const spectral = await findOrCreateFolder(SUBFOLDERS.spectral, roaster.id);
      const archetypes = await findOrCreateFolder(SUBFOLDERS.archetypes, roaster.id);
      const sessions = await findOrCreateFolder(SUBFOLDERS.sessions, roaster.id);
      return Response.json({ status: 'ok', folders: { root, roaster, spectral, archetypes, sessions } });
    }

    if (mode === 'save') {
      const { kind, track_name, data, force } = body;
      if (!folderNameFor(kind)) return Response.json({ error: 'Invalid kind (spectral|intent|session)' }, { status: 400 });
      if (!track_name) return Response.json({ error: 'track_name required' }, { status: 400 });
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      const folder = await findOrCreateFolder(folderNameFor(kind), roaster.id);
      const fileName = fileNameFor(kind, track_name);
      const existing = await findFile(fileName, folder.id);
      // Archetype protection: block overwrite of intent files unless explicitly forced
      if (kind === 'intent' && existing && !force) {
        return Response.json({ blocked: true, existing, message: 'Archetype already exists in Archetypes/. Confirm to overwrite.' });
      }
      const saved = await uploadFile(fileName, folder.id, data, existing ? existing.id : null);
      return Response.json({ status: 'ok', file: saved, overwritten: !!existing, fileName });
    }

    if (mode === 'pull_spectral') {
      const { track_name } = body;
      if (!track_name) return Response.json({ error: 'track_name required' }, { status: 400 });
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      const folder = await findOrCreateFolder(SUBFOLDERS.spectral, roaster.id);
      const fileName = fileNameFor('spectral', track_name);
      const existing = await findFile(fileName, folder.id);
      if (!existing) return Response.json({ found: false, warning: 'SPECTRAL_DATA_MISSING', fileName });
      const raw = await downloadFile(existing.id);
      let parsed;
      try { parsed = JSON.parse(raw); } catch { parsed = raw; }
      return Response.json({ found: true, file: existing, data: parsed, fileName });
    }

    if (mode === 'list') {
      const { kind } = body;
      if (!folderNameFor(kind)) return Response.json({ error: 'Invalid kind' }, { status: 400 });
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      const folder = await findOrCreateFolder(folderNameFor(kind), roaster.id);
      const q = `trashed=false and '${folder.id}' in parents`;
      const url = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name,modifiedTime)&pageSize=100`;
      const res = await fetch(url, { headers: auth });
      const data = await res.json();
      return Response.json({ status: 'ok', files: data.files || [] });
    }

    return Response.json({ error: 'Unknown mode' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});