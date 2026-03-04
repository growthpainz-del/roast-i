import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Star } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function BetaFeedbackModal({ sessionId, trackName, onClose }) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [notes, setNotes] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async () => {
    if (!sessionId) return;
    setSending(true);
    await base44.functions.invoke('sendBetaReport', {
      sessionId,
      feedbackNotes: notes,
      feedbackRating: rating || undefined
    });
    setSent(true);
    setSending(false);
    setTimeout(onClose, 1800);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
    >
      <motion.div
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.9, y: 20 }}
        className="w-full max-w-md bg-[#0a0a0a] border border-[#00ff00]/30 rounded-xl overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#00ff00]/20 bg-black">
          <div>
            <p className="text-[#00ff00] font-mono text-sm font-bold tracking-widest">[ BETA FEEDBACK ]</p>
            <p className="text-white/40 font-mono text-xs mt-0.5 truncate max-w-[260px]">{trackName}</p>
          </div>
          <button onClick={onClose} className="text-white/30 hover:text-white/70 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {sent ? (
          <div className="px-5 py-10 text-center">
            <p className="text-[#00ff00] font-mono text-lg">✓ REPORT SENT</p>
            <p className="text-white/40 font-mono text-xs mt-2">Thanks for the feedback, tester.</p>
          </div>
        ) : (
          <div className="px-5 py-5 space-y-5">
            {/* Star rating */}
            <div>
              <p className="text-white/50 font-mono text-xs mb-2 tracking-wider">SESSION RATING</p>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map(n => (
                  <button
                    key={n}
                    onMouseEnter={() => setHoverRating(n)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(n)}
                    className="transition-transform hover:scale-110"
                  >
                    <Star
                      className="w-7 h-7"
                      fill={(hoverRating || rating) >= n ? '#00ff00' : 'transparent'}
                      stroke={(hoverRating || rating) >= n ? '#00ff00' : '#ffffff40'}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Notes */}
            <div>
              <p className="text-white/50 font-mono text-xs mb-2 tracking-wider">NOTES / BUGS / FEEDBACK</p>
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="What worked? What broke? What did the AI miss?..."
                rows={4}
                className="w-full bg-black/60 border border-white/10 rounded-lg px-3 py-2.5 text-white font-mono text-xs placeholder:text-white/20 outline-none focus:border-[#00ff00]/40 transition-colors resize-none"
              />
            </div>

            <button
              onClick={handleSubmit}
              disabled={sending}
              className="w-full flex items-center justify-center gap-2 py-3 bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] font-mono text-sm rounded-lg hover:bg-[#00ff00]/20 disabled:opacity-40 transition-all"
            >
              {sending ? (
                <span className="animate-pulse">SENDING…</span>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  SUBMIT BETA REPORT
                </>
              )}
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}