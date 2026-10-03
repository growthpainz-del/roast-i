import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Flame, Heart, Zap, Music2, TrendingDown, Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import ChallengeThread from './ChallengeThread';

const reactionIcons = {
  fire: { icon: Flame, label: '🔥 Fire', color: 'text-orange-500' },
  heart: { icon: Heart, label: '❤️ Love', color: 'text-red-500' },
  mind_blown: { icon: Zap, label: '🤯 Mind Blown', color: 'text-yellow-500' },
  vibe: { icon: Music2, label: '✨ Vibe', color: 'text-purple-500' },
  mid: { icon: TrendingDown, label: '😐 Mid', color: 'text-gray-500' },
  trash: { icon: Trash2, label: '🗑️ Trash', color: 'text-red-700' }
};

export default function LiveCommentFeed({ sessionId, currentTime, aiPersonality }) {
  const [comments, setComments] = useState([]);
  const [message, setMessage] = useState('');
  const [userName, setUserName] = useState('');
  const [showReactions, setShowReactions] = useState(false);
  const [isAiResponding, setIsAiResponding] = useState(false);
  const feedRef = useRef(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const lastAiResponseTime = useRef(0);

  useEffect(() => {
    loadUserName();
    setComments([]); // clear the previous room's comments when the session changes
    loadComments();

    // Subscribe to real-time comment updates
    const unsubscribe = base44.entities.Comment.subscribe((event) => {
      if (event.data?.session_id === sessionId) {
        if (event.type === 'create') {
          setComments(prev => {
            // Skip duplicates that might arrive from optimistic + realtime
            if (prev.some(c => c.id === event.data.id)) return prev;
            return [...prev, event.data];
          });
        } else if (event.type === 'delete') {
          setComments(prev => prev.filter(c => c.id !== event.id));
        } else if (event.type === 'update') {
          setComments(prev => prev.map(c => c.id === event.data.id ? event.data : c));
        }
      }
    });

    return unsubscribe;
  }, [sessionId]);

  useEffect(() => {
    if (autoScroll && feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [comments, autoScroll]);

  const loadUserName = async () => {
    try {
      const user = await base44.auth.me();
      setUserName(user?.full_name || 'Anonymous');
    } catch {
      setUserName('Anonymous');
    }
  };

  const loadComments = async () => {
    const allComments = await base44.entities.Comment.filter(
      { session_id: sessionId },
      'created_date',
      1000
    );
    setComments(allComments);
  };

  const handleSendComment = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;

    const optimisticComment = {
      id: `temp-${Date.now()}`,
      session_id: sessionId,
      user_name: userName,
      message: message.trim(),
      timestamp: Math.floor(currentTime || 0),
      is_reaction: false,
      _optimistic: true
    };

    // Optimistic update
    setComments(prev => [...prev, optimisticComment]);
    const messageText = message.trim();
    setMessage('');

    try {
      const created = await base44.entities.Comment.create({
        session_id: sessionId,
        user_name: userName,
        message: messageText,
        timestamp: optimisticComment.timestamp,
        is_reaction: false
      });
      // Replace optimistic with real — remove the temp AND any copy the
      // realtime subscription already added, so the record shows exactly once.
      setComments(prev => {
        const cleaned = prev.filter(c => c.id !== optimisticComment.id && c.id !== created.id);
        return [...cleaned, created];
      });

      // Trigger AI response occasionally (every 3rd comment or if enough time passed)
      const timeSinceLastAi = Date.now() - lastAiResponseTime.current;
      const shouldTriggerAI = Math.random() > 0.66 || timeSinceLastAi > 30000;
      
      if (shouldTriggerAI && !isAiResponding) {
        triggerAIResponse();
      }
    } catch (error) {
      console.error('Failed to send comment:', error);
      setComments(prev => prev.filter(c => c.id !== optimisticComment.id));
      setMessage(messageText);
    }
  };

  const triggerAIResponse = async () => {
    setIsAiResponding(true);
    lastAiResponseTime.current = Date.now();

    try {
      // Get recent non-AI comments for context
      const recentComments = comments
        .filter(c => !c.is_ai_commentary && !c.is_reaction)
        .slice(-5);

      await base44.functions.invoke('generateAIResponse', {
        session_id: sessionId,
        recent_comments: recentComments,
        current_timestamp: Math.floor(currentTime || 0)
      });
    } catch (error) {
      console.error('Failed to generate AI response:', error);
    } finally {
      setTimeout(() => setIsAiResponding(false), 2000);
    }
  };

  const handleReaction = async (reactionType) => {
    const optimisticReaction = {
      id: `temp-${Date.now()}`,
      session_id: sessionId,
      user_name: userName,
      message: reactionIcons[reactionType].label,
      timestamp: Math.floor(currentTime || 0),
      is_reaction: true,
      reaction_type: reactionType,
      _optimistic: true
    };

    // Optimistic update
    setComments(prev => [...prev, optimisticReaction]);
    setShowReactions(false);

    try {
      const created = await base44.entities.Comment.create({
        session_id: sessionId,
        user_name: userName,
        message: optimisticReaction.message,
        timestamp: optimisticReaction.timestamp,
        is_reaction: true,
        reaction_type: reactionType
      });
      // Replace optimistic with real — deduped the same way
      setComments(prev => {
        const cleaned = prev.filter(c => c.id !== optimisticReaction.id && c.id !== created.id);
        return [...cleaned, created];
      });
    } catch (error) {
      console.error('Failed to send reaction:', error);
      // Remove optimistic on failure
      setComments(prev => prev.filter(c => c.id !== optimisticReaction.id));
    }
  };

  const handleScroll = () => {
    if (feedRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = feedRef.current;
      setAutoScroll(scrollHeight - scrollTop - clientHeight < 50);
    }
  };

  const formatTimestamp = (seconds) => {
    const total = Math.floor(Number(seconds) || 0);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col h-full bg-black/60 border border-[#00ff00]/30 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="p-3 border-b border-[#00ff00]/20 bg-black/40">
        <div className="flex items-center justify-between">
          <h3 className="text-[#00ff00] font-mono text-sm flex items-center gap-2">
            <span className="animate-pulse">●</span> LIVE CO-ROAST
            <span className="text-[#00ff00]/50 text-xs">({comments.length})</span>
          </h3>
          {isAiResponding && (
            <div className="flex items-center gap-1 text-purple-400 font-mono text-xs">
              <span className="animate-pulse">🤖</span>
              AI typing...
            </div>
          )}
        </div>
        <p className="text-[#00ff00]/40 font-mono text-xs mt-1">
          AI: {aiPersonality.replace('_', ' ')} mode
        </p>
      </div>

      {/* Comments feed */}
      <div
        ref={feedRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-thin scrollbar-thumb-[#00ff00]/20"
      >
        <AnimatePresence initial={false}>
          {comments.map((comment) => {
            // Gate AI commentary by playback position — only show once playhead reaches timestamp
            if (comment.is_ai_commentary && comment.timestamp !== undefined && Math.floor(currentTime || 0) < comment.timestamp) return null;
            return (
            <motion.div
              key={comment.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className={`
                p-2 rounded ${comment.is_reaction 
                  ? 'bg-[#00ff00]/5 border-l-2 border-[#00ff00]/30' 
                  : 'bg-black/40'
                }
                ${comment._optimistic ? 'opacity-60' : ''}
              `}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <span className={`font-mono text-xs font-semibold ${
                  comment.is_ai_commentary 
                    ? 'text-purple-400 flex items-center gap-1' 
                    : 'text-[#00ff00]/70'
                }`}>
                  {comment.is_ai_commentary ? '🔥 FRENZY' : comment.user_name}
                </span>
                {comment.timestamp !== undefined && (
                  <span className="text-[#00ff00]/40 font-mono text-xs">
                    {formatTimestamp(comment.timestamp)}
                  </span>
                )}
              </div>
              <p className={`text-sm font-mono leading-relaxed ${
                comment.is_ai_commentary 
                  ? 'text-purple-300' 
                  : comment.is_reaction 
                    ? 'text-[#00ff00] font-bold' 
                    : 'text-[#00ff00]/80'
              }`}>
                {comment.message}
              </p>
              {comment.is_ai_commentary && comment.commentary_type && (
                <div className="mt-1">
                  <span className="text-purple-400/60 font-mono text-xs">
                    [{comment.commentary_type.replace('_', ' ')}]
                  </span>
                </div>
              )}
              {/* Challenge thread — only on AI commentary comments */}
              {comment.is_ai_commentary && !comment._optimistic && (
                <ChallengeThread
                  comment={comment}
                  sessionId={sessionId}
                  currentTime={currentTime}
                  userName={userName}
                  replies={comments}
                  allComments={comments}
                />
              )}
            </motion.div>
          );
          })}
        </AnimatePresence>
      </div>

      {/* Input area */}
      <div className="p-3 border-t border-[#00ff00]/20 bg-black/40">
        <form onSubmit={handleSendComment} className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Chat with AI and others..."
              className="flex-1 bg-black border border-[#00ff00]/30 rounded px-3 py-2 
                       text-[#00ff00] font-mono text-sm focus:border-[#00ff00] 
                       focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={!message.trim()}
              className="px-4 bg-[#00ff00]/20 hover:bg-[#00ff00]/30 border border-[#00ff00]/40 
                       text-[#00ff00] rounded transition-all disabled:opacity-50
                       hover:shadow-[0_0_15px_rgba(0,255,0,0.3)]"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          
          <button
            type="button"
            onClick={triggerAIResponse}
            disabled={isAiResponding}
            className="w-full px-3 py-1.5 bg-purple-500/10 hover:bg-purple-500/20 
                     border border-purple-500/30 text-purple-400 font-mono text-xs 
                     rounded transition-all disabled:opacity-50
                     hover:shadow-[0_0_15px_rgba(168,85,247,0.3)]"
          >
            {isAiResponding ? '🤖 AI is typing...' : '🤖 Ask AI for feedback'}
          </button>

          {/* Quick reactions */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowReactions(!showReactions)}
              className="text-[#00ff00]/50 hover:text-[#00ff00] font-mono text-xs transition-colors"
            >
              {showReactions ? '[ HIDE REACTIONS ]' : '[ QUICK REACTIONS ]'}
            </button>
            
            <AnimatePresence>
              {showReactions && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="absolute bottom-full left-0 mb-2 flex gap-2 bg-black border border-[#00ff00]/30 
                           rounded-lg p-2 shadow-lg"
                >
                  {Object.entries(reactionIcons).map(([key, { icon: Icon, label, color }]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleReaction(key)}
                      className={`p-2 hover:bg-[#00ff00]/10 rounded transition-colors ${color}`}
                      title={label}
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </form>
      </div>
    </div>
  );
}