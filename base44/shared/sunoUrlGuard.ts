// Shared SSRF guard for Suno-related backend fetches. Used by proxySunoAudio
// and resolveSunoLink so both enforce the same allowlist and internal-IP
// blocking — single source of truth for what a safe Suno URL looks like.

const ALLOWED_HOSTS = [
  'suno.com',
  'www.suno.com',
  'suno.ai',
  'cdn1.suno.ai',
  'cdn2.suno.ai',
  'cdn3.suno.ai',
];

function isPrivateIp(hostname: string): boolean {
  // Strip port if present
  const host = hostname.split(':')[0];
  // IPv6 loopback / link-local
  if (host === '::1' || host === '[::1]' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) return true;
  // Normalize bracketed IPv6
  const h = host.replace(/^\[|\]$/g, '');
  // Cloud metadata endpoints (AWS / GCP / Azure)
  if (h === '169.254.169.254' || h === 'metadata.google.internal' || h === 'metadata.azure.com') return true;
  // IPv4 private ranges
  const parts = h.split('.').map(Number);
  if (parts.length === 4 && parts.every(n => Number.isInteger(n) && n >= 0 && n <= 255)) {
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;                          // loopback
    if (a === 0) return true;                            // 0.0.0.0/8
    if (a === 169 && b === 254) return true;              // link-local (includes metadata)
    if (a === 172 && b >= 16 && b <= 31) return true;    // private
    if (a === 192 && b === 168) return true;             // private
    if (a === 100 && b >= 64 && b <= 127) return true;    // CGNAT
  }
  // Localhost names
  if (h === 'localhost' || h.endsWith('.localhost')) return true;
  return false;
}

export function assertSafeSunoUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'string') {
    return { ok: false, error: 'URL is required' };
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, error: 'Invalid URL' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'URL must be http(s)' };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (isPrivateIp(hostname)) {
    return { ok: false, error: 'Internal addresses are not allowed' };
  }
  // Allow only Suno domains (exact match or cdn*.suno.ai)
  const isAllowed =
    ALLOWED_HOSTS.includes(hostname) ||
    /^cdn\d+\.suno\.ai$/.test(hostname) ||
    /\.suno\.(com|ai)$/.test(hostname);
  if (!isAllowed) {
    return { ok: false, error: 'URL must point to a Suno domain (suno.com or cdn*.suno.ai)' };
  }
  return { ok: true, url: raw };
}