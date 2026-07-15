/**
 * VALIDATION PROMPT SUITE
 * -----------------------
 * Each entry pairs an instrument/element from freqData with a Suno-ready
 * test prompt designed to ISOLATE that element so spectral analysis can
 * confirm it lands in the expected Hz range.
 *
 * Usage: paste `suno_style` into Suno's style/prompt field.
 *        After render, run spectral analysis and check `expected_hz` vs measured peak.
 *        If measured peak falls outside expected_hz → VALIDATION FAIL → update freqData.
 *
 * Test method: one instrument per render (solo test). No competing elements.
 */

export const VALIDATION_PROMPTS = [

  // ══════════════════════════════════════════════
  // SUB-BASS ZONE (20–100Hz)
  // ══════════════════════════════════════════════
  {
    id: 'sub_pulse',
    element: 'Sub Pulse',
    expected_hz: [20, 60],
    suno_style: 'minimal sub-bass pulse, 20-60Hz sine wave drone, no melody, no drums, pure sub frequency, felt in chest, ambient dark',
    suno_exclude: 'melody, drums, percussion, vocals, high frequencies, bright, airy',
    test_notes: 'Should show a single dominant peak below 60Hz. No content above 200Hz.',
    duration_hint: '30 seconds is enough — sustained tone',
  },
  {
    id: 'heavy_808',
    element: 'Heavy 808',
    expected_hz: [30, 100],
    suno_style: 'lonely 808 bass trap instrumental, single 808 hit repeating, no hi-hats, no melody, dark sub bass, 70 BPM, minimal',
    suno_exclude: 'melody, chords, pads, vocals, bright, airy, midrange',
    test_notes: '808 should peak 30-100Hz. No sustained content above 500Hz.',
    duration_hint: '30 seconds',
  },
  {
    id: 'boom_bap_drums',
    element: 'Boom Bap Drums',
    expected_hz: [60, 150],
    suno_style: 'raw boom bap drum loop, punchy kick and snare only, no bass, no melody, 90 BPM, dry, analog warmth',
    suno_exclude: '808, sub bass, melody, synths, vocals, reverb, airy',
    test_notes: 'Kick transient should peak 60-150Hz. Snare crack above 1kHz.',
    duration_hint: '30 seconds',
  },
  {
    id: 'bowed_upright_bass',
    element: 'Bowed Upright Bass',
    expected_hz: [60, 250],
    suno_style: 'solo bowed upright bass, jazz double bass, sustained low notes, no drums, no accompaniment, warm acoustic resonance, 80 BPM',
    suno_exclude: 'electric bass, slap bass, plucked, drums, melody, high frequencies',
    test_notes: 'Fundamental should sit 60-250Hz. Bow texture (harmonics) may reach 2kHz but peak stays low.',
    duration_hint: '30 seconds',
  },
  {
    id: 'punchy_kick',
    element: 'Punchy Kick',
    expected_hz: [60, 120],
    suno_style: 'isolated kick drum loop, single punchy kick hitting every beat, no bass, no melody, no vocals, 120 BPM, tight transient',
    suno_exclude: '808, sub bass, melody, synths, vocals, reverb',
    test_notes: 'Kick peak should land 60-120Hz. Transient click may appear 3-5kHz but energy stays in bass.',
    duration_hint: '20 seconds',
  },

  // ══════════════════════════════════════════════
  // BASS ZONE (80–500Hz)
  // ══════════════════════════════════════════════
  {
    id: 'warm_bass',
    element: 'Warm Bass / Pluck Bass',
    expected_hz: [80, 500],
    suno_style: 'solo warm bass guitar, fingerstyle electric bass, groovy bassline, no drums, no chords, no vocals, warm round tone, 90 BPM',
    suno_exclude: '808, sub bass, drums, melody, synths, vocals, distorted, bright',
    test_notes: 'Bass fundamental 80-500Hz. Pick attack transients may reach 1-2kHz but energy concentrated below 500Hz.',
    duration_hint: '30 seconds',
  },
  {
    id: 'sidechained_808',
    element: 'Sidechained 808',
    expected_hz: [30, 80],
    suno_style: 'trap instrumental, single sidechained 808 bass pumping with kick, no melody, no vocals, minimal, dark, 140 BPM halftime',
    suno_exclude: 'melody, chords, pads, vocals, bright, airy, midrange content',
    test_notes: '808 should duck on kick hits (pumping). Peak 30-80Hz. Pumping pattern visible in energy curve.',
    duration_hint: '30 seconds',
  },

  // ══════════════════════════════════════════════
  // LOW-MID ZONE (150–900Hz)
  // ══════════════════════════════════════════════
  {
    id: 'female_baritone_vocal',
    element: 'Female Baritone Vocal',
    expected_hz: [100, 350],
    suno_style: 'solo female baritone vocal, a cappella, low register singing, no instruments, no reverb, dry, warm chest voice, sustained notes',
    suno_exclude: 'instruments, music, reverb, airy, bright, high soprano, autotune',
    test_notes: 'Vocal fundamental 100-350Hz. Harmonics reach 3-5kHz but fundamental stays low-mid.',
    duration_hint: '30 seconds',
  },
  {
    id: 'guitar_chug',
    element: 'Guitar Body / Chug',
    expected_hz: [150, 900],
    suno_style: 'solo rhythm guitar chugs, palm-muted power chords, metal rhythm guitar, no drums, no bass, no vocals, tight chug, 120 BPM',
    suno_exclude: 'lead guitar, melody, drums, bass, vocals, clean tone, reverb',
    test_notes: 'Chug body 150-900Hz. Pick attack may reach 2-5kHz but chug energy stays low-mid.',
    duration_hint: '30 seconds',
  },
  {
    id: 'acoustic_guitar_strummed',
    element: 'Acoustic Guitar (Strummed)',
    expected_hz: [150, 2500],
    suno_style: 'solo strummed acoustic guitar, steel string acoustic, warm strumming pattern, no vocals, no drums, no bass, natural wood body, 80 BPM',
    suno_exclude: 'electric guitar, distortion, drums, bass, vocals, reverb, digital',
    test_notes: 'Body 150-900Hz, pick/strum attack 2-5kHz. Full-range acoustic tone. Peak should be in body range.',
    duration_hint: '30 seconds',
  },
  {
    id: 'acoustic_guitar_fingerpicking',
    element: 'Acoustic Guitar (Fingerpicking)',
    expected_hz: [200, 1800],
    suno_style: 'solo fingerpicked acoustic guitar, delicate fingerpicking pattern, steel string, no vocals, no drums, no bass, intimate, warm, 70 BPM',
    suno_exclude: 'strumming, electric guitar, distortion, drums, bass, vocals, reverb',
    test_notes: 'Notes 200-1800Hz. Finger attack transients 2-4kHz. Should be warmer/narrower than strummed variant.',
    duration_hint: '30 seconds',
  },
  {
    id: 'wooden_snare',
    element: 'Wooden Snare',
    expected_hz: [150, 3000],
    suno_style: 'solo snare drum loop, wooden snare, dry crack, no kick, no bass, no melody, marching snare pattern, 100 BPM',
    suno_exclude: 'electronic snare, 808, bass, melody, vocals, reverb, electronic drums',
    test_notes: 'Snare body 150-500Hz, crack 1-3kHz. Wide range but no sustained low-end.',
    duration_hint: '20 seconds',
  },
  {
    id: 'ghost_notes',
    element: 'Ghost Notes / Brushes',
    expected_hz: [150, 2500],
    suno_style: 'solo drum brushes, jazz brushwork, ghost notes on snare, no kick, no bass, no melody, soft dynamic, swung, 90 BPM',
    suno_exclude: 'heavy drums, loud, sharp, electronic, 808, bass, melody, vocals',
    test_notes: 'Brush texture 150-2500Hz. Soft, diffuse energy. No sharp transient peaks.',
    duration_hint: '30 seconds',
  },
  {
    id: 'slide_guitar',
    element: 'Slide Guitar / Delta Blues',
    expected_hz: [200, 2500],
    suno_style: 'solo slide guitar, delta blues bottleneck slide, acoustic resonator guitar, no vocals, no drums, no bass, raw, 80 BPM',
    suno_exclude: 'clean electric, digital, distortion, drums, bass, vocals, reverb',
    test_notes: 'Slide fundamental 200-2500Hz. Bottle-neck sustain gives smooth glissando, no sharp attack.',
    duration_hint: '30 seconds',
  },
  {
    id: 'warm_pad',
    element: 'Warm Pad',
    expected_hz: [400, 1200],
    suno_style: 'solo warm synth pad, sustained chord, lush analog pad, no drums, no bass, no melody, no vocals, ambient, slow attack, 60 BPM',
    suno_exclude: 'harsh, digital, cold, drums, bass, melody, vocals, bright, piercing',
    test_notes: 'Pad energy 400-1200Hz. Slow attack (no transient). Sustained, diffuse.',
    duration_hint: '30 seconds',
  },
  {
    id: 'industrial_synth',
    element: 'Industrial Synth',
    expected_hz: [300, 800],
    suno_style: 'solo industrial synth texture, metallic machine hum, cold processed tone, no drums, no melody, no vocals, dark, mechanical, 100 BPM',
    suno_exclude: 'warm, lush, organic, melodic, drums, vocals, bright, airy',
    test_notes: 'Synth texture 300-800Hz. Should feel cold/metallic. No melodic content, just texture.',
    duration_hint: '30 seconds',
  },

  // ══════════════════════════════════════════════
  // MID ZONE (800Hz–5kHz)
  // ══════════════════════════════════════════════
  {
    id: 'electric_piano',
    element: 'Electric Piano / Keys',
    expected_hz: [250, 3000],
    suno_style: 'solo electric piano, Rhodes-style EP, jazzy chord progression, no drums, no bass, no vocals, warm bell-like tone, 80 BPM',
    suno_exclude: 'acoustic piano, thin, weak attack, drums, bass, vocals, distorted',
    test_notes: 'EP fundamental 250-1000Hz, bell tine 2-3kHz. Warm midrange tone.',
    duration_hint: '30 seconds',
  },
  {
    id: 'brass_fanfare',
    element: 'Brass Fanfare / Horns',
    expected_hz: [300, 4000],
    suno_style: 'solo brass section, trumpet and trombone fanfare, stabs and sustained notes, no drums, no bass, no vocals, bright bold brass, 100 BPM',
    suno_exclude: 'soft, quiet, muted, drums, bass, vocals, electronic, synth',
    test_notes: 'Brass fundamental 300-1000Hz, overtone series to 4kHz. Bold, forward.',
    duration_hint: '30 seconds',
  },
  {
    id: 'banjo_fingerpicked',
    element: 'Banjo (Fingerpicked)',
    expected_hz: [300, 4500],
    suno_style: 'solo fingerpicked banjo, bluegrass roll pattern, 5-string banjo, no vocals, no drums, no bass, bright plucky tone, 120 BPM',
    suno_exclude: 'electric, distorted, bassy, drums, bass, vocals, muffled',
    test_notes: 'Banjo body 300-1000Hz, pluck attack 2-4.5kHz. Bright, articulate.',
    duration_hint: '30 seconds',
  },
  {
    id: 'shimmering_harp',
    element: 'Shimmering / Crystalline Harp',
    expected_hz: [800, 2000],
    suno_style: 'solo shimmering synth harp, crystalline plucked arpeggios, glassy plucks, no drums, no bass, no vocals, ethereal shimmer, 100 BPM',
    suno_exclude: 'dark, muffled, hollow, drums, bass, vocals, warm pad',
    test_notes: 'Harp plucks 800-2000Hz. Crystalline quality means energy concentrated in this narrow band. Glass-like.',
    duration_hint: '30 seconds',
  },
  {
    id: 'filtered_noise_riser',
    element: 'Filtered Noise Riser',
    expected_hz: [1000, 8000],
    suno_style: 'solo filtered noise riser, white noise sweep ascending, no melody, no drums, no vocals, rising tension, electronic, 120 BPM build',
    suno_exclude: 'static, flat, constant, melodic, drums, vocals, bass',
    test_notes: 'Noise energy sweeps 1-8kHz. Should be a rising band, not a static frequency.',
    duration_hint: '15-20 seconds (build + release)',
  },
  {
    id: 'toy_piano',
    element: 'Toy Piano / Music Box',
    expected_hz: [1500, 5000],
    suno_style: 'solo toy piano melody, music box tinkle, delicate high notes, no drums, no bass, no vocals, childlike, whimsical, 90 BPM',
    suno_exclude: 'dark, heavy, distorted, drums, bass, vocals, low frequencies',
    test_notes: 'Toy piano tines 1.5-5kHz. Thin, bell-like, high register only.',
    duration_hint: '30 seconds',
  },

  // ══════════════════════════════════════════════
  // HI-MID / INTIMACY ZONE (2kHz–5kHz)
  // ══════════════════════════════════════════════
  {
    id: 'intimate_vocal',
    element: 'Intimate Vocal (Close-Mic)',
    expected_hz: [2000, 5000],
    suno_style: 'solo intimate female vocal, close-mic whisper singing, a cappella, breathy, no instruments, no reverb, dry, personal, 70 BPM',
    suno_exclude: 'distant, washed-out, reverb-heavy, instruments, drums, bass, belted, loud',
    test_notes: 'Vocal presence 2-5kHz. Breathy consonants. Fundamental may be 200-400Hz but intimacy zone is 2-5kHz.',
    duration_hint: '30 seconds',
  },
  {
    id: 'dry_vocal',
    element: 'Dry Vocal (Bone Dry)',
    expected_hz: [2000, 5000],
    suno_style: 'solo dry rap vocal, bone dry male vocal, no reverb, no delay, a cappella, aggressive, forward, in-your-face, 90 BPM',
    suno_exclude: 'lush reverb, airy, ethereal, instruments, drums, bass, washed out, distant',
    test_notes: 'Vocal forward 2-5kHz. No reverb tail. Dry = no decay in air band (8-18kHz).',
    duration_hint: '30 seconds',
  },
  {
    id: 'breathy_whisper_vocal',
    element: 'Breathy / Whisper Vocal',
    expected_hz: [2000, 4000],
    suno_style: 'solo breathy whisper vocal, a cappella, ASMR whisper singing, no instruments, no reverb, airy breath, intimate, 60 BPM',
    suno_exclude: 'belted, processed, dry and distant, instruments, drums, bass, loud',
    test_notes: 'Breathiness peaks 2-4kHz. Airy sibilance. No low-end fundamental dominance.',
    duration_hint: '30 seconds',
  },
  {
    id: 'crisp_percussion',
    element: 'Crisp Percussion (Articulate)',
    expected_hz: [2000, 6000],
    suno_style: 'solo crisp percussion loop, articulate shaker and tambourine, no kick, no bass, no melody, tight, defined, 120 BPM',
    suno_exclude: 'dull, washy, undefined, bass, 808, melody, vocals, muffled',
    test_notes: 'Percussion transients 2-6kHz. Sharp, defined hits. No low-end.',
    duration_hint: '20 seconds',
  },

  // ══════════════════════════════════════════════
  // PRESENCE / EDGE ZONE (4kHz–10kHz)
  // ══════════════════════════════════════════════
  {
    id: 'vocal_chop_staccato',
    element: 'Vocal Chop (Staccato)',
    expected_hz: [4000, 8000],
    suno_style: 'solo vocal chops, staccato vocal fragments, cut-up vocal samples, no drums, no bass, no melody, sharp transient chops, 140 BPM',
    suno_exclude: 'sustained, legato, reverb-heavy, smooth, bass, melody, drums, airy',
    test_notes: 'Chop transients 4-8kHz. Sharp cuts, no sustain. Should look like spiky peaks.',
    duration_hint: '20 seconds',
  },
  {
    id: 'analog_hiss',
    element: 'Analog Hiss / Tape Texture',
    expected_hz: [4000, 12000],
    suno_style: 'solo analog tape hiss, vinyl crackle and hiss, no melody, no drums, no vocals, continuous noise floor, lo-fi texture, ambient',
    suno_exclude: 'clean, digital, noise-free, melody, drums, vocals, bass',
    test_notes: 'Hiss 4-12kHz. Continuous floor (not intermittent). Should be a flat band, not spiky.',
    duration_hint: '30 seconds',
  },
  {
    id: 'tight_trap_hats',
    element: 'Tight Trap Hats',
    expected_hz: [6000, 10000],
    suno_style: 'solo trap hi-hat pattern, tight crisp hi-hats, rolling hats, no kick, no bass, no melody, no vocals, 140 BPM halftime, sharp',
    suno_exclude: 'splashy, washy cymbals, bass, 808, melody, vocals, reverb',
    test_notes: 'Hat transients 6-10kHz. Should snap, not splash. No cymbal wash.',
    duration_hint: '20 seconds',
  },
  {
    id: 'hihat_detail',
    element: 'Hi-Hat Detail / Cymbal Wash',
    expected_hz: [5000, 14000],
    suno_style: 'solo hi-hat and cymbal pattern, detailed cymbal work, open hats and ride, no kick, no bass, no melody, no vocals, jazz drumming, 120 BPM',
    suno_exclude: 'dull, muffled, low-end heavy, bass, 808, melody, vocals',
    test_notes: 'Cymbal energy 5-14kHz. Wider than trap hats — includes wash and sustain.',
    duration_hint: '30 seconds',
  },
  {
    id: 'shimmer_sparkle',
    element: 'Shimmer / Sparkle',
    expected_hz: [6000, 12000],
    suno_style: 'solo shimmering sparkle, high frequency glitter, bell-like high arpeggios, no drums, no bass, no vocals, ethereal high, 100 BPM',
    suno_exclude: 'dark, dull, muffled, bass, drums, vocals, low frequencies',
    test_notes: 'Sparkle 6-12kHz. All energy in the top octave. No low-end content.',
    duration_hint: '30 seconds',
  },

  // ══════════════════════════════════════════════
  // AIR ZONE (10kHz–20kHz)
  // ══════════════════════════════════════════════
  {
    id: 'airy_ethereal',
    element: 'Airy / Ethereal',
    expected_hz: [10000, 18000],
    suno_style: 'solo airy ethereal synth, high frequency pad, angelic air, no drums, no bass, no melody, no vocals, open space, 60 BPM',
    suno_exclude: 'dry, dead room, bone dry vocal, bass, drums, vocals, dark, muffled',
    test_notes: 'Air 10-18kHz. Should be diffuse, sustained. No transient peaks.',
    duration_hint: '30 seconds',
  },
  {
    id: 'lush_reverb_tails',
    element: 'Lush Reverb Tails',
    expected_hz: [8000, 18000],
    suno_style: 'solo piano chord with lush reverb tail, grand piano with hall reverb, sustained decay, no drums, no bass, no vocals, ambient, 60 BPM',
    suno_exclude: 'cold stop, hard cut, dry mix, drums, bass, vocals, no reverb',
    test_notes: 'Reverb tail decay 8-18kHz. Should fade gradually, not cut abruptly. Check decay envelope.',
    duration_hint: '30 seconds',
  },

  // ══════════════════════════════════════════════
  // VALIDATED POCKETS (evidence-backed, priority)
  // ══════════════════════════════════════════════
  {
    id: 'vp_deep_808_kick',
    element: 'Validated: Deep 808 Kick',
    expected_hz: [60, 150],
    suno_style: 'solo deep 808 kick, single 808 kick repeating, saturated, dark, industrial weight, no melody, no vocals, 100 BPM',
    suno_exclude: 'melody, chords, pads, vocals, bright, airy, midrange',
    test_notes: 'Validated on "Ghost of Good Intent" — peak should match 60-150Hz pocket.',
    duration_hint: '20 seconds',
  },
  {
    id: 'vp_near_whisper_vocal',
    element: 'Validated: Near-Whisper Vocal',
    expected_hz: [2000, 4000],
    suno_style: 'solo near-whisper vocal, bone dry intimacy, a cappella, no instruments, no reverb, forward, close, personal, 70 BPM',
    suno_exclude: 'distant, reverb, instruments, drums, bass, belted, airy, ethereal',
    test_notes: 'Validated on "Ghost of Good Intent" — presence should match 2-4kHz pocket.',
    duration_hint: '30 seconds',
  },
  {
    id: 'vp_vocal_chop_staccato',
    element: 'Validated: Vocal Chop Staccato',
    expected_hz: [4000, 8000],
    suno_style: 'solo staccato vocal chops, sharp transient vocal fragments, cut-up, no drums, no bass, no melody, 140 BPM',
    suno_exclude: 'sustained, legato, reverb-heavy, bass, melody, drums, airy',
    test_notes: 'Validated on "Ghost of Good Intent" — transient peaks should match 4-8kHz pocket.',
    duration_hint: '20 seconds',
  },
  {
    id: 'vp_kick',
    element: 'Validated: Kick (delta-0)',
    expected_hz: [40, 100],
    suno_style: 'solo kick drum, single kick on every beat, no bass, no melody, no vocals, punchy, 120 BPM',
    suno_exclude: '808, sub bass, melody, synths, vocals, reverb',
    test_notes: 'Validated on "Ladies Night" — peak should match 40-100Hz pocket.',
    duration_hint: '20 seconds',
  },
  {
    id: 'vp_sub_bass',
    element: 'Validated: Sub Bass (delta-0)',
    expected_hz: [30, 90],
    suno_style: 'solo sub bass, deep low frequency drone, sustained sub, no melody, no drums, no vocals, dark, 60 BPM',
    suno_exclude: 'melody, drums, percussion, vocals, high frequencies, bright, airy',
    test_notes: 'Validated on "Ladies Night" — peak should match 30-90Hz pocket.',
    duration_hint: '30 seconds',
  },
  {
    id: 'vp_wooden_snare',
    element: 'Validated: Wooden Snare (delta-0)',
    expected_hz: [150, 3000],
    suno_style: 'solo wooden snare, marching snare pattern, dry crack, no kick, no bass, no melody, 100 BPM',
    suno_exclude: 'electronic snare, 808, bass, melody, vocals, reverb, electronic drums',
    test_notes: 'Validated on "Ladies Night" — body+crack should match 150-3000Hz pocket.',
    duration_hint: '20 seconds',
  },
  {
    id: 'vp_ghost_notes',
    element: 'Validated: Ghost Notes (delta-0)',
    expected_hz: [150, 2500],
    suno_style: 'solo jazz brushwork, ghost notes on snare, soft dynamics, no kick, no bass, no melody, swung, 90 BPM',
    suno_exclude: 'heavy drums, loud, sharp, electronic, 808, bass, melody, vocals',
    test_notes: 'Validated on "Ladies Night" — brush texture should match 150-2500Hz pocket.',
    duration_hint: '30 seconds',
  },
  {
    id: 'vp_vocals',
    element: 'Validated: Vocals (delta-0)',
    expected_hz: [180, 5000],
    suno_style: 'solo lead vocal, a cappella, mixed register singing, no instruments, no reverb, dry, expressive, 80 BPM',
    suno_exclude: 'instruments, music, reverb, airy, ethereal, autotune, heavy processing',
    test_notes: 'Validated on "Ladies Night" — full vocal range should match 180-5000Hz pocket.',
    duration_hint: '30 seconds',
  },
];

// Quick-access helpers
export const getPromptById = (id) => VALIDATION_PROMPTS.find(p => p.id === id);
export const getPromptsByZone = (zoneName) => {
  const zoneMap = {
    'sub-bass': [20, 100],
    'bass': [80, 500],
    'low-mid': [150, 900],
    'mid': [800, 5000],
    'hi-mid': [2000, 5000],
    'presence': [4000, 10000],
    'air': [10000, 20000],
  };
  const range = zoneMap[zoneName];
  if (!range) return [];
  return VALIDATION_PROMPTS.filter(p =>
    p.expected_hz[0] >= range[0] && p.expected_hz[1] <= range[1]
  );
};