import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, RefreshCw, Radio, Download } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import CreateSessionModal from '../components/colisten/CreateSessionModal';
import SessionCard from '../components/colisten/SessionCard';
import CoListenRoom from '../components/colisten/CoListenRoom';
import ExportButton from '../components/export/ExportButton';

export default function CoListen() {
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeSession, setActiveSession] = useState(null);

  useEffect(() => {
    loadSessions();

    // Subscribe to session updates
    const unsubscribe = base44.entities.Session.subscribe((event) => {
      if (event.type === 'create') {
        setSessions(prev => [event.data, ...prev]);
      } else if (event.type === 'update') {
        setSessions(prev => prev.map(s => s.id === event.id ? event.data : s));
      } else if (event.type === 'delete') {
        setSessions(prev => prev.filter(s => s.id !== event.id));
      }
    });

    return unsubscribe;
  }, []);

  const loadSessions = async () => {
    setIsLoading(true);
    try {
      const allSessions = await base44.entities.Session.filter(
        { is_active: true },
        '-created_date',
        50
      );
      setSessions(allSessions);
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

  // If in a session, show the room
  if (activeSession) {
    return <CoListenRoom session={activeSession} onLeave={handleLeaveSession} />;
  }

  // Otherwise show session list
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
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
            onClick={() => setShowCreateModal(true)}
            className="px-6 py-3 bg-[#00ff00]/20 hover:bg-[#00ff00]/30 border-2 border-[#00ff00]/40 
                     text-[#00ff00] font-mono rounded transition-all flex items-center gap-2
                     hover:shadow-[0_0_25px_rgba(0,255,0,0.4)]"
          >
            <Plus className="w-5 h-5" />
            CREATE SESSION
          </button>

          <button
            onClick={loadSessions}
            disabled={isLoading}
            className="px-6 py-3 bg-transparent border-2 border-[#00ff00]/30 hover:border-[#00ff00]/50 
                     text-[#00ff00]/70 hover:text-[#00ff00] font-mono rounded transition-all 
                     flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            REFRESH
          </button>
        </div>

        {/* Sessions grid */}
        <div className="max-w-4xl mx-auto">
          <AnimatePresence mode="wait">
            {isLoading ? (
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
                  Be the first to start one!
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