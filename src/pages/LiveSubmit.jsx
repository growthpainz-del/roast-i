import React from 'react';
import { Link } from 'react-router-dom';
import { Headphones } from 'lucide-react';
import SubmitForm from '@/components/live/SubmitForm';
import StatusChecker from '@/components/live/StatusChecker';
import FrenzyChatEmbed from '@/components/live/FrenzyChatEmbed';
import YourScanPanel from '@/components/live/YourScanPanel';

export default function LiveSubmit() {
  const handleParam = new URLSearchParams(window.location.search).get('handle') || '';
  return (
    <div className="min-h-screen bg-[#0a0a0a] pb-16">
      {/* Header */}
      <header className="border-b border-[#00ff00]/20 bg-black/90">
        <div className="max-w-2xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-[#00ff00] font-mono font-bold text-2xl tracking-tight">
              ROAST-I <span className="text-zinc-500 text-base">/ LIVE SUBMISSIONS</span>
            </h1>
            <Link
              to="/CoListen"
              className="flex items-center gap-1.5 shrink-0 border border-[#00ff00]/30 text-[#00ff00] font-mono text-xs rounded-lg px-3 py-2 hover:bg-[#00ff00]/10 transition-colors"
            >
              <Headphones className="w-4 h-4" /> CO-LISTEN
            </Link>
          </div>
          <p className="text-zinc-400 font-mono text-xs mt-2 leading-relaxed">
            Drop your track in the pan. Frenzy pulls them live on TikTok, locks your intent with you,
            and roasts it against what YOU were going for — real measurements, real timestamps.
          </p>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 mt-6 space-y-8">
        {/* How it works */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[
            ['1. SUBMIT + EAR-VERIFY', 'Handle + track + file, then a 1-minute ear check. Your browser scans it.'],
            ['2. JOIN THE ROOM', 'When Frenzy pulls your track, CHECK YOUR STATUS below shows JOIN THE ROOM — listen along live.'],
            ['3. GET ROASTED', 'Your roast link lands in the same status check when she\'s done.'],
          ].map(([title, body]) => (
            <div key={title} className="border border-zinc-800 rounded-lg p-3 bg-black">
              <p className="text-[#00ff00] font-mono font-bold text-xs">{title}</p>
              <p className="text-zinc-400 font-mono text-[10px] mt-1.5 leading-relaxed">{body}</p>
            </div>
          ))}
        </div>

        {/* Submission form */}
        <section className="border border-zinc-800 rounded-xl p-5 bg-black/60">
          <SubmitForm />
        </section>

        {/* Saved scan for this handle */}
        <section className="border border-zinc-800 rounded-xl p-5 bg-black/60">
          <h2 className="text-[#00ff00] font-mono font-bold text-sm mb-1">YOUR SCAN</h2>
          <p className="text-zinc-500 font-mono text-[10px] mb-3 leading-relaxed">
            Exactly what the roaster measured on your latest track — no re-scan needed.
          </p>
          <YourScanPanel initialHandle={handleParam} />
        </section>

        {/* Frenzy chat */}
        <FrenzyChatEmbed />

        {/* Status check */}
        <section className="border border-zinc-800 rounded-xl p-5 bg-black/60">
          <h2 className="text-[#00ff00] font-mono font-bold text-sm mb-3">CHECK YOUR STATUS</h2>
          <StatusChecker />
        </section>

        <p className="text-zinc-600 font-mono text-[10px] text-center leading-relaxed pb-4">
          By submitting you agree your track gets roasted on a live stream. No account needed — your
          handle is your receipt. 3 submissions per handle per day.
        </p>
      </main>
    </div>
  );
}