import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, FileText, Radio } from 'lucide-react';

const filterOptions = [
  { value: 'all', label: 'All Sessions', icon: null },
  { value: 'analysis', label: 'Analysis', icon: FileText },
  { value: 'colisten', label: 'Co-Listen', icon: Radio }
];

export default function FilterDrawer({ isOpen, selected, onChange, onClose }) {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />

          {/* Drawer */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed bottom-0 left-0 right-0 bg-black border-t-2 border-[#00ff00]/40 
                     rounded-t-3xl z-50 pb-[env(safe-area-inset-bottom)]"
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-12 h-1 bg-[#00ff00]/30 rounded-full" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#00ff00]/20">
              <h3 className="text-[#00ff00] font-mono text-lg font-bold">
                FILTER SESSIONS
              </h3>
              <button
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center 
                         text-[#00ff00]/70 hover:text-[#00ff00] transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Options */}
            <div className="px-6 py-4">
              <div className="space-y-2">
                {filterOptions.map((option) => {
                  const Icon = option.icon;
                  const isSelected = selected === option.value;

                  return (
                    <motion.button
                      key={option.value}
                      onClick={() => {
                        onChange(option.value);
                        onClose();
                      }}
                      whileTap={{ scale: 0.98 }}
                      className={`w-full px-4 py-4 rounded-xl border-2 transition-all text-left
                               flex items-center justify-between min-h-[60px] ${
                        isSelected
                          ? 'bg-[#00ff00]/20 border-[#00ff00] shadow-[0_0_15px_rgba(0,255,0,0.3)]'
                          : 'bg-black/40 border-[#00ff00]/30'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {Icon && <Icon className="w-5 h-5 text-[#00ff00]" />}
                        <span className="text-[#00ff00] font-mono text-base font-medium">
                          {option.label}
                        </span>
                      </div>
                      {isSelected && (
                        <div className="w-6 h-6 rounded-full bg-[#00ff00] flex items-center justify-center">
                          <span className="text-black text-lg">✓</span>
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}