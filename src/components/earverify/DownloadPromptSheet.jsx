import React from 'react';
import { Download, CheckCircle2 } from 'lucide-react';

// Terminal state — the download prompt fires immediately on queue_ready.
// Floating bottom sheet on mobile, inline panel on desktop. Exact copy per
// spec: "You're set for the queue — download your intent file and keep it
// handy, just in case we need it."
export default function DownloadPromptSheet({ trackName, version, intentJson }) {
  const download = () => {
    const safeName = (trackName || 'untitled').replace(/[/\\:*?"<>|]/g, '');
    const blob = new Blob([JSON.stringify(intentJson, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `intent_${safeName}_v${version || '1.0'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed md:relative inset-x-0 bottom-0 z-50 md:inset-auto border-t md:border border-[#00FF66] md:border-[#1E2830] md:rounded-xl bg-[#141A1F] p-5 md:max-w-lg md:mt-6"
      style={{ boxShadow: '0 0 24px #00FF661A' }}
    >
      <div className="flex items-center gap-2 mb-3">
        <CheckCircle2 className="w-5 h-5 text-[#00FF66]" />
        <span className="font-data text-xs uppercase tracking-widest text-[#00FF66] border border-[#00FF66] rounded-full px-2.5 py-0.5">
          QUEUE_READY
        </span>
      </div>
      <p className="text-[#8B9A9A] font-data text-sm leading-relaxed">
        You're set for the queue — download your intent file and keep it handy, just in case we need it.
      </p>
      <button
        onClick={download}
        className="mt-4 flex items-center justify-center gap-2 w-full bg-[#00FF66] text-black font-title font-bold uppercase rounded-lg py-3.5 min-h-[48px]"
      >
        <Download className="w-4 h-4" /> DOWNLOAD INTENT FILE{version ? ` (V${version})` : ''}
      </button>
    </div>
  );
}