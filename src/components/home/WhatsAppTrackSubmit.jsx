import React from 'react';
import { MessageCircle } from 'lucide-react';
import { base44 } from '@/api/base44Client';

// Connect link for the ARCHI SUPER WhatsApp line — users tap once to link their
// account, then can send a track as an audio file straight to Pulse in chat.
export default function WhatsAppTrackSubmit() {
  return (
    <div className="mt-3">
      <a
        href={base44.agents.getWhatsAppConnectURL('archi_super')}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full flex items-center justify-center gap-2 py-3 bg-[#00ff00]/10 border border-[#00ff00]/50 text-[#00ff00] font-mono text-xs rounded-lg hover:border-[#00ff00]/60 hover:bg-[#00ff00]/20 transition-all active:scale-[0.98]"
      >
        <MessageCircle className="w-3.5 h-3.5" /> SEND A TRACK ON WHATSAPP
      </a>
      <p className="text-white/30 font-mono text-[10px] text-center mt-1.5 px-2 leading-relaxed">
        No upload screen needed — send the audio file straight to Pulse in chat and she'll lock the intent.
      </p>
    </div>
  );
}