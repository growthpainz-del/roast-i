import React from 'react';
import { Link } from 'react-router-dom';

// Public About page — trust page, no login required.
export default function About() {
  return (
    <div className="min-h-screen bg-black flex flex-col items-center px-4 py-12">
      <div className="w-full max-w-2xl">
        <Link to="/" className="font-mono text-xs text-[#00ff00]/60 hover:text-[#00ff00]">← back to ROAST-i</Link>
        <h1 className="font-mono font-bold text-3xl sm:text-4xl text-[#00ff00] tracking-[0.15em] mt-6">About ROAST-i</h1>

        <div className="mt-6 space-y-4 font-mono text-sm text-white/80 leading-relaxed">
          <p>
            ROAST-i is an AI music critic with a measuring instrument. Upload a track and declare your
            creative intent — the genre, the BPM, the emotional arc, the sound you were chasing — and
            the roaster scores what you actually rendered against what you said you wanted. It does
            not compliment you. It shows its work: every claim is backed by DSP-measured spectral
            analysis, timestamped to the exact second of the track where the mix loses clarity,
            elements collide, or the vocal gets buried.
          </p>
          <p>
            It is built for AI music makers — Suno, Udio and prompt-driven producers — who are tired
            of empty praise and want to know, with numbers, why their track isn't landing: which
            frequencies are fighting, where the energy dips against the intended arc, and what to
            change in the next render. Artists get a locked intent file, measured lock maps, remix
            prompts, delta scores that track improvement render over render, and live co-listen
            rooms where the roast speaks in real time.
          </p>
          <p>
            ROAST-i is built and operated by Growth pAInz, the artist's own production lab — the
            same person running the live roast shows on TikTok, where viewers submit tracks and
            hear Frenzy, the resident roaster, take them apart on stream.
          </p>
        </div>

        <div className="mt-8 flex gap-4 font-mono text-xs">
          <Link to="/Contact" className="text-[#00ff00] hover:underline">Contact</Link>
          <Link to="/" className="text-[#00ff00]/60 hover:text-[#00ff00]">Home</Link>
        </div>
      </div>
    </div>
  );
}