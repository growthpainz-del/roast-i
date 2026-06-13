import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, Flame, Heart, Zap, TrendingUp, Activity } from 'lucide-react';

const commentaryIcons = {
  analysis: Activity,
  roast: Flame,
  praise: Heart,
  technical: Zap,
  vibe_check: TrendingUp
};

const commentaryColors = {
  analysis: 'text-cyan-500',
  roast: 'text-orange-500',
  praise: 'text-green-500',
  technical: 'text-purple-500',
  vibe_check: 'text-yellow-500'
};

// v2 flag type display
function FlagBadge({ comment }) {
  if (!comment.flag_type && comment.against_declared_intent === undefined) return null;
  
  if (comment.flag_type === 'production_issue' || comment.against_declared_intent === true) {
    return <span className="text-[10px] font-mono ml-1" title="Production issue — fix required">🔴</span>;
  }
  if (comment.flag_type === 'delta_mismatch') {
    return <span className="text-[10px] font-mono ml-1" title="Delta mismatch — detection divergence, not a failure">🟡</span>;
  }
  if (comment.flag_type === 'intentional') {
    return <span className="text-[10px] font-mono ml-1" title="Intentional — performing as declared">🟢</span>;
  }
  if (comment.flag_type === 'praise') {
    return <span className="text-[10px] font-mono ml-1" title="Working as intended">⭐</span>;
  }
  return null;
}

export default function LiveCommentaryDisplay({ commentary, currentTime, onSeek }) {
  const [displayedComments, setDisplayedComments] = useState([]);
  const [activeComment, setActiveComment] = useState(null);
  const lastTimeRef = useRef(0);
  const feedRef = useRef(null);

  useEffect(() => {
    if (!commentary || commentary.length === 0) return;

    // Filter comments that should be shown (timestamp <= currentTime)
    const shouldShow = commentary.filter(c => c.timestamp <= currentTime);
    
    // Check if time moved backward (seek backward)
    const movedBackward = currentTime < lastTimeRef.current;
    lastTimeRef.current = currentTime;

    // If moved backward, reset displayed comments
    if (movedBackward) {
      setDisplayedComments(shouldShow);
      setActiveComment(null);
      return;
    }

    // Find newly triggered comment (just passed its timestamp)
    const newComment = commentary.find(c => 
      c.timestamp <= currentTime && 
      c.timestamp > currentTime - 1 &&
      !displayedComments.find(dc => dc.timestamp === c.timestamp)
    );

    if (newComment) {
      setDisplayedComments(prev => [...prev, newComment]);
      setActiveComment(newComment);
      
      setTimeout(() => {
        setActiveComment(prev => prev?.timestamp === newComment.timestamp ? null : prev);
      }, 5000);
    }
  }, [currentTime, commentary, displayedComments]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [displayedComments]);

  return (
    <div className="space-y-4">
      {/* Active comment banner */}
      <AnimatePresence>
        {activeComment && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="bg-gradient-to-r from-black via-[#00ff00]/10 to-black border-2 border-[#00ff00]/50 
                     rounded-lg p-4 shadow-[0_0_30px_rgba(0,255,0,0.3)]"
          >
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 mt-1">
                <Bot className="w-5 h-5 text-[#00ff00] animate-pulse" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[#00ff00] font-mono text-xs font-bold">AI ANALYST</span>
                  <span className={`text-xs font-mono ${commentaryColors[activeComment.type]}`}>
                    [{activeComment.type.toUpperCase().replace('_', ' ')}]
                  </span>
                </div>
                <p className="text-[#00ff00] font-mono text-sm leading-relaxed">
                  {activeComment.message}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Commentary feed */}
      <div className="bg-black/60 border border-[#00ff00]/30 rounded-lg overflow-hidden">
        <div className="p-3 border-b border-[#00ff00]/20 bg-black/40">
          <h3 className="text-[#00ff00] font-mono text-sm flex items-center gap-2">
            <Bot className="w-4 h-4" />
            AI LIVE COMMENTARY
            <span className="text-[#00ff00]/50 text-xs">
              ({displayedComments.length}/{commentary?.length || 0})
            </span>
          </h3>
        </div>

        <div
          ref={feedRef}
          className="h-64 overflow-y-auto p-3 space-y-2 scrollbar-thin scrollbar-thumb-[#00ff00]/20"
        >
          <AnimatePresence initial={false}>
            {displayedComments.map((comment, index) => {
              const Icon = commentaryIcons[comment.type] || Activity;
              const color = commentaryColors[comment.type];
              
              return (
                <motion.div
                  key={`${comment.timestamp}-${index}`}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3 }}
                  className="bg-black/40 border-l-2 border-[#00ff00]/40 rounded-r p-3"
                >
                  <div className="flex items-start gap-2">
                    <Icon className={`w-4 h-4 mt-0.5 flex-shrink-0 ${color}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <button
                          onClick={() => onSeek?.(comment.timestamp)}
                          className="text-[#00ff00]/50 hover:text-[#00ff00] font-mono text-xs 
                                   transition-colors cursor-pointer underline decoration-dotted 
                                   hover:decoration-solid select-none"
                          style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
                          title="Jump to this moment"
                        >
                          {Math.floor(comment.timestamp / 60)}:{(comment.timestamp % 60).toString().padStart(2, '0')}
                        </button>
                        <span className={`text-xs font-mono ${color}`}>
                          {comment.type.replace('_', ' ')}
                        </span>
                        <FlagBadge comment={comment} />
                      </div>
                      <p className="text-[#00ff00]/80 text-sm font-mono leading-relaxed">
                        {comment.message}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {displayedComments.length === 0 && (
            <div className="flex items-center justify-center h-full text-[#00ff00]/30 font-mono text-sm">
              AI analysis ready. Press play to begin...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}