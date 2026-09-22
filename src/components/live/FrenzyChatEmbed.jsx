import React, { useEffect } from 'react';
import { Bot } from 'lucide-react';

// Frenzy's ElevenLabs voice chat, embedded straight into this page.
// SETUP: open Frenzy in ElevenLabs → Channels → Widget, copy the agent ID from
// the embed snippet, and paste it below. Requirements on the ElevenLabs side:
// Frenzy must be PUBLIC with authentication disabled (Advanced tab), and this
// app's domain must be added to her widget Allowlist (Security tab).
const ELEVENLABS_AGENT_ID = 'agent_0901kfp2vzr8efssbk8ps2a8xq54';

export default function FrenzyChatEmbed() {
  useEffect(() => {
    if (!ELEVENLABS_AGENT_ID) return;
    if (document.getElementById('elevenlabs-widget-script')) return;
    const s = document.createElement('script');
    s.id = 'elevenlabs-widget-script';
    s.src = 'https://elevenlabs.io/convai-widget/index.js';
    s.async = true;
    s.type = 'text/javascript';
    s.setAttribute('data-agent-id', ELEVENLABS_AGENT_ID);
    document.body.appendChild(s);
  }, []);

  if (!ELEVENLABS_AGENT_ID) {
    return (
      <div className="border border-dashed border-zinc-700 rounded-xl p-5 bg-black/60">
        <div className="flex items-center gap-2 mb-2">
          <Bot className="w-5 h-5 text-[#00ff00]" />
          <h3 className="text-[#00ff00] font-mono font-bold text-sm">TALK TO FRENZY</h3>
        </div>
        <p className="text-zinc-400 font-mono text-xs leading-relaxed">
          Frenzy's voice chat is coming to this page — she'll walk you through locking your intent
          before the roast. For now, submit your track and catch her on the live show.
        </p>
      </div>
    );
  }
  return null; // the widget renders its own floating launcher
}