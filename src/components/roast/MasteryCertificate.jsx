import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Download, Shield } from 'lucide-react';

export default function MasteryCertificate({ data, onClose }) {
  if (!data) return null;

  const certData = {
    certificate_id: `ROASTER-${new Date().getFullYear()}-X${Math.floor(Math.random() * 900) + 100}`,
    issue_date: new Date().toISOString().split('T')[0],
    asset_name: data.track_name,
    technical_verdict: data.metrics || {},
    architect_signature: 'ASSET_SECURED_BY_THE_ROASTER',
    status: 'MASTERED_FOR_DISTRIBUTION',
  };

  const handleDownload = () => {
    const blob = new Blob([JSON.stringify(certData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.track_name}_mastery_certificate.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.8, opacity: 0 }}
          transition={{ type: 'spring', damping: 20 }}
          onClick={e => e.stopPropagation()}
          className="relative max-w-sm w-full p-8 bg-black border-2 border-cyan-500/50 rounded-2xl 
                     shadow-[0_0_50px_rgba(34,211,238,0.2)] overflow-hidden"
        >
          {/* Glow blobs */}
          <div className="absolute -top-24 -left-24 w-64 h-64 bg-cyan-500/10 blur-[100px] rounded-full pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-[#00ff00]/10 blur-[100px] rounded-full pointer-events-none" />

          {/* Close */}
          <button onClick={onClose} className="absolute top-4 right-4 text-white/30 hover:text-white">
            <X className="w-4 h-4" />
          </button>

          <div className="relative z-10 flex flex-col items-center text-center space-y-5">
            <Shield className="w-10 h-10 text-cyan-400" />

            <h2 className="text-3xl font-black tracking-tighter text-white uppercase italic">
              Asset <span className="text-cyan-400">Secured</span>
            </h2>

            <div className="w-full h-px bg-gradient-to-r from-transparent via-zinc-700 to-transparent" />

            <div className="flex flex-col gap-1">
              <span className="text-[10px] text-zinc-500 font-mono">TRACK_IDENTIFIER</span>
              <span className="text-lg font-bold text-zinc-200 tracking-widest uppercase font-mono">
                {certData.asset_name}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-6 w-full py-2">
              <div className="text-left">
                <span className="text-[8px] text-zinc-600 font-bold block font-mono">CERT_ID</span>
                <span className="text-xs font-mono text-zinc-400">{certData.certificate_id}</span>
              </div>
              <div className="text-right">
                <span className="text-[8px] text-zinc-600 font-bold block font-mono">ISSUE_DATE</span>
                <span className="text-xs font-mono text-zinc-400">{certData.issue_date}</span>
              </div>
            </div>

            <div className="w-full bg-cyan-500/5 border border-cyan-500/20 rounded-lg p-3">
              <p className="text-[9px] text-cyan-500/60 font-mono mb-1">ARCHITECT_SIGNATURE</p>
              <p className="text-xs text-cyan-400 font-mono font-bold">{certData.architect_signature}</p>
            </div>

            <div className="w-full bg-[#00ff00]/5 border border-[#00ff00]/20 rounded-lg p-2">
              <p className="text-[9px] text-[#00ff00] font-mono font-bold tracking-widest">{certData.status}</p>
            </div>

            <button
              onClick={handleDownload}
              className="w-full flex items-center justify-center gap-2 py-3 bg-cyan-500 hover:bg-cyan-400 
                         text-black font-black uppercase tracking-widest text-xs transition-all 
                         transform hover:scale-[1.02] rounded"
            >
              <Download className="w-4 h-4" />
              Download Signed Manifest (.JSON)
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}