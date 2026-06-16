import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';

function getAlerts(commentary = []) {
  const alerts = { mud: false, tempo: false, sub: false };
  commentary.forEach(c => {
    const m = c.message?.toLowerCase() || '';
    if (m.includes('200') || m.includes('300') || m.includes('400') || m.includes('muddy') || m.includes('mud')) alerts.mud = true;
    if (m.includes('bpm') || m.includes('dragging') || m.includes('tempo') || m.includes('lag')) alerts.tempo = true;
    if (m.includes('60 hz') || m.includes('sub') || m.includes('missing body') || m.includes('808')) alerts.sub = true;
  });
  return alerts;
}

export default function LyricArchitect({ roasterData, analysisId, onLyricsVaulted, autoAuditChecks = {} }) {
  const [lyrics, setLyrics] = useState(roasterData?.lyrics || '');
  const [isVaulting, setIsVaulting] = useState(false);
  const [vaultedState, setVaultedState] = useState(false);
  const [auditChecks, setAuditChecks] = useState({
    tempoLock: autoAuditChecks.tempoLock || false,
    mudCheck: autoAuditChecks.mudCheck || false,
    syllableMath: autoAuditChecks.syllableMath || false,
    swaggerCheck: autoAuditChecks.swaggerCheck || false
  });
  const [isListening, setIsListening] = useState(true);
  const [userBypassed, setUserBypassed] = useState(false);
  const [vaultedLyrics, setVaultedLyrics] = useState(null);

  useEffect(() => {
    if (roasterData?.lyrics && !lyrics) setLyrics(roasterData.lyrics);
  }, [roasterData?.lyrics]);

  const alerts = useMemo(() => getAlerts(roasterData?.commentary || []), [roasterData?.commentary]);
  const targetBpm = 143;
  const currentBpm = roasterData?.metrics?.tempo || 120;

  const allChecksComplete = Object.values(auditChecks).every(v => v === true);

  const handleVault = async () => {
    if (!lyrics.trim() || !analysisId || !allChecksComplete) return;

    setIsVaulting(true);
    try {
      // Call generateManifest backend function to create & vault the manifest
      const response = await base44.functions.invoke('generateManifest', {
        analysisId,
        lyrics,
        sessionId: `IN-APPROPRIATE-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`
      });

      if (response.data?.success) {
        setVaultedLyrics(lyrics);
        setVaultedState(true);
        setTimeout(() => setVaultedState(false), 2000);
        if (onLyricsVaulted) onLyricsVaulted(lyrics);
      } else {
        console.error('Manifest generation failed:', response.data?.error);
      }
    } catch (err) {
      console.error('Vault failed:', err);
    } finally {
      setIsVaulting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="bg-black border border-[#00ff00]/20 rounded-lg overflow-hidden flex flex-col h-full"
    >
      {/* ARCHITECT'S SILENCE MODE - Pure Listen Zone */}
      {isListening && !userBypassed && (
        <div className="flex flex-col h-full justify-center items-center p-6 space-y-4">
          <div className="text-center space-y-3">
            <p className="font-mono text-[#00ff00] text-xs tracking-widest uppercase font-black">
              [ LIVE_LISTEN_IN_PROGRESS ]
            </p>
            <p className="font-mono text-[#00ff00]/50 text-[10px] leading-relaxed">
              Architect is silent.<br />
              Trust your ears.<br />
              Identify the 300Hz mud manually.
            </p>
          </div>

          <button 
            onClick={() => setUserBypassed(true)}
            className="mt-6 px-4 py-2 font-mono text-[9px] text-[#00ff00]/60 hover:text-[#00ff00] 
                       border border-[#00ff00]/30 rounded hover:border-[#00ff00]/60 transition-all"
          >
            SKIP_LIVE_LISTEN_AND_ANALYZE
          </button>

          <p className="font-mono text-[8px] text-[#00ff00]/30 mt-4 text-center max-w-xs">
            Your "Ear" is the primary sensor. AI analysis will reveal after you finish listening or click above.
          </p>
        </div>
      )}

      {/* ANALYSIS REVEAL MODE - After bypass or listen complete */}
      {(userBypassed || !isListening) && !vaultedLyrics && (
        <>
           {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#00ff00]/20">
            <span className="font-mono text-[#00ff00]/70 text-xs tracking-widest">LYRIC_ARCHITECT_v76</span>
            
            {/* Mud Cleaner Flash Alert */}
            {alerts.mud && (
              <motion.button
                animate={{ opacity: [1, 0.2, 1] }}
                transition={{ duration: 0.6, repeat: Infinity }}
                className="px-3 py-1 font-mono text-[10px] font-black text-white bg-red-600 rounded
                           shadow-[0_0_20px_#ff0000] tracking-widest"
              >
                ⚠ CUT_300Hz_NOW
              </motion.button>
            )}
          </div>

          {/* Alert bar */}
          {(alerts.mud || alerts.tempo || alerts.sub) && (
            <div className="px-4 py-2 bg-red-950/30 border-b border-red-500/20">
              <p className="font-mono text-red-400 text-[10px] tracking-wide leading-tight">
                {alerts.mud && 'MUD DETECTED IN 200-300Hz • '}
                {alerts.tempo && 'BPM MISMATCH • '}
                {alerts.sub && 'WEAK SUB PRESENCE'}
              </p>
            </div>
          )}

          {/* Lyric Textarea */}
          <div className="flex-grow p-4 overflow-hidden">
            <textarea
              value={lyrics}
              onChange={e => { setLyrics(e.target.value); setVaultedState(false); }}
              placeholder={"[VERSE 1]\nPaste your lyrics here...\n\n[CHORUS]\n...\n\n[VERSE 2]\n..."}
              className="w-full h-full bg-[#0a0a0a] border border-[#00ff00]/20 rounded p-3 
                         font-mono text-[#c8ff00] text-xs leading-relaxed resize-none
                         focus:outline-none focus:border-[#00ff00]/50 placeholder-[#00ff00]/20"
            />
          </div>

          {/* BPM Warning & Vault Footer */}
          <div className="px-4 py-3 border-t border-[#00ff00]/20 space-y-3">
            <div className="flex items-center justify-between">
              <motion.div
                animate={currentBpm < targetBpm ? { x: [0, -2, 2, -1, 1, 0] } : {}}
                transition={{ duration: 0.4, repeat: currentBpm < targetBpm ? Infinity : 0, repeatDelay: 1 }}
                className={`text-sm font-black p-2 rounded ${
                  currentBpm < targetBpm
                    ? 'bg-red-900/30 text-red-400 border border-red-500/50'
                    : 'text-[#00ff00] bg-[#00ff00]/5'
                }`}
              >
                TARGET: {targetBpm} BPM | CURRENT: {Math.round(currentBpm)} BPM
              </motion.div>
            </div>

            {/* Vault Rule Banner */}
            <div className="px-3 py-2 rounded" style={{ background: 'rgba(204,255,0,0.06)', border: '1px solid rgba(204,255,0,0.25)' }}>
              <p className="font-mono text-[#CCFF00] text-[9px] tracking-widest uppercase font-black">⚠ VAULT RULE</p>
              <p className="font-mono text-[#CCFF00]/60 text-[9px] leading-relaxed mt-1">
                Complete ALL 4 audit checks <span className="text-white/60">BEFORE</span> vaulting.<br />
                Vault locks the lyrics for Remix Prompt + Syllable Architect use.
              </p>
            </div>

            {/* Revision 76 Audit Checklist */}
            <div className="space-y-2 px-3 py-2 rounded" style={{ background: 'rgba(0,255,0,0.05)', border: '1px solid rgba(0,255,0,0.2)' }}>
              <p className="font-mono text-[#00ff00]/60 text-[10px] tracking-widest uppercase">REV 76 AUDIT:</p>
              <div className="space-y-1">
                {[
                  { key: 'tempoLock', label: 'Tempo Lock (143 BPM locked?)' },
                  { key: 'mudCheck', label: 'Mud Check (300Hz gone?)' },
                  { key: 'syllableMath', label: 'Syllable Math ("delivered" trimmed?)' },
                  { key: 'swaggerCheck', label: 'Swagger Check (10.0 quality?)' }
                ].map(({ key, label }) => (
                  <label key={key} className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition">
                    <input
                      type="checkbox"
                      checked={auditChecks[key]}
                      onChange={e => setAuditChecks(prev => ({ ...prev, [key]: e.target.checked }))}
                      className="w-3 h-3 rounded accent-[#00ff00]"
                    />
                    <span className="font-mono text-[9px] text-[#00ff00]/70">{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <button
              onClick={handleVault}
              disabled={!lyrics.trim() || isVaulting || !allChecksComplete}
              className={`w-full py-2 font-mono text-xs font-black rounded tracking-widest transition-all ${
                allChecksComplete && !vaultedState
                  ? 'bg-[#c8ff00] border-2 border-[#c8ff00] text-black hover:shadow-[0_0_20px_rgba(200,255,0,0.5)]'
                  : vaultedState
                  ? 'bg-[#c8ff00]/30 border-2 border-[#c8ff00] text-[#c8ff00]'
                  : 'bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] disabled:opacity-30'
              }`}
            >
              {isVaulting ? '[ VAULTING... ]' : vaultedState ? '[ VAULTED ✓ ]' : allChecksComplete ? '[ VAULT_READY ]' : '[ COMPLETE_AUDIT ]'}
            </button>
          </div>
          </>
          )}

          {vaultedLyrics && (
          <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col h-full p-4 space-y-3"
          >
          <div className="flex items-center justify-between">
           <span className="font-mono text-[#00ff00] text-xs tracking-widest font-black">✓ VAULTED_LYRICS</span>
           <button
             onClick={() => setVaultedLyrics(null)}
             className="px-2 py-1 text-[10px] font-mono text-[#00ff00]/60 hover:text-[#00ff00] 
                      border border-[#00ff00]/30 rounded hover:border-[#00ff00]/60 transition-all"
           >
             EDIT_MORE
           </button>
          </div>

          <div className="flex-grow overflow-y-auto bg-[#0a0a0a] border border-[#00ff00]/20 rounded p-3">
           <p className="font-mono text-xs leading-relaxed whitespace-pre-wrap" style={{ color: 'rgba(200,255,0,0.8)' }}>
             {vaultedLyrics}
           </p>
          </div>

          <button
           onClick={() => {
             navigator.clipboard.writeText(vaultedLyrics);
             setTimeout(() => setVaultedLyrics(null), 1500);
           }}
           className="w-full px-3 py-2 bg-[#CCFF00]/10 border border-[#CCFF00]/40 rounded font-mono text-xs 
                    text-[#CCFF00] hover:bg-[#CCFF00]/20 transition-all"
          >
           📋 COPY_AND_CLOSE
          </button>
          </motion.div>
          )}
          </motion.div>
          );
          }