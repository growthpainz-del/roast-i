import React, { useState } from 'react';
import { Plus, Mic2 } from 'lucide-react';
import { syncPhonetics } from '@/hooks/usePhoneticSync';

export default function CustomPhoneticInput({ onAdd }) {
  const [text, setText] = useState('');

  const handleAdd = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const lines = trimmed.split('\n').map(l => l.trim()).filter(Boolean);
    lines.forEach(line => onAdd(line));
    syncPhonetics(lines.map(line => ({
      input_word: '(custom)',
      phonetic_override: line,
      source_type: 'custom',
    })));
    setText('');
  };

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Mic2 className="w-4 h-4 text-[#00ff00]/60" />
        <span className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">CUSTOM PHONETIC INPUT</span>
      </div>

      <p className="font-mono text-[9px] text-white/30 leading-relaxed">
        Auto-detection miss something? Drop your own stretched phonetics here. They feed straight into the psychoacoustic score, sync evaluator, and Machete override.
      </p>

      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && e.metaKey) handleAdd(); }}
        placeholder={'e.g. FIISSSSS-T HARD\nRebel-\'Lee\'uhhnn\''}
        rows={3}
        className="w-full bg-black border border-[#00ff00]/20 rounded px-3 py-2 font-mono text-xs text-[#00ff00]/80 focus:outline-none focus:border-[#00ff00]/50 resize-none placeholder:text-white/20 leading-relaxed"
      />

      <button
        onClick={handleAdd}
        disabled={!text.trim()}
        className="w-full flex items-center justify-center gap-2 py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/20 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <Plus className="w-3.5 h-3.5" />
        ADD TO TIMELINE
      </button>
    </div>
  );
}