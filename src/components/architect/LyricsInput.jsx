import React from 'react';

export default function LyricsInput({ value, onChange }) {
  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-5">
      <h2 className="font-mono text-[#00ff00] text-sm font-bold mb-3 tracking-wider">
        IV. LYRICS VAULT
      </h2>
      <textarea
        value={value || ''}
        onChange={e => onChange(e.target.value)}
        placeholder="Paste or write your lyrics here..."
        rows={12}
        className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-white/80 font-mono text-xs leading-relaxed focus:outline-none focus:border-[#00ff00]/70 resize-y"
      />
    </div>
  );
}