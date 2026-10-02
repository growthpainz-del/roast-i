// Frenzy's spoken-commentary helpers for the Co-Listen room.
//
//  - SPOKEN_STYLE:   the "talk, don't read" rules added to every commentary prompt.
//  - cleanForSpeech: shapes a line for text-to-speech (pauses, no tags/stats,
//                    no stretched lyric letters read out one by one).
//  - quotesAreReal / quotedPhrases: a lyric comment may only quote words that
//                    are actually in the lyrics (she once invented "fractured fusion").
//  - leaksNumbers:   internal scores ("74 intensity", "43 mix share") never reach listeners.
//  - postFrenzyComment: speaks the line ONCE (host side), uploads the MP3, and
//                    stores audio_url on the comment so every listener — including
//                    anonymous fans, who can't call frenzySpeak — plays the same clip.

import { base44 } from '@/api/base44Client';

export const SPOKEN_STYLE = `HOW YOU TALK — you are SPEAKING OUT LOUD live, reacting while the song plays. You are not reading a review.
- Short spoken lines, 5-15 words. Contractions. First person. Fragments are fine. No semicolons.
- React first, explain second: "Ooh — okay, the guitar's hogging it now."
- Talk to the room now and then: "you hear that?", "wait for it…", "okay, I take it back."
- Call back to earlier moments when it fits: "way better than that intro."
- A little filler, sparingly: "hmm", "okay so", "honestly".
- Opinions, not reports. NEVER say "the model demonstrates", "energy distribution", "soundstage", "frequency balance".
- NEVER say numbers, scores or percentages out loud. Say it in words: "way too loud", "barely there", "finally sitting right".`;

// Shape a line for her voice: TTS reads punctuation literally.
export function cleanForSpeech(text) {
  let t = String(text || '');
  t = t.replace(/^🏁\s*/, '');
  t = t.replace(/\[[^\]]*\]/g, '');            // [tags]
  t = t.replace(/[*_#`]/g, '');                // markdown
  t = t.replace(/;/g, ' —');                   // semicolons → spoken pause
  // Stretched letters, even across spaces/dashes: "real-llllllll l l l" → "real".
  // 4+ in a row only, so real words like "less sassy" / "wall lamp" are untouched.
  t = t.replace(/(\p{L})(?:[\s-]*\1){3,}/gu, '$1');
  t = t.replace(/\s+([,.!?])/g, '$1');
  t = t.replace(/\s+(['’])(?=[\s,.!?]|$)/g, '$1');   // closing quote only
  t = t.replace(/\s{2,}/g, ' ').trim();
  return t;
}

const normWords = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^\p{L}\p{N}' ]+/gu, ' ')
    .replace(/(\p{L})\1{2,}/gu, '$1')          // collapse stretched letters both sides
    .replace(/\s+/g, ' ')
    .trim();

// Phrases she put in quotes: 'like this', "like this", ‘like this’, “like this”.
export function quotedPhrases(msg) {
  const out = [];
  const re = /["“](.{2,80}?)["”]|(?:^|[\s(—-])['‘](.{2,80}?)['’](?=[\s.,!?;:)—-]|$)/gu;
  let m;
  while ((m = re.exec(String(msg || '')))) out.push((m[1] || m[2] || '').trim());
  return out.filter(Boolean);
}

// True when every quoted phrase actually appears in the lyrics.
export function quotesAreReal(msg, lyrics) {
  const hay = normWords(lyrics);
  if (!hay) return false;
  const qs = quotedPhrases(msg);
  if (qs.length === 0) return true;
  return qs.every((q) => {
    const n = normWords(q);
    return n.length > 0 && hay.includes(n);
  });
}

// Internal scores leaking into speech.
export function leaksNumbers(msg) {
  return /\b\d{1,3}\s*(%|percent|intensity|mix share|share|\/\s*100|out of 100)(?=\W|$)|\b(at|to|of)\s+\d{1,3}\b(?!\s*(s|sec|seconds|:\d))/i.test(String(msg || ''));
}

// Per-line voice feel: quick reactions looser and more expressive.
const VOICE_KIND = (commentary_type) =>
  commentary_type === 'reaction' ? 'reaction' : commentary_type === 'summary' ? 'summary' : 'critique';

async function speakToUrl(message, commentary_type) {
  const text = cleanForSpeech(message).slice(0, 480);
  if (!text) return null;
  const res = await base44.functions.invoke('frenzySpeak', { text, kind: VOICE_KIND(commentary_type) });
  const b64 = res?.data?.audio_b64;
  if (!b64) return null;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const file = new File([bytes], `frenzy_${Date.now()}.mp3`, { type: 'audio/mpeg' });
  const up = await base44.integrations.Core.UploadPublicFile({ file });
  return up?.file_url || null;
}

// Create a Frenzy comment with its voice clip attached. If voicing fails the
// comment is still posted (text-only) — the feed never waits on the voice.
export async function postFrenzyComment({ sessionId, message, timestamp, commentary_type, fingerprint, voice = true }) {
  let audio_url = null;
  try {
    if (voice) audio_url = await speakToUrl(message, commentary_type);
  } catch (e) {
    console.warn('Frenzy voice pre-render failed (posting text only):', e?.message || e);
  }
  return base44.entities.Comment.create({
    session_id: sessionId,
    user_name: '🔥 FRENZY',
    message,
    timestamp,
    is_ai_commentary: true,
    commentary_type,
    ...(fingerprint ? { issue_fingerprint: fingerprint } : {}),
    ...(audio_url ? { audio_url } : {}),
  });
}