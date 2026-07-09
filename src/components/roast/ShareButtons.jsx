import React, { useState } from 'react';
import { Link, Twitter, Facebook, Check } from 'lucide-react';
import { motion } from 'framer-motion';

export default function ShareButtons({ trackName, verdict, analysisId }) {
  const [copied, setCopied] = useState(false);

  const shareText = `🤖 AI just roasted my track "${trackName}" — ${verdict?.slice(0, 100)}... #AIRoaster #MusicRoast`;
  const shareUrl = analysisId
    ? `${window.location.origin}/roast/${analysisId}`
    : window.location.href;

  const handleTwitter = () => {
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`,
      '_blank'
    );
  };

  const handleFacebook = () => {
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareText)}`,
      '_blank'
    );
  };

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="border border-[#00ff00]/20 rounded-lg p-4 bg-black/40"
    >
      <p className="text-[#00ff00]/60 font-mono text-xs mb-3 tracking-wider">[ SHARE YOUR ROAST ]</p>
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={handleTwitter}
          className="flex items-center gap-2 px-3 py-2 bg-[#1da1f2]/10 border border-[#1da1f2]/40 text-[#1da1f2] 
                     font-mono text-xs rounded hover:bg-[#1da1f2]/20 transition-all"
        >
          <Twitter className="w-3.5 h-3.5" />
          Twitter
        </button>

        <button
          onClick={handleFacebook}
          className="flex items-center gap-2 px-3 py-2 bg-[#1877f2]/10 border border-[#1877f2]/40 text-[#1877f2]
                     font-mono text-xs rounded hover:bg-[#1877f2]/20 transition-all"
        >
          <Facebook className="w-3.5 h-3.5" />
          Facebook
        </button>

        <button
          onClick={handleCopyLink}
          className="flex items-center gap-2 px-3 py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00]
                     font-mono text-xs rounded hover:bg-[#00ff00]/20 transition-all"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Link className="w-3.5 h-3.5" />}
          {copied ? 'Copied!' : 'Copy Link'}
        </button>
      </div>
    </motion.div>
  );
}