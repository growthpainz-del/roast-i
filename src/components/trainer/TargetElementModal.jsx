import React from 'react';
import { Target, Loader2 } from 'lucide-react';

// Modal shown when user clicks a point on the spectrogram to identify a target element.
export default function TargetElementModal({ elements, onSelect, onClose, processing }) {
  if (!elements || elements.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="bg-[#1a1d26] border border-white/10 rounded-xl p-5 max-w-sm w-[90%]"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 mb-4">
          <Target className="w-5 h-5 text-indigo-400" />
          <h3 className="text-white font-semibold text-base">Target element?</h3>
        </div>

        <div className="space-y-2">
          {elements.map((el, i) => (
            <button
              key={i}
              onClick={() => onSelect(el)}
              disabled={processing}
              className="w-full flex items-center justify-between px-3 py-2.5 bg-[#0b0c11] hover:bg-[#1e2230] border border-white/5 hover:border-indigo-500/30 rounded-lg transition-colors text-left disabled:opacity-50"
            >
              <span className="text-white/90 text-sm font-mono">{el.element}</span>
              <span className="text-[#818cf8] text-xs font-mono">
                {el.hz_range?.[0] ?? el.declared_range?.[0] ?? '?'}-{el.hz_range?.[1] ?? el.declared_range?.[1] ?? '?'} Hz
              </span>
            </button>
          ))}
        </div>

        {processing && (
          <div className="mt-4 flex justify-center">
            <button
              disabled
              className="px-6 py-2.5 bg-indigo-600/30 border border-indigo-500/40 rounded-lg text-indigo-300 text-sm font-medium flex items-center gap-2"
            >
              <Loader2 className="w-4 h-4 animate-spin" />
              Processing…
            </button>
          </div>
        )}
      </div>
    </div>
  );
}