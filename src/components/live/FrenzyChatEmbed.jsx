import React, { useEffect } from 'react';
import { Bot } from 'lucide-react';

// Frenzy's ElevenLabs voice chat, embedded straight into this page.
// The widget is a web component: the script registers <elevenlabs-convai>,
// which we render below. Frenzy must stay PUBLIC with auth disabled, and the
// app's domains must stay in her widget Allowlist (Security tab).
const ELEVENLABS_AGENT_ID = 'agent_0901kfp2vzr8efssbk8ps2a8xq54';

export default function FrenzyChatEmbed() {
  useEffect(() => {
    if (document.getElementById('elevenlabs-widget-script')) return;
    const s = document.createElement('script');
    s.id = 'elevenlabs-widget-script';
    s.src = 'https://elevenlabs.io/convai-widget/index.js';
    s.async = true;
    s.type = 'text/javascript';
    document.body.appendChild(s);
  }, []);

  return (
    <section className="border border-zinc-800 rounded-xl p-5 bg-black/60">
      <div className="flex items-center gap-2 mb-2">
        <Bot className="w-5 h-5 text-[#00ff00]" />
        <h2 className="text-[#00ff00] font-mono font-bold text-sm">TALK TO FRENZY</h2>
      </div>
      <p className="text-zinc-400 font-mono text-xs leading-relaxed mb-3">
        Voice chat with Frenzy right here — she'll walk you through locking your intent before the roast.
      </p>
      <elevenlabs-convai agent-id={ELEVENLABS_AGENT_ID}></elevenlabs-convai>
    </section>
  );
}