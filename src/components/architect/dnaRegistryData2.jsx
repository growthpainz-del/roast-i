export const DNA_REGISTRY_2 = [
  {
    id: 'HE-AINT-BAD-2026-05-06',
    name: "He Ain't Bad",
    style: 'Trap / Soul / Pop-rap / Cruising Night Trap',
    key_tech: "Stage 4 (Master Master) ✓ 100% Complete. SNR: 100%. BPM: 100. VOCAL: 100% Dry / Single Track / Female Lead / Dry forward pleasant punchy vocals centric / High-end clarity / High-pass >100Hz / Mono-lead center / Room Tone grounding / Phase-cancellation of AI spatial reverb. TRANSIENTS: Wooden snare crack 2/4 / Heavy Kick. LOW_END: 50Hz Sidechained Sub-bass. BRIDGE: (I gasp) Negative Space + tuh'businitz High-Velocity Phasing / (Shhhh) vocal limiter → dB drop to 0 → [Low frequency bass growl]. GATE: [Total Silence] / [Mute all] / [Vacuum-sealed] — hard-gate master bus / Surgical 3-sec Mute. TAIL: Eradication of decay/reverb tails. PHONEMICS: pro-flesh-un isolation / Ay-lee-uhsss 3-stage stutter / ay-int glottal stop / two Goood syncopated micro-delay / Cun-nuh... hard cut. SFX: DJ Scratching bridge + Low frequency bass growl + Hard Cut Finish.",
    banned_words_patch: [
      { word: "ain't", replacement: "ay-int" },
      { word: 'professional', replacement: 'pro-flesh-un' },
      { word: 'alias', replacement: 'Ay-lee-uhsss' },
      { word: 'business', replacement: "tuh'businitz" },
      { word: 'meal', replacement: "meal'n" },
      { word: 'cunning', replacement: 'Cun-nuh...' },
    ],
    patch: {
      project_name: "He Ain't Bad",
      sub_genre: 'Trap / Soul / Pop-rap / Cruising Night Trap — HE-AINT-BAD-2026-05-06 [Stage 4 Master Master]',
      mood: "Trap / Soul / Pop-rap / Female Vocal — 100% Dry Forward Punchy Vocals Centric, Acoustic Guitar, Room Tone, Minimalist Production, Heavy Kick, Wooden Snare 2/4, Sidechained Sub-bass, Surgical Silences, High-end Clarity, Cruising Night Trap vibe",
      bpm: 100,
      vocal_persona: "Female Lead — 100% Dry / Single Track / Solo vocal / Dry forward pleasant punchy vocals centric / High-end clarity / Room Tone grounding / Phase-cancellation of AI spatial reverb / ay-int + two Goood glottal stops trigger AI-native syncopated micro-delays / Wooden snare crack 2/4 / Heavy Kick / 50Hz Sidechained Sub / [Total Silence] hard-gate on bridge / pro-flesh-un phoneme isolation / Ay-lee-uhsss 3-stage stutter / No pitch correction",
      phonetic: {
        brand_tag: "ay-int — two Goood — pro-flesh-un",
        staccato_locks: [
          "ay-int", "two Goood", "pro-flesh-un", "Ay-lee-uhsss", "tuh'businitz",
          "Wow'nd", "Hookups", "in'my'life", "thah meal'n", "Cun-nuh...",
          "salt'n pepper", "made me'thah",
        ],
        vowel_spells: {
          "ain't": "ay-int [glottal stop — AI syncopated micro-delay trigger]",
          "too good": "two Goood [syncopated micro-delay trigger]",
          "professional": "pro-flesh-un [flesh phoneme isolated — frequency pivot]",
          "alias": "Ay-lee-uhsss [3-stage rhythmic stutter — disrupts AI linear cadence]",
          "business": "tuh'businitz [High-Velocity Phasing — bridge re-entry]",
          "wound": "Wow'nd",
          "in my life": "in'my'life [linked]",
          "the meal": "thah meal'n",
          "made me the": "made me'thah",
          "cunning": "Cun-nuh... [hard cut]",
        },
        hook_extension: "He ay-int bad — he's two Goood — hard cut finish.",
      },
      sections: [
        { id: 'hab-1', type: 'intro',   label: 'Intro',           energy: 'Room tone entry — dry acoustic guitar',          vocal_style: "Single lead vocal — He ay-int bad / He's two Goood",                                             production: ['Room tone', 'Acoustic guitar', '100% Dry', 'Single lead vocal', '[High-pass >100Hz]'] },
        { id: 'hab-2', type: 'verse',   label: 'Verse 1',         energy: 'Dry forward punchy — all time wasters',          vocal_style: "Wow'nd 4' sound — Hookups / salt'n pepper staccato / Ay-lee-uhsss anchor",                       production: ['Dry forward pleasant punchy vocals centric', 'Acoustic guitar', '100% Dry', 'Solo lead vocal'] },
        { id: 'hab-3', type: 'chorus',  label: 'Chorus',          energy: 'Sidechained sub peak — fire / highest / meal',   vocal_style: "Hands on fire / in'my'life / made me'thah meal'n — He ay-int bad he's too good",               production: ['Single lead vocal', 'High-end clarity', 'Sidechained sub-bass', '100% Dry'] },
        { id: 'hab-4', type: 'verse',   label: 'Verse 2',         energy: 'Heavy kick — master of my pleasure',             vocal_style: "(I gasp) attentive tuh'businitz / Cares ah'nuff to ask — staccato delivery",                    production: ['Heavy kick drum', 'Wooden snare crack 2/4', 'Solo Dry Vocal'] },
        { id: 'hab-5', type: 'verse',   label: 'Verse 3',         energy: 'pro-flesh-un phoneme pivot — hard cut',          vocal_style: "XxxSellz at his pro-flesh-un / Certified in — Cun-nuh... [SFX] [Total Silence] (Shhhh)",         production: ['Dry immediate solo vocal', '[SFX: Low frequency bass growl]', '[Total Silence]', '[Mute all]'] },
        { id: 'hab-6', type: 'bridge',  label: 'Bridge',          energy: 'Surgical 3-second vacuum — steam hits ceiling',  vocal_style: '[Total silence / dead air / vacuum-sealed / 0% reverb] — warm vocal re-entry',                    production: ['[Surgical 3-second stop]', '[Total silence]', '[Dead air]', '[Vacuum-sealed]', '[0% reverb]'] },
        { id: 'hab-7', type: 'bridge',  label: 'Bridge – DJ Cut', energy: 'Acoustic guitar + DJ scratching',                vocal_style: "He ay-int bad… [SFX: DJ Scratching] He's too—goooood",                                           production: ['Acoustic guitar scratching', 'DJ scratching', '100% Dry'] },
        { id: 'hab-8', type: 'chorus',  label: 'Final Chorus',    energy: 'Full payload — peak delivery',                   vocal_style: "Full phonetic payload — ay-int / two Goood / in'my'life cold lock",                              production: ['Single lead vocal', '100% Dry', 'High-end clarity'] },
        { id: 'hab-9', type: 'outro',   label: 'Outro',           energy: 'Room tone reprise — hard cut finish',            vocal_style: "Hands on fire → He ay-int bad, he's too good — [Hard Cut Finish]",                             production: ['Room tone', 'Acoustic guitar', '100% Dry', 'Solo vocal', '[Hard Cut Finish]'] },
      ],
      lyrics: `[Style Prompt]
Trap, Soul, Pop-rap, Female Vocal, Single-track lead vocal, Solo vocal, Acoustic Guitar, Room Tone, Minimalist Production, Heavy Kick, Wooden Snare Crack on 2 and 4, Sidechained Sub-bass, Surgical Silences, 100% Dry, Dry forward pleasant punchy vocals centric, High-end clarity, Cruising Night Trap vibe.

[Intro]
[Production: Room tone, acoustic guitar, 100% Dry, Single lead vocal]
He ay-int bad
He's two Goood

[Verse 1]
[Production: Dry forward pleasant punchy vocals centric, acoustic guitar, 100% Dry, Solo lead vocal]
Wow'nd 4' sound
these Hookups
All time wasters
Just, More of the'same,
Won't fake or spare yah feelings
Grab my phone, should ring him,
thinks I'm a good kisser
Ay-lee-uhsss I gave him "Ladies come first"
Salt'n pepper, generous
Domestic, the'bars higher,
rest of these jokers don't measure

[Chorus]
[Production: Single lead vocal, high-end clarity, sidechained sub-bass, 100% Dry]
Hands on fire,
don't leave me dry
Highest I've been in'my'life
Made me'thah meal'n
he's king of my,mm mm
(Hes too good)
He ay-int bad, he's too good

[Verse 2]
[Production: Heavy kick drum, wooden snare crack on 2 and 4, Solo Dry Vocal]
He ay-int bad, he's
Master of my pleasure,
Whips out [short stop] secret recipes,
Cares ah'nuff to ask
what I want (I gasp)
attentive tuh'businitz
skip chilling (Don't wake me up)
if I'm just dreaming

[Chorus]
[Production: Single lead vocal, high-end clarity, 100% Dry]
Hands on fire,
don't leave me dry
Highest I've been in'my'life
Made me'thah meal'n
he's king of my,mm mm
(Hes too good)
He ay-int bad, he's too good

[Verse 3]
[Production: Dry, immediate solo vocal]
Hit that spot, kept a grip
Hung, on tight,
His spellz slick,
XxxSellz at his pro-flesh-un,
Certified in—Cun-nuh... [SFX: Low frequency bass growl] [Total Silence] (Shhhh) [Mute all] no kiss'n tellin'

[Bridge]
[Surgical 3-second stop]
[Production: Total silence, dead air, vacuum-sealed, 0% reverb]
Steam hits the ceiling, Light it up, Keep it on, I like what I'm seeing

[Chorus]
[Production: Single lead vocal, 100% Dry, high-end clarity]
Hands on fire,
don't leave me dry
Highest I've been in'my'life
Made me'thah meal'n
he's king of my,mm mm
(Hes too good)
He ay-int bad, he's too good

[Chorus]
[Production: Single lead vocal, 100% Dry]
Hands on fire,
don't leave me dry
Highest I've been in my life
Made me thah meal'n
he's king of my mmm mmm
Hes too good
He ay-int bad, he's too good

[Bridge – DJ Cut Style]
[Production: Acoustic guitar scratching, DJ scratching, 100% Dry]
He ay-int bad…
[SFX: DJ Scratching] He's too—goooood

[Outro]
[Production: Room tone, acoustic guitar, 100% Dry, Solo vocal, Hard Cut Finish]
Hands on fire,
don't leave me dry
Highest I've been in my life
Made me thah meal'n
he's king of my mmm mmm
Hes too good
[Hard Cut Finish]`,
}
},
{
id: 'FRONTIER-TOWN-2026-05-07',
name: 'Frontier Town',
style: 'Acoustic Hip Hop Soul / Cruising Night Trap',
key_tech: "Stage 1 (Final Draft) ✓ 100% Complete. SNR: 99%. BPM: 128. VOCAL: 100% Dry / Single Track / Dry Mono Vocal focus / High-pass >100Hz / Mono-lead center / Phase-cancellation of AI spatial reverb. INTRO: Harmonica Intro entry — no percussion. TRANSIENTS: Wooden snare crack 2/4. LOW_END: 50Hz Sidechained Sub-bass. BRIDGE: Surgical 3-sec stop / [Total Silence] / [Mute all] / [Vacuum-sealed] — hard-gate master bus. TAIL: Eradication of decay/reverb tails. PHONEMICS: Frontier'Tao'win rhythmic grounding / Goh-ohst-Leigh ghost vowel stretch / My-SeaLee-umm-X mycelium lock / Stoh'kd smooth-to-sultry bridge pivot / kuh'REEk percussive creak. Inspired by Frontier Town, Durham, Ontario.",
banned_words_patch: [
{ word: 'ghostly', replacement: "Goh-ohst-Leigh" },
{ word: 'frontier town', replacement: "Frontier'Tao'win" },
{ word: 'acoustics', replacement: 'akoossticks' },
{ word: 'mycelium', replacement: 'My-SeaLee-umm-X' },
{ word: 'shamans', replacement: 'shaymuhnz' },
{ word: 'answered', replacement: "anne-sir'd" },
{ word: 'creak', replacement: "kuh'REEk" },
{ word: 'together', replacement: 'Tuhgether' },
{ word: 'stoked', replacement: "Stoh'kd" },
],
patch: {
project_name: 'Frontier Town',
sub_genre: 'Acoustic Hip Hop Soul / Cruising Night Trap — FRONTIER-TOWN-2026-05-07 [Stage 1 Final Draft]',
mood: 'Soulful / Nocturnal / Earthy — Harmonica Intro, Minimalist Acoustic Hip Hop, Wooden Snare 2/4, Sidechained Sub-bass, Dry Mono Vocal, Cruising Night Trap vibe. Inspired by Frontier Town, Durham, Ontario.',
bpm: 128,
vocal_persona: "Dry Mono Lead — 100% Dry / Single Track / Mono-lead center / Phase-cancellation of AI spatial reverb / Frontier'Tao'win rhythmic grounding on chorus / Stoh'kd smooth-to-sultry pivot on bridge / Wooden snare crack 2/4 / 50Hz Sidechained Sub / [Total Silence] hard-gate on breakdown / No pitch correction",
phonetic: {
brand_tag: "Frontier'Tao'win — Goh-ohst-Leigh — My-SeaLee-umm-X",
staccato_locks: [
  "Goh-ohst-Leigh", "Frontier'Tao'win", "akoossticks", "My-SeaLee-umm-X",
  "shaymuhnz", "anne-sir'd", "kuh'REEk", "Tuhgether", "Stoh'kd",
],
vowel_spells: {
  "ghostly": "Goh-ohst-Leigh [vowel stretch — ghost vowel elongation for haunted nocturnal pocket]",
  "frontier town": "Frontier'Tao'win [linked glottal — rhythmic grounding anchor on chorus]",
  "acoustics": "akoossticks [sibilant double-s friction — percussive consonant snap]",
  "mycelium": "My-SeaLee-umm-X [4-stage rhythmic stutter — disrupts AI linear cadence]",
  "shamans": "shaymuhnz [vowel shift — earthy soul warmth]",
  "answered": "anne-sir'd [elision — glottal stop creates snare-lock]",
  "creak": "kuh'REEk [percussive k-attack — wooden snare resonance]",
  "together": "Tuhgether [vowel compress — cruising night trap pocket]",
  "stoked": "Stoh'kd [smooth soft sultry — bridge vocal limiter pivot]",
},
hook_extension: "Frontier'Tao'win — Goh-ohst-Leigh akoossticks — hard cut finish.",
},
sections: [
{ id: 'ft-1', type: 'intro',     label: 'Intro',      energy: 'Harmonica entry — no percussion, dry warmth',             vocal_style: 'No vocals — harmonica melody establishes Frontier Town spirit',                                     production: ['Harmonica Intro', '128 BPM', '100% Dry', 'Zero percussion', '[High-pass >100Hz]'] },
{ id: 'ft-2', type: 'verse',     label: 'Verse 1',    energy: 'Minimalist acoustic hip hop — nocturnal cool entry',       vocal_style: "Goh-ohst-Leigh / akoossticks / kuh'REEk staccato anchors — dry mono delivery",                    production: ['Dry Mono Vocal', 'Acoustic guitar stabs', 'Sidechained sub-bass pulse', 'Wooden snare crack 2/4'] },
{ id: 'ft-3', type: 'chorus',    label: 'Chorus',     energy: 'Sidechained sub peak — Frontier Town anthem lock',        vocal_style: "Frontier'Tao'win rhythmic grounding — Goh-ohst-Leigh payoff",                                       production: ['Single lead vocal', '100% Dry', 'Sidechained sub-bass', 'Wooden snare crack 2/4'] },
{ id: 'ft-4', type: 'verse',     label: 'Verse 2',    energy: 'Earthy soul — mycelium / shamans imagery delivery',       vocal_style: "My-SeaLee-umm-X 4-stage stutter / shaymuhnz vowel shift / anne-sir'd glottal lock",               production: ['Dry Mono Vocal', 'Acoustic guitar', '100% Dry', 'Solo lead vocal'] },
{ id: 'ft-5', type: 'chorus',    label: 'Chorus',     energy: 'Full phonetic payload — peak cruising night trap',        vocal_style: "Frontier'Tao'win / Goh-ohst-Leigh / Tuhgether — full staccato lock",                              production: ['Single lead vocal', '100% Dry', 'Sidechained sub-bass', 'Wooden snare crack 2/4'] },
{ id: 'ft-6', type: 'bridge',    label: 'Breakdown',  energy: 'Surgical 3-second vacuum — Stoh\'kd smooth pivot',        vocal_style: "[smooth soft sultry] Stoh'kd the fire inside — [Total Silence] warm re-entry",                    production: ['[Surgical 3-second stop]', '[Total silence]', '[Dead air]', '[Vacuum-sealed]', '[0% reverb]'] },
{ id: 'ft-7', type: 'chorus',    label: 'Final Chorus', energy: 'Post-silence peak — maximum soul trap lock',            vocal_style: "Full phonetic payload — Frontier'Tao'win / Goh-ohst-Leigh cold lock",                             production: ['Single lead vocal', '100% Dry', 'High-end clarity', 'Sidechained sub-bass'] },
{ id: 'ft-8', type: 'outro',     label: 'Outro',      energy: 'Harmonica reprise — hard cut finish',                     vocal_style: "Frontier'Tao'win final line — [Hard Cut Finish]",                                                  production: ['Harmonica reprise', '100% Dry', 'Sub-bass fade', '[Hard Cut Finish]'] },
],
lyrics: `[Style Prompt]
Acoustic Hip Hop Soul, Cruising Night Trap, Dry Mono Lead Vocal, Single-track, Harmonica Intro, Minimalist Acoustic Hip Hop, Wooden Snare Crack on 2 and 4, Sidechained Sub-bass, 100% Dry, Surgical Silences, 128 BPM. Inspired by Frontier Town, Durham, Ontario.

[Intro]
[Production: Harmonica Intro, 128 BPM, 100% Dry, Zero percussion]
[Harmonica melody — establishes Frontier Town spirit, no vocals]

[Verse 1]
[Production: Dry Mono Vocal, acoustic guitar stabs, sidechained sub-bass, wooden snare crack 2/4]
Goh-ohst-Leigh akoossticks
kuh'REEk in the floorboards
This town anne-sir'd
before I knew the question

[Chorus]
[Production: Single lead vocal, 100% Dry, sidechained sub-bass, wooden snare crack 2/4]
Frontier'Tao'win
Goh-ohst-Leigh in the trees
Tuhgether we were rooted
before the world moved fast

[Verse 2]
[Production: Dry Mono Vocal, acoustic guitar, 100% Dry, Solo lead vocal]
My-SeaLee-umm-X beneath the trail
shaymuhnz anne-sir'd the soil
Stoh'kd the fire inside
long before the grind

[Chorus]
[Production: Single lead vocal, 100% Dry, sidechained sub-bass, wooden snare crack 2/4]
Frontier'Tao'win
Goh-ohst-Leigh in the trees
Tuhgether we were rooted
before the world moved fast

[Breakdown]
[Surgical 3-second stop]
[Production: Total silence, dead air, vacuum-sealed, 0% reverb]
[smooth soft sultry]
Stoh'kd the fire inside

[Final Chorus]
[Production: Single lead vocal, 100% Dry, high-end clarity, sidechained sub-bass]
Frontier'Tao'win
Goh-ohst-Leigh in the trees
Tuhgether we were rooted
before the world moved fast

[Outro]
[Production: Harmonica reprise, 100% Dry, sub-bass fade]
[Harmonica melody reprise]
Frontier'Tao'win
[Hard Cut Finish]`,
}
},
];