// Shared Google Drive folder + JSON-file helpers for Roaster backend functions.
// Pass an `auth` headers object ({ Authorization: 'Bearer <token>' }) obtained
// from base44.asServiceRole.connectors.getConnection('googledrive').
//
// Single source of truth for the GrowthpAInz/Roaster/<Sub> folder tree and the
// JSON upload shape — ingestSpectralAnalysis, archiveRoastToDrive, and any
// future Drive-writing function import from here instead of re-declaring.

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

export const DRIVE_ROOTS = {
  ROOT: 'GrowthpAInz',
  ROASTER: 'Roaster',
  SPECTRAL: 'Spectral',
  INTENT: 'Archetypes',
  ROASTS: 'Roasts',
  PHONETICS: 'Phonetics',
  ARCHITECTS: 'Architects',
};

export function snakeName(name) {
  return String(name || '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'untitled';
}

export async function findFolder(auth, name, parentId) {
  const q = parentId
    ? `name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${parentId}' in parents`
    : `name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const url = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=1`;
  const res = await fetch(url, { headers: auth });
  const data = await res.json();
  return data.files && data.files[0] ? data.files[0] : null;
}

export async function createFolder(auth, name, parentId) {
  const res = await fetch(`${DRIVE_API}/files?fields=id,name`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: parentId ? [parentId] : undefined }),
  });
  return await res.json();
}

export async function findOrCreateFolder(auth, name, parentId) {
  const existing = await findFolder(auth, name, parentId);
  return existing || await createFolder(auth, name, parentId);
}

// Resolve GrowthpAInz/Roaster/<subfolderName>, creating any missing levels.
export async function resolveRoasterSubfolder(auth, subfolderName) {
  const root = await findOrCreateFolder(auth, DRIVE_ROOTS.ROOT, null);
  const roaster = await findOrCreateFolder(auth, DRIVE_ROOTS.ROASTER, root.id);
  return await findOrCreateFolder(auth, subfolderName, roaster.id);
}

// Find an existing file by name within a folder.
export async function findFile(auth, name, folderId) {
  const q = `name='${name}' and trashed=false and '${folderId}' in parents`;
  const url = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name,modifiedTime)&pageSize=1`;
  const res = await fetch(url, { headers: auth });
  const data = await res.json();
  return data.files && data.files[0] ? data.files[0] : null;
}

// Upload arbitrary text content as a NEW file (no overwrite). Returns { id, name } or { error }.
export async function uploadTextNew(auth, fileName, folderId, content, contentType = 'text/plain') {
  const metadata = { name: fileName, parents: [folderId] };
  const boundary = 'roaster_' + Math.random().toString(36).slice(2);
  const bodyParts = [
    `--${boundary}`, 'Content-Type: application/json; charset=UTF-8', '', JSON.stringify(metadata),
    `--${boundary}`, `Content-Type: ${contentType}; charset=UTF-8`, '', content,
    `--${boundary}--`, '',
  ].join('\r\n');
  const res = await fetch(`${UPLOAD_API}/files?uploadType=multipart&fields=id,name`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: bodyParts,
  });
  if (!res.ok) return { error: await res.text() };
  return await res.json();
}

// Upload a JSON object as a NEW file (no overwrite). Returns { id, name } or { error }.
export async function uploadJsonNew(auth, fileName, folderId, contentObj) {
  return uploadTextNew(auth, fileName, folderId, JSON.stringify(contentObj, null, 2), 'application/json');
}

// Upload a JSON file — creates or overwrites (by existingId) within a folder.
export async function uploadJsonFile(auth, fileName, folderId, contentObj, existingId) {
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
  return uploadJsonNew(auth, fileName, folderId, contentObj);
}