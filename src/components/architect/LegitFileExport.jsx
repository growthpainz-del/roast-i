import React, { useState } from 'react';
import { FileCheck, Copy, Check, Loader } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function LegitFileExport({ state }) {
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState(null);
  const [copiedBlock, setCopiedBlock] = useState(null);
  const [phoneticLog, setPhoneticLog] = useState(null);

  const handleGenerate = async () => {
    if (!state.lyrics?.trim()) return;
    setLoading(true);
    setOutput(null);
    setPhoneticLog(null);
    const response = await base44.functions.invoke('cleanLegitFile', {
      track_name: state.project_name || 'Untitled',
      raw_lyrics: state.lyrics,
      phonetic_library: state.phonetic?.vowel_spells || {},
      project_metadata: {
        bpm: state.bpm,
        sub_genre: state.sub_genre,
        seed_status: 'Stage 1 (Final Draft)',
        vocal_persona: state.vocal_persona,
      }
    });
    setOutput(response.data?.output || null);
    setPhoneticLog(response.data?.phonetic_log || null);
    setLoading(false);
  };

  const copy = (text, block) => {
    navigator.clipboard.writeText(text);
    setCopiedBlock(block);
    setTimeout(() => setCopiedBlock(null), 1500);
  };

  const metaText = output?.block_1_metadata
    ? JSON.stringify(output.block_1_metadata, null, 2)
    : null;

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#00ff00]/10">
        <div className="flex items-center gap-2">
          <FileCheck className="w-4 h-4 text-[#00ff00]/60" />
          <span className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">LEGIT FILE EXPORT</span>
          <span className="font-mono text-[9px] text-[#00ff00]/30">— Chase Artifact Cleaner</span>
        </div>
      </div>

      <div className="px-4 py-4 space-y-4">
        <p className="font-mono text-[9px] text-white/30 leading-relaxed">
          Strips ellipses, double-periods, analysis metadata, and chase artifacts. Outputs two clean blocks: JSON pseudo-prompt + pure lyrics. 100% phonetic library consistency enforced.
        </p>

        <button
          onClick={handleGenerate}
          disabled={loading || !state.lyrics?.trim()}
          className="w-full flex items-center justify-center gap-2 py-2.5 border border-[#00ff00]/40 bg-[#00ff00]/10 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? <Loader className="w-3.5 h-3.5 animate-spin" /> : <FileCheck className="w-3.5 h-3.5" />}
          {loading ? 'CLEANING FILE…' : 'GENERATE LEGIT FILE'}
        </button>

        {output && (
          <div className="space-y-3">
            {/* Block 1 — Metadata / Pseudo-Prompt */}
            <div className="rounded border border-[#00ff00]/20 bg-black/60">
              <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
                <span className="font-mono text-[9px] text-[#00ff00]/60 tracking-widest uppercase font-bold">Block 1 — Metadata + Pseudo-Prompt (JSON)</span>
                <button
                  onClick={() => copy(metaText, 'meta')}
                  className="flex items-center gap-1 font-mono text-[9px] text-[#00ff00]/40 hover:text-[#00ff00] transition-all"
                >
                  {copiedBlock === 'meta' ? <Check className="w-3 h-3 text-[#00ff00]" /> : <Copy className="w-3 h-3" />}
                  {copiedBlock === 'meta' ? 'COPIED' : 'COPY'}
                </button>
              </div>
              <pre className="px-3 py-3 font-mono text-[10px] text-[#00ff00]/80 overflow-x-auto whitespace-pre-wrap leading-relaxed">{metaText}</pre>
            </div>

            {/* Block 2 — Clean Lyrics */}
            <div className="rounded border border-yellow-400/20 bg-black/60">
              <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
                <span className="font-mono text-[9px] text-yellow-400/70 tracking-widest uppercase font-bold">Block 2 — Clean Lyrics (Suno/Excel Ready)</span>
                <button
                  onClick={() => copy(output.block_2_lyrics, 'lyrics')}
                  className="flex items-center gap-1 font-mono text-[9px] text-yellow-400/40 hover:text-yellow-300 transition-all"
                >
                  {copiedBlock === 'lyrics' ? <Check className="w-3 h-3 text-yellow-300" /> : <Copy className="w-3 h-3" />}
                  {copiedBlock === 'lyrics' ? 'COPIED' : 'COPY'}
                </button>
              </div>
              <pre className="px-3 py-3 font-mono text-xs text-white/80 whitespace-pre-wrap leading-relaxed">{output.block_2_lyrics}</pre>
            </div>

            {/* Phonetic Effect Log */}
            {phoneticLog && (
              <div className="rounded border border-purple-500/20 bg-black/60">
                <div className="px-3 py-2 border-b border-white/5">
                  <span className="font-mono text-[9px] text-purple-400/70 tracking-widest uppercase font-bold">Phonetic Effect Log — Growth pAInz DNA (SCBT Rev #187)</span>
                </div>
                <div className="px-3 py-3 space-y-1.5">
                  {phoneticLog.map((entry, i) => (
                    <div key={i} className="flex items-start gap-3 text-[10px] font-mono border-b border-white/5 pb-1.5 last:border-0 last:pb-0">
                      <span className="text-red-400/80 w-24 shrink-0 truncate">{entry.original}</span>
                      <span className="text-yellow-300/80 w-28 shrink-0 font-bold">{entry.phonetic}</span>
                      <span className="text-white/40 flex-1 leading-relaxed">{entry.effect}</span>
                      <span className="text-purple-400/40 shrink-0">{entry.added}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}