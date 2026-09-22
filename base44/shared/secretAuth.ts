import { secrets } from 'base44:runtime';

// Shared X-Roast-Secret gate for all external Frenzy/ElevenLabs webhook tools.
// One secret family (SPECNO_SHARED_SECRET), one header name — a mismatch on
// either side is a 401, never a silent pass.
export function checkRoastSecret(req) {
  const secret = secrets.get('SPECNO_SHARED_SECRET');
  const given = req.headers.get('x-roast-secret') || '';
  if (!secret || !given || given.length !== secret.length) return false;
  let d = 0;
  for (let i = 0; i < secret.length; i++) d |= given.charCodeAt(i) ^ secret.charCodeAt(i);
  return d === 0;
}