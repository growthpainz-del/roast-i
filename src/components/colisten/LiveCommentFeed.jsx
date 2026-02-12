import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Flame, Heart, Zap, Music2, TrendingDown, Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const reactionIcons = {
  fire: { icon: Flame, label: '🔥 Fire', color: 'text-orange-500' },
  heart: { icon: Heart, label: '❤️ Love', color: 'text-red-500' },
  mind_blown: { icon: Zap, label: '🤯 Mind Blown', color: 'text-yellow-500' },
  vibe: { icon: Music2, label: '✨ Vibe', color: 'text-purple-500' },
  mid: { icon: TrendingDown, label: '😐 Mid', color: 'text-gray-500' },
  trash: { icon: Trash2, label: '🗑️ Trash', color: 'text-red-700' }
};

export default function LiveCommentFeed({ sessionId, currentTime }) {
  const [comments, setComments] = useState([]);
  const [message, setMessage] = useState('');
  const [userName, setUserName] = useState('');
  const [showReactions, setShowReactions] = useState(false);
  const feedRef = useRef(null);
  const [autoScroll, setAutoScroll] = useState(true);

  useEffect(() => {
    loadUserName();
    loadComments();

    // Subscribe to real-time comment updates
    const unsubscribe = base44.entities.Comment.subscribe((event) => {
      if (event.data?.session_id === sessionId) {
        if (event.type === 'create') {
          setComments(prev => [...prev, event.data]);
        } else if (event.type === 'delete') {
          setComments(prev => prev.filter(c => c.id !== event.id));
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
    setMessage('');

    try {
      const created = await base44.entities.Comment.create({
        session_id: sessionId,
        user_name: userName,
        message: optimisticComment.message,
        timestamp: optimisticComment.timestamp,
        is_reaction: false
      });
      // Replace optimistic with real
      setComments(prev => prev.map(c => c.id === optimisticComment.id ? created : c));
    } catch (error) {
      console.error('Failed to send comment:', error);
      // Remove optimistic on failure
      setComments(prev => prev.filter(c => c.id !== optimisticComment.id));
      setMessage(optimisticComment.message);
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
      // Replace optimistic with real
      setComments(prev => prev.map(c => c.id === optimisticReaction.id ? created : c));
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
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col h-full bg-black/60 border border-[#00ff00]/30 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="p-3 border-b border-[#00ff00]/20 bg-black/40">
        <h3 className="text-[#00ff00] font-mono text-sm flex items-center gap-2">
          <span className="animate-pulse">●</span> LIVE FEED
          <span className="text-[#00ff00]/50 text-xs">({comments.length})</span>
        </h3>
      </div>

      {/* Comments feed */}
      <div
        ref={feedRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-thin scrollbar-thumb-[#00ff00]/20"
      >
        <AnimatePresence initial={false}>
          {comments.map((comment) => (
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
                  comment.is_ai_commentary ? 'text-purple-400 flex items-center gap-1' : 'text-[#00ff00]/70'
                }`}>
                  {comment.is_ai_commentary && '🤖'} {comment.user_name}
                </span>
                {comment.timestamp !== undefined && (
                  <span className="text-[#00ff00]/40 font-mono text-xs">
                    {formatTimestamp(comment.timestamp)}
                  </span>
                )}
              </div>
              <p className={`text-sm font-mono ${
                comment.is_reaction ? 'text-[#00ff00] font-bold' : 'text-[#00ff00]/80'
              }`}>
                {comment.message}
              </p>
            </motion.div>
          ))}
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
              placeholder="Drop a comment..."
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