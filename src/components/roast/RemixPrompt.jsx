import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Copy, Check, RefreshCw, Wand2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const PLATFORMS = [
  { id: 'suno', label: 'Suno', color: 'text-orange-400 border-orange-500/40 bg-orange-500/10 hover:bg-orange-500/20' },
  { id: 'udio', label: 'Udio', color: 'text-blue-400 border-blue-500/40 bg-blue-500/10 hover:bg-blue-500/20' },
  { id: 'generic', label: 'Generic', color: 'text-green-400 border-green-500/40 bg-green-500/10 hover:bg-green-500/20' },
];

const PLATFORM_GUIDES = {
  suno: 'Optimized for Suno: short punchy tags, BPM, mood keywords',
  udio: 'Optimized for Udio: descriptive style prompts with instrumentation focus',
  generic: 'General purpose prompt for any AI music generator',
};

export default function RemixPrompt({ prompt: initialPrompt, analysisData }) {
  const [prompt, setPrompt] = React.useState(initialPrompt || '');
  const [copied, setCopied] = React.useState(false);
  const [platform, setPlatform] = React.useState('suno');
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [userNotes, setUserNotes] = React.useState('');
  const [showNotes, setShowNotes] = React.useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const generatePrompt = async () => {
    setIsGenerating(true);
    try {
      const platformGuide = PLATFORM_GUIDES[platform];
      const metricsInfo = analysisData?.metrics
        ? `Metrics: BPM ~${analysisData.metrics.tempo || '?'}, Energy ${analysisData.metrics.energy || '?'}/10, Danceability ${analysisData.metrics.danceability || '?'}/10`
        : '';
      const verdictInfo = analysisData?.verdict ? `Verdict: ${analysisData.verdict}` : '';
      const userContext = userNotes.trim() ? `User's remix vision: ${userNotes}` : '';

      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are an expert AI music prompt engineer.

Generate a ${platform.toUpperCase()}-optimized remix prompt for a track called "${analysisData?.track_name || 'this track'}".

${metricsInfo}
${verdictInfo}
${userContext}

Previous prompt for reference: "${prompt}"

${platformGuide}

Generate a BETTER remix prompt that:
1. Fixes the key issues identified in the analysis
2. Maintains the core vibe but elevates the production quality
3. Is specific and actionable for an AI music generator
4. Is 1-3 sentences max — concise and punchy

Return ONLY the prompt text, nothing else.`,
      });

      setPrompt(result);
      setShowNotes(false);
    } catch (err) {
      console.error('Prompt generation failed:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  if (!prompt && !analysisData) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-r from-purple-900/20 via-pink-900/20 to-purple-900/20 
                 border border-purple-500/40 rounded-lg p-4 space-y-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-purple-400" />
          <h3 className="text-purple-400 font-mono text-sm font-bold">AI REMIX PROMPT</h3>
        </div>
        <button
          onClick={handleCopy}
          className="px-3 py-1 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 
                   rounded text-purple-400 text-xs font-mono transition-all flex items-center gap-2"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {copied ? 'COPIED' : 'COPY'}
        </button>
      </div>

      {/* Platform selector */}
      <div className="flex gap-2">
        {PLATFORMS.map(p => (
          <button
            key={p.id}
            onClick={() => setPlatform(p.id)}
            className={`px-3 py-1 border rounded font-mono text-xs transition-all ${p.color} ${
              platform === p.id ? 'ring-1 ring-purple-400' : 'opacity-60'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Prompt display */}
      <p className="text-purple-300/90 font-mono text-sm leading-relaxed min-h-[3rem]">
        {prompt || <span className="opacity-40">Generate a prompt to get started...</span>}
      </p>

      {/* Optional notes */}
      {showNotes && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
          <textarea
            value={userNotes}
            onChange={e => setUserNotes(e.target.value)}
            placeholder="Describe your remix vision (e.g. 'make it more danceable', 'add lo-fi elements')..."
            className="w-full bg-black/60 border border-purple-500/30 rounded px-3 py-2 
                     text-purple-200 font-mono text-xs focus:border-purple-400 
                     focus:outline-none resize-none h-16 transition-colors"
          />
        </motion.div>
      )}

      {/* Action buttons */}
      <div className="flex gap-2">
        <button
          onClick={generatePrompt}
          disabled={isGenerating}
          className="flex-1 px-4 py-2 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/50 
                   text-purple-300 font-mono text-xs rounded transition-all flex items-center justify-center gap-2
                   hover:shadow-[0_0_15px_rgba(168,85,247,0.3)] disabled:opacity-50"
        >
          {isGenerating
            ? <><RefreshCw className="w-3 h-3 animate-spin" /> GENERATING...</>
            : <><Wand2 className="w-3 h-3" /> {prompt ? 'REGENERATE' : 'GENERATE'} PROMPT</>
          }
        </button>
        <button
          onClick={() => setShowNotes(!showNotes)}
          className="px-3 py-2 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 
                   text-purple-400/70 font-mono text-xs rounded transition-all"
        >
          {showNotes ? 'HIDE' : '+ NOTES'}
        </button>
      </div>

      <p className="text-purple-400/40 font-mono text-xs">{PLATFORM_GUIDES[platform]}</p>
    </motion.div>
  );
}