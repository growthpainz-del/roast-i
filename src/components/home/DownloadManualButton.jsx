import React from 'react';
import { motion } from 'framer-motion';
import { Download } from 'lucide-react';
import { exportPDF } from '@/pages/TechnicalManual';

export default function DownloadManualButton() {
  return (
    <motion.button
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3, duration: 0.4 }}
      onClick={exportPDF}
      className="flex items-center gap-2 px-8 py-3 bg-[#ff1493] hover:bg-[#ff69b4] text-white font-mono font-bold text-sm md:text-base rounded-lg shadow-lg shadow-[#ff1493]/30 hover:shadow-[#ff1493]/50 transition-all"
    >
      <Download className="w-4 h-4" />
      DOWNLOAD TECHNICAL MANUAL
    </motion.button>
  );
}