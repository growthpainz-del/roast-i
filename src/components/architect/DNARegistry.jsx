import React, { useState } from 'react';
import { Database, ChevronRight } from 'lucide-react';

const DNA_REGISTRY = [
  {
    id: 'ARCH-ADHD-01',
    name: "A L'ittle ADHD — The ADHD Architect",
    style: 'Cruising Night Trap / Sassy Island Ragamuffin',
    key_tech: "Percussive H-strike, love-tah-stamp pocket, Intah-rrrupt glitch-stutter, 3-sec surgical stops. Suno ref: DUiUfJa0O1KEi6Ur. Audit: 115% Gold.",
    banned_words_patch: [
      { word: 'focus', replacement: 'static buzz' },
      { word: 'quiet', replacement: 'dead signal' },
      { word: 'calm', replacement: 'flat-line cut' },
      { word: 'gentle', replacement: 'low-volt' },
      { word: 'interrupt', replacement: 'Intah-rrrupt' },
    ],
    patch: {
      sub_genre: "Cruising Night Trap / Island Ragamuffin — ARCH-ADHD-01",
      mood: "Hyper-Aware / Divergent Syncopation — Dry / Sassy / Staccato",
      bpm: 102,
      vocal_persona: "The ADHD Architect — Aggressive Syncopation, love-tah-stamp unified phrase, percussive H-strike anchor, dry/sassy/staccato delivery, surgical 3-second system resets",
      phonetic: {
        brand_tag: "Eighty-H.D — love-tah-stamp",
        staccato_locks: ["Eighty-H.D", "Rid-Lynne", "Intah-rrrupt", "Wow-nd", "how-willing", "love-tah-stamp", "THEY Luv-tah-stamp", "Lay-Bullz at the Farmah-See"],
        vowel_spells: {
          "ADHD": "Eighty-H.D (percussive H)",
          "Ritalin": "Rid-Lynne (staccato)",
          "Interrupt": "Intah-rrrupt (glitch-stutter)",
          "Wound": "Wow-nd (rhymes with round)",
          "Howling": "how-willing (triple-meaning/base-44-reset)",
          "Labels at the Pharmacy": "Lay-Bullz at the Farmah-See",
        },
        hook_extension: "THEY Luv-tah-stamp, Lay-Bullz at the Farmah-See.",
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
    id: 'ARCH-FOLK-02',
    name: 'The Lost & Found',
    style: 'Folktronica Soul Pop',
    key_tech: "Atmospheric / Organic / Soulful. Archive master: Lost & Found. 100% Complete.",
    banned_words_patch: [
      { word: 'vibrant', replacement: 'warm-lit' },
      { word: 'ethereal', replacement: 'breath-thin' },
      { word: 'journey', replacement: 'long walk back' },
    ],
    patch: {
      sub_genre: "Folktronica Soul Pop — ARCH-FOLK-02",
      mood: "Atmospheric, Organic, Soulful — searching energy",
      bpm: 88,
      vocal_persona: "The Lost & Found — breathy organic delivery, soul-folk grain, understated emotional precision",
      phonetic: {
        brand_tag: "Lost & Found — Archive",
        staccato_locks: [],
        vowel_spells: {},
        hook_extension: "Lost & Found — still searching.",
      }
    }
  },
  {
    id: 'ARCH-IND-03',
    name: 'The Industrial Dancer',
    style: 'Industrial / Afro-Beat / K-Pop Grit',
    key_tech: "Life Izza / Acid Stomp triggers. Grit + Tribal + Aggressive + Glitch. Cross-pollinate with ARCH-ADHD-01 for Industrial Ragamuffin hybrid. 100% Complete.",
    banned_words_patch: [
      { word: 'dance', replacement: 'stomp circuit' },
      { word: 'rhythm', replacement: 'acid grid' },
      { word: 'move', replacement: 'tribal lock' },
    ],
    patch: {
      sub_genre: "Industrial / Afro-Beat / K-Pop Grit — ARCH-IND-03",
      mood: "Grit / Tribal / Aggressive / Glitch — high-tension industrial stomp",
      bpm: 128,
      vocal_persona: "The Industrial Dancer — tribal precision, acid stomp delivery, K-Pop grit compression, aggressive glitch breaks",
      phonetic: {
        brand_tag: "Life Izza — Acid Stomp",
        staccato_locks: ["Life Izza", "Acid Stomp", "Trib-al Lock"],
        vowel_spells: {
          "Life is a": "Life Izza",
          "Tribal": "Trib-al",
        },
        hook_extension: "Life Izza dance — stomp circuit locked.",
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