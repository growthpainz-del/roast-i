import React, { useState } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { Layers, GripVertical, Plus, Trash2, RefreshCw, Zap } from 'lucide-react';

const SECTION_COLORS = {
  verse:   { bg: 'rgba(0,180,255,0.12)',  border: '#00b4ff', label: '#00b4ff' },
  chorus:  { bg: 'rgba(204,255,0,0.12)',  border: '#CCFF00', label: '#CCFF00' },
  bridge:  { bg: 'rgba(255,100,200,0.12)',border: '#ff64c8', label: '#ff64c8' },
  pre_chorus: { bg: 'rgba(255,165,0,0.12)', border: '#ffa500', label: '#ffa500' },
  outro:   { bg: 'rgba(150,100,255,0.12)',border: '#9664ff', label: '#9664ff' },
  intro:   { bg: 'rgba(100,255,180,0.12)',border: '#64ffb4', label: '#64ffb4' },
  hook:    { bg: 'rgba(255,60,60,0.12)',  border: '#ff3c3c',  label: '#ff3c3c' },
  breakdown: { bg: 'rgba(120,120,120,0.12)', border: '#888', label: '#aaa' },
};

const SECTION_TYPES = Object.keys(SECTION_COLORS);

const FLOW_LABELS = {
  verse:   'VERSE',
  chorus:  'CHORUS',
  bridge:  'BRIDGE',
  pre_chorus: 'PRE-CHORUS',
  outro:   'OUTRO',
  intro:   'INTRO',
  hook:    'HOOK',
  breakdown: 'BREAKDOWN',
};

function getColor(type) {
  return SECTION_COLORS[type] || SECTION_COLORS.verse;
}

function FlowScore({ sections }) {
  // Simple flow heuristic: reward verse→chorus patterns, penalise repeated identical consecutive sections
  let score = 70;
  const ideal = ['intro','verse','pre_chorus','chorus','verse','chorus','bridge','chorus','outro'];
  const types = sections.map(s => s.type);
  
  // Penalise same section twice in a row
  for (let i = 1; i < types.length; i++) {
    if (types[i] === types[i-1]) score -= 8;
  }
  // Bonus for having a chorus
  if (types.includes('chorus')) score += 10;
  // Bonus for verse before chorus
  for (let i = 1; i < types.length; i++) {
    if (types[i] === 'chorus' && types[i-1] === 'verse') score += 5;
    if (types[i] === 'chorus' && types[i-1] === 'pre_chorus') score += 5;
  }
  score = Math.max(0, Math.min(100, score));
  const color = score >= 75 ? '#CCFF00' : score >= 50 ? '#ffa500' : '#ff3c3c';
  return (
    <div className="flex items-center gap-2">
      <span className="font-mono text-[10px] text-white/40 uppercase tracking-widest">FLOW SCORE</span>
      <span className="font-mono text-sm font-bold" style={{ color }}>{score}/100</span>
    </div>
  );
}

export default function SongStructureVisualizer({ roastData }) {
  const [sections, setSections] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const generateStructure = async () => {
    setIsGenerating(true);
    const context = [
      roastData?.verdict || '',
      (roastData?.commentary || []).slice(0, 4).map(c => c.message).join(' '),
      roastData?.lyrics ? `Lyrics excerpt: ${roastData.lyrics.slice(0, 400)}` : ''
    ].filter(Boolean).join('\n');

    const result = await base44.integrations.Core.InvokeLLM({
      prompt: `Based on this AI music track analysis, suggest a realistic song structure with 5-9 sections.
      
Analysis context:
${context}

Metrics: tempo=${roastData?.metrics?.tempo || 'unknown'} BPM, energy=${roastData?.metrics?.energy || 'unknown'}, danceability=${roastData?.metrics?.danceability || 'unknown'}

Return a JSON song structure. Each section must have:
- type: one of [verse, chorus, bridge, pre_chorus, outro, intro, hook, breakdown]
- label: short display name (e.g. "Verse 1", "Chorus", "Bridge")  
- bars: estimated number of bars (4, 8, or 16)
- note: one punchy sentence about what should happen in this section based on the analysis

Make it feel like a real produced song structure. Don't just repeat verse-chorus blindly — use the analysis data to justify the structure choices.`,
      response_json_schema: {
        type: 'object',
        properties: {
          sections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                type: { type: 'string' },
                label: { type: 'string' },
                bars: { type: 'number' },
                note: { type: 'string' },
              },
              required: ['type', 'label', 'bars', 'note']
            }
          }
        },
        required: ['sections']
      }
    });

    const withIds = (result.sections || []).map((s, i) => ({ ...s, id: `sec-${Date.now()}-${i}` }));
    setSections(withIds);
    setIsGenerating(false);
    setGenerated(true);
  };

  const onDragEnd = (result) => {
    if (!result.destination) return;
    const reordered = Array.from(sections);
    const [moved] = reordered.splice(result.source.index, 1);
    reordered.splice(result.destination.index, 0, moved);
    setSections(reordered);
  };

  const addSection = () => {
    const newSec = {
      id: `sec-${Date.now()}`,
      type: 'verse',
      label: `Verse ${sections.filter(s => s.type === 'verse').length + 1}`,
      bars: 8,
      note: 'New section — edit to customise.',
    };
    setSections(prev => [...prev, newSec]);
  };

  const removeSection = (id) => setSections(prev => prev.filter(s => s.id !== id));

  const updateSection = (id, field, value) => {
    setSections(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  return (
    <div className="rounded" style={{ background: '#0a0a0a', border: '1px solid rgba(204,255,0,0.2)' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#CCFF00]/10">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4" style={{ color: '#CCFF00' }} />
          <span className="font-mono text-xs tracking-widest uppercase" style={{ color: '#CCFF00' }}>SONG ARCHITECT</span>
        </div>
        <div className="flex items-center gap-3">
          {sections.length > 0 && <FlowScore sections={sections} />}
          <button
            onClick={generateStructure}
            disabled={isGenerating}
            className="flex items-center gap-1 px-3 py-1 font-mono text-[10px] uppercase tracking-widest transition-all"
            style={{
              background: 'rgba(204,255,0,0.1)',
              border: '1px solid rgba(204,255,0,0.4)',
              color: '#CCFF00',
              borderRadius: 2,
              opacity: isGenerating ? 0.5 : 1,
            }}
          >
            {isGenerating ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
            {generated ? 'REGENERATE' : 'AI SUGGEST'}
          </button>
        </div>
      </div>

      <div className="p-4">
        {!generated && !isGenerating && (
          <div className="text-center py-8">
            <p className="font-mono text-xs text-white/30 mb-4">Hit AI SUGGEST to generate a structure from your analysis</p>
            <Layers className="w-8 h-8 mx-auto opacity-10" style={{ color: '#CCFF00' }} />
          </div>
        )}

        {isGenerating && (
          <div className="text-center py-8">
            <RefreshCw className="w-6 h-6 mx-auto animate-spin mb-3" style={{ color: '#CCFF00' }} />
            <p className="font-mono text-xs text-white/40">BUILDING STRUCTURE...</p>
          </div>
        )}

        {generated && !isGenerating && (
          <div className="space-y-3">
            {/* Timeline bar */}
            <div className="flex gap-0.5 rounded overflow-hidden h-5 mb-4">
              {sections.map(s => {
                const color = getColor(s.type);
                const width = Math.max(4, (s.bars / sections.reduce((acc, x) => acc + x.bars, 0)) * 100);
                return (
                  <div
                    key={s.id}
                    title={s.label}
                    style={{ width: `${width}%`, background: color.bg, borderTop: `2px solid ${color.border}`, minWidth: 8 }}
                  />
                );
              })}
            </div>

            {/* Drag-and-drop section list */}
            <DragDropContext onDragEnd={onDragEnd}>
              <Droppable droppableId="sections">
                {(provided) => (
                  <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-2">
                    <AnimatePresence>
                      {sections.map((section, index) => {
                        const color = getColor(section.type);
                        const isEditing = editingId === section.id;
                        return (
                          <Draggable key={section.id} draggableId={section.id} index={index}>
                            {(provided, snapshot) => (
                              <motion.div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: 10 }}
                                className="flex items-start gap-2 px-3 py-2 rounded"
                                style={{
                                  background: snapshot.isDragging ? 'rgba(204,255,0,0.08)' : color.bg,
                                  border: `1px solid ${snapshot.isDragging ? '#CCFF00' : color.border}`,
                                  opacity: snapshot.isDragging ? 0.95 : 1,
                                }}
                              >
                                {/* Drag handle */}
                                <div {...provided.dragHandleProps} className="mt-0.5 cursor-grab active:cursor-grabbing">
                                  <GripVertical className="w-4 h-4" style={{ color: color.label, opacity: 0.5 }} />
                                </div>

                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    {/* Type selector */}
                                    <select
                                      value={section.type}
                                      onChange={e => updateSection(section.id, 'type', e.target.value)}
                                      className="font-mono text-[10px] uppercase tracking-wider bg-transparent border-none outline-none cursor-pointer"
                                      style={{ color: color.label }}
                                    >
                                      {SECTION_TYPES.map(t => (
                                        <option key={t} value={t} style={{ background: '#111', color: '#fff' }}>
                                          {FLOW_LABELS[t]}
                                        </option>
                                      ))}
                                    </select>

                                    {/* Label */}
                                    {isEditing ? (
                                      <input
                                        autoFocus
                                        value={section.label}
                                        onChange={e => updateSection(section.id, 'label', e.target.value)}
                                        onBlur={() => setEditingId(null)}
                                        onKeyDown={e => e.key === 'Enter' && setEditingId(null)}
                                        className="font-mono text-[10px] text-white bg-transparent border-b border-white/30 outline-none w-24"
                                      />
                                    ) : (
                                      <span
                                        className="font-mono text-[10px] text-white/60 cursor-text hover:text-white/90 transition-colors"
                                        onClick={() => setEditingId(section.id)}
                                      >
                                        {section.label}
                                      </span>
                                    )}

                                    {/* Bars */}
                                    <select
                                      value={section.bars}
                                      onChange={e => updateSection(section.id, 'bars', Number(e.target.value))}
                                      className="font-mono text-[9px] text-white/40 bg-transparent border-none outline-none cursor-pointer ml-auto"
                                    >
                                      {[4, 8, 16, 32].map(b => (
                                        <option key={b} value={b} style={{ background: '#111', color: '#fff' }}>{b}B</option>
                                      ))}
                                    </select>
                                  </div>

                                  <p className="font-mono text-[9px] text-white/40 leading-relaxed">{section.note}</p>
                                </div>

                                <button
                                  onClick={() => removeSection(section.id)}
                                  className="mt-0.5 opacity-30 hover:opacity-70 transition-opacity"
                                >
                                  <Trash2 className="w-3 h-3 text-red-400" />
                                </button>
                              </motion.div>
                            )}
                          </Draggable>
                        );
                      })}
                    </AnimatePresence>
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>

            {/* Add section */}
            <button
              onClick={addSection}
              className="w-full flex items-center justify-center gap-2 py-2 font-mono text-[10px] uppercase tracking-widest transition-all"
              style={{
                background: 'transparent',
                border: '1px dashed rgba(255,255,255,0.1)',
                color: 'rgba(255,255,255,0.3)',
                borderRadius: 2,
              }}
            >
              <Plus className="w-3 h-3" />
              ADD SECTION
            </button>

            {/* Structure readout */}
            <div className="mt-3 px-3 py-2 rounded font-mono text-[10px] text-white/30 tracking-widest"
              style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.05)' }}>
              {sections.map(s => FLOW_LABELS[s.type] || s.type.toUpperCase()).join(' → ')}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}