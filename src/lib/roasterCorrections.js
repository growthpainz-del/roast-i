import { base44 } from '@/api/base44Client';

// Global, cross-track roaster corrections — the generalization layer.
//
// DeclaredIntent.sanctioned_collisions resolves a flag for ONE track only
// (per-render exemption). That's by design: the artist is never forced to
// relitigate a specific collision on every track. But it means a correction
// never teaches the roaster anything about how it judges OTHER tracks.
//
// RoasterCorrection is the other half: a small, artist-ratified set of
// standing rules, fetched fresh on every roast (any track) and injected into
// the prompt so the LLM's future judgment calls actually change, not just the
// record for the track the correction was argued on. Never auto-written by
// the LLM — only created by PendingRulingCard's "generalize" promotion, or
// directly by the artist/admin.
const CORRECTION_CAP = 40;

export async function fetchActiveRoasterCorrections() {
  try {
    const records = await base44.entities.RoasterCorrection.filter(
      { status: 'active' }, '-confirmed_at', CORRECTION_CAP
    );
    return records || [];
  } catch (err) {
    console.warn('[roasterCorrections] fetch failed:', err.message);
    return [];
  }
}

// Build the prompt block injected into every roast (single-track and bulk
// alike). '' when there are no active corrections so nothing is added.
export function buildRoasterCorrectionsBlock(corrections) {
  if (!corrections || corrections.length === 0) return '';
  const lines = corrections
    .map(c => {
      const scope = c.element ? ` [scope: ${c.element}]` : '';
      return `  - ${c.rule_text}${scope}`;
    })
    .join('\n');
  return `
ROASTER CORRECTIONS — READ THIS BLOCK FIRST, BEFORE FORMING ANY JUDGMENT:
These are standing, artist-ratified production/review standards. Consult them
BEFORE drawing any conclusion below — do not analyze the track first and
check these second. They apply to EVERY track, not just the one each was
originally argued on, and they are not per-track exemptions (those live in
sanctioned_collisions, below). If anything here conflicts with your default
instinct about what counts as a flaw, this block wins. Follow them exactly;
do not reason your way back to the behavior they were written to stop.
${lines}
`;
}
