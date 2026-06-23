import React from 'react';
import { motion } from 'framer-motion';
import { Waves } from 'lucide-react';
import FrequencySpectrum from '@/components/freq/FrequencySpectrum';
import MasterFrequencyTable from '@/components/freq/MasterFrequencyTable';
import TrackLockMap from '@/components/freq/TrackLockMap';
import RoasterRules from '@/components/freq/RoasterRules';
import PromptWordMap from '@/components/freq/PromptWordMap';
import { TRACK_MAPS } from '@/components/freq/freqData';

export default function FrequencyGuide() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white overflow-x-hidden">
      <div
        className="fixed inset-0 opacity-5 pointer-events-none"
        style={{
          backgroundImage: `linear-gradient(rgba(204,255,0,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(204,255,0,0.1) 1px, transparent 1px)`,
          backgroundSize: '50px 50px',
        }}
      />
      <div className="relative z-10 container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-10 pb-6 border-b border-white/10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#ccff00]/30 bg-[#ccff00]/5 mb-4">
            <Waves className="w-3.5 h-3.5 text-[#ccff00]/70" />
            <span className="font-mono text-[10px] text-[#ccff00]/70 tracking-widest uppercase">GrowthpAInz · Internal Reference</span>
          </div>
          <h1 className="text-4xl md:text-6xl font-mono font-bold tracking-wider mb-2">
            <span className="text-[#ccff00]">FREQUENCY</span> <span className="text-white">LOCK GUIDE</span>
          </h1>
          <p className="font-mono text-xs text-white/30 tracking-wider">
            v1.0.0 · Prompt Engineering + Post-Render Evaluation · June 2026
          </p>
        </motion.div>

        <FrequencySpectrum />
        <MasterFrequencyTable />

        {/* Track Lock Maps */}
        <div className="mb-10">
          <h2 className="font-mono text-xl font-bold tracking-wider mb-3 pb-2 border-b border-white/10" style={{ color: '#c8961a' }}>
            Track Frequency Lock Maps
          </h2>
          {TRACK_MAPS.map(track => (
            <TrackLockMap key={track.title} track={track} />
          ))}
        </div>

        <RoasterRules />
        <PromptWordMap />

        <footer className="mt-10 pt-6 border-t border-white/10 font-mono text-[9px] text-white/20 tracking-widest uppercase">
          GrowthpAInz · Frequency Reference Guide v1.0.0 · Internal Use · Kincardine ON · June 2026
        </footer>
      </div>
    </div>
  );
}