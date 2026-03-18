import React, { useState } from 'react';
import { Database, ChevronRight } from 'lucide-react';

const DNA_REGISTRY = [
  {
    id: 'ARCH-187',
    name: "A L'ittle ADHD",
    style: 'Sassy Island / SCBT',
    key_tech: "Glottal stop l'ittle, body-calm SSI, rih-tah-lynne spelling",
    banned_words_patch: [
      { word: 'focus', replacement: 'static buzz' },
      { word: 'quiet', replacement: 'dead signal' },
      { word: 'calm', replacement: 'flat-line cut' },
      { word: 'gentle', replacement: 'low-volt' },
    ],
    patch: {
      sub_genre: "Sassy Island / Sour Cherry Boom Trap",
      mood: "Playful Sassy Island Energy — Controlled Chaos",
      bpm: 142,
      vocal_persona: "Sassy Island commander — glottal stops, body-calm delivery, surgical staccato",
      phonetic: {
        brand_tag: "L'ittle Eighty H Deeee",
        staccato_locks: ["L'ittle", "Rih-tah-lynne", "Eighty H Deeee", "SlippN"],
        vowel_spells: {
          "ADHD": "Eighty H Deeee",
          "little": "l'ittle",
          "Slipping": "SlippN",
          "Ritalin": "Rih-tah-lynne",
        },
        hook_extension: "L'ittle Eighty H Deeee — fur real.",
      }
    }
  },
  {
    id: 'TS-51',
    name: 'Takers & Snakes',
    style: 'Sour Cherry Trap',
    key_tech: 'MPC-60 Swing, Fay-Kers Faw Reals anchor',
    banned_words_patch: [
      { word: 'forgive', replacement: 'cold ledger' },
      { word: 'trust', replacement: 'wire-tap' },
      { word: 'together', replacement: 'parallel tracks' },
    ],
    patch: {
      sub_genre: "Sour Cherry Boom Trap (SCBT) — Rev #51",
      mood: "Bitter Trap Vengeance — Cold Precision",
      bpm: 140,
      vocal_persona: "Cold surgical delivery — MPC-60 swing pocket, Fay-Kers anchor locked to grid",
      phonetic: {
        brand_tag: "Fay-Kers Faw Reals",
        staccato_locks: ["Fay-Kers", "Faw Reals", "Tay-Kerz", "Snaykz"],
        vowel_spells: {
          "Fakers for real": "Fay-Kers Faw Reals",
          "Takers": "Tay-Kerz",
          "Snakes": "Snaykz",
        },
        hook_extension: "Fay-Kers Faw Reals — cold stop.",
      }
    }
  },
  {
    id: 'PR-21',
    name: 'Poetic Rage',
    style: 'Shattered Folk',
    key_tech: 'OUT OF SLAKK! pressure release',
    banned_words_patch: [
      { word: 'peace', replacement: 'pressure drop' },
      { word: 'calm', replacement: 'slakk tension' },
      { word: 'healing', replacement: 'scar tissue' },
      { word: 'serene', replacement: 'dead weight' },
    ],
    patch: {
      sub_genre: "Shattered Folk — Pressure Release",
      mood: "Explosive Folk Rage — Tension and Release",
      bpm: 98,
      vocal_persona: "Raw explosive delivery — OUT OF SLAKK pressure release, shattered grid breaks",
      phonetic: {
        brand_tag: "OUT OF SLAKK",
        staccato_locks: ["OUT OF SLAKK", "Ree-leeze", "Shatt-erd"],
        vowel_spells: {
          "Release": "Ree-leeze",
          "Shattered": "Shatt-erd",
          "Slack": "SLAKK",
        },
        hook_extension: "OUT OF SLAKK — pressure released.",
      }
    }
  },
];

export default function DNARegistry({ onApplyPatch, onLoadBannedPatch }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-4">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between font-mono text-[#00ff00] text-sm font-bold tracking-wider"
      >
        <span className="flex items-center gap-2">
          <Database className="w-4 h-4" /> ACTIVE SONG DNA REGISTRY
        </span>
        <ChevronRight className={`w-4 h-4 transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>

      {open && (
        <div className="mt-4 space-y-3">
          <p className="font-mono text-[9px] text-[#00ff00]/40 tracking-widest uppercase">
            Load a registered DNA to populate your architect settings
          </p>
          {DNA_REGISTRY.map(dna => (
            <div key={dna.id} className="border border-[#00ff00]/20 rounded p-3 hover:border-[#00ff00]/40 hover:bg-[#00ff00]/5 transition-all">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-[9px] text-[#00ff00]/40 tracking-widest">{dna.id}</span>
                    <span className="font-mono text-xs text-white font-bold">{dna.name}</span>
                  </div>
                  <p className="font-mono text-[10px] text-[#00ff00]/60">{dna.style}</p>
                  <p className="font-mono text-[9px] text-white/30 mt-1 leading-relaxed">{dna.key_tech}</p>
                </div>
                <button
                  onClick={() => {
                    onApplyPatch(dna.patch);
                    if (dna.banned_words_patch && onLoadBannedPatch) onLoadBannedPatch(dna.banned_words_patch);
                    setOpen(false);
                  }}
                  className="shrink-0 font-mono text-xs px-3 py-1.5 bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] rounded hover:bg-[#00ff00]/20 transition-all"
                >
                  LOAD
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}