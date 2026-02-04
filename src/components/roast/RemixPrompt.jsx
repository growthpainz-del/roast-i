import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Copy, Check } from 'lucide-react';

export default function RemixPrompt({ prompt }) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!prompt) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-r from-purple-900/20 via-pink-900/20 to-purple-900/20 
                 border border-purple-500/40 rounded-lg p-4"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-purple-400" />
          <h3 className="text-purple-400 font-mono text-sm font-bold">
            AI REMIX SUGGESTIONS
          </h3>
        </div>
        <button
          onClick={handleCopy}
          className="px-3 py-1 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 
                   rounded text-purple-400 text-xs font-mono transition-all flex items-center gap-2"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {copied ? 'COPIED' : 'COPY'}
        </button>
      </div>
      <p className="text-purple-300/90 font-mono text-sm leading-relaxed">
        {prompt}
      </p>
    </motion.div>
  );
}