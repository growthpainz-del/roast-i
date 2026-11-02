import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, RefreshCw, Radio } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import CreateSessionModal from '../components/colisten/CreateSessionModal';
import SessionCard from '../components/colisten/SessionCard';
import CoListenRoom from '../components/colisten/CoListenRoom';
import RoastPanQueue from '../components/colisten/RoastPanQueue';

// Last known room list, kept for the tab's lifetime. Re-entering Co-Listen paints the
// queue from this immediately instead of showing an empty list while the fetch runs.
const ROOMS_CACHE_KEY = 'colisten_rooms_v1';

const readRoomsCache = () => {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(ROOMS_CACHE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function CoListen() {
  // Session creation is a host/artist action — anonymous fans only listen along,
  // Rooms for live-show tracks open from the roast pan (OPEN ROOM). The host's
  // own-track room (ex-CREATE SESSION) is a secondary, admin-only side door.
  const { isAuthenticated, user: authUser } = useAuth();
  // The roast-pan queue is the show host's tool — admins only, not every signed-in artist.
  const isAdmin = authUser?.role === 'admin';
  const [sessions, setSessions] = useState(readRoomsCache);
  const [isLoading, setIsLoading] = useState(() => readRoomsCache().length === 0);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeSession, setActiveSession] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pullStart, setPullStart] = useState(0);
  const [pullDistance, setPullDistance] = useState(0);
  // ?session=<id> deep link — fans arrive here from JOIN THE ROOM on LiveSubmit's
  // status check and land straight in their room instead of hunting the list.
  const [searchParams, setSearchParams] = useSearchParams();
  const deepLinkId = searchParams.get('session');

  useEffect(() => {
    if (!deepLinkId) return;
    let cancelled = false;
    base44.entities.Session.get(deepLinkId)
      .then((s) => { if (!cancelled && s) setActiveSession(s); })
      .catch(() => { if (!cancelled) setSearchParams({}, { replace: true }); });
    return () => { cancelled = true; };
  }, [deepLinkId]);

  useEffect(() => {
    loadSessions();

    const applyEvent = (event) => {
      if (event.type === 'delete' || !event.data) {
        setSessions(prev => prev.filter(s => s.id !== event.id));
        return;
      }
      const session = event.data;
      // A room closed or deactivated drops out — keeps the list honest.
      if (session.is_active === false) {
        setSessions(prev => prev.filter(s => s.id !== session.id));
        return;
      }
      // Upsert, newest first: a room opened while this page sat open, or before the
      // first fetch resolved, lands in the list without a manual REFRESH.
      setSessions(prev => [session, ...prev.filter(s => s.id !== session.id)]
        .sort((a, b) => new Date(b.created_date || 0) - new Date(a.created_date || 0)));
    };

    const unsubscribe = base44.entities.Session.subscribe(applyEvent);

    // Realtime sockets drop when a phone backgrounds the tab, so a fan coming back
    // (or entering fresh) can be looking at a stale list. Re-sync quietly on return.
    const resync = () => {
      if (document.visibilityState === 'visible') loadSessions(true);
    };
    document.addEventListener('visibilitychange', resync);
    window.addEventListener('focus', resync);

    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', resync);
      window.removeEventListener('focus', resync);
    };
  }, []);

  // silent = keep the current list on screen while re-fetching (no loading flash)
  const loadSessions = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const page = await base44.entities.Session.filter(
        { is_active: true },
        { sort: '-created_date', limit: 100 }
      );
      // Newer SDK returns a page; older builds return the bare array.
      const allSessions = Array.isArray(page) ? page : (page?.items || []);
      setSessions(allSessions);
      try {
        sessionStorage.setItem(ROOMS_CACHE_KEY, JSON.stringify(allSessions));
      } catch {
        // Cache is a convenience only — a full quota must never block the list.
      }
    } catch (error) {
      console.error('Failed to load sessions:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinSession = (session) => {
    setActiveSession(session);
  };

  const handleLeaveSession = () => {
    setActiveSession(null);
    if (deepLinkId) setSearchParams({}, { replace: true });
  };

  const handleExportSession = async (session) => {
    const comments = await base44.entities.Comment.filter(
      { session_id: session.id },
      'created_date',
      1000
    );
    
    const exportData = {
      session,
      comments,
      exported_at: new Date().toISOString()
    };

    const jsonStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `session_${session.track_name}_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    URL.revokeObjectURL(url);
    a.remove();
  };

  const handleSessionCreated = (session) => {
    setActiveSession(session);
  };

  const handlePullStart = (e) => {
    if (window.scrollY === 0) {
      setPullStart(e.touches[0].clientY);
    }
  };

  const handlePullMove = (e) => {
    if (pullStart > 0 && window.scrollY === 0) {
      const distance = e.touches[0].clientY - pullStart;
      if (distance > 0) {
        setPullDistance(Math.min(distance, 100));
      }
    }
  };

  const handlePullEnd = async () => {
    if (pullDistance > 60) {
      setIsRefreshing(true);
      await loadSessions();
      setIsRefreshing(false);
    }
    setPullStart(0);
    setPullDistance(0);
  };

  // If in a session, show the room
  if (activeSession) {
    return <CoListenRoom session={activeSession} onLeave={handleLeaveSession} />;
  }

  // Otherwise show session list
  return (
    <div 
      className="min-h-screen bg-[#0a0a0a] text-white"
      onTouchStart={handlePullStart}
      onTouchMove={handlePullMove}
      onTouchEnd={handlePullEnd}
    >
      {/* Pull to refresh indicator */}
      {pullDistance > 0 && (
        <div 
          className="fixed top-14 left-0 right-0 flex justify-center z-40 transition-opacity"
          style={{ opacity: pullDistance / 60 }}
        >
          <div className="bg-[#00ff00]/20 border border-[#00ff00]/40 rounded-full p-2">
            <RefreshCw className={`w-5 h-5 text-[#00ff00] ${isRefreshing ? 'animate-spin' : ''}`} />
          </div>
        </div>
      )}

      {/* Background */}
      <div 
        className="fixed inset-0 opacity-5 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(rgba(0, 255, 0, 0.1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0, 255, 0, 0.1) 1px, transparent 1px)
          `,
          backgroundSize: '50px 50px',
        }}
      />

      <div className="relative z-10 container mx-auto px-4 py-8">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-12"
        >
          <div className="flex items-center justify-center mb-4">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            >
              <Radio className="w-16 h-16 text-[#00ff00]" />
            </motion.div>
          </div>

          <h1 className="text-4xl md:text-6xl font-mono font-bold text-center mb-3">
            <span className="text-[#00ff00]">CO-LISTEN</span>{' '}
            <span className="text-white">SESSIONS</span>
          </h1>
          
          <p className="text-[#00ff00]/60 font-mono text-sm text-center max-w-2xl mx-auto">
            Share your AI music creations and get real-time feedback from the community
          </p>

          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="h-px bg-gradient-to-r from-transparent via-[#00ff00]/50 to-transparent max-w-md mx-auto mt-6"
          />
        </motion.header>

        {/* Actions */}
        <div className="flex flex-wrap gap-4 justify-center mb-8">
          <button
            onClick={() => loadSessions()}
            disabled={isLoading}
            className="px-6 py-3 bg-transparent border-2 border-[#00ff00]/30 hover:border-[#00ff00]/50 
                     text-[#00ff00]/70 hover:text-[#00ff00] font-mono rounded transition-all 
                     flex items-center gap-2 disabled:opacity-50 min-h-[44px] select-none"
            style={{ WebkitTapHighlightColor: 'transparent', userSelect: 'none' }}
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            REFRESH
          </button>
        </div>

        {/* Host bridge: live submissions → one-click rooms */}
        {isAdmin && <RoastPanQueue onOpenSession={handleJoinSession} />}

        {/* Secondary: the host's own track (not from the roast pan) — admin only */}
        {isAdmin && (
          <div className="max-w-4xl mx-auto -mt-6 mb-10 flex justify-end">
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-[#00ff00]/25 hover:border-[#00ff00]/50
                       text-[#00ff00]/60 hover:text-[#00ff00] font-mono text-xs rounded transition-colors min-h-[36px]"
            >
              <Plus className="w-3.5 h-3.5" />
              ROOM FOR MY OWN TRACK
            </button>
          </div>
        )}

        {/* Sessions grid */}
        <div className="max-w-4xl mx-auto">
          <AnimatePresence mode="wait">
            {isLoading && sessions.length === 0 ? (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-center py-12"
              >
                <div className="inline-block animate-spin text-[#00ff00] text-4xl mb-4">⚙</div>
                <p className="text-[#00ff00]/50 font-mono">LOADING SESSIONS...</p>
              </motion.div>
            ) : sessions.length === 0 ? (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-center py-12"
              >
                <p className="text-[#00ff00]/50 font-mono mb-4">
                  NO ACTIVE SESSIONS FOUND
                </p>
                <p className="text-[#00ff00]/30 font-mono text-sm">
                  Rooms open when Frenzy pulls a track on the live.{' '}
                  <Link to="/LiveSubmit" className="underline hover:text-[#00ff00]">
                    Submit yours
                  </Link>{' '}
                  and check your status for the room link.
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="sessions"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="grid gap-4"
              >
                {sessions.map((session, index) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    onJoin={handleJoinSession}
                    onExport={handleExportSession}
                    index={index}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Create session modal */}
      <CreateSessionModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSessionCreated={handleSessionCreated}
      />
    </div>
  );
}