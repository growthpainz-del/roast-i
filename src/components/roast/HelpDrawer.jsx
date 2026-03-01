import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HelpCircle, X } from 'lucide-react';

const SECTIONS = [
  {
    title: 'THE SHIFT (Architectures)',
    items: [
      { name: 'Tribal-Chrome', desc: 'High-BPM percussive rave. Syllable Math + 808-Saturation.' },
      { name: 'Shattered-Earth', desc: 'Cinematic gritty folk. Acoustic Resonance + Stomp Timing.' },
      { name: 'Glitch-Phonk', desc: 'Viral high-fashion. High-Pass Filters + Clipped Cowbells.' },
    ]
  },
  {
    title: 'TONE ENFORCEMENT HUD',
    items: [
      { name: 'Mud Cleaner', desc: 'Carves 200Hz–500Hz boxy resonances from guitars and synths.' },
      { name: 'Dead Bass Revival', desc: 'Adds harmonic overtones, 808-distorted tail, sidechain pump.' },
      { name: 'Thicken Sub', desc: 'Layers deep sub-harmonics, thickens low-mids.' },
      { name: 'Plastic Bass Fix', desc: 'Removes hollow transients, adds Analog Tube Saturation.' },
    ]
  },
  {
    title: 'CREATIVE BIBLE (Vault)',
    items: [
      { name: 'Public Name', desc: 'What you see in the dropdown (e.g. Tribal-Chrome).' },
      { name: 'Private Session', desc: 'Masked session ID — hover to reveal in the REGISTRY tab.' },
      { name: 'Swagger Rating', desc: '1.0–10.0 score based on Syllable Math and Tone Macro compliance.' },
    ]
  },
];

export default function HelpDrawer() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-black/60 border border-[#CCFF00]/20
                   text-[#CCFF00]/60 font-mono text-xs rounded hover:border-[#CCFF00]/50 
                   hover:text-[#CCFF00] transition-all"
      >
        <HelpCircle className="w-3.5 h-3.5" />
        MANUAL
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-black/50 z-40"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 h-full w-80 z-50 flex flex-col overflow-y-auto"
              style={{ background: '#050505', borderLeft: '2px solid #CCFF00' }}
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 sticky top-0"
                style={{ background: '#050505', borderBottom: '1px solid #1a1a1a' }}>
                <span className="text-[#CCFF00] font-mono text-xs font-bold tracking-[3px] uppercase">
                  Architect's Manual v2.1
                </span>
                <button onClick={() => setIsOpen(false)} className="text-[#CCFF00]/50 hover:text-[#CCFF00]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Sections */}
              <div className="p-4 space-y-6">
                {SECTIONS.map((section) => (
                  <div key={section.title}>
                    <h3 className="font-mono text-[10px] tracking-[3px] uppercase mb-3"
                      style={{ color: '#CCFF00', borderBottom: '1px solid #222', paddingBottom: 6 }}>
                      {section.title}
                    </h3>
                    <div className="space-y-3">
                      {section.items.map((item) => (
                        <div key={item.name}
                          style={{ background: '#111', borderLeft: '3px solid #CCFF00', padding: '8px 10px' }}>
                          <p className="font-mono text-xs text-white font-bold mb-0.5">{item.name}</p>
                          <p className="font-mono text-[10px] leading-relaxed" style={{ color: '#666' }}>{item.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                <div style={{ background: '#111', borderLeft: '3px solid #ffcc00', padding: '10px' }}>
                  <p className="font-mono text-[10px] uppercase tracking-widest mb-1" style={{ color: '#ffcc00' }}>PRO TIP</p>
                  <p className="font-mono text-[10px] leading-relaxed" style={{ color: '#888' }}>
                    Select an Architecture first — the Engine Status HUD will auto-lock your preset before you hit Generate.
                  </p>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}