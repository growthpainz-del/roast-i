import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Library, Download, Calendar, User, Music, Radio, FileText } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { format } from 'date-fns';

export default function SessionLibrary() {
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    loadSessions();
  }, []);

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

  const handleDeleteAccount = async () => {
    if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      try {
        await base44.auth.deleteAccount();
        window.location.href = '/';
      } catch (error) {
        console.error('Failed to delete account:', error);
        alert('Failed to delete account. Please try again.');
      }
    }
  };

  const loadSessions = async () => {
    try {
      const data = await base44.entities.SessionLibrary.list('-session_date', 100);
      setSessions(data);
    } catch (error) {
      console.error('Failed to load sessions:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = (session) => {
    const jsonStr = JSON.stringify(session.report_data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${session.session_type}_${session.track_name}_${session.session_date}.json`;
    document.body.appendChild(a);
    a.click();
    URL.revokeObjectURL(url);
    a.remove();
  };

  const filteredSessions = filter === 'all' 
    ? sessions 
    : sessions.filter(s => s.session_type === filter);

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
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center gap-3 mb-2">
            <Library className="w-8 h-8 text-[#00ff00]" />
            <h1 className="text-4xl font-mono font-bold text-[#00ff00]">
              SESSION LIBRARY
            </h1>
          </div>
          <p className="text-[#00ff00]/60 font-mono text-sm">
            Your complete history of roasts and co-listen sessions
          </p>
        </motion.div>

        {/* Filter buttons */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="flex gap-3 mb-6"
        >
          {[
            { value: 'all', label: 'ALL SESSIONS' },
            { value: 'analysis', label: 'ANALYSIS' },
            { value: 'colisten', label: 'CO-LISTEN' }
          ].map(option => (
            <button
              key={option.value}
              onClick={() => setFilter(option.value)}
              className={`px-4 py-2 font-mono text-xs rounded transition-all ${
                filter === option.value
                  ? 'bg-[#00ff00]/20 border-2 border-[#00ff00] text-[#00ff00] shadow-[0_0_15px_rgba(0,255,0,0.3)]'
                  : 'bg-black/40 border border-[#00ff00]/30 text-[#00ff00]/70 hover:border-[#00ff00]/50'
              }`}
            >
              {option.label}
            </button>
          ))}
        </motion.div>

        {/* Sessions grid */}
        {isLoading ? (
          <div className="text-center text-[#00ff00]/50 font-mono py-12">
            LOADING SESSIONS...
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="text-center text-[#00ff00]/50 font-mono py-12">
            NO SESSIONS FOUND
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSessions.map((session, index) => (
              <motion.div
                key={session.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-black/60 border border-[#00ff00]/30 rounded-lg p-4 
                         hover:border-[#00ff00]/50 transition-all hover:shadow-[0_0_20px_rgba(0,255,0,0.2)]"
              >
                {/* Session type badge */}
                <div className="flex items-center justify-between mb-3">
                  <div className={`flex items-center gap-2 px-3 py-1 rounded text-xs font-mono ${
                    session.session_type === 'analysis'
                      ? 'bg-purple-500/20 text-purple-400'
                      : 'bg-blue-500/20 text-blue-400'
                  }`}>
                    {session.session_type === 'analysis' ? (
                      <FileText className="w-3 h-3" />
                    ) : (
                      <Radio className="w-3 h-3" />
                    )}
                    {session.session_type.toUpperCase()}
                  </div>
                  <button
                    onClick={() => handleDownload(session)}
                    className="p-2 bg-[#00ff00]/10 hover:bg-[#00ff00]/20 border border-[#00ff00]/30 
                             rounded transition-all hover:shadow-[0_0_10px_rgba(0,255,0,0.3)]"
                    title="Download report"
                  >
                    <Download className="w-4 h-4 text-[#00ff00]" />
                  </button>
                </div>

                {/* Track name */}
                <h3 className="text-[#00ff00] font-mono font-semibold mb-3 truncate">
                  <Music className="w-4 h-4 inline mr-2" />
                  {session.track_name}
                </h3>

                {/* Metadata */}
                <div className="space-y-2 text-sm font-mono">
                  <div className="flex items-center gap-2 text-[#00ff00]/60">
                    <User className="w-3 h-3" />
                    <span className="truncate">{session.user_name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#00ff00]/60">
                    <Calendar className="w-3 h-3" />
                    <span>
                      {format(new Date(session.session_date), 'MMM d, yyyy HH:mm')}
                    </span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}