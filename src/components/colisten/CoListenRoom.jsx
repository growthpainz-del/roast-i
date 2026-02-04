import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Users, ArrowLeft, Download } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import AudioPlayer from '../audio/AudioPlayer';
import LiveCommentFeed from './LiveCommentFeed';
import CRTEffect from '../crt/CRTEffect';

export default function CoListenRoom({ session, onLeave }) {
  const [currentTime, setCurrentTime] = useState(0);
  const [listenerCount, setListenerCount] = useState(session.listener_count || 0);
  const intervalRef = useRef(null);

  useEffect(() => {
    // Increment listener count on join
    updateListenerCount(1);

    // Update current time periodically
    intervalRef.current = setInterval(() => {
      setCurrentTime(prev => prev + 1);
    }, 1000);

    // Decrement listener count on leave
    return () => {
      updateListenerCount(-1);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  const updateListenerCount = async (delta) => {
    try {
      const updatedSession = await base44.entities.Session.update(session.id, {
        listener_count: Math.max(0, (session.listener_count || 0) + delta)
      });
      setListenerCount(updatedSession.listener_count);
    } catch (error) {
      console.error('Failed to update listener count:', error);
    }
  };

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = session.track_url;
    a.download = `${session.track_name}.mp3`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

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

      <div className="relative z-10 container mx-auto px-4 py-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between mb-6"
        >
          <button
            onClick={onLeave}
            className="flex items-center gap-2 text-[#00ff00]/70 hover:text-[#00ff00] 
                     font-mono text-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            [ LEAVE SESSION ]
          </button>

          <div className="flex items-center gap-2 text-[#00ff00] font-mono text-sm">
            <Users className="w-4 h-4" />
            <span>{listenerCount} listening</span>
          </div>
        </motion.div>

        {/* Main content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Track info & player */}
          <div className="lg:col-span-2 space-y-6">
            <CRTEffect className="rounded-lg overflow-hidden">
              <div className="bg-black border-2 border-[#00ff00]/40 rounded-lg p-6">
                {/* Track info */}
                <div className="mb-6">
                  <motion.h1
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-3xl md:text-4xl font-mono font-bold text-[#00ff00] mb-2"
                  >
                    {session.track_name}
                  </motion.h1>
                  <p className="text-[#00ff00]/60 font-mono">
                    by {session.artist_name || 'Unknown Artist'}
                  </p>
                </div>

                {/* Visualizer placeholder */}
                <div className="mb-6 h-32 bg-black/60 rounded-lg flex items-center justify-center overflow-hidden">
                  <div className="flex items-end gap-1 h-24">
                    {[...Array(40)].map((_, i) => (
                      <motion.div
                        key={i}
                        className="w-1.5 bg-[#00ff00]/60 rounded-full"
                        animate={{
                          height: [8, 60, 20, 80, 8],
                        }}
                        transition={{
                          duration: 1.5,
                          repeat: Infinity,
                          delay: i * 0.03,
                          ease: "easeInOut",
                        }}
                        style={{
                          boxShadow: '0 0 8px rgba(0, 255, 0, 0.6)',
                        }}
                      />
                    ))}
                  </div>
                </div>

                {/* Audio player - modified to sync time */}
                <AudioPlayer 
                  fileUrl={session.track_url} 
                  fileName={session.track_name}
                  onTimeUpdate={setCurrentTime}
                />

                {/* Download button */}
                <button
                  onClick={handleDownload}
                  className="mt-4 w-full px-4 py-2 bg-[#00ff00]/10 hover:bg-[#00ff00]/20 
                           border border-[#00ff00]/30 text-[#00ff00] font-mono text-sm rounded 
                           transition-all flex items-center justify-center gap-2
                           hover:shadow-[0_0_15px_rgba(0,255,0,0.3)]"
                >
                  <Download className="w-4 h-4" />
                  DOWNLOAD TRACK
                </button>
              </div>
            </CRTEffect>

            {/* Session info */}
            <div className="bg-black/60 border border-[#00ff00]/30 rounded-lg p-4">
              <div className="flex items-center gap-2 text-[#00ff00]/70 font-mono text-xs mb-2">
                <span className="animate-pulse">●</span> SESSION INFO
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm font-mono">
                <div>
                  <span className="text-[#00ff00]/50">Created by:</span>
                  <p className="text-[#00ff00]">{session.created_by}</p>
                </div>
                <div>
                  <span className="text-[#00ff00]/50">Status:</span>
                  <p className="text-[#00ff00]">
                    {session.is_active ? '✓ ACTIVE' : '✗ ENDED'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Live comment feed */}
          <div className="lg:col-span-1">
            <div className="sticky top-6 h-[calc(100vh-8rem)]">
              <LiveCommentFeed 
                sessionId={session.id} 
                currentTime={Math.floor(currentTime)}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}