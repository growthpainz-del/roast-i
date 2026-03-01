import React from 'react';
import { ChevronDown } from 'lucide-react';

const ARCHITECTURES = [
  {
    id: 'inappropriate',
    label: '1n@pr0priate',
    engineType: 'Algo Rebellion / Tribal Chrome V3',
    swaggerRating: 10.0,
    contextTag: '[APPLY_FIXES: TRUE] [COMMAND: OVERRIDE_ORIGINAL_LYRICS] [TEXTURE: METALLIC_CURTAIN_SLIDE] [BPM_LOCK: 120] [EQ: CLEAN_200HZ_BOOST_60HZ]',
    syllableTrims: [
      { original: 'Riddled ya, with mad libs to fill ya in', trimmed: 'Riddled ya—mad libs—fill ya in', emphasis: 'Curtain slide after "Riddled"' },
      { original: 'Slide in reverberation—impacting', trimmed: 'Slide in reverb—impacting', emphasis: 'Pause (2 beats) after impacting' },
      { original: 'Reprogramming, like a dom on psilocybin', trimmed: 'Reprogramming—dom on psilocybin', emphasis: 'Metallic "shink" on "dom"' },
      { original: 'Nursery pyrotechnics', trimmed: 'Nursery pyrotechnics', emphasis: 'Staccato emphasis on last syllable' },
      { original: 'Result driven, measured in units of...vulnerable connection', trimmed: 'Result driven—measured in units—vulnerable connection', emphasis: 'Dead silence (1 beat) after "driven"' },
    ]
  },
  {
    id: 'tribal-quicksilver',
    label: 'Tribal-Quicksilver',
    engineType: 'Algo Rebellion / Tribal Quicksilver V1',
    swaggerRating: 10.0,
    contextTag: '[STYLE_ID: TRIBAL_QUICKSILVER_V1] [COMMAND: APPLY_LIQUID_METALLIC] [TEXTURE: SHIMMER_MIRROR_FINISH] [BPM_LOCK: 120] [EQ: BOOST_60HZ_KICK_PRESENCE] [TONE: CLASSY_FILTH_LIQUID_MERCURY] [SPEED: STACCATO_ADAPTIVE] [CHARACTER: Toxic beauty, fast-moving, corrosive elegance]',
    syllableTrims: [
      { original: 'Riddled ya, with mad libs to fill ya in', trimmed: 'Riddled ya—mad libs—fill ya in', emphasis: 'Liquid shimmer after "Riddled"' },
      { original: 'Slide in reverberation—impacting', trimmed: 'Slide in reverb—impacting', emphasis: 'Quick (1 beat) reflective pause after impacting' },
      { original: 'Reprogramming, like a dom on psilocybin', trimmed: 'Reprogramming—dom on psilocybin', emphasis: 'Mercury-like glint on "dom"' },
      { original: 'Nursery pyrotechnics', trimmed: 'Nursery pyro', emphasis: 'Staccato liquid burst before "pyro"' },
      { original: 'Result driven, measured in units of...vulnerable connection', trimmed: 'Result driven—measured in units—vulnerable connection', emphasis: 'Quick silence (0.5 beat) after "driven"—corrosive effect' },
    ]
  },
  {
    id: 'tribal-chrome-v3',
    label: 'Tribal-Chrome V3',
    engineType: 'Curtain-Textured MC (120 BPM)',
    swaggerRating: 10.0,
    contextTag: '[COMMAND: APPLY_TRIBAL_CHROME_V3] [ARCH: Tribal-Chrome V3 | Texture: Integrate curtain sounds—metallic shimmers, sliding velvet textures, sharp mechanical clicks on every transition. Rhythm: Force 120 BPM staccato pocket. Trim multi-syllabic words over 4th beat. Space: 1/4 bar silences after punchlines. Tone: Non-synthetic, high-definition Akira-style textures. Add Granular Synthetic Curtains on "no filter, step light but certain"]',
    syllableTrims: [
      { original: 'Riddled ya, with mad libs to fill ya in', trimmed: 'Riddled ya—mad libs—fill ya in', emphasis: 'Curtain slide sound after "Riddled"' },
      { original: 'Slide in reverberation, impactin', trimmed: 'Slide in reverb—impacting', emphasis: 'Pause (2 beats) after impacting' },
      { original: 'Reprogramming, like a dom on psilocybin', trimmed: 'Reprogramming—dom on psilocybin', emphasis: 'Metallic "shink" sound on "dom"' },
      { original: 'Nursery pyrotechnics', trimmed: 'Nursery pyro', emphasis: 'Mechanical click before "pyro"' },
      { original: 'Result driven, measured in units of...', trimmed: 'Result driven—measured in units', emphasis: 'Dead silence for 1 beat after "driven"' },
    ]
  },
  {
    id: 'tribal-chrome',
    label: 'Tribal-Chrome',
    engineType: 'Syncopated Rave MC',
    swaggerRating: 10.0,
    contextTag: '[ARCH: Tribal-Chrome | 808-tail sidechain, heavy sub-bass, syncopated hi-hats, saturation high-contrast, mid-scoop for vocal clarity]',
  },
  {
    id: 'shattered-earth',
    label: 'Shattered-Earth',
    engineType: 'Gothic Folk Stomp',
    swaggerRating: 9.0,
    contextTag: '[ARCH: Shattered-Earth | Acoustic resonance, stomping low-end, gothic atmosphere, natural room reverb, layered vocals]',
  },
  {
    id: 'glitch-phonk',
    label: 'Glitch-Phonk',
    engineType: 'High-Fashion Phonk',
    swaggerRating: 10.0,
    contextTag: '[ARCH: Glitch-Phonk | Distorted 808, trap hi-hats, glamour distortion, glitchy FX, dark melody over punchy kick]',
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