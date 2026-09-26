import React, { useRef } from 'react';
import { Play, Pause, Trash2 } from 'lucide-react';

// Quick-mode section marking — tap-only, no typing. Fans add sections from
// template chips, then play their track and tap MARK START where each one
// begins. A section without a marked start is TIMING UNKNOWN: the roast
// never claims anything is "missing" there (nothing acts on an estimate
// alone). Gap slots stay empty in quick mode — naming fill elements takes
// typing the fan doesn't have, so the intent stays silent on gap
// expectations instead of guessing.

const TEMPLATES = ['intro', 'verse', 'chorus', 'bridge', 'break', 'drop', 'outro'];
const ENERGIES = ['sparse', 'simmer', 'full', 'build', 'explode', 'breakdown', 'drift'];

const fmt = (t) => {
  const s = Math.max(0, Math.floor(Number(t) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export default function QuickSectionMarker({ sections, onChange, audio }) {
  const list = Array.isArray(sections) ? sections : [];
  const barRef = useRef(null);
  const playing = !!audio?.playing;
  const time = Number(audio?.time) || 0;
  const duration = Number(audio?.duration) || 0;

  // Keep sections ordered by where they actually start; unmarked ones sink
  // to the end until the fan marks them.
  const resort = (next) =>
    [...next]
      .sort((a, b) => (a.start_sec ?? Infinity) - (b.start_sec ?? Infinity))
      .map((s, i) => ({ ...s, ordinal: i + 1 }));

  const add = (name) =>
    onChange(resort([...list, { ordinal: list.length + 1, name, energy: 'full', gap_slots: [] }]));

  const markStart = (i) => {
    const t = Math.floor(time);
    onChange(resort(list.map((s, j) => (j === i ? { ...s, start_sec: t } : s))));
  };

  const setEnergy = (i, energy) => onChange(list.map((s, j) => (j === i ? { ...s, energy } : s)));
  const remove = (i) => onChange(resort(list.filter((_, j) => j !== i)));

  const scrub = (e) => {
    if (!audio?.seek || !barRef.current || duration <= 0) return;
    const rect = barRef.current.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    audio.seek(frac * duration);
  };

  const chip = (active) =>
    `px-3 py-1.5 rounded border font-mono text-xs transition-all ${active ? 'bg-[#00ff00]/20 border-[#00ff00] text-[#00ff00]' : 'bg-black/40 border-[#00ff00]/20 text-white/70 hover:border-[#00ff00]/50'}`;

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-xl md:text-2xl font-mono font-bold text-white">Mark your sections</h2>
        <p className="text-[#00ff00]/50 font-mono text-xs">
          Tap a section to add it, play your track, and hit MARK START where it begins. Unmarked sections stay unknown — the roast won't guess.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TEMPLATES.map((t) => (
          <button key={t} type="button" onClick={() => add(t)} className={chip(false)}>{t} +</button>
        ))}
      </div>

      <div className="rounded border border-[#00ff00]/20 bg-black/40 p-3 space-y-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => audio?.toggle?.()}
            aria-label={playing ? 'Pause track' : 'Play track'}
            className="flex items-center justify-center w-10 h-10 rounded border border-[#00ff00]/40 text-[#00ff00] hover:bg-[#00ff00]/10"
          >
            {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
          </button>
          <div className="flex-1">
            <div
              ref={barRef}
              onClick={scrub}
              className="h-2 w-full bg-white/10 rounded cursor-pointer relative overflow-hidden"
            >
              <div className="h-full bg-[#00ff00]" style={{ width: duration > 0 ? `${(time / duration) * 100}%` : '0%' }} />
            </div>
            <div className="flex justify-between font-mono text-[10px] text-[#00ff00]/50 mt-1">
              <span>{fmt(time)}</span>
              <span>{duration > 0 ? fmt(duration) : '—:—'}</span>
            </div>
          </div>
        </div>
        {audio?.blocked && (
          <p className="font-mono text-[10px] text-yellow-400/80">Tap play again if your browser blocked auto-play.</p>
        )}
      </div>

      {list.map((s, i) => (
        <div key={i} className="rounded border border-[#00ff00]/20 bg-black/40 p-3 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-[#00ff00]/60 font-mono text-xs w-6">{s.ordinal}.</span>
            <span className="font-mono text-sm text-white flex-1">{s.name}</span>
            <button type="button" onClick={() => remove(i)} aria-label={`Remove ${s.name}`} className="text-white/40 hover:text-red-400 p-1">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" onClick={() => markStart(i)} className={chip(Number.isFinite(Number(s.start_sec)))}>
              {Number.isFinite(Number(s.start_sec)) ? `START ${fmt(s.start_sec)} — RE-MARK` : 'MARK START AT PLAYHEAD'}
            </button>
            {!Number.isFinite(Number(s.start_sec)) && (
              <span className="font-mono text-[10px] text-white/40">not marked — the roast stays silent on "missing" here</span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ENERGIES.map((e) => (
              <button key={e} type="button" onClick={() => setEnergy(i, e)} className={chip(s.energy === e)}>{e}</button>
            ))}
          </div>
        </div>
      ))}

      {list.length === 0 && (
        <p className="text-white/40 font-mono text-xs">No sections — that's fine. The roast won't assume any arrangement.</p>
      )}
    </div>
  );
}