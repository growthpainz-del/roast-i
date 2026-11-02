import { Bot, Phone, PhoneOff, Mic, MicOff } from 'lucide-react';

// Live mic call with Frenzy inside a co-listen room — the banter layer of the
// hybrid. Her measured timestamped roasts keep coming from the room engine;
// this call lets anyone in the room talk with her live while song cues
// (playhead, engine lines, fan chat) stream into her conversation.
export default function FrenzyLiveChat({ lineOpen, isHost, onOpenLine, status, agentSpeaking, micMuted, secondsLeft, errorMessage, onStart, onEnd, onToggleMic }) {
  const connected = status === 'connected';
  const connecting = status === 'connecting';

  return (
    <section className="border border-pink-500/30 rounded-lg p-4 bg-black/60">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-pink-400" />
          <h2 className="text-pink-400 font-mono font-bold text-xs">LIVE FRENZY CALL</h2>
        </div>
        {connected && (
          <span className="flex items-center gap-2">
            <span className={`font-mono text-[10px] flex items-center gap-1.5 ${agentSpeaking ? 'text-pink-400' : 'text-[#00ff00]'}`}>
              <span className="animate-pulse">●</span>
              {agentSpeaking ? 'SHE&apos;S TALKING' : 'LIVE — LISTENING'}
            </span>
            {secondsLeft != null && (
              <span className="font-mono text-[10px] text-white/40">
                {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')} LEFT — AUTO-ENDS
              </span>
            )}
          </span>
        )}
        {connecting && (
          <span className="font-mono text-[10px] text-yellow-400 animate-pulse">● CALLING…</span>
        )}
      </div>

      <p className="text-zinc-400 font-mono text-xs leading-relaxed mb-3">
        {lineOpen
          ? "Her line is open — talk with her live, 3:00 max per call. She hears the song cues, the room chat, and what her roast engine already said."
          : "The roast speaks first. Her measured, timestamped verdict plays out to the end-of-track wrap — the call opens right after."}
      </p>

      <div className="flex items-center gap-2 flex-wrap">
        {!connected && !connecting && !lineOpen && (
          <>
            <button
              disabled
              className="flex items-center gap-1.5 px-3 py-1.5 bg-pink-500/10 border border-pink-500/25
                         text-pink-400/50 font-mono text-xs rounded cursor-not-allowed select-none"
            >
              <Phone className="w-3 h-3" />
              ROAST IN PROGRESS — LINE OPENS WHEN IT WRAPS
            </button>
            {isHost && (
              <button
                onClick={onOpenLine}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-500/10 border border-yellow-500/40
                           text-yellow-400 font-mono text-xs rounded hover:bg-yellow-500/20 transition-all"
              >
                OPEN THE LINE NOW
              </button>
            )}
          </>
        )}
        {!connected && !connecting && lineOpen && (
          <button
            onClick={onStart}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-pink-500/20 border border-pink-500/40
                       text-pink-400 font-mono text-xs rounded hover:bg-pink-500/30 transition-all"
          >
            <Phone className="w-3 h-3" />
            START LIVE CALL
          </button>
        )}
        {connecting && (
          <button disabled className="px-3 py-1.5 bg-pink-500/10 border border-pink-500/20 text-pink-400/60 font-mono text-xs rounded">
            CONNECTING…
          </button>
        )}
        {connected && (
          <>
            <button
              onClick={onToggleMic}
              className={`flex items-center gap-1.5 px-3 py-1.5 border font-mono text-xs rounded transition-all ${
                micMuted
                  ? 'bg-zinc-500/20 border-zinc-500/40 text-zinc-400'
                  : 'bg-[#00ff00]/10 border-[#00ff00]/30 text-[#00ff00] hover:bg-[#00ff00]/20'
              }`}
            >
              {micMuted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
              {micMuted ? 'UNMUTE ME' : 'MUTE ME'}
            </button>
            <button
              onClick={onEnd}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/20 border border-red-500/40
                         text-red-400 font-mono text-xs rounded hover:bg-red-500/30 transition-all"
            >
              <PhoneOff className="w-3 h-3" />
              END CALL
            </button>
          </>
        )}
      </div>

      {status === 'error' && (
        <div className="mt-2">
          <p className="text-red-400 font-mono text-[10px]">
            CALL FAILED — check mic permission and try again. The room keeps roasting without her.
          </p>
          {errorMessage && (
            <p className="text-red-400/70 font-mono text-[10px] mt-1 break-words">
              REASON: {errorMessage}
            </p>
          )}
        </div>
      )}
    </section>
  );
}