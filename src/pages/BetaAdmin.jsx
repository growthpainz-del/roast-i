import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { motion } from 'framer-motion';
import { UserPlus, Mail, Shield, RefreshCw } from 'lucide-react';

export default function BetaAdmin() {
  const [user, setUser] = useState(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteStatus, setInviteStatus] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
    loadSessions();
  }, []);

  const loadSessions = async () => {
    setLoadingSessions(true);
    const data = await base44.entities.BetaSession.list('-created_date', 50);
    setSessions(data);
    setLoadingSessions(false);
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviteStatus('sending');
    try {
      await base44.users.inviteUser(inviteEmail.trim(), 'user');
      setInviteStatus('sent');
      setInviteEmail('');
      setTimeout(() => setInviteStatus(null), 3000);
    } catch (err) {
      setInviteStatus('error');
      setTimeout(() => setInviteStatus(null), 3000);
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-center">
          <Shield className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <p className="text-red-400 font-mono text-sm">ADMIN ACCESS REQUIRED</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white px-4 py-8">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-[#00ff00] font-mono font-bold text-2xl tracking-widest">[ BETA ADMIN ]</h1>
          <p className="text-white/40 font-mono text-xs mt-1">Invite testers & view session reports</p>
        </div>

        {/* Invite tester */}
        <div className="bg-black/60 border border-[#00ff00]/20 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <UserPlus className="w-4 h-4 text-[#00ff00]" />
            <p className="text-[#00ff00] font-mono text-sm font-bold tracking-wider">INVITE BETA TESTER</p>
          </div>
          <form onSubmit={handleInvite} className="flex gap-3">
            <input
              type="email"
              value={inviteEmail}
              onChange={e => setInviteEmail(e.target.value)}
              placeholder="beta@tester.com"
              className="flex-1 bg-black/60 border border-white/10 rounded-lg px-3 py-2 text-white font-mono text-sm placeholder:text-white/20 outline-none focus:border-[#00ff00]/40 transition-colors"
            />
            <button
              type="submit"
              disabled={inviteStatus === 'sending'}
              className="px-4 py-2 bg-[#00ff00]/10 border border-[#00ff00]/30 text-[#00ff00] font-mono text-sm rounded-lg hover:bg-[#00ff00]/20 disabled:opacity-40 transition-all"
            >
              {inviteStatus === 'sending' ? '...' : inviteStatus === 'sent' ? '✓ SENT' : inviteStatus === 'error' ? '✗ ERROR' : 'INVITE'}
            </button>
          </form>
        </div>

        {/* Beta sessions */}
        <div className="bg-black/60 border border-[#00ff00]/20 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#00ff00]" />
              <p className="text-[#00ff00] font-mono text-sm font-bold tracking-wider">BETA SESSIONS ({sessions.length})</p>
            </div>
            <button onClick={loadSessions} className="text-white/30 hover:text-white/70 transition-colors">
              <RefreshCw className={`w-4 h-4 ${loadingSessions ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {loadingSessions ? (
            <p className="text-white/30 font-mono text-xs">Loading...</p>
          ) : sessions.length === 0 ? (
            <p className="text-white/30 font-mono text-xs">No sessions yet.</p>
          ) : (
            <div className="space-y-3">
              {sessions.map(s => (
                <motion.div
                  key={s.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="bg-black/40 border border-white/5 rounded-lg p-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-white font-mono text-sm truncate">{s.track_name}</p>
                      <p className="text-white/40 font-mono text-xs mt-0.5">{s.tester_name || 'Anonymous'} · {s.tester_email || '—'}</p>
                      {s.feedback_rating && (
                        <p className="text-yellow-400 text-xs mt-1">{'⭐'.repeat(s.feedback_rating)}</p>
                      )}
                      {s.feedback_notes && (
                        <p className="text-white/60 font-mono text-xs mt-1 italic">"{s.feedback_notes}"</p>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <span className={`font-mono text-xs px-2 py-1 rounded ${s.report_sent ? 'bg-[#00ff00]/10 text-[#00ff00]/70' : 'bg-white/5 text-white/30'}`}>
                        {s.report_sent ? '✓ REPORTED' : 'PENDING'}
                      </span>
                      <p className="text-white/20 font-mono text-xs mt-1.5">
                        {new Date(s.created_date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}