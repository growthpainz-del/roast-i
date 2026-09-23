import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, CheckCircle2, ArrowRight } from 'lucide-react';

// Terminal state — the download prompt fires immediately on queue_ready.
// Floating bottom sheet on mobile, inline panel on desktop. Exact copy per
// spec: "You're set for the queue — download your intent file and keep it
// handy, just in case we need it." The status link is the way out — the
// wizard ends here, the submission page tracks the roast from here on.
export default function DownloadPromptSheet({ trackName, version, intentJson }) {
  const [downloaded, setDownloaded] = useState(false);

  const download = () => {
    const safeName = (trackName || 'untitled').replace(/[/\\:*?"<>|]/g, '');
    const blob = new Blob([JSON.stringify(intentJson, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `intent_${safeName}_v${version || '1.0'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setDownloaded(true);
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
        <Download className="w-4 h-4" />
        {downloaded ? 'DOWNLOAD AGAIN' : 'DOWNLOAD INTENT FILE'}{version ? ` (V${version})` : ''}
      </button>
      {downloaded && (
        <p className="mt-2 text-[#00FF66] font-data text-xs text-center">SAVED — keep it handy for stream night.</p>
      )}
      <Link
        to="/LiveSubmit"
        className="mt-3 flex items-center justify-center gap-2 w-full border border-[#00FF66] text-[#00FF66] font-title font-bold uppercase rounded-lg py-3 min-h-[48px] hover:bg-[#00FF66] hover:text-black transition-colors"
      >
        CHECK YOUR ROAST STATUS <ArrowRight className="w-4 h-4" />
      </Link>
      <p className="mt-3 text-[#8B9A9A]/60 font-data text-xs text-center">
        You're in the live queue — Frenzy can pull your track on the next stream.
      </p>
    </div>
  );
}