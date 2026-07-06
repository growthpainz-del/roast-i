import React, { useState } from 'react';
import { Waves, X } from 'lucide-react';

export default function SpectralPullDialog({ trackName, anchorActive, onPull, onSkip, onCancel }) {
  const [pulling, setPulling] = useState(false);
  const [err, setErr] = useState(null);

  const handlePull = async () => {
    setPulling(true);
    setErr(null);
    try {
      await onPull();
    } catch (e) {
      setErr(e?.message || 'Pull failed');
    } finally {
      setPulling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-[#0a0a0a] border border-[#00ff00]/40 rounded-lg p-6 relative">
        <button onClick={onCancel} disabled={pulling} className="absolute top-3 right-3 text-[#00ff00]/40 hover:text-[#00ff00]">
          <X className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-2 mb-3">
          <Waves className="w-5 h-5 text-[#00ff00]" />
          <h3 className="font-mono text-sm font-bold text-[#00ff00]">SPECTRAL PRE-PULL</h3>
        </div>
        <p className="font-mono text-xs text-white/70 mb-1">Track: <span className="text-[#00ff00]">{trackName}</span></p>
        {anchorActive ? (
          <p className="font-mono text-xs text-yellow-300 mb-4">⚠ SPECTRAL_ANCHOR active — pull the DSP sheet for ground-truth data. You can roast without it, but commentary won't cite measured Hz/energy.</p>
        ) : (
          <p className="font-mono text-xs text-white/60 mb-4">Pull the DSP spectral sheet from Drive before roasting so commentary cites measured Hz/energy values. Skip to roast without ground-truth data.</p>
        )}
        {err && <p className="font-mono text-xs text-red-500 mb-3">⚠ {err}</p>}
        <div className="flex flex-col gap-2">
          <button onClick={handlePull} disabled={pulling} className="w-full py-2.5 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/30 disabled:opacity-50 transition-all">
            {pulling ? '⏳ PULLING FROM DRIVE...' : '⬡ PULL & ROAST'}
          </button>
          <button onClick={onSkip} disabled={pulling} className="w-full py-2.5 bg-transparent border border-white/20 text-white/60 font-mono text-xs rounded hover:bg-white/10 disabled:opacity-50 transition-all">
            {anchorActive ? 'ROAST WITHOUT SPECTRAL' : 'SKIP & ROAST (NO SPECTRAL)'}
          </button>
          <button onClick={onCancel} disabled={pulling} className="w-full py-2.5 bg-transparent border border-white/10 text-white/40 font-mono text-xs rounded hover:bg-white/5 transition-all">
            CANCEL
          </button>
        </div>
      </div>
    </div>
  );
}