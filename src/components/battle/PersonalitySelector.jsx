import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Smile, ThumbsUp, Zap } from 'lucide-react';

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

export default function PersonalitySelector({ selected, onChange }) {
  return (
    <div className="bg-black/60 border border-[#00ff00]/30 rounded-lg p-6">
      <h3 className="text-[#00ff00] font-mono text-sm mb-4 flex items-center gap-2">
        <span className="animate-pulse">●</span>
        SELECT AI PERSONALITY
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {personalities.map((personality) => {
          const Icon = personality.icon;
          const isSelected = selected === personality.id;

          return (
            <motion.button
              key={personality.id}
              onClick={() => onChange(personality.id)}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className={`p-4 rounded border-2 ${personality.borderColor} 
                       ${isSelected ? personality.bgColor : 'bg-black/40'}
                       ${isSelected ? 'shadow-[0_0_20px_rgba(255,255,255,0.1)]' : ''}
                       transition-all text-left relative overflow-hidden group`}
            >
              {isSelected && (
                <motion.div
                  layoutId="selected"
                  className="absolute inset-0 border-2 border-[#00ff00] rounded"
                  transition={{ type: "spring", duration: 0.5 }}
                />
              )}

              <div className="relative z-10">
                <Icon className={`w-6 h-6 ${personality.color} mb-2`} />
                <p className={`font-mono text-sm font-bold mb-1 ${personality.color}`}>
                  {personality.name}
                </p>
                <p className="text-[#00ff00]/60 font-mono text-xs">
                  {personality.description}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}