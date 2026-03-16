import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Plus, X, RefreshCw, Tag } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function TagSuggestionEngine({ analysisData, onTagsApplied }) {
  const [tags, setTags] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [scanned, setScanned] = useState(false);

  const scan = async () => {
    setLoading(true);
    setTags([]);
    setSelected(new Set());
    try {
      const metrics = analysisData?.metrics || {};
      const commentary = (analysisData?.commentary || []).map(c => c.message).join(' ');
      const verdict = analysisData?.verdict || '';
      const lyrics = analysisData?.lyrics || '';

      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a music genre and style tagging expert. Based on the track analysis below, suggest highly specific genre and style tags that would improve an AI music generation prompt (e.g. for Suno or Udio).

Track: "${analysisData?.track_name || 'Unknown'}"
BPM: ${metrics.tempo || '?'}
Energy: ${metrics.energy || '?'}/10
Danceability: ${metrics.danceability || '?'}/10
Valence: ${metrics.valence || '?'}/10
Cringe Level: ${metrics.cringe_level || '?'}/10

Verdict: ${verdict}
Commentary excerpt: ${commentary.slice(0, 500)}
${lyrics ? `Lyrics excerpt: ${lyrics.slice(0, 300)}` : ''}

Return 12-18 specific, actionable tags across these categories:
- genre (e.g. "dark trap", "afrobeats", "drill")
- production style (e.g. "808 heavy", "sidechain compression", "lo-fi texture")
- mood (e.g. "aggressive", "melancholic", "euphoric")
- tempo (e.g. "fast BPM", "half-time feel")
- vocal style (e.g. "autotuned vocals", "spoken word", "melodic rap")
- instrument (e.g. "electric guitar riff", "sub bass", "string section")

Each tag should be short (1-4 words) and directly usable in a music generation prompt.`,
        response_json_schema: {
          type: 'object',
          properties: {
            tags: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  category: { type: 'string', enum: ['genre', 'production', 'mood', 'tempo', 'vocal', 'instrument'] },
                  confidence: { type: 'number' }
                }
              }
            }
          }
        }
      });

      setTags(result.tags || []);
      setScanned(true);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const toggleTag = (label) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(label) ? next.delete(label) : next.add(label);
      return next;
    });
  };

  const applySelected = () => {
    if (selected.size === 0) return;
    onTagsApplied([...selected]);
    setSelected(new Set());
  };

  const CATEGORY_COLORS = {
    genre:      { bg: 'rgba(139,92,246,0.15)', border: 'rgba(139,92,246,0.4)', text: '#a78bfa' },
    production: { bg: 'rgba(59,130,246,0.15)', border: 'rgba(59,130,246,0.4)', text: '#60a5fa' },
    mood:       { bg: 'rgba(236,72,153,0.15)', border: 'rgba(236,72,153,0.4)', text: '#f472b6' },
    tempo:      { bg: 'rgba(245,158,11,0.15)', border: 'rgba(245,158,11,0.4)', text: '#fbbf24' },
    vocal:      { bg: 'rgba(16,185,129,0.15)', border: 'rgba(16,185,129,0.4)', text: '#34d399' },
    instrument: { bg: 'rgba(239,68,68,0.15)',  border: 'rgba(239,68,68,0.4)',  text: '#f87171' },
  };

  const grouped = tags.reduce((acc, t) => {
    acc[t.category] = acc[t.category] || [];
    acc[t.category].push(t);
    return acc;
  }, {});

  return (
    <div className="rounded border border-[#00ff00]/20 bg-black/60 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#00ff00]/10">
        <div className="flex items-center gap-2">
          <Tag className="w-3.5 h-3.5 text-[#00ff00]" />
          <span className="font-mono text-xs font-bold text-[#00ff00] tracking-wider">AUTO TAG ENGINE</span>
          {scanned && tags.length > 0 && (
            <span className="font-mono text-[9px] px-1.5 py-0.5 rounded" style={{ background: 'rgba(0,255,0,0.12)', color: '#00ff00' }}>
              {tags.length} TAGS
            </span>
          )}
        </div>
        <button
          onClick={scan}
          disabled={loading || !analysisData}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs transition-all disabled:opacity-40"
          style={{ background: 'rgba(0,255,0,0.12)', border: '1px solid rgba(0,255,0,0.3)', color: '#00ff00' }}
        >
          {loading
            ? <><RefreshCw className="w-3 h-3 animate-spin" /> SCANNING...</>
            : <><Sparkles className="w-3 h-3" /> {scanned ? 'RESCAN' : 'SCAN TRACK'}</>
          }
        </button>
      </div>

      {/* Tags */}
      <AnimatePresence>
        {tags.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="px-4 py-3 space-y-3"
          >
            {Object.entries(grouped).map(([category, catTags]) => {
              const c = CATEGORY_COLORS[category] || CATEGORY_COLORS.genre;
              return (
                <div key={category}>
                  <p className="font-mono text-[9px] uppercase tracking-widest mb-1.5" style={{ color: c.text }}>
                    {category}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {catTags.map(tag => {
                      const isSelected = selected.has(tag.label);
                      return (
                        <button
                          key={tag.label}
                          onClick={() => toggleTag(tag.label)}
                          className="font-mono text-[10px] px-2 py-1 rounded transition-all"
                          style={{
                            background: isSelected ? c.border : c.bg,
                            border: `1px solid ${isSelected ? c.text : c.border}`,
                            color: isSelected ? '#fff' : c.text,
                            transform: isSelected ? 'scale(1.05)' : 'scale(1)',
                          }}
                        >
                          {isSelected ? '✓ ' : ''}{tag.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Apply bar */}
            <div className="flex items-center gap-2 pt-1 border-t border-[#00ff00]/10">
              <span className="font-mono text-[9px] text-[#00ff00]/40 flex-1">
                {selected.size > 0 ? `${selected.size} tag${selected.size > 1 ? 's' : ''} selected` : 'Tap tags to select'}
              </span>
              <button
                onClick={applySelected}
                disabled={selected.size === 0}
                className="flex items-center gap-1 px-3 py-1 rounded font-mono text-xs transition-all disabled:opacity-30"
                style={{ background: '#00ff00', color: '#000', fontWeight: 700 }}
              >
                <Plus className="w-3 h-3" /> APPLY TO PROMPT
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!scanned && !loading && (
        <p className="px-4 py-3 font-mono text-[10px] text-[#00ff00]/30">
          Scan your track to auto-suggest genre, mood, and production tags for the remix prompt.
        </p>
      )}
    </div>
  );
}