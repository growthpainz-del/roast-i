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
      flexibility_index: 0.2,
      applyAllTags: '[SFX: Metallic Curtain Slide] [TEXTURE: CHROME_REBELLION] [EQ: 200HZ_BOOST_60HZ]',
      sunoIntro: "Rough the edge, dance with fire. Glide by, tease the line. Riddled ya—mad libs—fill ya in. Crush the beat, truth I speak. Answer key provided just to wake ya",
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
      flexibility_index: 0.5,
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
      flexibility_index: 0.2,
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
      flexibility_index: 0.3,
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
      flexibility_index: 0.7,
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
      flexibility_index: 0.4,
      applyAllTags: '[SFX: Bit-crushed Distortion Spike] [TEXTURE: GLITCH_STUTTER] [808: GLAMOUR_DISTORT]',
      syllableTrims: [
        { original: 'phenomenal', trimmed: "phen'menal", emphasis: 'Glitch-stutter delivery — trap grid lock' },
        { original: 'criminal', trimmed: "crim'nal", emphasis: 'Drop center — phonk dark pocket' },
      ],
    }
  },
  {
    id: 'arch_steel_wingz_v2',
    label: 'Steel Wings V45',
    engineType: 'Industrial Folktronica V45 [GOLD-LOCK]',
    swaggerRating: 10.0,
    contextTag: '[STYLE_ID: STEEL_WINGS_V45] [STYLE_INTEGRITY: GOLD-LOCK] [STATUS: MASTER_FILE_LOCKED] [BPM_LOCK: 140] [VOCAL_SHIELDING: MAXIMUM_BONE-DRY] [LOW_END: INDUSTRIAL_STOMP] | Style: 140 BPM, HEAVY SUITCASE DRUM STOMP, GRITTY ACOUSTIC GUITAR STABS, High-Compression 808 Kick, Overdriven Folktronica, Industrial Percussion, Wood-block Syncopation, Distorted Male Vocals, LUSH ETHEREAL CHORAL STACKS (CHORUS ONLY), Sharp Transients, NO SYNTH PADS, BONE-DRY CENTERED MONO VOCALS, Shimmering Reverb Trails on Chorus, Sudden Cold Stop. | MASTERS: [A_CLEAN: https://suno.com/s/zQe7sJBUX71FQ7q9] [B_GRIT: https://suno.com/s/3nZ59pg23qgja5GK] | PARENT_ARCH: Glitch-Stomp Rebellion | QC: Pocket-Test + Vocal-Test + Cold-Stop-Tail',
    dna: {
      bpm: 140,
      flexibility_index: 0.6,
      styleSignature: 'Industrial_Ethereal',
      dnaMapping: {
        primaryDriver: 'Industrial_Stomp',
        secondaryDriver: 'Ethereal_Wash',
        flexibilityIndex: 0.6,
        radioHitThreshold: 0.95,
      },
      syllableTrimConfig: {
        targetCap: 9,
        strictness: 'moderate',
        preferredMeter: 'Iambic_Tetrameter',
        velocityCurve: 'aggressive_stomp',
      },
      applyAllTags: '[SFX: Industrial Suitcase Stomp] [VOCAL: BONE_DRY_MONO] [LOW_END: HIGH_COMP_808_KICK] [FLEX: INDUSTRIAL_STOMP+ETHEREAL_BREATHE]',
      syllableTrims: [
        { original: 'industrial', trimmed: "indus'trial", emphasis: '140 BPM stomp — steel wings pocket' },
        { original: 'together', trimmed: "to-geth'r", emphasis: 'Folktronica elision — wood-block lock' },
        { original: 'surrender', trimmed: "surren'der", emphasis: 'Bone-dry mono — cold stop landing' },
        { original: 'ethereal', trimmed: "eth'real", emphasis: 'Chorus breath — let it float (flex zone)' },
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
      flexibility_index: 0.3,
      applyAllTags: '[SFX: Woody Percussion Impact] [TEXTURE: STATIC_SATURATION] [VOCAL: PANNED_LAYERS]',
      syllableTrims: [
        { original: 'rebellion', trimmed: "rebel'ion", emphasis: 'Kinetic stomp — hard-lock 140 grid' },
        { original: 'electricity', trimmed: "elec'icity", emphasis: 'Glitch-drop — folktronica snap pocket' },
      ],
    }
  },
  // ─── Feed 'Em to the Sharks ───────────────────────────────────────
  {
    id: 'arch_feed_em_sharks_v4',
    label: "Feed 'Em to the Sharks",
    engineType: 'Industrial Dark Trap / Dark Folk [SEED: Stage 4 — Master Tech Set]',
    swaggerRating: 9.8,
    contextTag: '[STYLE_ID: FEED_EM_SHARKS_V4] [SEED_STAGE: 4] [STATUS: MASTER_TECH_SET] [BPM_LOCK: 95] [VOCAL: MUMBLE_WHISPER — bone-dry, cinematic dread delivery] [RHYTHMIC_SPINE: TRIBAL_RITUAL_PERCUSSION + STACCATO_CELLO_ENGINE] [LOW_END: SIDECHAINED_SUB_BASS + DETUNED_METALLIC_NU_METAL_BASS_CLACK] [ENGINE: INDUSTRIAL_DARK_TRAP / DARK_FOLK] [SILENCE: SURGICAL_3SEC_VACUUM] [STYLE: Dark folk intro, tribal ritual percussion, detuned metallic nu-metal bass clack, staccato cello orchestration, Jaws-style chromatic pulsing, industrial dark trap, 808 kick, mumble-whisper vocals, 95 BPM, cinematic dread, vacuum silences]',
    dna: {
      bpm: 95,
      flexibility_index: 0.3,
      styleSignature: 'Industrial_DarkTrap_Folk',
      dnaMapping: {
        primaryDriver: 'Dark_Trap_Triplet_Flow',
        secondaryDriver: 'Staccato_Cello_Engine',
        flexibilityIndex: 0.3,
        radioHitThreshold: 0.89,
      },
      syllableTrimConfig: {
        targetCap: 8,
        strictness: 'strict',
        preferredMeter: 'Dark_Trap_Triplet',
        velocityCurve: 'cinematic_dread',
      },
      applyAllTags: '[SFX: Surgical Silence 3sec Vacuum] [VOCAL: MUMBLE_WHISPER_DRY] [LOW_END: SIDECHAINED_SUB_808] [TEXTURE: METALLIC_BASS_CLACK] [CELLO: STACCATO_ENGINE]',
      syllableTrims: [
        { original: 'museums', trimmed: 'muze-EEumms', emphasis: '95 BPM dark trap — phonetic distortion lock' },
        { original: 'heirs', trimmed: 'Heirzz', emphasis: 'Metallic clack landing — cinematic dread' },
        { original: 'wide open', trimmed: 'Wyde OhPinnnn', emphasis: 'Vowel stretch — vacuum silence entry' },
        { original: 'duct tape', trimmed: 'Ducck tape', emphasis: 'Hard consonant — tribal percussion snap' },
        { original: 'survives', trimmed: "SurV'eyes", emphasis: 'Staccato cello lock — dark folk grid' },
      ],
    }
  },
  // ─── Takers & Snakes ──────────────────────────────────────────────
  {
    id: 'arch_takers_snakes_v1',
    label: 'Takers & Snakes',
    engineType: 'Sour Cherry Trap / Heavy Boom Bap Weight [MPC-60 SWING]',
    swaggerRating: 9.9,
    contextTag: '[STYLE_ID: TAKERS_SNAKES_V1] [PHONETIC_ARCHITECTURE: COMPLETE] [BPM_LOCK: 140] [SWING: MPC_60] [VOCAL_VERSES: STRICT_CONFIDENT_RAP] [VOCAL_CHORUS: CATCHY_MELODIC_HOOK] [ENGINE: SOUR_CHERRY_TRAP / HEAVY_BOOM_BAP] [SFX: TRIPLE_SNARE_ROLL — trigger: "Do you know where the snare is?! Right here! Then hit it!!"] [PHONETIC_ANCHORS: Be-Leaf-The-Glimpse | One-Thing-Shoe-Er | Fay-Kerz-Faw-Reals]',
    dna: {
      bpm: 140,
      flexibility_index: 0.25,
      styleSignature: 'SourCherry_BoomBap',
      dnaMapping: {
        primaryDriver: 'Sour_Cherry_Trap',
        secondaryDriver: 'Heavy_Boom_Bap',
        flexibilityIndex: 0.25,
        radioHitThreshold: 0.93,
      },
      syllableTrimConfig: {
        targetCap: 9,
        strictness: 'strict',
        preferredMeter: 'Boom_Bap_Swing_Pocket',
        velocityCurve: 'mpc60_swing',
      },
      applyAllTags: '[SFX: Triple Snare Roll Trigger] [VOCAL: CONFIDENT_RAP_DRY] [LOW_END: HEAVY_BOOM_BAP_808] [SWING: MPC_60_GRID] [PHONETIC: SOUR_CHERRY_ANCHORS]',
      syllableTrims: [
        { original: 'believe the glimpse', trimmed: 'Be Leaf the glimpse', emphasis: '140 BPM boom bap — phonetic anchor lock' },
        { original: 'one thing sure', trimmed: "one thing shoe'er", emphasis: 'MPC-60 swing pocket — compressed vowel' },
        { original: 'fakers for real', trimmed: 'Fay-Kers Faw Reals', emphasis: 'Sour Cherry snap — hook delivery' },
      ],
    }
  },
  // ─── Alias Only ───────────────────────────────────────────────────
  {
    id: 'arch_alias_only_v1',
    label: 'Alias Only',
    engineType: 'Smooth Calculated / Effortless Chill Swagger',
    swaggerRating: 9.4,
    contextTag: '[STYLE_ID: ALIAS_ONLY_V1] [ENGINE: SMOOTH_CALCULATED] [VOCAL: EFFORTLESS_CHILL_SWAGGER — smooth, no pitch correction, no warping] [LOW_END: THICK_ANALOG_SUB_HARMONIC_RUMBLE] [TEXTURE: ANALOG_SATURATION + FUNK_WHISTLE_HOOK] [STYLE: HARD START DEEP SUSTAINED_SUB_HARMONIC RUMBLE THICK ANALOG_C FUNK_WHISTLE HOOK VOCAL SMOOTH EFFORTLESS_CHILL] [PHONETIC_SIG: Ay-Deus ay ay ay ay pwn Leigh]',
    dna: {
      bpm: 95,
      flexibility_index: 0.7,
      styleSignature: 'Smooth_Chill_Funk',
      dnaMapping: {
        primaryDriver: 'Sub_Harmonic_Rumble',
        secondaryDriver: 'Funk_Whistle_Hook',
        flexibilityIndex: 0.7,
        radioHitThreshold: 0.87,
      },
      syllableTrimConfig: {
        targetCap: 10,
        strictness: 'loose',
        preferredMeter: 'Smooth_Chill_Pocket',
        velocityCurve: 'effortless_swing',
      },
      applyAllTags: '[SFX: Sub Harmonic Rumble Hard Start] [VOCAL: SMOOTH_DRY_CHILL] [LOW_END: THICK_ANALOG_BASS] [TEXTURE: FUNK_WHISTLE_SATURATION]',
      syllableTrims: [
        { original: 'adios', trimmed: 'Ay-Deus', emphasis: 'Phonetic signature — effortless chill pocket' },
        { original: 'only', trimmed: 'pwn Leigh', emphasis: 'Smooth calculated — analog warmth lock' },
      ],
    }
  },
  // ─── Blue Dance Shackles Branch ───────────────────────────────────
  {
    id: 'arch_night_hound_v1',
    label: 'Blue Dance Shackles',
    engineType: 'Blues-Alternative / House Hybrid [BRANCH: Steel Wingz v48]',
    swaggerRating: 9.6,
    contextTag: '[STYLE_ID: ARCH_NIGHT_HOUND_V1] [PARENT: STEEL_WINGZ_V2] [STATUS: BRANCHED_v48] [BPM_LOCK: 90] [SWING_FEEL: ON] [VOCAL: RASPY_BARITONE — Everlast_grit / Vedder_soul — bone-dry centered mono, no pitch correction] [RHYTHMIC_SPINE: ACOUSTIC_SLAP_LOOP_STATION] [LOW_END: BLUES_HOUSE_KICK — organic percussive thud, no synthetic 808 sub-sweep] [ENGINE: BLUES_HOUSE / INDUSTRIAL_ACOUSTIC_HYBRID] | Style: 90 BPM stomp-and-swing groove, mechanical loop-pedal repetition, acoustic guitar slabs with distorted edge, percussive hand-clap backbeat, dusty lo-fi room reverb on verses, slow-burning swell into chorus, no fast-trap grid — every beat has weight and breath. Vocal delivery: drawn-out soulful phrasing, syllables land on the stomp not the grid. Cold stop endings. | CONTRAST_NOTE: NOT 140 BPM Intellectual Trap. NOT synthetic sub-bass heartbeat. NOT bone-dry cyber-noir. This is grit, soul, and swing. | DNA_NOTE: Mutated from Steel_Wingz Industrial_Stomp — engine fully replaced with Blues_House_Hybrid / Robotic_Ed_Sheeran logic.',
    dna: {
      bpm: 90,
      flexibility_index: 0.55,
      styleSignature: 'Blues_House_Hybrid',
      dnaMapping: {
        primaryDriver: 'Blues_House_Stomp',
        secondaryDriver: 'Gritty_Loop_Station',
        flexibilityIndex: 0.55,
        radioHitThreshold: 0.88,
      },
      syllableTrimConfig: {
        targetCap: 9,
        strictness: 'moderate',
        preferredMeter: 'Blues_Swing_Pocket',
        velocityCurve: 'swing_stomp',
      },
      applyAllTags: '[SFX: Blues House Kick Stomp] [VOCAL: GRIT_BARITONE_DRY] [LOW_END: BLUES_SWING_808] [TEXTURE: LO_FI_LOOP_WARMTH]',
      syllableTrims: [
        { original: 'shackles', trimmed: "shack'ls", emphasis: '90 BPM swing pocket — blues snap' },
        { original: 'dancing', trimmed: "danc'n", emphasis: 'Grit elision — loop-station lock' },
        { original: 'freedom', trimmed: "free-DOM", emphasis: 'Accent the landing — Vedder baritone' },
        { original: 'remember', trimmed: "re-MEM'r", emphasis: 'Swing compress — blues house stomp' },
      ],
    }
  },
  // ─── 2 G00D — Delta Kick-Scratch Frenzy ──────────────────────────
  {
    id: 'arch_delta_kick_scratch_frenzy_v1',
    label: '2 G00D',
    engineType: 'Delta Kick-Scratch Series / Boom Bap Island-MC [HOUSE_STYLE — v1.0: 2 G00D | v1.2: DeF1@nt 1]',
    swaggerRating: 9.7,
    contextTag: '[STYLE_ID: ARCH_DELTA_KICK_SCRATCH_FRENZY_V1] [SERIES: DELTA_KICK_SCRATCH_EP] [TRACKS: v1.0=2_G00D(Electric Piano / Clean Flow / Frenzy) | v1.2=DeF1@nt_1(Snarling Slide Guitar / Aggressive Trims / Frenzy)] [REVISION: 26] [DATE: 2026-03-02] [STATUS: MASTER_VAULTED] [COMPLETION: 100%] [IMPROVEMENT: 100%] [SYLLABLE_ARCH: MACHETE_RULE+STUTTER_BUFFER+ISLAND_PIVOT] [PHRASE_MAP: verse_1_hook="Check\'n my phone, Starred and fave-ritted" 10syl | build_transition="Whole attentive we" 5syl | vocal_stretch="if I\'m dreaminnnnn?(Don\'t wake me)" 7syl | chorus_sig="He ain ain aint…Hes 2 G00D" 7syl] [STATUS: ACTIVE_VAULTED] [BPM_LOCK: 110] [VOCAL: ENERGETIC_FEMALE_ISLAND_MC — Island flair, loose syllable swagger, no pitch correction] [RHYTHMIC_SPINE: BOOM_BAP_DELTA_BREAK — percussive acoustic body-slaps + heavy drum break] [LOW_END: COMPLEX_SUB_BASS_LICKS — lo-fi stable stabs + high-fidelity sub licks] [ENGINE: DELTA_BLUES / BOOM_BAP / ISLAND_MC_HYBRID] [SFX_PALETTE: DJ_RECORD_SCRATCH, CASH_REGISTER_CHING, STACCATO_BRASS_FANFARE, DRY_AUDIBLE_YAWN, SEDUCTIVE_GASP, DISTORTED_MEGAPHONE, STEREO_PANNING_ECHO, WET_ELECTRIC_SLIDE, HEAVY_INDUSTRIAL_METAL_PERC, LOW_FREQ_BASS_GROWL, HIGH_FREQ_SYNTH_WHISTLE, BOOM_BAP_DRUM_ABRUPT_STOP, SHIMMERING_REVERB_DELTA_FADE, FINAL_DISTANT_CASH_REGISTER_PING] | Style: 110 BPM Delta Blues compressed slide guitar riffs over heavy Boom Bap drum break with dance percussion. Deep sultry 4/4 electronic dance pulse. Energetic female island-flair MC rapper vocals. Tremolo funky electric piano. Lo-fi stable stabs with high-fidelity complex sub-bass licks. DJ record scratching and staccato brass. Moody, fun, hypnotic, swaggering. High-pass filter @ 250Hz — NO REVERB MUD — dry intimate proximity. | VOCAL_NOTE: Breathy stutter-echo on intro. Spoken ad-libs ("no thank you!"). Seductive gasps. Megaphone filter on "pay attention!" | STRUCTURE: Intro (sub-bass swell + body-slaps) → Verse 1 → Build (funky synth-bass + finger snaps) → Chorus (heavy syncopated dance-stomp + delta slide lick) → Verse Switch (music stops — only sub-bass pulse) → Bridge (DJ Cut, vocal glitch loop) → Final Chorus (maximum saturation + layered brass) → Outro (Electro-Shine: boom bap stops → delta slide fades → electric piano arpeggios → total silence)',
    dna: {
      bpm: 110,
      flexibility_index: 0.6,
      styleSignature: 'Delta_BoomBap_IslandMC',
      dnaMapping: {
        primaryDriver: 'Delta_Kick_Scratch',
        secondaryDriver: 'Island_MC_Swagger',
        flexibilityIndex: 0.6,
        radioHitThreshold: 0.91,
      },
      syllableTrimConfig: {
        targetCap: 10,
        strictness: 'moderate',
        preferredMeter: 'Island_Swing_Pocket',
        velocityCurve: 'boom_bap_island_bounce',
      },
      applyAllTags: '[SFX: Boom Bap Delta Break] [VOCAL: ISLAND_MC_DRY_SWAGGER] [LOW_END: COMPLEX_SUB_BASS_STAB] [TEXTURE: LO_FI_DELTA_WARMTH] [FX: DJ_SCRATCH_GATE]',
      syllableTrims: [
        { original: 'favourited', trimmed: "fave-ritted", emphasis: '110 BPM island pocket — compress center' },
        { original: 'satisfaction', trimmed: "satis-FAC'ion", emphasis: 'Accent the landing — boom bap delta snap' },
        { original: 'professional', trimmed: "pro-fleshion", emphasis: 'Island elision — swagger delivery' },
        { original: 'domestic', trimmed: "dom'stic", emphasis: 'Drop mid — lo-fi stab lock' },
        { original: 'generous', trimmed: "gen'rous", emphasis: 'Compress vowel — cash register landing' },
      ],
    }
  },
  // ─── Salty Acid Stomp ─────────────────────────────────────────────
  {
    id: 'arch_salty_acid_v2',
    label: 'Salty Acid Stomp',
    engineType: 'Maritime Chaos / Steel Kazoo Acid [HOUSE_STYLE — v2.0: Stick to Us]',
    swaggerRating: 10.0,
    contextTag: '[STYLE_ID: ARCH_SALTY_ACID_V2] [PROJECT: SALTY_ACID_STOMP] [SUBTITLE: STICK_TO_US] [VERSION: 2.0] [REVISION: 12] [DATE: 2026-03-03] [STATUS: FINALIZED_FOR_RENDER] [COMPLETION: 100%] [IMPROVEMENT: 95%] [RATING: MAXIMUM_MARITIME_CHAOS] [BPM_LOCK: 155] [RESONANCE: STEEL_KAZOO_TB303_ACID] [CRUSH_ZONE_1: CHORUS="loving every strain and I\'ll always" — 8th-note rapid delivery] [CRUSH_ZONE_2: VERSE2="disturb the bad vibes" — staccato phrasing] [VOCAL: MALE_GRAVELLY_EAST_COAST_BARITONE — 1950s slap-back echo, urgent rhythmic delivery] [RHYTHMIC_SPINE: HEAVY_ACOUSTIC_BOOT_STOMP + DISTORTED_ELECTRONIC_4/4_KICK] [INSTRUMENTATION: Frantic_High_Speed_Banjo + Acoustic_Guitar_Wood_Slaps + Steel_Kazoo_TB303_Lead + Bright_Tambourine + Maritime_Dub_Walking_Bass] [FX: High_Pass_Synth_Filters + Bit_Crushed_Glitch + Analog_Saturation + Rockabilly_Slapback_Echo] | Style: 155 BPM frantic high-speed banjo over boot-stomp kick, TB-303 Steel Kazoo acid synth lead with ear-piercing resonance, thick Maritime-Dub walking bassline, gravelly East Coast baritone with 1950s slap-back — no clean reverb wash — raw, urgent, relentless chaos. Cold stop endings. | ENGINE: ACID_STOMP / MARITIME_CHAOS_HYBRID / ROCKABILLY_SLAPBACK',
    dna: {
      bpm: 155,
      flexibility_index: 0.35,
      styleSignature: 'Acid_Maritime_Stomp',
      dnaMapping: {
        primaryDriver: 'Acid_Stomp',
        secondaryDriver: 'Steel_Kazoo_Resonance',
        flexibilityIndex: 0.35,
        radioHitThreshold: 0.9,
      },
      syllableTrimConfig: {
        targetCap: 10,
        strictness: 'strict',
        preferredMeter: 'Maritime_Chaos_Pocket',
        velocityCurve: 'high_speed_grit',
      },
      applyAllTags: '[SFX: Steel Kazoo Resonance Snap] [VOCAL: GRIT_DRY_MARITIME] [LOW_END: ACID_BASS_UNDERTOW] [TEXTURE: SALTY_LO_FI_GRAIN] [CRUSH_ZONE: ACTIVE]',
      syllableTrims: [
        { original: 'together', trimmed: "to-GETH'r", emphasis: 'Maritime stomp — acid pocket lock' },
        { original: 'relentless', trimmed: "re-LENT'ss", emphasis: 'Crush zone — high-speed grit snap' },
        { original: 'salted', trimmed: "salt'd", emphasis: 'Steel kazoo landing — chaos grid' },
        { original: 'underneath', trimmed: "un'neath", emphasis: 'Acid undertow compress — v2 tight' },
      ],
    }
  },
  // ─── New Signatures ───────────────────────────────────────────────
  {
    id: 'arch_keep_dream_v42',
    label: 'Keep Your Dream Life',
    engineType: 'Glitch-Stomp / Fragmented Flow',
    swaggerRating: 9.5,
    contextTag: '[STYLE_ID: KEEP_YOUR_DREAM_LIFE] [PRIMARY_DRIVER: GLITCH_STOMP] [SYLLABLE_MODE: FRAGMENTED_NONLINEAR] [BPM_LOCK: 138] [VOCAL: FRACTURED_DOUBLE_TRACK] [LOW_END: STOMPING_GLITCH_808] | Style: Fragmented melodic phrases, abrupt rhythmic breaks, distorted dream-pop vocals layered over industrial stomp, lo-fi grain on verses, swelling reverb on hooks, cold-cut endings.',
    dna: {
      bpm: 138,
      flexibility_index: 0.65,
      styleSignature: 'Glitch_Dream',
      dnaMapping: {
        primaryDriver: 'Glitch_Stomp',
        secondaryDriver: 'Dream_Pop_Wash',
        flexibilityIndex: 0.65,
        radioHitThreshold: 0.85,
      },
      syllableTrimConfig: {
        targetCap: 10,
        strictness: 'moderate',
        preferredMeter: 'Fragmented_Free_Verse',
        velocityCurve: 'glitch_rebellion',
      },
      applyAllTags: '[SFX: Fractured Dream Glitch] [VOCAL: DOUBLE_TRACK_DISTORT] [LOW_END: GLITCH_808_STOMP] [TEXTURE: LO_FI_GRAIN]',
      syllableTrims: [
        { original: 'dreaming', trimmed: "dream'n", emphasis: 'Fragmented drop — glitch break pocket' },
        { original: 'forever', trimmed: "for'v'r", emphasis: 'Non-linear elision — double-syllable cut' },
        { original: 'beautiful', trimmed: "beau'ful", emphasis: 'Dream-pop stutter — lo-fi grain lock' },
        { original: 'holding', trimmed: "hold'n", emphasis: 'Stomp landing — 138 BPM grid snap' },
      ],
    }
  },
  {
    id: 'arch_in_you_end_v7',
    label: 'Innuend-OHS',
    engineType: 'Tribal Rave-MC [REVISION: 75 | SWAGGER: 10.0]',
    swaggerRating: 10.0,
    contextTag: '[STYLE_ID: INNUEND_OHS_V75] [REVISION: 75] [STATUS: ACTIVE_MASTER] [PRIMARY_DRIVER: TRIBAL_RAVE_MC] [SYLLABLE_MODE: HIGH_SPEED_RHYTHMIC_REPETITION] [BPM_LOCK: 150] [VOCAL: CHANT_STACK_HYPNOTIC — layered build, 150 BPM MC delivery] [LOW_END: RAVE_KICK_TRIBAL_PERCUSSION] | Style: Hypnotic repetitive chant vocals, tribal percussion layers, high-speed rave energy, syncopated vowel-driven delivery, punishing kick every beat, no silence allowed, escalating layered tension builds. Active Revision 75.',
    dna: {
      bpm: 150,
      flexibility_index: 0.2,
      styleSignature: 'Tribal_Rave_Hypnotic',
      dnaMapping: {
        primaryDriver: 'Tribal_Rave',
        secondaryDriver: 'Chant_Stack',
        flexibilityIndex: 0.2,
        radioHitThreshold: 0.9,
      },
      syllableTrimConfig: {
        targetCap: 12,
        strictness: 'strict',
        preferredMeter: 'Rave_Tempo_Grid',
        velocityCurve: 'hypnotic_repetition',
      },
      applyAllTags: '[SFX: Tribal Rave Kick Slam] [VOCAL: HYPNOTIC_CHANT_STACK] [TEXTURE: RAVE_ESCALATION] [HH: HIGH_SPEED_TRIBAL]',
      syllableTrims: [
        { original: 'inside', trimmed: 'in-SIDE', emphasis: 'Accent the end — tribal repetition lock' },
        { original: 'energy', trimmed: "en'gy", emphasis: 'Speed-compress — 150 BPM rave grid' },
        { original: 'together', trimmed: "to-GETH'R", emphasis: 'Chant accent final beat — hypnotic lock' },
        { original: 'infinite', trimmed: "in'nite", emphasis: 'Drop mid — tribal speed pocket' },
        { original: 'vibration', trimmed: "vib'tion", emphasis: 'Hard cut — rave kick landing' },
      ],
    }
  },
  {
    id: 'arch_labia_sucia_v8',
    label: 'ESA LABIA SUCIA',
    engineType: 'Latin Club / Syncopated Vowel Flow',
    swaggerRating: 9.7,
    contextTag: '[STYLE_ID: ESA_LABIA_SUCIA] [PRIMARY_DRIVER: LATIN_CLUB] [SYLLABLE_MODE: SYNCOPATED_VOWEL_HEAVY] [BPM_LOCK: 128] [VOCAL: SENSUAL_SYNCOPATED_LATIN] [LOW_END: REGGAETON_808_DEMBOW] | Style: Dembow rhythm backbone, vowel-rich syncopated flow, sensual latin club energy, heavy bass with mid-frequency vocal warmth, playful staccato breaks, rolling "r" textures, unexpected beat drops.',
    dna: {
      bpm: 128,
      flexibility_index: 0.75,
      styleSignature: 'Latin_Club_Syncopated',
      dnaMapping: {
        primaryDriver: 'Latin_Club',
        secondaryDriver: 'Vowel_Roll_Warmth',
        flexibilityIndex: 0.75,
        radioHitThreshold: 0.88,
      },
      syllableTrimConfig: {
        targetCap: 11,
        strictness: 'loose',
        preferredMeter: 'latin_club_sync',
        velocityCurve: 'dembow_syncopated',
      },
      applyAllTags: '[SFX: Dembow Rhythm Snap] [VOCAL: LATIN_SYNCOPATED_FLOW] [LOW_END: REGGAETON_808] [TEXTURE: VOWEL_ROLL_WARMTH]',
      syllableTrims: [
        { original: 'labios', trimmed: 'la-BIOS', emphasis: 'Vowel-heavy accent — dembow pocket' },
        { original: 'corazón', trimmed: "cora-ZÓN", emphasis: 'Roll to final accent — latin club lock' },
        { original: 'sucia', trimmed: 'SU-cia', emphasis: 'Front-load accent — syncopated snap' },
        { original: 'fuego', trimmed: 'fue-GO', emphasis: 'Vowel stretch ending — 128 BPM flow' },
        { original: 'bailando', trimmed: "bail'ndo", emphasis: 'Compress mid — rolling dembow grid' },
      ],
    }
  },
  // ─── Sticky Love — Roughneck Sheeran-Hybrid ──────────────────────
  {
    id: 'arch_sticky_love_gold_v13',
    label: 'Sticky Love [GOLD]',
    engineType: 'Roughneck Sheeran-Hybrid / Minimalist Folk-EDM [SEED: Rev 13]',
    swaggerRating: 9.5,
    contextTag: '[STYLE_ID: STICKY_LOVE_GOLD_V13] [ARCH: BASE-44-HYBRID-GOLD] [STATUS: FINAL_GOLD_SEED] [REVISION: 13] [DATE: 2026-03-11] [COMPLETION: 100%] [BPM_LOCK: 105] [VOCAL: DRY_GRITTY_BARITONE — bone-dry, no pitch correction, no warping, un-warped harmonies, high-definition clarity] [RHYTHMIC_SPINE: SOFT_PHASED_PIANO_PULSE — minimalist folk-EDM, wooden snare crack] [LOW_END: HEAVY_SIDECHAINED_SUB_BASS] [ENGINE: ROUGHNECK_SHEERAN_HYBRID / MINIMALIST_FOLK_EDM] [PHONETIC_DNA: Stih-KEE / Kaa-CHEE / Re-KOL / Laff-tur / For-EV-ur / Law-st / Sparks / Eh-shurr / Sun Glah-siz] [BRIDGE: 3-second surgical silence / zero-phonetic zone] [OUTRO: Rhythmic loop on Intro fragments / Clipped "ings" tail to simulate phase pulse] | Style: 105 BPM soft phased piano pulse over heavy sidechained sub-bass, wooden snare crack, minimalist folk-EDM texture. Dry gritty baritone — no mumble, no digital warping. Roughneck Sheeran swing phrasing. Phonetic staccato locks on all hook words. Cold stop endings. | PARENT_ARCH: Minimalist Folk-EDM | QC: Phonetic-Test + Sub-Lock + Cold-Stop-Tail',
    dna: {
      bpm: 105,
      flexibility_index: 0.5,
      styleSignature: 'Folk_EDM_Roughneck',
      dnaMapping: {
        primaryDriver: 'Phased_Piano_Pulse',
        secondaryDriver: 'Gritty_Baritone_Dry',
        flexibilityIndex: 0.5,
        radioHitThreshold: 0.85,
      },
      syllableTrimConfig: {
        targetCap: 9,
        strictness: 'moderate',
        preferredMeter: 'Roughneck_Sheeran_Swing',
        velocityCurve: 'folk_edm_stomp',
      },
      applyAllTags: '[SFX: Wooden Snare Crack] [VOCAL: GRIT_BARITONE_DRY_UNWARPED] [LOW_END: SIDECHAINED_SUB_BASS] [TEXTURE: PHASED_PIANO_FOLK_EDM] [PHONETIC: STACCATO_LOCKS_ACTIVE]',
      syllableTrims: [
        { original: 'sticky', trimmed: 'Stih-KEE', emphasis: '105 BPM folk pocket — phonetic lock' },
        { original: 'catchy', trimmed: 'Kaa-CHEE', emphasis: 'Roughneck accent — hook grid snap' },
        { original: 'recall', trimmed: 'Re-KOL', emphasis: 'Staccato dry — baritone delivery' },
        { original: 'laughter', trimmed: 'Laff-tur', emphasis: 'Folk compress — wooden snare lock' },
        { original: 'forever', trimmed: 'For-EV-ur', emphasis: 'Swing elision — phased piano pulse' },
        { original: 'lost', trimmed: 'Law-st', emphasis: 'Outro anchor — cold stop landing' },
      ],
    }
  },
  // ─── RaTher'Bee-FerGaught ─────────────────────────────────────────
  {
    id: 'SOULFILL-774451546292',
    label: "RaTher'Bee-FerGaught",
    engineType: "Dark Appalachian Folk-Noir — Muddy Shimmer #200 [MASTER_LOCKED v2.1]",
    swaggerRating: 9.8,
    contextTag: "[STYLE_ID: SOULFILL-774451546292] [STATUS: MASTER_LOCKED] [VERSION: 2.1] [BPM_LOCK: 90] [VOCAL: HIGH_LONESOME_BARITONE — single isolated female baritone, center-mono, zero digital shimmer, 1940s Alan Lomax Aesthetic] [MIC: MUFFLED_RIBBON — zero reverb / flat EQ] [INTRO: FOUR_HEAVY_FLOOR_STOMPS + TAPE_HISS_FLOOR + MUDDY_SHIMMER_ANCHOR 💩] [PERCUSSION: MOURNFUL_FIDDLE_DRONE] [OUTRO: STRING-SLAP STOP — buffer termination, zero hallucination, 3-second digital silence] [GUILLOTINE: SYLLABIC_AUDIT_VERSE_3] [PERFORMANCE: NO_BOLDING / SPECTRAL_ANCHOR_REQUIRED 💩] [PHONETIC_DNA: RaTher'Bee-FerGaught / Th'thumb / Boh / Ayrr-oh / Sepprihtt / Kihrst / Kitken / Cun-Dish-uhnz]",
    dna: {
      bpm: 90,
      flexibility_index: 0.3,
      styleSignature: 'Dark_Appalachian_FolkNoir',
      dnaMapping: {
        primaryDriver: 'Tape_Hiss_Stomp',
        secondaryDriver: 'High_Lonesome_Baritone',
        flexibilityIndex: 0.3,
        radioHitThreshold: 0.85,
      },
      syllableTrimConfig: {
        targetCap: 7,
        strictness: 'strict',
        preferredMeter: 'Appalachian_Folk_Drag',
        velocityCurve: 'muddy_shimmer_slow',
      },
      applyAllTags: '[SFX: String-Slap Cold Stop] [VOCAL: HIGH_LONESOME_CENTER_MONO] [LOW_END: FLOOR_STOMP_ANCHOR] [TEXTURE: MUDDY_SHIMMER_💩] [SPECTRAL_ANCHOR: REQUIRED]',
      syllableTrims: [
        { original: 'separate', trimmed: 'Sepprihtt', emphasis: '90 BPM folk drag — hard consonant lock' },
        { original: 'cursed', trimmed: 'Kihrst', emphasis: 'Muffled ribbon mic — baritone grit' },
        { original: 'kicking', trimmed: 'Kitken', emphasis: 'Stomp landing — Appalachian pocket' },
        { original: 'conditions', trimmed: 'Cun-Dish-uhnz', emphasis: 'Tape hiss anchor — claustrophobic delivery' },
        { original: 'arrow', trimmed: 'Ayrr-oh', emphasis: 'High lonesome lilt — chorus release' },
        { original: 'bow', trimmed: 'Boh', emphasis: 'Single syllable stomp — cold precision' },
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