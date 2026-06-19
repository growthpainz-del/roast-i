import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Wand2, Waves } from 'lucide-react';
import PriorIntentPicker from './PriorIntentPicker';

export default function IntentEntryGate({ onWizard, onWash, trackName, onLoadPrior }) {
  // If a trackName is known, show the prior intent picker first
  const [showPicker, setShowPicker] = useState(!!(trackName));

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center gap-6 py-8"
    >
      {/* Prior intent recovery — shown when trackName is available */}
      <AnimatePresence>
        {showPicker && trackName && (
          <motion.div
            key="picker"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-xl"
          >
            <PriorIntentPicker
              trackName={trackName}
              onSelect={(intent) => onLoadPrior && onLoadPrior(intent)}
              onFresh={() => setShowPicker(false)}
            />
            <div className="mt-4 text-center">
              <button
                onClick={() => setShowPicker(false)}
                className="font-mono text-[10px] text-[#00ff00]/30 hover:text-[#00ff00]/60 transition-colors underline decoration-dotted"
              >
                skip — choose entry mode
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Standard Wizard / Wash gate — hidden while picker is showing */}
      {!showPicker && (
        <>
      <div className="text-center space-y-2">
        <h2 className="font-mono text-xs text-[#00ff00]/60 tracking-widest uppercase">▸ UNIFIED INTENT SYSTEM — v2.0</h2>
        <p className="font-mono text-[10px] text-[#00ff00]/30">Choose your entry mode. Both routes output the same declared_intent schema.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-xl">
        {/* Wizard Mode */}
        <button
          onClick={onWizard}
          className="group flex flex-col items-start gap-3 p-5 border border-[#00ff00]/40 rounded-lg bg-black hover:bg-[#00ff00]/5 hover:border-[#00ff00]/70 transition-all"
        >
          <div className="flex items-center gap-2">
            <Wand2 className="w-5 h-5 text-[#00ff00]" />
            <span className="font-mono text-sm text-[#00ff00] font-bold tracking-widest">DECLARE INTENT</span>
          </div>
          <p className="font-mono text-[10px] text-[#00ff00]/50 text-left leading-relaxed">
            Guided wizard — one question at a time. You know what you made and what it needs to be.
          </p>
          <div className="flex flex-wrap gap-1 mt-1">
            {['12 steps', 'contradiction checks', 'lock toggle'].map(t => (
              <span key={t} className="px-2 py-0.5 border border-[#00ff00]/20 rounded text-[#00ff00]/40 font-mono text-[9px]">{t}</span>
            ))}
          </div>
        </button>

        {/* Wash Mode */}
        <button
          onClick={onWash}
          className="group flex flex-col items-start gap-3 p-5 border border-cyan-400/30 rounded-lg bg-black hover:bg-cyan-400/5 hover:border-cyan-400/60 transition-all"
        >
          <div className="flex items-center gap-2">
            <Waves className="w-5 h-5 text-cyan-400" />
            <span className="font-mono text-sm text-cyan-400 font-bold tracking-widest">RUN THE WASH</span>
          </div>
          <p className="font-mono text-[10px] text-cyan-400/50 text-left leading-relaxed">
            Blind scan mode — paste style spec + lyrics, let the system read the track cold with zero target bias.
          </p>
          <div className="flex flex-wrap gap-1 mt-1">
            {['zero bias', 'mud flags', 'auto-propose intent'].map(t => (
              <span key={t} className="px-2 py-0.5 border border-cyan-400/20 rounded text-cyan-400/40 font-mono text-[9px]">{t}</span>
            ))}
          </div>
        </button>
      </div>

      <p className="font-mono text-[10px] text-[#00ff00]/20 text-center max-w-sm">
        Both modes include syllable math engine + conflict resolution hierarchy.<br/>Output converges to the same review screen.
      </p>
        </>
      )}
    </motion.div>
  );
}