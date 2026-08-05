import React from 'react';
import { motion } from 'framer-motion';

export default function LoadingState() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="w-full"
    >
      <div className="bg-black rounded-lg p-8 md:p-12 min-h-[60vh] flex items-center justify-center">
        <video
          autoPlay
          loop
          muted
          playsInline
          poster="https://media.base44.com/images/public/6982f546fc359e9b5f79911f/7b1c27487_roast_i_poster.png"
          className="w-56 md:w-80 h-auto object-contain"
          style={{ filter: 'drop-shadow(0 0 22px rgba(152,255,193,0.5))' }}
        >
          <source src="https://media.base44.com/videos/public/6982f546fc359e9b5f79911f/ebebe25db_roast_i_loop_alpha.webm" type="video/webm" />
          <source src="https://media.base44.com/videos/public/6982f546fc359e9b5f79911f/7b5d13280_roast_i_loop.mp4" type="video/mp4" />
        </video>
      </div>
    </motion.div>
  );
}