import React, { useState, useRef } from 'react';
import { Upload, FileAudio, Zap, Link } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function TrackUploadPanel({ onAnalyzed }) {
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState(null);
  const [analysisResult, setAnalysisResult] = useState(null);
  const [linkValue, setLinkValue] = useState('');
  const [linkLoading, setLinkLoading] = useState(false);
  const fileInputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    setFileName(file.name);
    setLoading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });

      const result = await base44.integrations.Core.InvokeLLM({
        file_urls: [file_url],
        prompt: `You are a music production analyst. Analyze this audio file (track name: "${file.name}") and extract structured data to populate an Arrangement Architect project.

Return a JSON object with the following fields:
- project_name: short catchy project name based on the track name
- bpm: estimated BPM (number)
- mood: descriptive mood string (e.g. "Aggressive Dark Trap")
- sub_genre: specific sub-genre label (e.g. "Sour Cherry Boom Trap")
- vocal_persona: describe the ideal vocal persona/delivery style
- arch_id: a slug like "dark-trap" or "sour-cherry" based on the vibe
- suggested_sections: array of section labels to include (e.g. ["intro", "verse", "chorus", "outro"])
- phonetic_brand_tag: a phonetic brand signature phrase (3-4 syllables with attitude)
- lyrics: attempt to transcribe the vocals from the audio. If vocals are present, transcribe them as accurately as possible. If the track is instrumental or vocals are unclear, return null.
- notes: one sentence of production notes

Be creative but grounded in what the track name/style suggests.`,
        response_json_schema: {
          type: 'object',
          properties: {
            project_name: { type: 'string' },
            bpm: { type: 'number' },
            mood: { type: 'string' },
            sub_genre: { type: 'string' },
            vocal_persona: { type: 'string' },
            arch_id: { type: 'string' },
            suggested_sections: { type: 'array', items: { type: 'string' } },
            phonetic_brand_tag: { type: 'string' },
            lyrics: { type: 'string' },
            notes: { type: 'string' },
          }
        }
      });

      setAnalysisResult(result);
      if (onAnalyzed) onAnalyzed({ ...result, track_url: file_url, track_name: file.name });
    } catch (e) {
      console.error('Track analysis failed:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0]);
  };

  const handleLinkSubmit = async (e) => {
    e.preventDefault();
    if (!linkValue.trim()) return;
    setLinkLoading(true);
    try {
      const res = await base44.functions.invoke('resolveSunoLink', { url: linkValue.trim() });
      const { audioUrl, trackName } = res.data || {};
      if (audioUrl && trackName) {
        setFileName(trackName);
        setLoading(true);
        setLinkLoading(false);
        const result = await base44.integrations.Core.InvokeLLM({
          prompt: `You are a music production analyst. Analyze this Suno track called "${trackName}" and extract structured data to populate an Arrangement Architect project.

Return a JSON object with:
- project_name, bpm, mood, sub_genre, vocal_persona, arch_id, suggested_sections, phonetic_brand_tag, notes`,
          response_json_schema: {
            type: 'object',
            properties: {
              project_name: { type: 'string' },
              bpm: { type: 'number' },
              mood: { type: 'string' },
              sub_genre: { type: 'string' },
              vocal_persona: { type: 'string' },
              arch_id: { type: 'string' },
              suggested_sections: { type: 'array', items: { type: 'string' } },
              phonetic_brand_tag: { type: 'string' },
              notes: { type: 'string' },
            }
          }
        });
        setAnalysisResult(result);
        if (onAnalyzed) onAnalyzed({ ...result, track_url: audioUrl, track_name: trackName });
        setLinkValue('');
      }
    } catch (e) {
      console.error('Link resolve failed:', e);
    } finally {
      setLinkLoading(false);
      setLoading(false);
    }
  };

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-5">
      <h2 className="font-mono text-[#00ff00] text-sm font-bold tracking-wider flex items-center gap-2 mb-4">
        <Upload className="w-4 h-4" /> UPLOAD TRACK → AUTO-POPULATE
      </h2>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => !loading && fileInputRef.current?.click()}
        className={`relative cursor-pointer rounded border-2 border-dashed transition-all py-6 px-4 text-center ${
          dragOver
            ? 'border-[#00ff00] bg-[#00ff00]/10'
            : 'border-[#00ff00]/30 hover:border-[#00ff00]/60 hover:bg-[#00ff00]/5'
        } ${loading ? 'pointer-events-none opacity-60' : ''}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        />
        <div className="flex flex-col items-center gap-2">
          {loading ? (
            <>
              <Zap className="w-8 h-8 text-[#00ff00] animate-pulse" />
              <p className="font-mono text-[#00ff00] text-xs">ANALYZING "{fileName}"...</p>
              <p className="font-mono text-[#00ff00]/40 text-[10px]">Extracting BPM, mood, genre & architecture data</p>
            </>
          ) : analysisResult ? (
            <>
              <FileAudio className="w-8 h-8 text-[#00ff00]" />
              <p className="font-mono text-[#00ff00] text-xs font-bold">✓ ANALYSIS COMPLETE — fields updated below</p>
              <p className="font-mono text-[#00ff00]/40 text-[10px]">{fileName} · click to re-upload</p>
            </>
          ) : (
            <>
              <FileAudio className="w-8 h-8 text-[#00ff00]/50" />
              <p className="font-mono text-[#00ff00]/80 text-xs">Drop a track or click to upload</p>
              <p className="font-mono text-[#00ff00]/30 text-[10px]">MP3, WAV, FLAC · AI will auto-populate your project</p>
            </>
          )}
        </div>
      </div>

      {/* Suno / pseudo link input */}
      <form onSubmit={handleLinkSubmit} className="mt-3 flex gap-2">
        <div className="flex-1 flex items-center gap-2 bg-black/60 border border-[#00ff00]/20 rounded px-3 py-2 focus-within:border-[#00ff00]/50 transition-all">
          <Link className="w-3.5 h-3.5 text-[#00ff00]/40 shrink-0" />
          <input
            type="text"
            value={linkValue}
            onChange={e => setLinkValue(e.target.value)}
            placeholder="Paste Suno URL or track link…"
            className="flex-1 bg-transparent font-mono text-[11px] text-white/80 placeholder:text-white/20 outline-none"
            disabled={linkLoading || loading}
          />
        </div>
        <button
          type="submit"
          disabled={!linkValue.trim() || linkLoading || loading}
          className="px-3 py-2 rounded border border-[#00ff00]/40 bg-[#00ff00]/10 text-[#00ff00] font-mono text-[11px] font-bold hover:bg-[#00ff00]/20 transition-all disabled:opacity-30"
        >
          {linkLoading ? '…' : 'GO'}
        </button>
      </form>

      {analysisResult && (
        <div className="mt-3 rounded border border-[#00ff00]/20 bg-[#00ff00]/5 px-3 py-3 space-y-1.5">
          <p className="font-mono text-[9px] text-[#00ff00]/50 tracking-widest uppercase mb-2">POPULATED FIELDS</p>
          {[
            { label: 'PROJECT', value: analysisResult.project_name },
            { label: 'BPM', value: analysisResult.bpm },
            { label: 'MOOD', value: analysisResult.mood },
            { label: 'SUB-GENRE', value: analysisResult.sub_genre },
            { label: 'PHONETIC TAG', value: analysisResult.phonetic_brand_tag },
            { label: 'LYRICS', value: analysisResult.lyrics ? `✓ Detected (${analysisResult.lyrics.split('\n').length} lines)` : '✗ Not detected — paste manually below' },
          ].map(({ label, value }) => value ? (
            <div key={label} className="flex items-start gap-2">
              <span className="font-mono text-[9px] text-[#00ff00]/40 w-24 shrink-0 pt-0.5">{label}</span>
              <span className="font-mono text-[10px] text-[#00ff00]/90">{value}</span>
            </div>
          ) : null)}
          {analysisResult.notes && (
            <p className="font-mono text-[9px] text-white/30 pt-1 border-t border-white/5 leading-relaxed">{analysisResult.notes}</p>
          )}
          <div className="mt-2 pt-2 border-t border-yellow-500/20">
            <p className="font-mono text-[9px] text-yellow-400/80 font-bold tracking-widest uppercase mb-1">⚠ PHONETIC DNA — MANUAL INPUT REQUIRED</p>
            <p className="font-mono text-[9px] text-white/40 leading-relaxed">
              The AI has suggested a brand tag above, but your full Phonetic DNA must be set manually in the <span className="text-[#00ff00]/60">II. PHONETIC DNA</span> panel below.
              Add your <span className="text-yellow-400/70">Staccato Locks</span> (e.g. "Fur Real", "SlippN"), build your <span className="text-yellow-400/70">Vowel Spell Map</span> (e.g. "For real" → "Fur Real"), and set your <span className="text-yellow-400/70">Hook Extension</span>. These are your architecture's fingerprint — the AI cannot generate them for you.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}