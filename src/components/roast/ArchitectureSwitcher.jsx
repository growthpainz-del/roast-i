import React from 'react';
import { ChevronDown } from 'lucide-react';

const ARCHITECTURES = [
  {
    id: 'inappropriate',
    label: '1n@pr0priate',
    engineType: 'Algo Rebellion / Tribal Chrome V3',
    swaggerRating: 10.0,
    contextTag: '[APPLY_FIXES: TRUE] [COMMAND: OVERRIDE_ORIGINAL_LYRICS] [TEXTURE: METALLIC_CURTAIN_SLIDE] [BPM_LOCK: 120] [EQ: CLEAN_200HZ_BOOST_60HZ]',
    dna: {
      bpm: 120,
      applyAllTags: '[SFX: Metallic Curtain Slide] [TEXTURE: CHROME_REBELLION] [EQ: 200HZ_BOOST_60HZ]',
      syllableTrims: [
        { original: 'beautiful', trimmed: 'beau-tiful', emphasis: 'Clip to 3 syllables max — staccato chrome pocket' },
        { original: 'everything', trimmed: "ev'rything", emphasis: 'Elide mid-vowel — 120 BPM grid lock' },
        { original: 'understand', trimmed: "un'stand", emphasis: 'Drop center syllable — Tribal-Chrome flow' },
      ],
    }
  },
  {
    id: 'tribal-quicksilver',
    label: 'Tribal-Quicksilver',
    engineType: 'Algo Rebellion / Tribal Quicksilver V1',
    swaggerRating: 10.0,
    contextTag: '[STYLE_ID: TRIBAL_QUICKSILVER_V1] [COMMAND: APPLY_LIQUID_METALLIC] [TEXTURE: SHIMMER_MIRROR_FINISH] [BPM_LOCK: 120] [EQ: BOOST_60HZ_KICK_PRESENCE] [TONE: CLASSY_FILTH_LIQUID_MERCURY] [SPEED: STACCATO_ADAPTIVE] [CHARACTER: Toxic beauty, fast-moving, corrosive elegance]',
    dna: {
      bpm: 120,
      applyAllTags: '[SFX: Liquid Mercury Shimmer] [TONE: CLASSY_FILTH] [TEXTURE: MIRROR_FINISH]',
      syllableTrims: [
        { original: 'forever', trimmed: "for'ver", emphasis: 'Quicksilver elision — liquid phonetic flow' },
        { original: 'remember', trimmed: "re'mber", emphasis: 'Compress mid — mercury speed pocket' },
      ],
    }
  },
  {
    id: 'tribal-chrome-v3',
    label: 'Tribal-Chrome V3',
    engineType: 'Curtain-Textured MC (120 BPM)',
    swaggerRating: 10.0,
    contextTag: '[COMMAND: APPLY_TRIBAL_CHROME_V3] [ARCH: Tribal-Chrome V3 | Texture: Integrate curtain sounds—metallic shimmers, sliding velvet textures, sharp mechanical clicks on every transition. Rhythm: Force 120 BPM staccato pocket. Trim multi-syllabic words over 4th beat. Space: 1/4 bar silences after punchlines. Tone: Non-synthetic, high-definition Akira-style textures. Add Granular Synthetic Curtains on "no filter, step light but certain"]',
    dna: {
      bpm: 120,
      applyAllTags: '[SFX: Metallic Curtain Click] [TEXTURE: VELVET_SLIDE] [SPACE: QUARTER_BAR_SILENCE]',
      syllableTrims: [
        { original: 'certain', trimmed: "cer'n", emphasis: 'Akira-style — drop vowel, mechanical delivery' },
        { original: 'transition', trimmed: "trans'tion", emphasis: 'Sharp click on landing — V3 curtain lock' },
        { original: 'generation', trimmed: "gen'ration", emphasis: 'Trim to 3 pockets — staccato 120 BPM grid' },
      ],
    }
  },
  {
    id: 'tribal-chrome',
    label: 'Tribal-Chrome',
    engineType: 'Syncopated Rave MC',
    swaggerRating: 10.0,
    contextTag: '[ARCH: Tribal-Chrome | 808-tail sidechain, heavy sub-bass, syncopated hi-hats, saturation high-contrast, mid-scoop for vocal clarity]',
    dna: {
      bpm: 143,
      applyAllTags: '[SFX: Heavy 808 Tail Sidechain] [TEXTURE: SUB_BASS_SATURATE] [HH: SYNCOPATED_HIHAT]',
      syllableTrims: [
        { original: 'acceleration', trimmed: "accel'ration", emphasis: 'Snap to 143 BPM rave pocket' },
        { original: 'domination', trimmed: "domin'tion", emphasis: 'Sub-bass stomp landing — tribal lock' },
      ],
    }
  },
  {
    id: 'shattered-earth',
    label: 'Shattered-Earth',
    engineType: 'Gothic Folk Stomp',
    swaggerRating: 9.0,
    contextTag: '[ARCH: Shattered-Earth | Acoustic resonance, stomping low-end, gothic atmosphere, natural room reverb, layered vocals]',
    dna: {
      bpm: 95,
      applyAllTags: '[Vocal: Gothic Choir Layer] [SFX: Acoustic Stomp Resonance] [REVERB: NATURAL_ROOM]',
      syllableTrims: [
        { original: 'darkness', trimmed: 'dark-ness', emphasis: 'Full weight on each syllable — gothic stomp' },
        { original: 'shattered', trimmed: 'shat-tered', emphasis: 'Double-thud landing — earth resonance' },
      ],
    }
  },
  {
    id: 'glitch-phonk',
    label: 'Glitch-Phonk',
    engineType: 'High-Fashion Phonk',
    swaggerRating: 10.0,
    contextTag: '[ARCH: Glitch-Phonk | Distorted 808, trap hi-hats, glamour distortion, glitchy FX, dark melody over punchy kick]',
    dna: {
      bpm: 130,
      applyAllTags: '[SFX: Bit-crushed Distortion Spike] [TEXTURE: GLITCH_STUTTER] [808: GLAMOUR_DISTORT]',
      syllableTrims: [
        { original: 'phenomenal', trimmed: "phen'menal", emphasis: 'Glitch-stutter delivery — trap grid lock' },
        { original: 'criminal', trimmed: "crim'nal", emphasis: 'Drop center — phonk dark pocket' },
      ],
    }
  },
  {
    id: 'steel-wings-v45',
    label: 'Steel Wings V45',
    engineType: 'Industrial Folktronica V45 [GOLD-LOCK]',
    swaggerRating: 10.0,
    contextTag: '[STYLE_ID: STEEL_WINGS_V45] [STYLE_INTEGRITY: GOLD-LOCK] [STATUS: MASTER_FILE_LOCKED] [BPM_LOCK: 140] [VOCAL_SHIELDING: MAXIMUM_BONE-DRY] [LOW_END: INDUSTRIAL_STOMP] | Style: 140 BPM, HEAVY SUITCASE DRUM STOMP, GRITTY ACOUSTIC GUITAR STABS, High-Compression 808 Kick, Overdriven Folktronica, Industrial Percussion, Wood-block Syncopation, Distorted Male Vocals, LUSH ETHEREAL CHORAL STACKS (CHORUS ONLY), Sharp Transients, NO SYNTH PADS, BONE-DRY CENTERED MONO VOCALS, Shimmering Reverb Trails on Chorus, Sudden Cold Stop. | MASTERS: [A_CLEAN: https://suno.com/s/zQe7sJBUX71FQ7q9] [B_GRIT: https://suno.com/s/3nZ59pg23qgja5GK] | PARENT_ARCH: Glitch-Stomp Rebellion | QC: Pocket-Test + Vocal-Test + Cold-Stop-Tail',
    dna: {
      bpm: 140,
      applyAllTags: '[SFX: Industrial Suitcase Stomp] [VOCAL: BONE_DRY_MONO] [LOW_END: HIGH_COMP_808_KICK]',
      syllableTrims: [
        { original: 'industrial', trimmed: "indus'trial", emphasis: '140 BPM stomp — steel wings pocket' },
        { original: 'together', trimmed: "to-geth'r", emphasis: 'Folktronica elision — wood-block lock' },
        { original: 'surrender', trimmed: "surren'der", emphasis: 'Bone-dry mono — cold stop landing' },
      ],
    }
  },
  {
    id: 'glitch-stomp-rebellion',
    label: 'Glitch-Stomp Rebellion',
    engineType: 'Kinetic-Folktronica V37 [HARD-LOCK]',
    swaggerRating: 9.2,
    contextTag: '[STYLE_ID: GLITCH_STOMP_REBELLION_V37] [STYLE_INTEGRITY: HARD-LOCK] [BPM_LOCK: 140] [Logic: Zero-Silence] | Style: Upbeat Folktronica, EDM, New Wave Bass, Chill House, Suitcase Drum Stomp, Glitchy Acoustic Fingerpicking, Syncopated Percussion, Distorted Male Vocals, Lo-fi Grain, Found-sound textures, Shouting Choral Stacks, Pulsing Sub-bass, Hectic and Kinetic, Cold Stop. | REQUIRED_TEXTURES: [Static-Saturation] [Woody-Percussion-Impact] [Panned-Vocal-Layers] | SPECTRAL_BASELINE: 100Hz kick, Bone-Dry vocal pocket, stereo-locked image | QC: Pocket-Test + Vocal-Test + Cold-Stop-Tail',
    dna: {
      bpm: 140,
      applyAllTags: '[SFX: Woody Percussion Impact] [TEXTURE: STATIC_SATURATION] [VOCAL: PANNED_LAYERS]',
      syllableTrims: [
        { original: 'rebellion', trimmed: "rebel'ion", emphasis: 'Kinetic stomp — hard-lock 140 grid' },
        { original: 'electricity', trimmed: "elec'icity", emphasis: 'Glitch-drop — folktronica snap pocket' },
      ],
    }
  },
  {
    id: 'none',
    label: 'No Preset',
    engineType: null,
    swaggerRating: null,
    contextTag: '',
  },
];

export { ARCHITECTURES };

export default function ArchitectureSwitcher({ value, onChange }) {
  const [open, setOpen] = React.useState(false);
  const selected = ARCHITECTURES.find(a => a.id === value) || ARCHITECTURES[3];

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 px-3 py-1 font-mono text-xs uppercase tracking-widest transition-all"
        style={{
          background: selected.id !== 'none' ? 'rgba(204,255,0,0.08)' : '#111',
          border: `1px solid ${selected.id !== 'none' ? '#CCFF00' : '#333'}`,
          color: selected.id !== 'none' ? '#CCFF00' : '#555',
          borderRadius: 2,
        }}
      >
        <span>{selected.id !== 'none' ? `⬡ ${selected.label}` : 'ARCH: NONE'}</span>
        {selected.swaggerRating && (
          <span className="opacity-60">{selected.swaggerRating}/10</span>
        )}
        <ChevronDown className="w-3 h-3 opacity-50" />
      </button>

      {open && (
        <div
          className="absolute left-0 top-full mt-1 z-50 min-w-[180px]"
          style={{ background: '#0a0a0a', border: '1px solid #CCFF00', borderRadius: 2 }}
        >
          {ARCHITECTURES.map(arch => (
            <button
              key={arch.id}
              onClick={() => { onChange(arch.id, arch.contextTag); setOpen(false); }}
              className="w-full text-left px-3 py-2 font-mono text-xs uppercase tracking-wider transition-all hover:bg-[#CCFF00]/10"
              style={{ color: arch.id === value ? '#CCFF00' : '#555', borderBottom: '1px solid #1a1a1a' }}
            >
              <div>{arch.label}</div>
              {arch.engineType && <div className="opacity-40 normal-case tracking-normal">{arch.engineType}</div>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}