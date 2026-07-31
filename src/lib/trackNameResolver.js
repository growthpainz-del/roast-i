import { base44 } from '@/api/base44Client';

// Resolve the proper (human) song name for a Suno render, so Analysis records and
// downstream lookups (sanctions, phonetic context) key off the real song name
// instead of the 'suno_<id>' slug produced by SunoLinkInput.
//
// The proper name lives in the intent file (DeclaredIntent.track_name). Many
// intents created during a link-only roast are themselves named 'suno_<id>',
// so a loaded intent alone isn't enough — we also look up sibling intents that
// share the same suno_link and prefer one with a human track_name.

const SUNO_SLUG = /^suno_[a-f0-9]{6,}/i;
const UUID_SHAPE = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export function isSunoIdName(name) {
  if (!name) return false;
  return SUNO_SLUG.test(name) || UUID_SHAPE.test(name);
}

// Preference order:
//   1. A non-suno-ID track_name on the loaded declared intent.
//   2. A non-suno-ID track_name on any DeclaredIntent whose suno_link contains
//      this sunoId (prefers is_current, then most recent).
//   3. The provided fallback (the 'suno_<id>' slug).
export async function resolveProperTrackName({ sunoId, declaredIntent, fallback }) {
  if (declaredIntent?.track_name && !isSunoIdName(declaredIntent.track_name)) {
    return declaredIntent.track_name;
  }
  if (sunoId) {
    try {
      const short = String(sunoId).slice(0, 8).toLowerCase();
      const candidates = await base44.entities.DeclaredIntent.filter(
        { suno_link: { $regex: short } },
        '-created_date',
        30
      );
      const proper = (c) => c?.track_name && !isSunoIdName(c.track_name);
      const current = candidates.find((c) => c.is_current && proper(c));
      if (current?.track_name) return current.track_name;
      const any = candidates.find(proper);
      if (any?.track_name) return any.track_name;
    } catch (err) {
      console.warn('[trackNameResolver] intent lookup failed:', err.message);
    }
  }
  return fallback;
}