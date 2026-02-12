import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Smile, ThumbsUp, Zap, X } from 'lucide-react';

const personalities = [
  {
    id: 'brutal',
    name: 'Brutal Honesty',
    icon: Flame,
    description: 'Ruthlessly savage, no filter, pure destruction',
    color: 'text-red-500',
    borderColor: 'border-red-500/50',
    bgColor: 'bg-red-500/10'
  },
  {
    id: 'sarcastic',
    name: 'Sarcastic Producer',
    icon: Smile,
    description: 'Dry humor, backhanded compliments, witty burns',
    color: 'text-orange-500',
    borderColor: 'border-orange-500/50',
    bgColor: 'bg-orange-500/10'
  },
  {
    id: 'positive_troll',
    name: 'Positive Troll',
    icon: ThumbsUp,
    description: 'Ironically supportive, finds genius in trash',
    color: 'text-yellow-500',
    borderColor: 'border-yellow-500/50',
    bgColor: 'bg-yellow-500/10'
  },
  {
    id: 'technical',
    name: 'Technical Engineer',
    icon: Zap,
    description: 'Clinical analysis, pure production critique',
    color: 'text-purple-500',
    borderColor: 'border-purple-500/50',
    bgColor: 'bg-purple-500/10'
  }
];

export default function PersonalityDrawer({ isOpen, selected, onChange, onClose }) {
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
                     rounded-t-3xl z-50 max-h-[80vh] overflow-hidden pb-[env(safe-area-inset-bottom)]"
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-12 h-1 bg-[#00ff00]/30 rounded-full" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#00ff00]/20">
              <h3 className="text-[#00ff00] font-mono text-lg font-bold">
                SELECT AI PERSONALITY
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
            <div className="overflow-y-auto max-h-[calc(80vh-120px)] px-6 py-4">
              <div className="space-y-3">
                {personalities.map((personality) => {
                  const Icon = personality.icon;
                  const isSelected = selected === personality.id;

                  return (
                    <motion.button
                      key={personality.id}
                      onClick={() => {
                        onChange(personality.id);
                        onClose();
                      }}
                      whileTap={{ scale: 0.98 }}
                      className={`w-full p-4 rounded-xl border-2 ${personality.borderColor} 
                               ${isSelected ? personality.bgColor : 'bg-black/40'}
                               transition-all text-left relative overflow-hidden
                               min-h-[88px] flex items-center gap-4`}
                    >
                      {isSelected && (
                        <motion.div
                          layoutId="selected-personality"
                          className="absolute inset-0 border-2 border-[#00ff00] rounded-xl"
                          transition={{ type: "spring", duration: 0.5 }}
                        />
                      )}

                      <div className="relative z-10 flex items-center gap-4 w-full">
                        <div className={`p-3 rounded-lg ${personality.bgColor}`}>
                          <Icon className={`w-6 h-6 ${personality.color}`} />
                        </div>
                        <div className="flex-1">
                          <p className={`font-mono text-base font-bold mb-1 ${personality.color}`}>
                            {personality.name}
                          </p>
                          <p className="text-[#00ff00]/60 font-mono text-xs">
                            {personality.description}
                          </p>
                        </div>
                        {isSelected && (
                          <div className="w-6 h-6 rounded-full bg-[#00ff00] flex items-center justify-center">
                            <span className="text-black text-lg">✓</span>
                          </div>
                        )}
                      </div>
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