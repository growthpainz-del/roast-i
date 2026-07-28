// Shared localStorage-based registry of recently uploaded audio files.
// Used by QuickUpload and the Home analyze stage so the user can pick a
// previously uploaded WAV for a roast without re-uploading.

const KEY = 'roast_recent_uploads';
const MAX = 20;

export function getRecentUploads() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function addRecentUpload(url, name) {
  if (!url) return;
  try {
    const list = getRecentUploads().filter((e) => e.url !== url);
    list.unshift({ url, name: name || url.split('/').pop() || 'audio', uploadedAt: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {}
}

export function removeRecentUpload(url) {
  try {
    const list = getRecentUploads().filter((e) => e.url !== url);
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {}
}

export function clearRecentUploads() {
  try { localStorage.removeItem(KEY); } catch {}
}