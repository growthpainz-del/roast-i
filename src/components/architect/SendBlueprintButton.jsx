import React, { useState } from 'react';
import { Send, Check, Loader } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function SendBlueprintButton({ state, lyrics }) {
  const [status, setStatus] = useState('idle'); // idle | sending | sent | error
  const [showModal, setShowModal] = useState(false);
  const [lyricsInput, setLyricsInput] = useState('');
  const [styleBox, setStyleBox] = useState('');

  const openModal = () => {
    setLyricsInput(state.lyrics || lyrics || '');
    setShowModal(true);
  };

  const handleSend = async () => {
    setStatus('sending');
    try {
      await base44.functions.invoke('sendProjectBlueprint', {
        projectName: state.project_name,
        styleBox: styleBox || null,
        lyrics: lyricsInput || null,
        projectJson: {
          revision_number: 1,
          date: new Date().toISOString().slice(0, 10),
          project_name: state.project_name,
          bpm: state.bpm,
          mood: state.mood,
          sub_genre: state.sub_genre,
          vocal_persona: state.vocal_persona,
        }
      });
      setStatus('sent');
      setTimeout(() => { setStatus('idle'); setShowModal(false); }, 2500);
    } catch (err) {
      setStatus('error');
      setTimeout(() => setStatus('idle'), 3000);
    }
  };

  return (
    <>
      <button
        onClick={() => setShowModal(true)}
        className="w-full flex items-center justify-center gap-2 py-2 
                   bg-cyan-500/10 border border-cyan-500/30 text-cyan-400
                   font-mono text-xs rounded hover:bg-cyan-500/20 transition-all"
      >
        <Send className="w-3 h-3" /> SEND BLUEPRINT
      </button>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-[#0a0a0a] border border-[#00ff00]/30 rounded-lg w-full max-w-lg space-y-4 p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-sm text-[#00ff00] font-bold">[ SEND BLUEPRINT ]</h2>
              <button onClick={() => setShowModal(false)} className="text-[#00ff00]/50 hover:text-[#00ff00] font-mono text-xs">✕ CLOSE</button>
            </div>

            <div className="space-y-1">
              <label className="font-mono text-xs text-[#00ff00]/60 uppercase tracking-wider">Style / Genre Box</label>
              <textarea
                value={styleBox}
                onChange={e => setStyleBox(e.target.value)}
                placeholder="Paste your style/genre box here..."
                rows={5}
                className="w-full bg-black border border-[#00ff00]/20 rounded px-3 py-2
                           font-mono text-xs text-[#00ff00] placeholder-[#00ff00]/30
                           focus:outline-none focus:border-[#00ff00]/50 resize-none"
              />
            </div>

            <div className="space-y-1">
              <label className="font-mono text-xs text-[#00ff00]/60 uppercase tracking-wider">Lyrics / Master Logic</label>
              <textarea
                value={lyricsInput}
                onChange={e => setLyricsInput(e.target.value)}
                placeholder="Paste your lyrics here..."
                rows={8}
                className="w-full bg-black border border-[#00ff00]/20 rounded px-3 py-2
                           font-mono text-xs text-[#00ff00] placeholder-[#00ff00]/30
                           focus:outline-none focus:border-[#00ff00]/50 resize-none"
              />
            </div>

            <div className="bg-black border border-[#00ff00]/10 rounded px-3 py-2 font-mono text-xs text-[#00ff00]/50">
              → Sending to: GrowthpAInz@protonmail.com
            </div>

            <button
              onClick={handleSend}
              disabled={status === 'sending' || status === 'sent'}
              className="w-full flex items-center justify-center gap-2 py-2.5
                         bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00]
                         font-mono text-sm rounded hover:bg-[#00ff00]/20 transition-all
                         disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {status === 'sending' && <><Loader className="w-4 h-4 animate-spin" /> SENDING...</>}
              {status === 'sent' && <><Check className="w-4 h-4" /> SENT! ✓</>}
              {status === 'error' && '⚠ ERROR — TRY AGAIN'}
              {status === 'idle' && <><Send className="w-4 h-4" /> FIRE IT OFF</>}
            </button>
          </div>
        </div>
      )}
    </>
  );
}