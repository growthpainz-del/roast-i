import React from 'react';
import { RefreshCw, ChevronDown, Maximize2 } from 'lucide-react';

export default function TrainerHeader({ onRefresh }) {
  return (
    <div className="flex items-center justify-between px-4 py-3 bg-[#0b0e14] border-b border-white/5">
      <button
        onClick={onRefresh}
        className="text-white/40 hover:text-white/70 transition-colors"
      >
        <RefreshCw className="w-4 h-4" />
      </button>
      <div className="flex items-center gap-2 cursor-pointer">
        <span className="text-white font-medium text-sm">Annotation-trainer</span>
        <ChevronDown className="w-4 h-4 text-white/40" />
      </div>
      <button className="text-white/40 hover:text-white/70 transition-colors">
        <Maximize2 className="w-4 h-4" />
      </button>
    </div>
  );
}