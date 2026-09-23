import { createClientFromRequest } from 'npm:@base44/sdk@0.8.44';
import { secrets } from 'base44:runtime';

// ElevenLabs TTS proxy for Frenzy's custom voice. The API key and the custom
// voice ID stay server-side (ELEVENLABS_API_KEY / FRENZY_VOICE_ID secrets);
// the browser only ever receives the generated audio.
const TTS_BASE = 'https://api.elevenlabs.io/v1/text-to-speech/';
const MODEL_ID = 'eleven_multilingual_v2';
const MAX_CHARS = 500;

// Per-line delivery. Lower stability = more expressive, varies line to line
// (commenting); higher = steadier (reading). Quick reactions are the loosest.
// Tune here — these override the voice's saved defaults for room commentary.
const VOICE_SETTINGS = {
  reaction: { stability: 0.3, similarity_boost: 0.8, style: 0.55, use_speaker_boost: true },
  critique: { stability: 0.42, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
  summary: { stability: 0.5, similarity_boost: 0.8, style: 0.3, use_speaker_boost: true },
};

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!text) return Response.json({ error: 'text is required' }, { status: 400 });
    if (text.length > MAX_CHARS) {
      return Response.json({ error: `text too long (max ${MAX_CHARS} chars)` }, { status: 400 });
    }

    const apiKey = secrets.get('ELEVENLABS_API_KEY');
    const voiceId = secrets.get('FRENZY_VOICE_ID');
    if (!apiKey || !voiceId) {
      return Response.json({ error: 'Voice credentials not configured' }, { status: 500 });
    }

    const voice_settings = VOICE_SETTINGS[body?.kind] || null;
    const callTTS = (withSettings) => fetch(TTS_BASE + voiceId, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        'Accept': 'audio/mpeg'
      },
      body: JSON.stringify(withSettings && voice_settings
        ? { text, model_id: MODEL_ID, voice_settings }
        : { text, model_id: MODEL_ID })
    });
    let upstream = await callTTS(true);
    // If the settings are ever rejected, still speak — with the voice's saved defaults.
    if (!upstream.ok && voice_settings && (upstream.status === 400 || upstream.status === 422)) {
      upstream = await callTTS(false);
    }

    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => '');
      return Response.json(
        { error: `ElevenLabs error ${upstream.status}`, detail: detail.slice(0, 300) },
        { status: 502 }
      );
    }

    const audioBuffer = await upstream.arrayBuffer();
    const bytes = new Uint8Array(audioBuffer);
    let binary = '';
    const CHUNK = 8192;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
    }
    return Response.json({
      audio_b64: btoa(binary),
      content_type: 'audio/mpeg',
      voice_id: voiceId
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}