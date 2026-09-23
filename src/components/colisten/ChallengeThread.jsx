import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Swords, CheckCircle, XCircle, Scale, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const RESOLUTION_META = {
  concede: { icon: CheckCircle, label: 'CONCEDED', color: 'text-green-400 border-green-500/40 bg-green-500/10' },
  hold_firm: { icon: XCircle, label: 'HELD FIRM', color: 'text-red-400 border-red-500/40 bg-red-500/10' },
  compromise: { icon: Scale, label: 'COMPROMISE', color: 'text-yellow-400 border-yellow-500/40 bg-yellow-500/10' }
};

export default function ChallengeThread({ comment, sessionId, currentTime, userName, replies, allComments }) {
  const [showInput, setShowInput] = useState(false);
  const [challengeText, setChallengeText] = useState('');
  const [isResolving, setIsResolving] = useState(false);

  const challengeReplies = replies.filter(r => r.reply_to === comment.id);
  const hasResolution = challengeReplies.some(r => r.commentary_type === 'reconciliation');
  const resolutionComment = challengeReplies.find(r => r.commentary_type === 'reconciliation');

  const handleSubmitChallenge = async (e) => {
    e.preventDefault();
    if (!challengeText.trim() || isResolving) return;

    setIsResolving(true);
    const text = challengeText.trim();
    setChallengeText('');

    try {
      // Post the user's challenge as a threaded reply
      await base44.entities.Comment.create({
        session_id: sessionId,
        user_name: userName,
        message: text,
        timestamp: Math.floor(currentTime || 0),
        is_reaction: false,
        reply_to: comment.id,
        is_challenge: true,
        commentary_type: 'challenge'
      });

      // Trigger AI reconciliation
      await base44.functions.invoke('generateAIResponse', {
        session_id: sessionId,
        current_timestamp: Math.floor(currentTime || 0),
        challenge: {
          original_comment_id: comment.id,
          challenge_text: text
        }
      });

      setShowInput(false);
    } catch (error) {
      console.error('Challenge failed:', error);
      setChallengeText(text);
    } finally {
      setIsResolving(false);
    }
  };

  const Res = resolutionComment?.resolution ? RESOLUTION_META[resolutionComment.resolution] : null;

  return (
    <div className="mt-2 space-y-1.5">
      {/* Challenge button / resolution badge */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setShowInput(!showInput)}
          disabled={isResolving}
          className="flex items-center gap-1 px-2 py-0.5 bg-[#00ff00]/5 hover:bg-[#00ff00]/15 border border-[#00ff00]/30 
                     text-[#00ff00]/70 hover:text-[#00ff00] font-mono text-[10px] rounded transition-all
                     disabled:opacity-50"
        >
          <Swords className="w-3 h-3" />
          {hasResolution ? 'CHALLENGE AGAIN' : 'CHALLENGE'}
        </button>
        {Res && (
          <span className={`flex items-center gap-1 px-2 py-0.5 border rounded font-mono text-[10px] ${Res.color}`}>
            <Res.icon className="w-3 h-3" />
            {Res.label}
          </span>
        )}
      </div>

      {/* Threaded replies */}
      {challengeReplies.length > 0 && (
        <div className="ml-3 border-l-2 border-[#00ff00]/20 pl-2 space-y-1.5">
          {challengeReplies.map(r => {
            const isUserChallenge = r.is_challenge;
            const isReconciliation = r.commentary_type === 'reconciliation';
            const rMeta = isReconciliation && r.resolution ? RESOLUTION_META[r.resolution] : null;
            return (
              <div key={r.id} className={`p-1.5 rounded text-xs font-mono ${
                isReconciliation ? 'bg-purple-500/5 border border-purple-500/20' : 'bg-[#00ff00]/5'
              }`}>
                <span className={`font-semibold ${isReconciliation ? 'text-purple-400' : 'text-[#00ff00]/70'}`}>
                  {isReconciliation ? '🔥 FRENZY' : `${r.user_name}:`}
                </span>
                <span className={`ml-1 ${isReconciliation ? 'text-purple-300' : 'text-[#00ff00]/80'}`}>
                  {r.message}
                </span>
                {rMeta && (
                  <span className={`ml-2 inline-flex items-center gap-1 px-1.5 py-0.5 border rounded text-[9px] ${rMeta.color}`}>
                    <rMeta.icon className="w-2.5 h-2.5" />
                    {rMeta.label}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Inline challenge input */}
      <AnimatePresence>
        {showInput && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSubmitChallenge}
            className="flex gap-1.5"
          >
            <input
              type="text"
              value={challengeText}
              onChange={(e) => setChallengeText(e.target.value)}
              placeholder="Make your case..."
              autoFocus
              className="flex-1 bg-black border border-[#00ff00]/30 rounded px-2 py-1 text-[#00ff00] 
                       font-mono text-xs focus:border-[#00ff00] focus:outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={!challengeText.trim() || isResolving}
              className="px-2 bg-[#00ff00]/20 hover:bg-[#00ff00]/30 border border-[#00ff00]/40 
                       text-[#00ff00] rounded transition-all disabled:opacity-50 flex items-center gap-1"
            >
              {isResolving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Swords className="w-3 h-3" />}
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}