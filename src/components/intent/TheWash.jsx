/**
 * RUN THE WASH — blind scan mode.
 * User pastes style spec + lyrics. Zero target bias.
 * After scan, intent auto-proposed for confirmation.
 */
import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Loader2 } from 'lucide-react';

export default function TheWash({ onWashComplete, onBack }) {
  const [styleSpec, setStyleSpec] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);

  const canRun = styleSpec.trim().length > 0 || lyrics.trim().length > 0;

  const runWash = async () => {
    if (!canRun || running) return;
    setRunning(true);
    setError(null);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a blind music analyst. Given ONLY a style spec and/or lyrics below — with ZERO bias toward what the artist intended — detect and propose the most likely:
1. genre (primary)
2. subgenre / vibe tag
3. bpm (estimate from feel of lyrics)
4. rhythmic feel (Half-time / Full-time / Swing / Triplet / Free)
5. emotional_arc (top 3-4 stages from: Shocked, Frozen, Voyeuristic, Confrontational, Exposed, Euphoric, Melancholic, Tender, Dissociated, Resolved, Defiant, Numb)
6. ending_type (Cold Stop / Fade Out / Loop / Unresolved / Build Drop)
7. vocal_style (array of detected characteristics)
8. arrangement_intent (one sentence describing what you think this track is doing)

Style spec: ${styleSpec || '(none provided)'}
Lyrics: ${lyrics || '(none provided)'}

Respond with the proposed intent only. Be decisive — pick the strongest reading, don't hedge.`,
        response_json_schema: {
          type: 'object',
          properties: {
            genre: { type: 'string' },
            subgenre: { type: 'string' },
            bpm: { type: 'number' },
            feel: { type: 'string' },
            emotional_arc: { type: 'array', items: { type: 'string' } },
            ending_type: { type: 'string' },
            vocal_style: { type: 'array', items: { type: 'string' } },
            arrangement_intent: { type: 'string' },
          },
          required: ['genre', 'feel', 'emotional_arc', 'ending_type']
        }
      });

      const proposedIntent = {
        track_name: '',
        genre: result.genre || '',
        subgenre: result.subgenre || '',
        bpm: result.bpm || null,
        feel: result.feel || '',
        emotional_target: (result.emotional_arc || []).join(' → '),
        emotional_arc: result.emotional_arc || [],
        vocal_style: (result.vocal_style || []).join(', '),
        vocal_style_tags: result.vocal_style || [],
        arrangement_intent: result.arrangement_intent || '',
        ending_type: result.ending_type || '',
        style_spec: styleSpec,
        lyrics,
        _lyrics: lyrics,
        flavor_tags: [],
        flavor_free_text: '',
        phonetic_system: false,
        deviation_is_intentional: false,
        energy_type: '',
        _from_wash: true,
      };

      onWashComplete(proposedIntent);
    } catch (e) {
      setError(e.message || 'Wash failed. Try again.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-2">
        <button onClick={onBack} className="text-[#00ff00]/50 font-mono text-xs hover:text-[#00ff00]">← BACK</button>
        <div className="font-mono text-lg font-bold text-white">RUN THE WASH</div>
      </div>
      <p className="font-mono text-xs text-[#00ff00]/50">Blind scan. Zero target bias. Paste what you have — intent auto-proposed after scan.</p>

      <div className="space-y-3">
        <div>
          <label className="block font-mono text-xs text-[#00ff00]/50 mb-1 uppercase">Style Spec</label>
          <textarea value={styleSpec} onChange={e => setStyleSpec(e.target.value)} rows={3}
            placeholder="Paste your Suno style prompt here"
            className="w-full px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-sm text-white focus:border-[#00ff00] outline-none" />
        </div>
        <div>
          <label className="block font-mono text-xs text-[#00ff00]/50 mb-1 uppercase">Lyrics</label>
          <textarea value={lyrics} onChange={e => setLyrics(e.target.value)} rows={6}
            autoCorrect="off" autoCapitalize="off" spellCheck={false}
            placeholder="Paste lyrics here — phonetic spelling preserved as-is"
            className="w-full px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-sm text-white focus:border-[#00ff00] outline-none" />
        </div>
      </div>

      {error && <div className="px-3 py-2 bg-red-500/10 border border-red-500/30 rounded font-mono text-xs text-red-400">{error}</div>}

      <button onClick={runWash} disabled={!canRun || running}
        className="w-full flex items-center justify-center gap-2 py-3 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00] font-mono text-sm rounded hover:bg-[#00ff00]/30 transition-all disabled:opacity-40">
        {running ? <><Loader2 className="w-4 h-4 animate-spin" /> RUNNING WASH…</> : 'RUN THE WASH →'}
      </button>
    </div>
  );
}