import React, { useState } from 'react';
import { Copy, Download, Zap } from 'lucide-react';
import { base44 } from '@/api/base44Client';

function buildJSON(state) {
  const arrangement = {};
  (state.sections || []).forEach(s => {
    arrangement[s.label.toLowerCase().replace(/\s+/g, '_')] = {
      energy: s.energy,
      vocal_style: s.vocal_style,
      production: s.production
    };
  });

  return {
    project_id: `ARCH-${Date.now()}`,
    project_name: state.project_name,
    version: '1.0',
    last_update: new Date().toISOString().split('T')[0],
    status: 'DRAFT',
    style_profile: {
      sub_genre: state.sub_genre,
      bpm: state.bpm,
      vocal_persona: state.vocal_persona,
      mood: state.mood
    },
    phonetic_logic: state.phonetic,
    arrangement_architecture: arrangement,
    lyrics: state.lyrics || null,
    performance_metrics: {
      system_command_integrity: 'STRICT_PHONETIC_ADHERENCE'
    }
  };
}

function buildPrompt(state) {
  const { phonetic = {}, sections = [], bpm, sub_genre, vocal_persona, mood, lyrics } = state;
  const sectionLines = sections.map(s =>
    `[${s.label.toUpperCase()}] ${s.energy} | ${s.vocal_style} | Production: ${s.production.join(', ') || 'default'}`
  ).join('\n');

  const lyricsBlock = lyrics?.trim()
    ? `\nLYRICS:\n${lyrics.trim()}\n`
    : '';

  return `${sub_genre} track at ${bpm} bpm. Vocal persona: ${vocal_persona}. Overall mood: ${mood}.

PHONETIC LOCKS:
Brand tag: "${phonetic.brand_tag}" (3-syllable bounce)
Staccato triggers: ${(phonetic.staccato_locks || []).join(', ')}
Vowel map: ${Object.entries(phonetic.vowel_spells || {}).map(([k,v]) => `${k} → ${v}`).join(', ')}
Hook extension: "${phonetic.hook_extension}"

ARRANGEMENT:
${sectionLines}
${lyricsBlock}
RULES: Strict phonetic adherence. No standard spelling reversions. Machete Rule active — no filler words. 140 BPM grid must not be overcrowded.`;
}

export default function PromptOutput({ state, onGenerate, generated, catalystBlocked }) {
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const json = buildJSON(state);
  const promptText = buildPrompt(state);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a Suno AI prompt engineer. Based on this arrangement architecture${state.lyrics?.trim() ? ' and the provided lyrics' : ''}, generate a single optimized Suno prompt string. Keep it under 300 words. Be specific about instrumentation, BPM, mood, vocal styles, phonetic brand tag, and if lyrics are provided — reference their tone, themes and key phonetic hooks directly. Architecture:\n\n${promptText}`,
      });
      const output = typeof result === 'string' ? result : (result?.output || result?.text || result?.content || JSON.stringify(result));
      onGenerate(output);
      // Store in sessionStorage for Home page RemixPrompt to pick up
      sessionStorage.setItem('architectPrompt', result);
    } catch (e) {
      onGenerate(promptText);
    } finally {
      setLoading(false);
    }
  };

  const copy = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const downloadJSON = () => {
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${state.project_name.replace(/[^a-z0-9]/gi, '_')}_arch.json`;
    a.click();
  };

  return (
    <div className="space-y-4">
      {/* Generate button */}
      {catalystBlocked && (
        <div className="flex items-center gap-2 px-3 py-2 rounded border border-red-500/50 bg-red-900/10">
          <span className="font-mono text-xs text-red-400 font-bold">🔒 CATALYST LOCK ACTIVE</span>
          <span className="font-mono text-[9px] text-red-300/60">Replace banned words above to unlock generation.</span>
        </div>
      )}
      <button
        onClick={handleGenerate}
        disabled={loading || catalystBlocked}
        title={catalystBlocked ? 'Catalyst Interceptor: banned words detected. Replace them to unlock.' : ''}
        className={`w-full flex items-center justify-center gap-2 py-3 border font-mono text-sm rounded transition-all ${
          catalystBlocked
            ? 'bg-red-900/10 border-red-500/30 text-red-400/50 cursor-not-allowed opacity-60'
            : 'bg-[#00ff00]/20 border-[#00ff00]/50 text-[#00ff00] hover:bg-[#00ff00]/30'
        } disabled:opacity-50`}
      >
        <Zap className="w-4 h-4" />
        {loading ? 'GENERATING...' : catalystBlocked ? '🔒 GENERATE LOCKED' : 'GENERATE PROMPT'}
      </button>

      {/* AI-generated prompt */}
      {generated && (
        <div className="bg-black/80 border border-[#00ff00]/30 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-[#00ff00] text-xs font-bold">AI PROMPT OUTPUT</span>
            <button onClick={() => copy(generated)} disabled={catalystBlocked} className={`font-mono text-xs flex items-center gap-1 transition-all ${catalystBlocked ? 'text-red-400/40 cursor-not-allowed' : 'text-[#00ff00]/50 hover:text-[#00ff00]'}`}>
              <Copy className="w-3 h-3" />
              {copied ? 'COPIED!' : 'COPY'}
            </button>
          </div>
          <p className="text-white/80 font-mono text-xs leading-relaxed whitespace-pre-wrap">{generated}</p>
        </div>
      )}

      {/* Raw structured prompt */}
      <div className="bg-black/60 border border-[#00ff00]/10 rounded-lg p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="font-mono text-[#00ff00]/60 text-xs font-bold">STRUCTURED PROMPT</span>
          <button onClick={() => copy(promptText)} className="text-[#00ff00]/40 hover:text-[#00ff00]/70 font-mono text-xs flex items-center gap-1">
            <Copy className="w-3 h-3" /> COPY
          </button>
        </div>
        <pre className="text-white/40 font-mono text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">{promptText}</pre>
      </div>

      {/* JSON export */}
      <button
        onClick={downloadJSON}
        className="w-full flex items-center justify-center gap-2 py-2.5 bg-transparent border border-[#00ff00]/20 text-[#00ff00]/60 font-mono text-xs rounded hover:bg-[#00ff00]/10 hover:text-[#00ff00] transition-all"
      >
        <Download className="w-3 h-3" />
        EXPORT VAULT JSON {state.lyrics?.trim() ? '(+ LYRICS)' : ''}
      </button>

      {/* JSON preview */}
      <div className="bg-black/60 border border-[#00ff00]/10 rounded-lg p-4">
        <span className="font-mono text-[#00ff00]/40 text-xs font-bold block mb-2">JSON PREVIEW</span>
        <pre className="text-white/30 font-mono text-xs overflow-x-auto max-h-48 overflow-y-auto">{JSON.stringify(json, null, 2)}</pre>
      </div>
    </div>
  );
}