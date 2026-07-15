import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Waves, X } from 'lucide-react';

export default function SpectralFlagToasts({ flags }) {
  const [visible, setVisible] = useState([]);
  const toastedRef = useRef(new Set());

  useEffect(() => {
    const newFlags = (flags || []).filter(f => !toastedRef.current.has(f.id));
    if (newFlags.length === 0) return;

    newFlags.forEach(f => toastedRef.current.add(f.id));
    setVisible(prev => [...prev, ...newFlags].slice(-5));

    const timers = newFlags.map(f => setTimeout(() => {
      setVisible(prev => prev.filter(v => v.id !== f.id));
    }, 5000));

    return () => timers.forEach(clearTimeout);
  }, [flags]);

  const dismiss = (id) => setVisible(prev => prev.filter(v => v.id !== id));

  const getStyle = (type) => {
    if (type === 'buried_vocal') {
      return { bg: 'bg-red-500/20', border: 'border-red-500/50', icon: AlertTriangle, color: 'text-red-400', label: 'BURIED VOCAL' };
    }
    if (type === 'mud') {
      return { bg: 'bg-amber-500/20', border: 'border-amber-500/50', icon: Waves, color: 'text-amber-400', label: 'MUD DETECTED' };
    }
    return { bg: 'bg-[#00ff00]/20', border: 'border-[#00ff00]/50', icon: AlertTriangle, color: 'text-[#00ff00]', label: 'SPECTRAL FLAG' };
  };

  return (
    <div className="fixed bottom-20 right-4 z-50 space-y-2 max-w-[280px]">
      <AnimatePresence>
        {visible.map(flag => {
          const style = getStyle(flag.type);
          const Icon = style.icon;
          return (
            <motion.div
              key={flag.id}
              initial={{ opacity: 0, x: 50, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 50, scale: 0.9 }}
              className={`${style.bg} ${style.border} border-2 rounded-lg p-3 backdrop-blur-sm shadow-lg`}
            >
              <div className="flex items-start gap-2">
                <Icon className={`w-4 h-4 ${style.color} flex-shrink-0 mt-0.5`} />
                <div className="flex-1 min-w-0">
                  <p className={`${style.color} font-mono text-xs font-bold`}>
                    {style.label}
                  </p>
                  <p className="text-white/80 font-mono text-[10px] mt-1 leading-tight">
                    {flag.message}
                  </p>
                </div>
                <button onClick={() => dismiss(flag.id)} className="text-white/40 hover:text-white/80 flex-shrink-0">
                  <X className="w-3 h-3" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}