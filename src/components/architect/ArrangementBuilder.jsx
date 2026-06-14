import React, { useState } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { GripVertical, Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react';

const SECTION_TYPES = ['intro', 'verse', 'chorus', 'bridge', 'drop', 'breakdown', 'outro', 'hook', 'pre-chorus'];
const ENERGY_OPTIONS = ['Eerie / Haunting', 'Energetic Trap MC', '90s Hip-Hop Soul', 'Confident / Relaxed', 'Maximum Vibe', 'Wind-down / Decay', 'Building / Riser', 'Percussive / Raw'];
const VOCAL_OPTIONS = ['No vocal / FX only', 'Staccato MC / Machete Rule', 'Soulful Female Diva', 'Confident MC flow', 'Reversed ad-libs', 'Robotic autotune phrase-tails', 'Whisper / Breathy', 'Call-and-response'];
const PRODUCTION_OPTIONS = [
  'Reversed vocal chops', 'Ascending risers', 'Half-time pocket', '808 sub',
  'Full R&B bloom', 'Dual vocal harmony', 'Percussive breakdown', '808 + Woodblock only',
  'No Flawzz extension', 'Synth bloom', '808 decay', 'Reverb tail',
  'Sidechain compression', 'Trap hi-hats', 'Live drums', 'Woodblock'
];

const TYPE_COLORS = {
  intro: '#6366f1', verse: '#00ff00', chorus: '#f59e0b', bridge: '#a855f7',
  drop: '#ef4444', breakdown: '#06b6d4', outro: '#6b7280', hook: '#ec4899', 'pre-chorus': '#10b981'
};

function SectionCard({ section, index, onChange, onRemove }) {
  const [open, setOpen] = useState(false);
  const color = TYPE_COLORS[section.type] || '#00ff00';

  const toggleProd = (item) => {
    const curr = section.production || [];
    onChange({ ...section, production: curr.includes(item) ? curr.filter(x => x !== item) : [...curr, item] });
  };

  return (
    <div className="bg-black/80 border rounded-lg overflow-hidden" style={{ borderColor: color + '40' }}>
      <div className="flex items-center gap-2 px-3 py-3">
        <div className="cursor-grab text-white/30 hover:text-white/60 shrink-0">
          <GripVertical className="w-4 h-4" />
        </div>
        <div className="w-2 h-2 rounded-full shrink-0" style={{ background: color }} />
        <select
          value={section.type}
          onChange={e => onChange({ ...section, type: e.target.value })}
          className="bg-transparent font-mono text-xs text-white/70 focus:outline-none"
        >
          {SECTION_TYPES.map(t => <option key={t} value={t} className="bg-black">{t.toUpperCase()}</option>)}
        </select>
        <input
          value={section.label}
          onChange={e => onChange({ ...section, label: e.target.value })}
          className="flex-1 bg-transparent font-mono text-sm text-white focus:outline-none border-b border-transparent focus:border-white/20"
        />
        <button onClick={() => setOpen(!open)} className="text-white/40 hover:text-white/80">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        <button onClick={onRemove} className="text-red-500/40 hover:text-red-400">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {open && (
        <div className="border-t px-4 py-3 space-y-3" style={{ borderColor: color + '20' }}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-mono text-xs text-white/40 block mb-1">ENERGY / STYLE</label>
              <select
                value={section.energy}
                onChange={e => onChange({ ...section, energy: e.target.value })}
                className="w-full bg-black border border-white/10 rounded px-2 py-1.5 text-white font-mono text-xs focus:outline-none"
              >
                {ENERGY_OPTIONS.map(o => <option key={o} className="bg-black">{o}</option>)}
              </select>
            </div>
            <div>
              <label className="font-mono text-xs text-white/40 block mb-1">VOCAL STYLE</label>
              <select
                value={section.vocal_style}
                onChange={e => onChange({ ...section, vocal_style: e.target.value })}
                className="w-full bg-black border border-white/10 rounded px-2 py-1.5 text-white font-mono text-xs focus:outline-none"
              >
                {VOCAL_OPTIONS.map(o => <option key={o} className="bg-black">{o}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="font-mono text-xs text-white/40 block mb-2">PRODUCTION ELEMENTS</label>
            <div className="flex flex-wrap gap-1.5">
              {PRODUCTION_OPTIONS.map(item => {
                const active = (section.production || []).includes(item);
                return (
                  <button
                    key={item}
                    onClick={() => toggleProd(item)}
                    className={`px-2 py-0.5 rounded font-mono text-xs border transition-all ${
                      active
                        ? 'text-black border-transparent'
                        : 'text-white/40 border-white/10 hover:border-white/30'
                    }`}
                    style={active ? { background: color } : {}}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ArrangementBuilder({ sections = [], onChange }) {
  const addSection = () => {
    onChange([...(sections || []), {
      id: Date.now().toString(),
      type: 'verse',
      label: `Section ${sections.length + 1}`,
      energy: 'Energetic Trap MC',
      vocal_style: 'Confident MC flow',
      production: []
    }]);
  };

  const updateSection = (i, val) => {
    const next = [...sections];
    next[i] = val;
    onChange(next);
  };

  const removeSection = (i) => {
    const next = [...sections];
    next.splice(i, 1);
    onChange(next);
  };

  const onDragEnd = (result) => {
    if (!result.destination) return;
    const next = [...sections];
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);
    onChange(next);
  };

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">
          III. ARRANGEMENT ARCHITECTURE
        </h2>
        <button
          onClick={addSection}
          className="flex items-center gap-1 px-3 py-1.5 bg-[#00ff00]/10 border border-[#00ff00]/30 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/20 transition-all"
        >
          <Plus className="w-3 h-3" /> ADD SECTION
        </button>
      </div>

      {/* Timeline strip */}
      <div className="flex gap-1 mb-4 overflow-x-auto pb-1">
        {sections.map(s => (
          <div
            key={s.id}
            className="shrink-0 h-6 rounded flex items-center px-2"
            style={{ background: (TYPE_COLORS[s.type] || '#00ff00') + '30', border: `1px solid ${(TYPE_COLORS[s.type] || '#00ff00')}50`, minWidth: 60 }}
          >
            <span className="font-mono text-xs truncate" style={{ color: TYPE_COLORS[s.type] || '#00ff00' }}>{s.label}</span>
          </div>
        ))}
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="sections">
          {(provided) => (
            <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-2">
              {sections.map((section, i) => (
                <Draggable key={section.id} draggableId={section.id} index={i}>
                  {(provided) => (
                    <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps}>
                      <SectionCard
                        section={section}
                        index={i}
                        onChange={(val) => updateSection(i, val)}
                        onRemove={() => removeSection(i)}
                      />
                    </div>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>
    </div>
  );
}