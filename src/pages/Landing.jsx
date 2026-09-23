import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import PortalCard from '@/components/landing/PortalCard';

// Public landing — the front door that splits access:
// viewers head to the live submission flow, artists to the gated studio.
export default function Landing() {
  const navigate = useNavigate();

  // Signed-in artists don't need the split — send them straight to the studio.
  useEffect(() => {
    let cancelled = false;
    base44.auth.isAuthenticated().then((authed) => {
      if (authed && !cancelled) navigate('/Studio', { replace: true });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [navigate]);

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center px-4 py-12">
      {/* Hero — the 3D roast loop, front and center */}
      <video
        autoPlay
        loop
        muted
        playsInline
        poster="https://media.base44.com/images/public/6982f546fc359e9b5f79911f/7b1c27487_roast_i_poster.png"
        className="w-52 sm:w-64 md:w-72 rounded-2xl shadow-[0_0_80px_rgba(0,255,0,0.3)]"
      >
        <source src="https://media.base44.com/videos/public/6982f546fc359e9b5f79911f/ebebe25db_roast_i_loop_alpha.webm" type="video/webm" />
        <source src="https://media.base44.com/videos/public/6982f546fc359e9b5f79911f/7b5d13280_roast_i_loop.mp4" type="video/mp4" />
      </video>

      <h1 className="font-mono font-bold text-4xl sm:text-5xl text-[#00ff00] tracking-[0.2em] mt-8">ROAST-i</h1>
      <p className="font-mono text-xs sm:text-sm text-[#00ff00]/60 mt-3 text-center max-w-md">
        the AI roaster that measures your track — it doesn't compliment it
      </p>

      {/* The two doors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-12 w-full max-w-3xl">
        <PortalCard
          primary
          subtitle="MUSIC REVIEW LIVE"
          title="Live Stream Viewers"
          description="Submit your track to the roast pan, then check back for your verdict once Frenzy takes it apart on stream."
          actions={[
            { label: 'Submit a Track', to: '/LiveSubmit' },
            { label: 'Check My Roast Status', to: '/LiveSubmit' },
          ]}
        />
        <PortalCard
          subtitle="FOR ARTISTS"
          title="Enter the Studio"
          description="The full pipeline — spectral scans, intent wizard, Vocal DAWgI, phonetic vault and the roast engine itself."
          actions={[
            { label: 'Artist Login', to: '/Studio' },
          ]}
        />
      </div>

      <p className="font-mono text-[10px] text-[#00ff00]/40 mt-10 text-center">
        no account needed to submit — your TikTok handle is your ticket
      </p>
    </div>
  );
}