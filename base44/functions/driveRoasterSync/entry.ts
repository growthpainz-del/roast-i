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

    // Rename a Drive file (metadata PATCH — content is untouched).
    const renameFile = async (id, newName) => {
      const res = await fetch(`${DRIVE_API}/files/${id}?fields=id,name`, {
        method: 'PATCH',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName }),
      });
      if (!res.ok) return { error: await res.text() };
      return await res.json();
    };

    // Search all files in a folder for one whose stored content matches `name`
    // via track_name, track_id, or previous_names. Lets us find a file that
    // was saved under a different name and later renamed.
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

      // 1. Check for an existing file under the current name.
      let existing = await findFile(fileName, folder.id);
      let previousNames = Array.isArray(body.previous_names) ? [...body.previous_names] : [];
      let foundByContent = false;

      if (!existing) {
        // 2. No exact filename match — search file contents for a track whose
        //    stored track_name / track_id / previous_names matches the new name.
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
        // File exists under current name — merge previous_names from stored content.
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

      // Archetype protection: block overwrite of intent files unless explicitly forced
      if (kind === 'intent' && existing && !force) {
        const msg = foundByContent
          ? 'Archetype already exists (under a previous name). Confirm to overwrite.'
          : 'Archetype already exists in Archetypes/. Confirm to overwrite.';
        return Response.json({ blocked: true, existing, message: msg, previous_names: previousNames });
      }

      // Rename the Drive file so the filename always reflects the current track name.
      if (foundByContent) {
        await renameFile(existing.id, fileName);
      }

      // Always persist track_name + previous_names in file content.
      const dataToSave = { ...data, track_name, previous_names: previousNames };
      const saved = await uploadFile(fileName, folder.id, dataToSave, existing ? existing.id : null);
      return Response.json({ status: 'ok', file: saved, overwritten: !!existing, renamed: foundByContent, previous_names: previousNames, fileName });
    }

    if (mode === 'pull_spectral') {
      const { track_name } = body;
      if (!track_name) return Response.json({ error: 'track_name required' }, { status: 400 });
      const root = await findOrCreateFolder(ROOT_NAME, null);
      const roaster = await findOrCreateFolder(ROASTER_NAME, root.id);
      const folder = await findOrCreateFolder(SUBFOLDERS.spectral, roaster.id);
      const fileName = fileNameFor('spectral', track_name);
      let existing = await findFile(fileName, folder.id);
      // If no exact filename match, search file contents for a track whose
      // stored track_name / track_id / previous_names matches.
      if (!existing) {
        const found = await findByContent(folder.id, track_name);
        if (found) existing = found.file;
      }
      if (!existing) return Response.json({ found: false, warning: 'SPECTRAL_DATA_MISSING', fileName });
      const raw = await downloadFile(existing.id);
      let parsed;
      try { parsed = JSON.parse(raw); } catch { parsed = raw; }
      return Response.json({ found: true, file: existing, data: parsed, fileName });
    }

    if (mode === 'get_file') {
      const { file_id } = body;
      if (!file_id) return Response.json({ error: 'file_id required' }, { status: 400 });
      const raw = await downloadFile(file_id);
      let parsed;
      try { parsed = JSON.parse(raw); } catch { parsed = raw; }
      return Response.json({ found: true, data: parsed });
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