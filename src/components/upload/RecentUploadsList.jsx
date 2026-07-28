import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Clock, FileAudio, Trash2, ChevronDown, ChevronRight } from 'lucide-react';
import { getRecentUploads, removeRecentUpload } from '@/lib/uploadHistory';

export default function RecentUploadsList({ onSelect }) {
  const [uploads, setUploads] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const refresh = () => setUploads(getRecentUploads());
    refresh();
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, []);

  // Refresh when toggled open (covers same-tab uploads)
  useEffect(() => {
    if (open) setUploads(getRecentUploads());
  }, [open]);

  if (!uploads.length) return null;

  const handleRemove = (e, url) => {
    e.stopPropagation();
    removeRecentUpload(url);
    setUploads(getRecentUploads());
  };

  const handleSelect = (url, name) => {
    onSelect?.(url, name);
  };

  return (
    <div className="border border-[#00ff00]/20 bg-black/30 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-[#00ff00]/5 transition-all"
      >
        {open ? <ChevronDown className="w-3.5 h-3.5 text-[#00ff00]/60" /> : <ChevronRight className="w-3.5 h-3.5 text-[#00ff00]/60" />}
        <Clock className="w-3.5 h-3.5 text-[#00ff00]/60" />
        <span className="font-mono text-xs text-[#00ff00] font-bold">RECENT UPLOADS</span>
        <span className="font-mono text-[10px] text-white/30 ml-auto">{uploads.length} file{uploads.length !== 1 ? 's' : ''}</span>
      </button>
      {open && (
        <div className="border-t border-[#00ff00]/10 max-h-64 overflow-y-auto">
          {uploads.map((entry) => (
            <motion.div
              key={entry.url}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-3 px-4 py-2.5 border-b border-white/5 hover:bg-[#00ff00]/5 transition-all cursor-pointer group"
              onClick={() => handleSelect(entry.url, entry.name)}
            >
              <FileAudio className="w-4 h-4 text-[#00ff00]/50 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-mono text-xs text-white/70 truncate">{entry.name}</p>
                <p className="font-mono text-[9px] text-white/30 truncate">{entry.url}</p>
              </div>
              <span className="font-mono text-[9px] text-white/30 shrink-0">
                {entry.uploadedAt ? new Date(entry.uploadedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
              </span>
              <button
                onClick={(e) => handleRemove(e, entry.url)}
                className="text-white/20 hover:text-red-400 transition-colors shrink-0"
                title="Remove from list"
              >
                <Trash2 className="w-3 h-3" />
              </button>
              <span className="font-mono text-[10px] text-[#00ff00]/0 group-hover:text-[#00ff00]/70 transition-colors shrink-0">ROAST →</span>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}