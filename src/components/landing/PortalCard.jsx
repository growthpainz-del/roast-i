import React from 'react';
import { Link } from 'react-router-dom';

// One door on the public landing page — viewers (primary) or artists.
export default function PortalCard({ title, subtitle, description, actions, primary }) {
  const tone = primary
    ? 'border-[#00ff00]/60 bg-[#00ff00]/[0.06] shadow-[0_0_30px_rgba(0,255,0,0.15)]'
    : 'border-[#00ff00]/25 bg-white/[0.02]';

  return (
    <div className={`rounded-2xl border p-6 flex flex-col ${tone}`}>
      <div className="font-mono text-[10px] tracking-[0.25em] text-[#00ff00]/50">{subtitle}</div>
      <h2 className="font-mono font-bold text-xl text-[#00ff00] mt-2">{title}</h2>
      <p className="text-[#00ff00]/60 font-mono text-xs leading-relaxed mt-3 flex-1">{description}</p>
      <div className="flex flex-col gap-2 mt-5">
        {actions.map((a, i) => (
          <Link
            key={a.label}
            to={a.to}
            className={`text-center font-mono text-sm py-2.5 rounded-lg border transition-colors ${
              i === 0
                ? 'bg-[#00ff00] text-black font-bold border-[#00ff00] hover:bg-[#00ff00]/90'
                : 'text-[#00ff00] border-[#00ff00]/40 hover:bg-[#00ff00]/10'
            }`}
          >
            {a.label}
          </Link>
        ))}
      </div>
    </div>
  );
}