import React, { useState } from 'react';
import { Database, ChevronRight } from 'lucide-react';

const DNA_REGISTRY = [
  {
    id: 'NH-2026-03-27-MASTER',
    name: 'Night Hound Hustle — Final Master',
    style: 'Minimalist Folktronica-House / Sassy Island Ragamuffin',
    key_tech: "STAGE 1 FINAL MASTER ✓ 100% Complete. 100% VRI. BPM: 120. [Solo][Dry][Mono] vocal lock. Zero reverb/delay. Doubled refrain for hypnotic house pocket. Surgical 3-sec stop before final chorus drop. Suno master: suno.com/s/Z5OyC9dv8adhogkK.",
    banned_words_patch: [],
    patch: {
      project_name: "Night Hound Hustle",
      sub_genre: "Minimalist Folktronica-House / Sassy Island Ragamuffin — NH-2026-03-27-MASTER",
      mood: "Minimalist / Nocturnal / Defiant — Bone-Dry Clinical Vocal, Zero Reverb, Sidechained Groove",
      bpm: 120,
      suno_link: "https://suno.com/s/Z5OyC9dv8adhogkK",
      vocal_persona: "Sassy Island Female Ragamuffin — [Solo][Dry][Mono] lock, bone-dry clinical delivery, zero layering, staccato phrasing, centered mono vocal",
      phonetic: {
        brand_tag: "Riden-Undah — (Un'ConFine) — night hound hustle is mine",
        staccato_locks: ["Riden-Undah", "sunlez'Sky", "Clock pun Ching bee Guinz", "Stand n'gard-Settle", "Sunz precipiss'hitz", "Un'ConFine", "n'Shine", "unn kunn Fined", "wolf pax", "waiding fer", "itinerary-har-monized"],
        vowel_spells: {
          "(Un'ConFine)": "un-con-fine (staccato triplet pop — Chorus only)",
          "n'Shine": "and shine (glottal snap)",
          "Stand n'gard": "Stand and guard (mechanical intro)",
          "wolf pax": "hard X for percussive vocal cutoff",
          "waiding fer": "vowel elongation for Island drawl",
          "Riden-Undah": "ride-in under (rolling cadence)",
          "sunlez'Sky": "sun-less sky",
          "Sunz precipiss'hitz": "sun's precipices (sharp hit)",
        },
        hook_extension: "(Free!) (Un'ConFine) n'Shine — night hound hustle is mine.",
      },
      sections: [
        { id: 'nhm-1', type: 'intro',   label: 'Intro',      energy: 'Dry flute entry — sidechained sub pulse',         vocal_style: 'No vocals — dry flute melody establishes tone',                                          production: ['[Dry flute melody]', 'Sidechained sub-bass pulse', 'Zero reverb / zero delay'] },
        { id: 'nhm-2', type: 'verse',   label: 'Verse 1',    energy: 'Minimalist city cool — mechanical clock entry',    vocal_style: 'Clock pun Ching bee Guinz / Stand n\'gard-Settle / Sunz precipiss\'hitz',                production: ['Minimalist Deep House foundation', 'Ultra-dry texture', 'Organic acoustic guitar stabs'] },
        { id: 'nhm-3', type: 'verse',   label: 'Pre-Chorus', energy: 'Gated percussion build',                           vocal_style: '"i chose the dark\' and nevah misst a sun rize" — single lift',                          production: ['Gated percussion build', 'Sub-bass holds', 'Dry flute harmonic layer'] },
        { id: 'nhm-4', type: 'chorus',  label: 'Chorus',     energy: 'Heavy kick — bone-dry mono drop',                  vocal_style: '[Solo][Dry][Mono] Riden-Undah / sunlez\'Sky / (Free!) (Un\'ConFine) n\'Shine payoff',      production: ['Heavy kick drop', 'Buoyant minimalist house groove', 'Sidechained sub-bass', '[Solo][Dry][Mono] tags'] },
        { id: 'nhm-5', type: 'chorus',  label: 'Refrain x2', energy: 'Glitch-House — doubled for hypnotic lock',         vocal_style: '[Solo][Dry] (Free!!) Night hound hustle is mine — (a wooooo!!!) x2',                       production: ['Glitch-House Groove', 'Heavy sidechain', 'Digital glitch wolf howl SFX', 'Doubled for 120BPM pocket'] },
        { id: 'nhm-6', type: 'verse',   label: 'Verse 2',    energy: 'Wind-down — unlit trail',                          vocal_style: '"vision\'s sharpened in the night" — cool island delivery',                             production: ['Minimal kit', 'Sub-bass sidechain pulse', 'Stripped acoustic layer'] },
        { id: 'nhm-7', type: 'verse',   label: 'Verse 3',    energy: 'Glitch-break — wolf pax harmonic',                 vocal_style: 'Cruising trax and\'harmonizing wolf pax — hard X cutoff, glitch howl harmony',           production: ['Glitch-break', 'Organic acoustic guitar stabs', 'Dry harmonic flute'] },
        { id: 'nhm-8', type: 'verse',   label: 'Verse 4',    energy: 'Sparse island drawl — waiding fer night',          vocal_style: '"waiding fer night to arrive" — vowel elongation Island drawl',                         production: ['Stripped kit', 'Sub-bass slow fade'] },
        { id: 'nhm-9', type: 'verse',   label: 'Breakdown',  energy: 'Surgical 3-second absolute silence',               vocal_style: 'Complete silence — maximum tension reset',                                             production: ['Surgical 3-second stop', 'Zero production — complete silence'] },
        { id: 'nhm-10', type: 'chorus', label: 'Final Chorus + Refrain x2', energy: 'Peak energy — post-silence drop',  vocal_style: '[Solo][Dry][Mono] full chorus + doubled refrain with wolf howl close',                  production: ['Maximum kick energy', 'Full sidechain', 'Glitch wolf howl SFX', 'Cold stop on final refrain'] },
        { id: 'nhm-11', type: 'outro',  label: 'Outro',      energy: 'Dry flute reprise — sudden cold end',              vocal_style: 'No vocals — flute reprise then hard cut',                                              production: ['[Dry flute melody]', '[Sudden cold end]', '[End]'] },
      ],
      lyrics: `[Intro]
[Dry flute melody]
[Sidechained sub-bass pulse]

(Verse 1)
city bus coolz, buzz drops low,
Time clock pun Ching bee Guinz Stand n'gard-Settle light flicks, Sunz precipiss'hitz

(Pre-Chorus)
[Build-up with gated percussion]
…i chose the dark' and nevah misst a sun rize

(Chorus)
[Drop: Heavy kick with buoyant minimalist house groove]
[Solo] [Dry] [Mono] Riden-Undah, The sunlez'Sky Cool n'dark loor me from my hide (Free!) (Un'ConFine) n'Shine night hound hustle is mine

(Refrain)
[Glitch-House Groove: Heavy sidechain]
[Solo] [Dry] (Free!!) Night hound hustle is mine (a wooooo!!!) [glitch wolf howl]
[Solo] [Dry] (Free!!) Night hound hustle is mine (a wooooo!!!) [glitch wolf howl]

(Verse 2)
wind down, Eye rome unLit Trailz,
wrapping it up Before the bustle busts begin
the crowdz gone, see whats coming
vision's sharpened in the night.

(Pre-Chorus)
…i chose the dark' and nevah misst a sun rize

(Chorus)
[Solo] [Dry] [Mono] Riden-Undah, The sunlez'Sky Cool n'dark loor me from my hide (Free!) (Un'ConFine) n'Shine night hound hustle is mine

(Refrain)
[Solo] [Dry] (Free!!) Night hound hustle is mine (a wooooo!!!) [glitch wolf howl]
[Solo] [Dry] (Free!!) Night hound hustle is mine (a wooooo!!!) [glitch wolf howl]

(Verse 3)
[Glitch-break: Organic acoustic guitar stabs]
Before the night hawk whales,
it's forward in roam,
Only closing my eyes, as the Dew makes home.
On the country roads, crickets talk back,
Cruising trax and'harmonizing wolf pax (a woooo) [glitch howl harmony]

(Pre-Chorus)
…i chase the darkness and I never miss a sun rize

(Chorus)
[Solo] [Dry] [Mono] Riden-Undah, The sunlez'Sky Cool n'dark loor me from my hide (Free!) (Un'ConFine) n'Shine night hound hustle is mine

(Refrain)
[Solo] [Dry] (Free!!) Night hound hustle is mine (a wooooo!!!) [glitch wolf howl]
[Solo] [Dry] (Free!!) Night hound hustle is mine (a wooooo!!!) [glitch wolf howl]

(Verse 4)
Skip the idle, they fade im waiding fer night to arrive

[Breakdown]
[Surgical 3-second stop]

(Chorus)
[Solo] [Dry] [Mono] Riden-Undah, The sunlez'Sky Cool n'dark loor me from my hide (Free!) (Un'ConFine) n'Shine night hound hustle is mine

(Refrain)
[Solo] [Dry] (Free!!) Night hound! Night hound hustle is mine (a wooooo!!!) [glitch wolf howl]
[Solo] [Dry] (Free!!) Night hound! Night hound hustle is mine (a wooooo!!!) [glitch wolf howl]

[Outro]
[Dry flute melody]
[Sudden cold end]
[End]`,
    }
  },
  {
    id: 'NH-2026-03-27',
    name: 'Night Hound Hustle',
    style: 'Minimalist Folktronica-House / Sassy Island Ragamuffin',
    key_tech: "STAGE 1 FINAL DRAFT ✓ 100% Complete. 100% VRI. BPM: 120. Minimalist Deep House foundation, ultra-dry zero reverb, organic acoustic guitar stabs, dry harmonic flute soundscapes, surgical 3-sec stop in Breakdown, digital glitch wolf howl. Suno ref: suno.com/s/u2od7su2vKap1RD3.",
    banned_words_patch: [],
    patch: {
      project_name: "Night Hound Hustle",
      sub_genre: "Minimalist Folktronica-House / Sassy Island Ragamuffin — NH-2026-03-27",
      mood: "Minimalist / Nocturnal / Defiant — Ultra-Dry Texture, Zero Reverb, Sidechained Groove",
      bpm: 120,
      suno_link: "https://suno.com/s/u2od7su2vKap1RD3",
      vocal_persona: "Sassy Island Ragamuffin — rolling cadence, stutter-triplet phonetic locks, percussive consonant anchors, dry delivery",
      phonetic: {
        brand_tag: "Riden-Undah — Sunlez'Sky — unn kunn Fined",
        staccato_locks: ["Riden-Undah", "Sunlez'Sky", "Clock pun Ching bee Guinz", "Stand'nGuardz-Settle", "Sunz precipiss'hitz", "unn kunn Fined", "thah", "rize", "from th'hide", "itinerary-har-monized"],
        vowel_spells: {
          "ride-in under": "Riden-Undah (rolling cadence)",
          "sun-less sky": "Sunlez'Sky",
          "clock-punching begins": "Clock pun Ching bee Guinz (percussive)",
          "stand-in-guards settle": "Stand'nGuardz-Settle",
          "sun's precipices": "Sunz precipiss'hitz (sharp hit)",
          "un-con-fined": "unn kunn Fined (stutter-triplet)",
          "the": "thah",
          "rise": "rize",
          "wails": "whales (elongated vowel)",
          "from the hide": "from th'hide (linked)",
        },
        hook_extension: "Free!! unn kunn Fined — Night hound hustle is mine. (a wooooo!!!)",
      },
      sections: [
        { id: 'nhh-1', type: 'intro',   label: 'Intro',      energy: 'Dry flute entry — sidechained sub pulse',    vocal_style: 'No vocals — dry flute melody establishes tone',                            production: ['Dry flute melody', 'Sidechained sub-bass pulse', 'Absolute zero reverb / zero delay'] },
        { id: 'nhh-2', type: 'verse',   label: 'Verse 1',    energy: 'Minimalist city cool — low buzz entry',       vocal_style: 'Clock pun Ching bee Guinz / Stand\'nGuardz-Settle / Sunz precipiss\'hitz anchors', production: ['Minimalist Deep House foundation', 'Ultra-dry texture', 'Organic acoustic guitar stabs'] },
        { id: 'nhh-3', type: 'verse',   label: 'Pre-Chorus', energy: 'Gated percussion build',                      vocal_style: '"i chose the dark\' and nevah misst a sun rize" — single line lift',           production: ['Gated percussion build', 'Sub-bass holds', 'Dry flute harmonic layer'] },
        { id: 'nhh-4', type: 'chorus',  label: 'Chorus',     energy: 'Heavy kick — buoyant minimalist house groove', vocal_style: 'Riden-Undah / Sunlez\'Sky / unn kunn Fined stutter-triplet payoff',          production: ['Heavy kick drop', 'Buoyant minimalist house groove', 'Sidechained sub-bass'] },
        { id: 'nhh-5', type: 'chorus',  label: 'Refrain',    energy: 'Glitch-House — heavy sidechain peak',         vocal_style: '"Free!! unn kunn Fined" — glitch wolf howl tag (a wooooo!!!)',                production: ['Glitch-House Groove', 'Heavy sidechain', 'Digital glitch wolf howl SFX'] },
        { id: 'nhh-6', type: 'verse',   label: 'Verse 2',    energy: 'Wind-down — unlit trail',                     vocal_style: '"vision\'s sharpened in the night" — cool island delivery',                   production: ['Minimal kit', 'Sub-bass sidechain pulse', 'Stripped acoustic layer'] },
        { id: 'nhh-7', type: 'verse',   label: 'Verse 3',    energy: 'Glitch-break — organic guitar stabs',         vocal_style: 'itinerary-har-monized wolf-pack lock — crickets talk back',                   production: ['Glitch-break', 'Organic acoustic guitar stabs', 'Dry harmonic flute soundscapes'] },
        { id: 'nhh-8', type: 'verse',   label: 'Verse 4',    energy: 'Edges glowing — skip the traffic',            vocal_style: 'Sparse cool delivery — "theyre fading, waiting for more time"',              production: ['Stripped kit', 'Sub-bass slow fade'] },
        { id: 'nhh-9', type: 'verse',   label: 'Breakdown',  energy: 'Surgical 3-second stop',                      vocal_style: 'Complete silence — hard stop',                                               production: ['Surgical 3-second stop', 'Zero production — complete silence'] },
        { id: 'nhh-10', type: 'outro',  label: 'Outro',      energy: 'Dry flute melody — sudden cold end',          vocal_style: 'No vocals — flute reprise then cold cut',                                    production: ['Dry flute melody reprise', 'Sudden cold end', 'No tail — hard cut'] },
      ],
      lyrics: `[Intro]
[Dry flute melody] [Sidechained sub-bass pulse]

[Verse 1]
city bus coolz, buzz drops low,
Clock pun Ching bee Guinz,
Stand'nGuardz-Settle,
light flicks, Sunz precipiss'hitz

[Pre-Chorus]
[Build-up with gated percussion]
…i chose the dark' and nevah misst a sun rize

[Chorus]
[Drop: Heavy kick with buoyant minimalist house groove]
Riden-Undah , Sunlez'Sky,
The cool of dark, lures me from th'hide,
Free, unn kunn Fined'in-thah shine,
night hound hustle is mine

[Refrain]
[Glitch-House Groove: Heavy sidechain]
Free!! Un kunn Fined,
Night hound! Night hound hustle is mine,
(a wooooo!!!) [glitch wolf howl]

[Verse 2]
wind down, Eye rome unLit Trailz,
wrapping it up Before the bustle busts begin,
the crowdz gone, see whats coming,
vision's sharpened in the night.

[Verse 3]
[Glitch-break: Organic acoustic guitar stabs]
Before the night hawk whales, it's forward in roam,
Only closing my eyes, as the dew makes its home.
On the country roads, crickets talk back,
My itinerary-har-monized, to a wolf-pack.

[Verse 4]
The edges are bright,
Skipp the traffic, theyre fading, waiting for more time..

[Breakdown]
[Surgical 3-second stop]

[Outro]
[Dry flute melody] [Sudden cold end] [End]`,
    }
  },
  {
    id: 'NH-2026-03-26',
    name: 'Night Hound',
    style: 'Sassy Island Female Ragamuffin / Deep House',
    key_tech: "STAGE 1 FINAL DRAFT ✓ 100% Complete. 95% VRI. Punchy cutting kick, wooden snare crack 2 & 4, surgical 3-sec stop in Breakdown, sidechained sub-bass, expansive reverb on layered synths, enhanced stereo separation. Chase artifacts stripped.",
    banned_words_patch: [
      { word: 'sunrise', replacement: 'sun-ups precipice' },
      { word: 'darkness', replacement: 'the unlit trail' },
      { word: 'confined', replacement: 'free-from-it' },
      { word: 'night', replacement: 'sunless sky' },
    ],
    patch: {
      project_name: "Night Hound",
      sub_genre: "Sassy Island Female Ragamuffin / Deep House — NH-2026-03-26",
      mood: "Cool / Nocturnal / Defiant — Sidechained groove with expansive reverb",
      bpm: 110,
      vocal_persona: "Sassy Island Femaleragamuffin — cool defiant delivery, itinerary-har-monized rhythmic anchor, free-from-it hook, sun-ups precipice imagery",
      phonetic: {
        brand_tag: "free-from-it — the night hound hustle is mine",
        staccato_locks: ["sun-ups", "free-from-it", "itinerary-har-monized", "Night Hound", "unlit trail"],
        vowel_spells: {
          "sun-up's": "sun-ups (no apostrophe, rhythmic anchor)",
          "itinerary-har-monized": "itinerary harmonized (hyphenated lock)",
          "free-from-it": "free from it (staccato triplet)",
        },
        hook_extension: "free-from-it, not confined in the shine — the night hound hustle is mine.",
      },
      sections: [
        { id: 'nh-1', type: 'verse',   label: 'Verse 1',    energy: 'City cool — low buzz entry',        vocal_style: 'Cool island ragga, sun-ups precipice anchor',          production: ['Punchy cutting kick', 'Wooden snare crack 2 & 4', 'Sidechained sub-bass'] },
        { id: 'nh-2', type: 'verse',   label: 'Pre-Chorus', energy: 'Darkness declaration',              vocal_style: 'Single line lift — "I chose the darkness"',            production: ['Stripped back', 'Sub-bass holds', 'Reverb tail builds'] },
        { id: 'nh-3', type: 'chorus',  label: 'Chorus',     energy: 'Nocturnal peak — hustle anthem',    vocal_style: 'free-from-it triplet, "night hound hustle is mine" resolve', production: ['Full deep house groove', 'Expansive reverb on layered synths', 'Enhanced stereo separation'] },
        { id: 'nh-4', type: 'verse',   label: 'Verse 2',    energy: 'Winding down — unlit trail',        vocal_style: '"vision sharpened in the night" delivery',             production: ['Minimal kit', 'Sub-bass sidechain pulse'] },
        { id: 'nh-5', type: 'verse',   label: 'Verse 3',    energy: 'Country road — wolf-pack lock',     vocal_style: 'itinerary-har-monized phonetic anchor, crickets talk back', production: ['Reverb expands', 'Synth layers widen stereo'] },
        { id: 'nh-6', type: 'verse',   label: 'Verse 4',    energy: 'Dawn edges — skip the traffic',     vocal_style: 'Sparse cool delivery, edges glowing bright',           production: ['Stripped kit', 'Sub-bass slow fade'] },
        { id: 'nh-7', type: 'outro',   label: 'Breakdown',  energy: 'Surgical stop → re-entry',          vocal_style: 'Silent 3 seconds then final chorus hit',               production: ['Surgical 3-second stop', 'Kick re-entry hard', 'Full stereo width return'] },
      ],
      lyrics: `[Verse 1]
The city bus cools, the buzz drops low,
Clock punches begin,
Standing guard settles,
Street lights flicker, sun-ups precipice

[Pre-Chorus]
I chose the darkness and I never miss a sunrise

[Chorus]
Oh I was born to a sunless sky,
The cool of the dark, lures me from my hide,
Free-from-it, not confined in the shine
The night hound hustle is mine

[Verse 2]
Winding down, from the unlit trail,
Im wrapping it up before the bustle and busts begin
The crowd is gone, i see whats coming
My vision's sharpened in the night.

[Pre-Chorus]
I chase the darkness and I never miss a sunrise

[Chorus]
Oh I was born to a sunless sky,
The cool of the dark, lures me from my hide,
Free-from-it, not confined in the shine
The night hound hustle is mine

[Verse 3]
Before the night hawk wails,
It's forward in roam,
Only closing my eyes, as the dew makes its home.
On the country roads, crickets talk back,
My itinerary-har-monized, to a wolf-pack.

[Pre-Chorus]
I chase the darkness and I never miss a sunrise

[Chorus]
Oh I was born to a sunless sky,
The cool of the dark, lures me from my hide,
Free-from-it, and im unconfined,
The night hound hustle is mine!

[Verse 4]
The edges are glowing bright,
Skipping the traffic, while they stand fading and waiting for more time.

[Chorus]
Oh I was born to a sunless sky,
The cool of the dark, lures me from my hide,
Free-from-it, not confined in the shine
The night hound hustle is mine`,
    }
  },
  {
    id: 'ARCH-ADHD-02',
    name: "A L'ittle ADHD — Sour Cherry Final (v3)",
    style: 'Sour Cherry Boom Trap / Industrial Trap / Sarcastic Female Rap',
    key_tech: "STAGE 1 FINAL DRAFT ✓ 100% Complete. BPM: 142. Guillotine syllabic audit, corrosive sibilance, surgical staccato. Deep punchy sidechained 808s, metallic percussion, wooden snare crack 2 & 4. Intrusive male doctor voice SFX. 3-second surgical stop in Breakdown. CARDIAC_FLATLINE cold stop outro.",
    banned_words_patch: [
      { word: 'focus', replacement: 'short circuit' },
      { word: 'calm', replacement: 'aligned' },
      { word: 'crazy', replacement: 'going crazy' },
      { word: 'drugs', replacement: 'here\'s some drugs!!' },
      { word: 'ritalin', replacement: 'rih-tah-lynne' },
      { word: 'adhd', replacement: 'Eighty H Deeee' },
      { word: 'label', replacement: 'lay-bull' },
      { word: 'send me', replacement: 'sen-mee-too' },
      { word: 'pharmacy', replacement: 'thah pharmacy' },
      { word: 'little', replacement: 'lih-tel' },
    ],
    patch: {
      project_name: "A L'ittle ADHD",
      sub_genre: "Sour Cherry Boom Trap / Industrial Trap — ARCH-ADHD-02 v3",
      mood: "Sarcastic / High-Velocity / Cold Precision — Corrosive Sibilance, Piercing Front-and-Center Delivery",
      bpm: 142,
      vocal_persona: "Sarcastic High-Velocity Female Rap — Guillotine syllabic audit, corrosive sibilance, surgical staccato. Intrusive male doctor voice SFX on chorus. Cold spoken delivery in breakdown.",
      phonetic: {
        brand_tag: "lih-tel Eighty H Deeee — lay-bull sen-mee-too thah pharmacy",
        staccato_locks: ["lih-tel", "Eighty H Deeee", "lay-bull", "sen-mee-too", "rih-tah-lynne", "thah", "lih-tel rih-tah-lynne", "Thah G oh A Tea"],
        vowel_spells: {
          "little": "lih-tel",
          "ADHD": "Eighty H Deeee",
          "label": "lay-bull",
          "send me to": "sen-mee-too",
          "ritalin": "rih-tah-lynne",
          "the": "thah",
          "The G.O.A.T.": "Thah G oh A Tea",
          "your": "yores",
          "that": "thah",
        },
        hook_extension: "lih-tel Eighty H Deeee — lay-bull sen-mee-too thah pharmacy.",
      },
      sections: [
        { id: 'adhd3-1', type: 'intro',    label: 'Intro',       energy: 'Sarcastic spoken — no instrumental',         vocal_style: 'Sarcastic spoken delivery: "Choices yores. Carve thah dream. Stand Firm. Wolf or sheep?"', production: ['No instrumental intro', 'Direct to vocal', 'Sudden Hard Beat Drop'] },
        { id: 'adhd3-2', type: 'verse',    label: 'Verse 1',     energy: 'Guillotine syllabic audit — brain fog entry', vocal_style: 'Corrosive sibilance, staccato locks, OVERDRIVEN_808_SLIDE anchor',                         production: ['OVERDRIVEN_808_SLIDE', 'HIGH_VELOCITY_VENGEANCE_CRACK snare', 'Deep punchy sidechained 808s'] },
        { id: 'adhd3-3', type: 'verse',    label: 'Pre-Chorus',  energy: 'Hyper-aware — reading expressions',           vocal_style: 'Hyper-aware delivery, "I can read it on your face" payoff',                              production: ['Metallic percussion build', 'Sibilance trail'] },
        { id: 'adhd3-4', type: 'chorus',   label: 'Chorus',      energy: 'Sour Cherry Rhythmic Syncopation peak',       vocal_style: 'Staccato locks: lih-tel / Eighty H Deeee / lay-bull / sen-mee-too / rih-tah-lynne',       production: ['Deep punchy 808s', 'Metallic percussion', 'Intrusive male doctor voice SFX: "here\'s some drugs!!"'] },
        { id: 'adhd3-5', type: 'verse',    label: 'Verse 2',     energy: 'Confident flow — bitter survival mode',       vocal_style: 'Boom Trap Drum Shuffle Switch, minimalist 808 pocket, "opposite schedule of society"',    production: ['Boom Trap Drum Shuffle Switch', 'Minimalist 808 pocket', 'High-fidelity digital texture'] },
        { id: 'adhd3-6', type: 'verse',    label: 'Breakdown',   energy: 'Cold surgical — high-pass filter sweep',      vocal_style: 'Cold delivery, 3-second surgical stop mid-way, "hippie dream" sarcasm',                   production: ['High-pass filter sweep', '3-second surgical stop', 'Glitchy digital textures'] },
        { id: 'adhd3-7', type: 'outro',    label: 'Outro',       energy: 'Chorus reprise — CARDIAC_FLATLINE cold stop', vocal_style: 'Final chorus x2, "Thah G oh A Tea" cold stop, "Squirrel!!!" comedic tag',                 production: ['CARDIAC_FLATLINE_STEADY_TONE', 'TAPE_STOP_REVERSE', 'COLD_STOP'] },
      ],
      lyrics: `[Intro]
[Vocal: Sarcastic spoken delivery]
[No instrumental]
Choices yores. Carve thah dream. Stand Firm. Wolf or sheep?
[Sudden Hard Beat Drop]

[Verse 1]
[Vocal: Guillotine syllabic audit, corrosive sibilance]
[Production: OVERDRIVEN_808_SLIDE, HIGH_VELOCITY_VENGEANCE_CRACK snare]
Cant keep a straight thought
dealing with this brain fog
gotta believe me, not playing
There might be a
Short circuit up here in my brain
I start a lot, but cant finish or stay straight
Ive got creative sparks
Roller coasting Mind,
an amusement park
impossible to organize my clothes
Husbands going crazy, sees my laundry on thah floor

[Pre-Chorus]
[Vocal: Hyper-aware, reading expressions]
wish I could be oblivious,
walk around unfazed
Not knowing that im built this way
But im hyper aware, and can read it on your face

[Chorus]
[Vocal: Sour Cherry Rhythmic Syncopation, staccato locks]
[Production: Deep punchy 808s, metallic percussion]
Oh they say
its called, a lih-tel Eighty H Deeee
they just wanna stamp that lay-bull
sen-mee-too thah pharmacy
Ive had a hard time, with impulse doc,
[Intrusive male doctor voice: heres some drugs!!]
hows that gonna help!!
Im sure a lih-tel rih-tah-lynne would be swell,
they said meth is bad and thats thah legal version on thah shelf.

[Verse 2]
[Vocal: Confident flow, bitter survival mode]
[Production: Boom Trap Drum Shuffle Switch, minimalist 808 pocket]
I get too tired to be awake and too awake to be asleep, on thah opposite schedule of society,
Unemployable and unreliable but please just give me some space and Ill thrive at what I do
I can live thah rest of my days
Without seeing another twisted up judging me kinda face.

[Chorus]
[Vocal: Sour Cherry Rhythmic Syncopation, staccato locks]
[Production: Deep punchy 808s, metallic percussion]
Oh they say
its called, a lih-tel Eighty H Deeee
they just wanna stamp that lay-bull
sen-mee-too thah pharmacy
Ive had a hard time, with impulse doc,
[Intrusive male doctor voice: heres some drugs!!]
hows that gonna help!!
Im sure a lih-tel rih-tah-lynne would be swell,
they said meth is bad and thats thah legal version on thah shelf.

[Breakdown]
[Vocal: Cold delivery, surgical timing]
[Production: High-pass filter sweep, 3-second surgical stop]
Sky scraped away thah sunlight,
Cant breathe right, high A.Q.I,
Off to thah mountains, my feet touch thah dirt, and stars are bright
At night, all of a sudden Im sleeping right my body calms and i feel aligned
in touch with Mother Earth, It works
Seems to me my quirks clash with thah build, of this senseless grind,
Some man in a suit said is my world.
Yeah my ADHD cured with another dam hippie dream, peace love and detachment from this disconnected society.
It might make sense, to wanna connect, except yall are zoned in on your screens, and forgot how to hand shake.
Im writing my own script, lmnop take me to thah creek wash away my anxiety,
Pass me thah paper, where thah fucks my pen again. Im scripting some space between me and pavement.

[Outro]
[Vocal: Final surgical delivery, cold stop]
[Production: CARDIAC_FLATLINE_STEADY_TONE, TAPE_STOP_REVERSE, COLD_STOP]
Oh they say
its called, a lih-tel Eighty H Deeee
Oh they say
its called, a lih-tel Eighty H Deeee
Thah G oh A Tea.
Squirrel Hahahaha`,
    }
  },
  {
    id: 'ARCH-ADHD-01',
    name: "A L'ittle ADHD — The ADHD Architect (v1)",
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
    id: 'SF-2026-03-25-RUST',
    name: 'Sticky Rust — v9.5',
    style: 'Dark Americana / Gothic Folk',
    key_tech: "STAGE 1 FINAL DRAFT ✓ VRI: 98%. BPM: 95. Heavy percussive resonator guitar, woody kick 1&3, low cello drone, foot stomps. YIP! vocal spike anchor. STRICT_PHONETIC_ADHERENCE.",
    banned_words_patch: [
      { word: 'open', replacement: 'Ohpinn' },
      { word: 'confined', replacement: 'cunn-Fined' },
      { word: 'time', replacement: 'Thyme' },
      { word: 'life', replacement: 'Lyfe' },
      { word: 'rise', replacement: 'Rize' },
    ],
    patch: {
      project_name: "Sticky Rust",
      sub_genre: "Dark Americana / Gothic Folk — SF-2026-03-25-RUST v9.5",
      mood: "Gritty / Weathered / Authentic — Dark resonator decay",
      bpm: 95,
      vocal_persona: "Gritty, weathered, authentic delivery — YIP! vocal spike, sparse resonator pocket, foot stomp layers on chorus",
      phonetic: {
        brand_tag: "Sticky Rust — Slippy Rust",
        staccato_locks: [
          "Ohpinn", "cunn-Fined", "Thyme", "Lyfe", "Rize", "YIP!"
        ],
        vowel_spells: {
          "Open": "Ohpinn",
          "Confined": "cunn-Fined",
          "Time": "Thyme",
          "Life": "Lyfe",
          "Rise": "Rize",
          "YIP": "YIP! (Vocal Spike)",
          "Pride": "Pride (held, no mutation)",
        },
        hook_extension: "YIP! — Sticky Rust holds.",
      },
      roaster_audit: {
        seed_status: "Stage 1 — Final Draft",
        low_end: "Kick flagged non-existent. Fix: sidechained sub-bass + wooden snare crack on 2 & 4.",
        mix_clarity: "Muddled / thin soundscape — frequencies fighting. Fix: surgical 3-second silences to break clutter.",
        arrangement: "No tension or risers into chorus. Fix: resonator swell + cello drone build to earn the drop.",
        vocals: "Flat verse delivery. Fix: vocal stacking on chorus to thicken presence.",
        next_target: "Guard against muffled/thin production traps. Sidechain sub, surgical stops, vocal stack.",
      },
      sections: [
        { id: 'd1', type: 'intro',  label: 'Intro',  energy: 'Heavy resonator entry',     vocal_style: 'Dry, no reverb — let the guitar breathe',         production: ['Heavy percussive resonator guitar', 'Slow woody kick on 1 and 3', 'No sub — cello enters late'] },
        { id: 'd2', type: 'verse',  label: 'Verse',  energy: 'Sparse rhythmic decay',     vocal_style: 'Gritty delivery, phonetic locks on every key word',  production: ['Resonator decay as rhythmic element', 'Foot stomp ghost hits', 'Low cello drone under'] },
        { id: 'd3', type: 'chorus', label: 'Chorus', energy: 'Full swell — cello + stomp', vocal_style: 'YIP! spike on peak syllable, Rize / Lyfe payoff',    production: ['Full cello drone swell', 'Foot stomp layers', 'Woody kick doubles on 1 and 3'] },
        { id: 'd4', type: 'outro',  label: 'Outro',  energy: 'Resonator decay cold stop', vocal_style: 'Final line bare — let the YIP! ring and cut',        production: ['Slow resonator decay', 'Final woody kick cold stop', 'No tail — hard cut'] },
      ],
    }
  },
  {
    id: 'ARCH-16BLITZ-05',
    name: '16-BLITZ — Sixteen Minutes',
    style: 'Cruising Night Trap / High-Tension Resonance',
    key_tech: "FINAL DRAFT ✓ 100% Complete. BPM: 143. Suno anchor: suno.com/s/9tupkHy2XI3vCArf. Six-teen / Blit-zzzz anchor, glottal-stop phonetic pairs, extended sibilance tail (Blit-sssssssss), Surgical 3-second stop + B-B-B-Blitz glitch-stutter. Male Baritone Clean-Deep-Resonance.",
    banned_words_patch: [
      { word: 'stress', replacement: 'static inside' },
      { word: 'rush', replacement: 'sixteen minutes' },
      { word: 'hide', replacement: 'Too-hyde' },
      { word: 'blitz', replacement: 'Blit-zzzz' },
      { word: 'sixteen', replacement: 'Siks-teen' },
    ],
    patch: {
      project_name: "16-BLITZ",
      sub_genre: "High-Tension Industrial Trap / Sidechained Sub Groove — ARCH-16BLITZ-05",
      mood: "High-Tension / Pressure / Wire-tight — Glitch-Stutter Release",
      bpm: 143,
      suno_link: "https://suno.com/s/9tupkHy2XI3vCArf",
      vocal_persona: "Male Baritone Solo — Clean-Deep-Resonance, Glitch-stutter + Extended-Sibilance-Tails, glottal-stop phonetic pairs on every rhyme unit, B-B-B-Blitz glitch-stutter on breakdown",
      phonetic: {
        brand_tag: "Siks-teen — Blit-zzzz",
        staccato_locks: [
          "Siks-teen", "Blit-zzzz", "Blit-sss", "Hit-zzzz", "Hit-sss",
          "Klok-in", "Shif-tin", "Eye-do-nt", "Slee-pin", "Wahy-ur",
          "Tite-rope", "Vahy-be", "Hye-hope", "Stah-tik", "In-syde",
          "No-way-r", "Too-hyde", "Iym-in", "Fee-ul", "B-B-B-Blitz",
          "Blit-sssssssss"
        ],
        vowel_spells: {
          "Sixteen": "Siks-teen",
          "Blitz": "Blit-zzzz / Blit-sss",
          "Hit": "Hit-zzzz / Hit-sss",
          "Clock in": "Klok-in",
          "Shifting": "Shif-tin",
          "I don't": "Eye-do-nt",
          "Sleeping": "Slee-pin",
          "Wire": "Wahy-ur",
          "Tightrope": "Tite-rope",
          "Vibe": "Vahy-be",
          "High hope": "Hye-hope",
          "Static": "Stah-tik",
          "Inside": "In-syde",
          "Nowhere": "No-way-r",
          "To hide": "Too-hyde",
          "I'm in": "Iym-in",
          "Feel": "Fee-ul",
          "The": "Thah",
          "Steel": "Stee-ul",
          "Real": "Ree-ul",
          "Deal": "Dee-ul",
          "Fast": "Fah-st",
          "Lane": "Lay-ne",
          "Pain": "Pay-ne",
          "Shadows": "Shah-dohs",
          "Burn": "Bur-ne",
          "Tables": "Tay-bulz",
          "Turn": "Tur-ne",
          "Extended sibilance": "Blit-sssssssss...",
        },
        hook_extension: "Siks-teen — Blit-zzzz. Feel (Fee-ul) Thah Hit-zzzz.",
      },
      lyrics: `[Intro]
(Atmospheric hum)
(Heavy sidechained sub-bass swells)
(High-tension resonance)
(Wooden snare crack)
Six-teen
Six-teen
Blit-zzzz (Blit-sss)

[Verse 1]
Clock-in (Klok-in)
Shift-ing (Shif-tin)
I don't (Eye-do-nt)
Sleep-ing (Slee-pin)
Wire (Wahy-ur)
Tight-rope (Tite-rope)
Vibe (Vahy-be)
High-hope (Hye-hope)
Static (Stah-tik)
In-side (In-syde)
No-where (No-way-r)
To-hide (Too-hyde)
Six-teen (Siks-teen)
Min-utes (Min-uts)
I'm-in (Iym-in)
It (It)

[Chorus]
Six-teen (Siks-teen)
Blit-zzzz (Blit-sss)
Six-teen (Siks-teen)
Blit-zzzz (Blit-sss)
Feel (Fee-ul)
The (Thah)
Hit-zzzz (Hit-sss)
Six-teen (Siks-teen)
Blit-zzzz (Blit-sss)
Six-teen (Siks-teen)
Blit-zzzz (Blit-sss)
Six-teen (Siks-teen)
Blit-zzzz (Blit-sss)
Feel (Fee-ul)
The (Thah)
Hit-zzzz (Hit-sss)
Six-teen (Siks-teen)
Blit-zzzz (Blit-sss)

[Breakdown]
(Surgical 3-second stop)
...
(Heavy kick returns)
(Glitch-stutter vocals)
B-B-B-Blitz
B-B-B-Blitz

[Verse 2]
Cold (Koh-ld)
Steel (Stee-ul)
Real (Ree-ul)
Deal (Dee-ul)
Fast (Fah-st)
Lane (Lay-ne)
No (Noh)
Pain (Pay-ne)
Shadows (Shah-dohs)
Burn (Bur-ne)
Tables (Tay-bulz)
Turn (Tur-ne)
Six-teen (Siks-teen)
Min-utes (Min-uts)
I'm-in (Iym-in)
It (It)

[Chorus]
Six-teen (Siks-teen)
Blit-zzzz (Blit-sss)
Six-teen (Siks-teen)
Blit-zzzz (Blit-sss)
Feel (Fee-ul)
The (Thah)
Hit-zzzz (Hit-sss)
Six-teen (Siks-teen)
Blit-zzzz (Blit-sss)
Six-teen (Siks-teen)
Blit-zzzz (Blit-sss)
Six-teen (Siks-teen)
Blit-zzzz (Blit-sss)
Feel (Fee-ul)
The (Thah)
Hit-zzzz (Hit-sss)
Six-teen (Siks-teen)
Blit-zzzz (Blit-sss)

[Outro]
(Fade sub-bass)
Six-teen
Six-teen
(Extended-Sibilance-Tail)
Blit-sssssssss...`,
      sections: [
        { id: 'c1', type: 'intro',     label: 'Intro',      energy: 'Atmospheric tension build',      vocal_style: 'Six-teen x2 dry, Blit-zzzz sibilance entry',                        production: ['Atmospheric hum', 'Heavy sidechained sub-bass swells', 'High-tension resonance', 'Wooden snare crack'] },
        { id: 'c2', type: 'verse',     label: 'Verse 1',    energy: 'Wire-tight staccato grid',       vocal_style: 'Glottal-stop phonetic pairs every line, Iym-in It close',           production: ['Minimalist kick/snare pocket', 'Sub-bass sidechain pulse', 'No reverb on vocals'] },
        { id: 'c3', type: 'chorus',    label: 'Chorus',     energy: 'Peak pressure loop',             vocal_style: 'Siks-teen / Blit-zzzz alternating, Fee-ul Thah Hit-zzzz payoff',   production: ['Full drum kit', 'Sub swell on each Blit-zzzz', 'Sibilance tail extended'] },
        { id: 'c4', type: 'verse',     label: 'Breakdown',  energy: 'Surgical 3-second stop → re-entry', vocal_style: 'B-B-B-Blitz glitch-stutter x2 post-silence',                  production: ['Surgical 3-second stop at 1:08', 'Heavy kick returns at 1:11', 'Glitch-stutter vocal chop'] },
        { id: 'c5', type: 'verse',     label: 'Verse 2',    energy: 'Cold steel momentum',            vocal_style: 'Monosyllabic glottal pairs: Koh-ld / Stee-ul / Ree-ul / Dee-ul',   production: ['Rising filter sweep', 'Tables/Turn rhyme lock', 'Siks-teen Min-uts close'] },
        { id: 'c6', type: 'chorus',    label: 'Chorus x2',  energy: 'Full peak repeat',               vocal_style: 'Identical to Chorus 1 — loop-locked delivery',                    production: ['Full kit', '808 pocket', 'Sibilance tail on each Blit-zzzz'] },
        { id: 'c7', type: 'outro',     label: 'Outro',      energy: 'Extended sibilance fade',        vocal_style: 'Six-teen x2 dry, Blit-sssssssss... extended tail cold stop',       production: ['Sub-bass fade', 'Extended-Sibilance-Tail', 'TAPE_STOP on final Blit-sssssssss'] },
      ],
    }
  },
  {
    id: 'ARCH-BLITZ-04',
    name: 'In Thah Blitz — Skin on Skin',
    style: 'Sour Cherry Sensual Trap / Syncopated Night Groove',
    key_tech: "In-thah-Blitz anchor, Glitch-Stutter + vocal-bleed-trail, Surgical_Silence breaks, 143 BPM rusty 16th-note kick chug. Male Baritone bone-dry proximity.",
    banned_words_patch: [
      { word: 'together', replacement: 'skin on skin' },
      { word: 'beautiful', replacement: 'silk\'d shine' },
      { word: 'shiver', replacement: 'Sh-sh-sh-Shiver' },
      { word: 'ignite', replacement: 'IgNightz' },
      { word: 'wild', replacement: 'wylden' },
    ],
    patch: {
      project_name: "In Thah Blitz",
      sub_genre: "Sour Cherry Sensual Trap / Syncopated Night Groove — ARCH-BLITZ-04",
      mood: "Sensual / High-Tension / Groove-Locked — Bone-Dry Baritone Proximity",
      bpm: 143,
      vocal_persona: "Male Baritone — bone-dry proximity, vocal-bleed-trail on sustained notes, Glitch-Stutter on momentum words, Surgical_Silence for dramatic breath pauses",
      phonetic: {
        brand_tag: "In-thah-Blitz — skin on skinnnn",
        staccato_locks: [
          "In-thah-Blitz", "skin-on-skin", "Yerz-on-mine", "we-shine",
          "Hee-Tid", "Wow'nd", "IgNightz", "wylden", "Un'why'ndz",
          "sen'to-Abyss", "Hipz-Speak", "th'muse-ick"
        ],
        vowel_spells: {
          "In the Blitz": "In-thah-Blitz",
          "Yours on mine": "Yerz on mine",
          "Heated": "Hee-Tid",
          "Wounded / Tonight": "Wow'nd Two-night",
          "Ignites": "IgNightz",
          "Wilding": "wylden",
          "Unwinds": "Un'why'ndz",
          "Sent to Abyss": "sen'to-Abyss",
          "Hips speak": "Hipz-Speak",
          "The music wins": "th'muse-ick Winz",
          "Shiver": "Sh-sh-sh-Shiver",
          "Catch a glance": "Catch'a Glance",
        },
        hook_extension: "skin on skinnnn [vocal-bleed-trail] — In-thah-Blitz.",
      },
      lyrics: `[Intro]
[143 BPM] [Rusty 16th-note kick chug]
[Catchy Compressed Acoustic Guitar Picking]
[Syncopated Plucky Synth Pulse]
[Bone-dry Vocal Proximity]
[Male Baritone]
In-thah-Blitz-skin-on-skin
Yerz on mine
we-shine-skin-on-skin
In-thah-Blitz zzzz [Glitch-Stutter] skin on skinnnn [vocal-bleed-trail]
[Surgical_Silence]

[Verse 1]
[Male Baritone]
Catch'a Glance... felt thah glare
No trackin'time
Dance, steppin Glide
Walls down... Just you-and-I
Kept in thah Blitz... skin on mine
Silk'd shine... Hee-Tid
Wow'nd Two-night
Sounds bounce... low ceiling
Rise T'spite'em
Lift-Off... (Giving-it)
Levitate

[Bridge / Chant]
[Male Baritone]
In-thah-Blitz-skin-on-skin
Yerz on mine
we-shine-skin-on-skin
In-thah-Blitz zzzz [Glitch-Stutter] skin on skinnnn [vocal-bleed-trail]

[Verse 2]
[Male Baritone]
Magic no trix...
Fast spin'n... heads turned
Paws quick
Eyez LawKd'an-Legz Steady
Stunned... every turn
Pressed heavy, Step light.
.. Firm grip'it...
skin on skinnnn [vocal-bleed-trail]

[Pre-Chorus]
[Male Baritone]
Sh-sh-sh-Shiver... shiver
Night cools ya
, lean in
Dance like that
Th'floor IgNightz
Rooms wylden'we-aint bothered
jus Us, the rest sen'to-Abyss
Let-it... keep us in thah Blitz
Skin on…

[Chorus]
[Male Baritone]
Skin on skin
Hipz-Speak... wit th'beatz
th'muse-ick Winz
Tension Un'why'ndz [stop]
Flair wrapped
In thah' groove... kept in Blitz
skin on skinnnn [vocal-bleed-trail]

[Breakdown]
[Surgical 3-second silence]
[60Hz_Sub_Anchor]
[Clean Acoustic Guitar Harmonic Strums]
[Isolated Mid-range Synth Pulse]
[Wooden snare crack on 2 and 4]
[Male Baritone]
In thah' groove...
Held in Blitz...
skin on skinnnn [vocal-bleed-trail]

[Pre-Chorus]
[Male Baritone]
Sh-sh-sh-Shiver... shiver
Night cools ya
Rest, lean in
Dance like that
Th'floor IgNightz
Rooms wylden'we-aint bothered
jus Us, the rest sen'to-Abyss
Let-it... keep us in thah Blitz
Skin on…

[Chorus]
[Male Baritone]
Skin on skin
Hipz-Speak... wit th'beatz
th'muse-ick Winz
Tension Un'why'ndz [stop]
Flair wrapped
In thah' groove... kept in Blitz
skin on skinnnn [vocal-bleed-trail]

[Outro]
[Male Baritone]
Last call...
Wait a minutes
We got time
One more grind
In thah' blitz... lights on
Hit thah' road
Yerz or mine...
skin on skinnnn [vocal-bleed-trail]
[END]`,
      sections: [
        { id: 'b1', type: 'intro',   label: 'Intro',       energy: 'Bone-Dry Proximity Entry', vocal_style: 'In-thah-Blitz anchor x3, Glitch-Stutter on zzzz, vocal-bleed-trail, Surgical_Silence close', production: ['143 BPM Rusty 16th-note kick chug', 'Compressed Acoustic Guitar Picking', 'Syncopated Plucky Synth Pulse'] },
        { id: 'b2', type: 'verse',   label: 'Verse 1',     energy: 'Low-ceiling groove build', vocal_style: 'Staccato ellipsis pauses, Hee-Tid / Wow\'nd Two-night / Rise T\'spite\'em', production: ['Minimalist pocket', 'Sidechain breathing sub', 'Wooden snare crack 2 & 4'] },
        { id: 'b3', type: 'bridge',  label: 'Bridge/Chant',energy: 'Hook re-anchor',           vocal_style: 'In-thah-Blitz chant repeat, Glitch-Stutter + bleed-trail', production: ['Stripped percussion', 'Synth pulse isolated'] },
        { id: 'b4', type: 'verse',   label: 'Verse 2',     energy: 'Tension escalation',       vocal_style: 'Eyez LawKd / Paws quick / Firm grip\'it — hard consonant locks', production: ['Rising filter sweep', 'Heavy kick reinforced'] },
        { id: 'b5', type: 'verse',   label: 'Pre-Chorus',  energy: 'Sh-sh-sh-Shiver build',    vocal_style: 'Stutter entry, IgNightz / wylden / sen\'to-Abyss payoff', production: ['Percussion doubles', 'Sub swell', 'Room reverb tail'] },
        { id: 'b6', type: 'chorus',  label: 'Chorus',      energy: 'Peak Groove Lock',         vocal_style: 'Hipz-Speak / th\'muse-ick Winz / Un\'why\'ndz [stop] — full phonetic payload', production: ['Full drum kit', '808 pocket', 'Guitar chop layer'] },
        { id: 'b7', type: 'verse',   label: 'Breakdown',   energy: 'Surgical Silence Reset',   vocal_style: 'In thah\' groove / Held in Blitz / bleed-trail — three lines, max space', production: ['Surgical 3-second silence', '60Hz Sub Anchor', 'Clean Acoustic Harmonic Strums', 'Isolated Mid Synth Pulse', 'Wooden snare 2 & 4 only'] },
        { id: 'b8', type: 'outro',   label: 'Outro',       energy: 'Last call cool-down',      vocal_style: 'Yerz or mine — final bleed-trail cold stop', production: ['Kit strips back', 'Guitar fingerpick fade', 'TAPE_STOP on final bleed-trail'] },
      ],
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