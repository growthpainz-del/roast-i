import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Star, MessageSquare, Check, Send } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function RoastFeedbackForm({ analysisId, trackName }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [reviewerName, setReviewerName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (rating === 0 || submitting || submitted) return;
    setSubmitting(true);
    try {
      await base44.entities.RoastFeedback.create({
        analysis_id: analysisId,
        track_name: trackName || '',
        rating,
        comment: comment.trim(),
        reviewer_name: reviewerName.trim()
      });
      setSubmitted(true);
    } catch (err) {
      // let it bubble — user sees the form stay open
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="border border-[#00ff00]/30 rounded-lg p-5 bg-[#00ff00]/5 text-center"
      >
        <Check className="w-6 h-6 text-[#00ff00] mx-auto mb-2" />
        <p className="font-mono text-xs text-[#00ff00] tracking-wider">FEEDBACK LOGGED. THANKS FOR TAKING THE HEAT.</p>
      </motion.div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="border border-[#00ff00]/20 rounded-lg p-4 bg-black/40 space-y-4">
      <div className="flex items-center gap-2">
        <MessageSquare className="w-4 h-4 text-[#00ff00]/60" />
        <p className="text-[#00ff00]/60 font-mono text-xs tracking-wider">[ RATE THIS ROAST ]</p>
      </div>

      {/* Stars */}
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            disabled={submitting}
            onMouseEnter={() => setHover(n)}
            onMouseLeave={() => setHover(0)}
            onClick={() => setRating(n)}
            className="transition-transform hover:scale-110 disabled:opacity-50"
            style={{ WebkitTapHighlightColor: 'transparent' }}
          >
            <Star
              className={`w-7 h-7 ${(hover || rating) >= n ? 'text-[#00ff00] fill-[#00ff00]' : 'text-[#00ff00]/30'}`}
            />
          </button>
        ))}
        {rating > 0 && (
          <span className="ml-2 font-mono text-xs text-[#00ff00]/50">{rating}/5</span>
        )}
      </div>

      {/* Name */}
      <input
        type="text"
        value={reviewerName}
        onChange={(e) => setReviewerName(e.target.value)}
        placeholder="Name (optional)"
        disabled={submitting}
        className="w-full bg-black/60 border border-[#00ff00]/20 rounded px-3 py-2 font-mono text-xs text-white placeholder:text-[#00ff00]/30 focus:outline-none focus:border-[#00ff00]/50"
      />

      {/* Comment */}
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Was the roast fair? Too harsh? Spot on? Drop a comment..."
        rows={3}
        disabled={submitting}
        className="w-full bg-black/60 border border-[#00ff00]/20 rounded px-3 py-2 font-mono text-xs text-white placeholder:text-[#00ff00]/30 focus:outline-none focus:border-[#00ff00]/50 resize-none"
      />

      <button
        type="submit"
        disabled={rating === 0 || submitting}
        className="w-full flex items-center justify-center gap-2 py-2.5 bg-[#00ff00] text-black font-mono font-bold text-xs rounded hover:bg-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
      >
        {submitting ? (
          <>
            <div className="w-3 h-3 border-2 border-black/30 border-t-black rounded-full animate-spin" />
            SENDING...
          </>
        ) : (
          <>
            <Send className="w-3.5 h-3.5" />
            SUBMIT FEEDBACK
          </>
        )}
      </button>
    </form>
  );
}