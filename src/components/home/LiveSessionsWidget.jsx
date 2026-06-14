import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Radio, Users, ChevronRight, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';

export default function LiveSessionsWidget() {
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    loadSessions();

    const unsubscribe = base44.entities.Session.subscribe((event) => {
      if (event.type === 'create') setSessions(prev => [event.data, ...prev]);
      else if (event.type === 'update') setSessions(prev => prev.map(s => s.id === event.id ? event.data : s));
      else if (event.type === 'delete') setSessions(prev => prev.filter(s => s.id !== event.id));
    });

    return unsubscribe;
  }, []);

  const loadSessions = async () => {
    setIsLoading(true);
    try {
      const active = await base44.entities.Session.filter({ is_active: true }, '-created_date', 10);
      setSessions(active);
    } catch (_) {}
    setIsLoading(false);
  };

  const totalListeners = sessions.reduce((acc, s) => acc + (s.listener_count || 0), 0);

  return (
    <div className="border border-[#00ff00]/20 rounded-lg overflow-hidden bg-black/40">
      {/* Header — always visible */}
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#00ff00]/5 transition-colors"
        style={{ WebkitTapHighlightColor: 'transparent' }}
      >
        <div className="flex items-center gap-2">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
          >
            <Radio className="w-4 h-4 text-[#00ff00]" />
          </motion.div>
          <span className="font-mono text-xs text-[#00ff00]">LIVE LISTEN SESSIONS</span>
          {sessions.length > 0 && (
            <span className="flex items-center gap-1 font-mono text-[10px] text-[#00ff00]/60">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00ff00] animate-pulse inline-block" />
              {sessions.length} active · {totalListeners} listening
            </span>
          )}
        </div>
        <ChevronRight className={`w-4 h-4 text-[#00ff00]/50 transition-transform ${expanded ? 'rotate-90' : ''}`} />
      </button>

      {/* Expandable content */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-2 border-t border-[#00ff00]/10 pt-3">
              {isLoading ? (
                <p className="font-mono text-xs text-[#00ff00]/40 text-center py-2">SCANNING...</p>
              ) : sessions.length === 0 ? (
                <p className="font-mono text-xs text-[#00ff00]/40 text-center py-2">No active sessions — be the first</p>
              ) : (
                sessions.slice(0, 5).map(session => (
                  <Link
                    key={session.id}
                    to={createPageUrl('CoListen')}
                    className="flex items-center justify-between px-3 py-2 rounded 
                               bg-[#00ff00]/5 border border-[#00ff00]/20 hover:bg-[#00ff00]/10 
                               transition-colors group"
                    style={{ WebkitTapHighlightColor: 'transparent' }}
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-[#00ff00] truncate">{session.track_name}</p>
                      <p className="font-mono text-[10px] text-[#00ff00]/40">{session.artist_name || 'Unknown Artist'}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                      <span className="flex items-center gap-1 font-mono text-[10px] text-[#00ff00]/60">
                        <Users className="w-3 h-3" /> {session.listener_count || 0}
                      </span>
                      <ChevronRight className="w-3 h-3 text-[#00ff00]/30 group-hover:text-[#00ff00] transition-colors" />
                    </div>
                  </Link>
                ))
              )}

              {/* Actions */}
              <div className="flex gap-2 pt-1">
                <Link
                  to={createPageUrl('CoListen')}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 
                             bg-[#00ff00]/10 border border-[#00ff00]/30 text-[#00ff00] 
                             font-mono text-xs rounded hover:bg-[#00ff00]/20 transition-all"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  <Radio className="w-3 h-3" /> JOIN / BROWSE
                </Link>
                <Link
                  to={createPageUrl('CoListen')}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 
                             bg-transparent border border-[#00ff00]/20 text-[#00ff00]/60 
                             font-mono text-xs rounded hover:bg-[#00ff00]/10 hover:text-[#00ff00] transition-all"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  <Plus className="w-3 h-3" /> NEW SESSION
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}