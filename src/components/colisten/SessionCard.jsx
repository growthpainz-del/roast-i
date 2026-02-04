import React from 'react';
import { motion } from 'framer-motion';
import { Users, Music, PlayCircle, Download } from 'lucide-react';

export default function SessionCard({ session, onJoin, onExport, index }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      className="bg-black/60 border border-[#00ff00]/30 rounded-lg p-4 hover:border-[#00ff00]/50 
               transition-all hover:shadow-[0_0_20px_rgba(0,255,0,0.2)] cursor-pointer group"
      onClick={() => onJoin(session)}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          {/* Track name */}
          <h3 className="text-[#00ff00] font-mono font-semibold mb-1 truncate group-hover:text-[#00ff00]/80 transition-colors">
            {session.track_name}
          </h3>
          
          {/* Artist */}
          <div className="flex items-center gap-2 text-[#00ff00]/60 text-sm font-mono mb-3">
            <Music className="w-3 h-3" />
            <span className="truncate">{session.artist_name || 'Unknown Artist'}</span>
          </div>

          {/* Stats */}
          <div className="flex items-center gap-4 text-xs font-mono">
            <div className="flex items-center gap-1 text-[#00ff00]/50">
              <Users className="w-3 h-3" />
              <span>{session.listener_count || 0}</span>
            </div>
            <div className={`px-2 py-0.5 rounded text-xs ${
              session.is_active 
                ? 'bg-[#00ff00]/20 text-[#00ff00]' 
                : 'bg-gray-500/20 text-gray-500'
            }`}>
              {session.is_active ? 'LIVE' : 'ENDED'}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onExport(session);
            }}
            className="p-3 bg-[#00ff00]/5 hover:bg-[#00ff00]/10 border border-[#00ff00]/20 
                     rounded-lg transition-all"
            title="Export session"
          >
            <Download className="w-4 h-4 text-[#00ff00]/70" />
          </button>
          <button
            className="p-3 bg-[#00ff00]/10 hover:bg-[#00ff00]/20 border border-[#00ff00]/30 
                     rounded-lg transition-all group-hover:border-[#00ff00] 
                     group-hover:shadow-[0_0_15px_rgba(0,255,0,0.3)]"
          >
            <PlayCircle className="w-5 h-5 text-[#00ff00]" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}