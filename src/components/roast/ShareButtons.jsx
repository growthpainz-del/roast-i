import React, { useState } from 'react';
import { Link, Twitter, Facebook, Check } from 'lucide-react';
import { motion } from 'framer-motion';
import { base44 } from '@/api/base44Client';

export default function ShareButtons({ trackName, verdict, analysisId }) {
  const [copied, setCopied] = useState(false);
  // Resolved lazily: sharing mints/fetches the record's share token via the
  // backend so public links are token-gated (a raw record ID no longer opens
  // a roast). Anonymous visitors (on a public shared page) fall back to the
  // URL they are on, which already carries its token.
  const [shareUrl, setShareUrl] = useState(analysisId ? null : window.location.href);

  const resolveShareUrl = async () => {
    if (shareUrl) return shareUrl;
    let url = window.location.href;
    if (analysisId) {
      try {
        const res = await base44.functions.invoke('createShareLink', { analysis_id: analysisId });
        const d = res.data || res;
        if (d?.share_token) {
          url = `${window.location.origin}/roast/${analysisId}?t=${d.share_token}`;
        }
      } catch (_) {
        // Anonymous visitor — keep the current URL (already token-gated).
      }
    }
    setShareUrl(url);
    return url;
  };

  const shareText = `🤖 AI just roasted my track "${trackName}" — ${verdict?.slice(0, 100)}... #AIRoaster #MusicRoast`;

  const handleTwitter = async () => {
    const url = await resolveShareUrl();
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(url)}`,
      '_blank'
    );
  };

  const handleFacebook = async () => {
    const url = await resolveShareUrl();
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(shareText)}`,
      '_blank'
    );
  };

  const handleCopyLink = async () => {
    const url = await resolveShareUrl();
    await navigator.clipboard.writeText(url);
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