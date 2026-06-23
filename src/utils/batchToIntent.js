import { getFrequencyLockMap } from '@/utils/freqLockMap';

// Maps an intent_batch track object (GrowthpAInz format) to the declared_intent v2 schema
// used by the analysis engine. Also flattens the sectioned lyrics object into a single
// string with [Section] headers for Suno-ready storage.

const SECTION_MAP = {
  intro: '[Intro]',
  intro_chorus_echo: '[Intro]',
  verse_1: '[Verse 1]',
  verse_2: '[Verse 2]',
  verse_3: '[Verse 3]',
  verse_4: '[Verse 4]',
  pre_chorus_1: '[Pre-Chorus]',
  pre_chorus_2: '[Pre-Chorus]',
  pre_chorus: '[Pre-Chorus]',
  chorus: '[Chorus]',
  hook: '[Chorus]',
  final_chorus: '[Chorus]',
  bridge: '[Bridge]',
  outro: '[Outro]',
  drop: '[Drop]',
  breakdown: '[Breakdown]',
  build: '[Build]',
  post_chorus: '[Post-Chorus]',
  refrão: '[Chorus]',
  verso: '[Verse]',
};

function titleCaseKey(key) {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

// Flatten { intro: [...], verse_1: [...], ... } → "[Intro]\nline1\nline2\n\n[Verse 1]\n..."
export function flattenLyrics(lyricsObj) {
  if (!lyricsObj || typeof lyricsObj !== 'object') return '';
  return Object.entries(lyricsObj)
    .map(([key, lines]) => {
      const header = SECTION_MAP[key] || `[${titleCaseKey(key)}]`;
      const body = Array.isArray(lines) ? lines.join('\n') : String(lines);
      return `${header}\n${body}`;
    })
    .join('\n\n');
}

// Infer ending_type from production_notes.outro text
function inferEndingType(outroStr) {
  const o = (outroStr || '').toLowerCase();
  if (o.includes('cold') || o.includes('glitch') || o.includes('silence') || o.includes('staccato') || o.includes('hard cut') || o.includes('flatline')) {
    return 'cold_stop';
  }
  if (o.includes('fade') || o.includes('trail') || o.includes('dissolve')) {
    return 'soft_dissolve';
  }
  return 'cold_stop'; // default for trap/club genres
}

// Infer energy_type from mood_arc
function inferEnergyType(moodArc) {
  if (moodArc.some(m => /aggressive|explosive|chaotic|kinetic/i.test(m))) return 'kinetic';
  if (moodArc.some(m => /haunted|introspective|breathless|resigned|melancholic|sultry/i.test(m))) return 'tension-based';
  if (moodArc.some(m => /euphoric|anthemic|uplifting/i.test(m))) return 'euphoric';
  if (moodArc.some(m => /ambient|calm|serene/i.test(m))) return 'ambient';
  return 'kinetic';
}

// Build a Suno-ready style_spec from batch track fields
function buildStyleSpec(track, productionNotes) {
  const parts = [
    track.genre,
    track.subgenre_tag,
    (track.vocal_range || []).join(', '),
    productionNotes?.percussion,
    productionNotes?.mix,
    productionNotes?.drop,
    productionNotes?.outro,
  ].filter(Boolean);
  return parts.join(', ');
}

// Convert a batch track to a declared_intent v2 object
export function batchTrackToIntent(track) {
  const productionNotes = track.production_notes || {};
  const moodArc = track.mood_arc || [];
  const outroStr = productionNotes.outro || '';

  return {
    track_name: track.title,
    genre: (track.genre || '').split('/')[0].trim(),
    subgenre: track.subgenre_tag,
    bpm: track.bpm || undefined,
    feel: 'half-time',
    emotional_target: moodArc.join(' → ') || undefined,
    emotional_stage: null,
    energy_type: inferEnergyType(moodArc),
    vocal_style: (track.vocal_range || []).join(', ') || undefined,
    phonetic_system: true, // batch lyrics contain phonetic spellings by design
    spectral_anchor: false, // Step 2: default false until render confirms frequency locks
    phonetic_protect: true, // Step 2: default true for tracks using phonetic system
    arrangement_intent: [track.concept_line, track.signature_element].filter(Boolean).join(' ') || undefined,
    ending_type: inferEndingType(outroStr),
    deviation_is_intentional: true,
    anti_dynamics_bias_override: false,
    style_spec: buildStyleSpec(track, productionNotes),
    lock_notes: {
      hook_anchor: track.hook_anchor,
      hook_translation: track.hook_translation,
      pull_line: track.pull_line,
      concept_line: track.concept_line,
      signature_element: track.signature_element,
      mood_arc: moodArc,
      chord_map: track.chord_map,
      key: track.key,
      language: track.language,
      subtitle: track.subtitle,
      status: track.status,
    },
    _lyrics: flattenLyrics(track.lyrics),
    frequency_lock_map: getFrequencyLockMap(track.title),
  };
}

// Validate a parsed intent_batch object — returns { valid, error, tracks }
export function validateBatch(batch) {
  if (!batch || typeof batch !== 'object') {
    return { valid: false, error: 'No batch object provided.' };
  }
  let tracks = batch.tracks;
  // Single-track JSON: object with title + lyrics but no tracks array — wrap as one-track batch
  if (!Array.isArray(tracks) && batch.title && batch.lyrics) {
    tracks = [batch];
  }
  if (!Array.isArray(tracks) || tracks.length === 0) {
    return { valid: false, error: 'No tracks array or single track found in JSON.' };
  }
  for (let i = 0; i < tracks.length; i++) {
    const t = tracks[i];
    if (!t.title) {
      return { valid: false, error: `Track ${i + 1} is missing a title.` };
    }
    if (!t.lyrics) {
      return { valid: false, error: `Track "${t.title}" is missing lyrics.` };
    }
  }
  return { valid: true, tracks };
}