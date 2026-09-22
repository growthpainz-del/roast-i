import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';

const GENRES = ['Rap / Hip-Hop', 'Trap', 'Drill', 'R&B', 'Pop', 'EDM', 'Afrobeats', 'Rock', 'Other'];
const INSTRUMENTS = ['vocals', '808 / bass', 'drums', 'hats', 'guitar', 'keys / piano', 'synth', 'brass', 'strings', 'fx'];

const chipCls = (on) =>
  `px-3.5 py-2.5 rounded-lg border font-data text-sm min-h-[44px] transition-all ${
    on
      ? 'border-[#00FF66] text-[#00FF66] bg-[#00FF661A]'
      : 'border-[#1E2830] text-[#8B9A9A] bg-[#141A1F] hover:border-[#00FF66]/60 hover:text-white'
  }`;

// Step 1 — the fan confirms the vision (prefilled from what the submit form /
// Frenzy's chat capture already holds), then locks the intent. Tap options
// only, no typing. Lock stamps needs_calibration server-side (append-only
// new version) and unlocks the ear-verify step.
export default function IntentConfirmPanel({ submission, intentData, busy, onLock }) {
  const [genre, setGenre] = useState(intentData?.genre || submission?.genre || '');
  const [inst, setInst] = useState(Array.isArray(intentData?.instrumentation) ? intentData.instrumentation : []);
  const genres = genre && !GENRES.includes(genre) ? [genre, ...GENRES] : GENRES;
  const toggle = (i) => setInst((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));

  return (
    <div className="max-w-2xl">
      <h2 className="font-title text-[20px] font-bold text-white uppercase tracking-tight">CONFIRM THE VISION</h2>
      <p className="text-[#8B9A9A] font-data text-sm mt-1.5 leading-relaxed">
        This is what your track gets roasted against — the vision, in your own words.
      </p>

      {(submission?.vibe_tags || []).length > 0 && (
        <div className="mt-5">
          <p className="font-data text-xs uppercase tracking-wider text-[#8B9A9A] mb-2">VIBE</p>
          <div className="flex flex-wrap gap-2">
            {submission.vibe_tags.map((v) => (
              <span key={v} className="border border-[#1E2830] bg-[#141A1F] text-[#8B9A9A] font-data text-xs rounded-full px-3 py-1.5">
                {v}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5">
        <p className="font-data text-xs uppercase tracking-wider text-[#8B9A9A] mb-2">GENRE</p>
        <div className="flex flex-wrap gap-2">
          {genres.map((g) => (
            <button key={g} type="button" onClick={() => setGenre(g)} className={chipCls(genre === g)}>
              {g}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5">
        <p className="font-data text-xs uppercase tracking-wider text-[#8B9A9A] mb-2">
          WHAT'S IN THE TRACK? TAP ALL YOU HEAR
        </p>
        <div className="flex flex-wrap gap-2">
          {INSTRUMENTS.map((i) => (
            <button key={i} type="button" onClick={() => toggle(i)} className={chipCls(inst.includes(i))}>
              {i}
            </button>
          ))}
        </div>
        <p className="text-[#8B9A9A]/70 font-data text-xs mt-2">
          These become your answer options in the next step. No taps? We'll ask with a generic list instead.
        </p>
      </div>

      <button
        type="button"
        onClick={() => onLock({ genre, instrumentation: inst })}
        disabled={!genre || busy}
        className="mt-8 flex items-center justify-center gap-2 w-full sm:w-auto bg-[#00FF66] text-black font-title font-bold uppercase rounded-lg px-8 py-3.5 min-h-[48px] disabled:opacity-40"
      >
        {busy && <Loader2 className="w-4 h-4 animate-spin" />} LOCK INTENT
      </button>
    </div>
  );
}