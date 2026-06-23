export const FREQ_ZONES = [
  {
    range: '20–60Hz', name: 'Sub-Bass', color: '#6a4aff',
    desc: 'Felt not heard. Floor rumble. Physical weight.',
    elements: '808 sub tail, kick sub, bass synth fundamental',
    prompt: 'deep sub-bass, 808 weight, floor rumble, sub pulse',
    avoid: 'thin, light, airy, no bass',
  },
  {
    range: '60–250Hz', name: 'Bass', color: '#4a7aff',
    desc: 'Warmth and body. Kick punch. Bass note definition.',
    elements: 'Kick body, bass guitar/synth notes, low piano',
    prompt: 'punchy kick, warm bass, tight low end, bass-forward',
    avoid: 'muddy, boomy, bloated low end',
  },
  {
    range: '250Hz–800Hz', name: 'Low-Mid', color: '#3ddc84',
    desc: 'Mud zone. Body of instruments. Can cloud mix if crowded.',
    elements: 'Guitar body, vocal chest, synth warmth, snare body',
    prompt: 'clear mix, defined low-mids, warm not muddy',
    avoid: 'muddy, cluttered, washed-out, congested',
  },
  {
    range: '800Hz–2kHz', name: 'Mid', color: '#c8961a',
    desc: 'Presence of most instruments. Where harps and plucks shimmer.',
    elements: 'Synth harp shimmer, vocal midrange, snare crack, piano attack',
    prompt: 'shimmering, plucked, crystalline, present mids',
    avoid: 'hollow, recessed, scooped mids',
  },
  {
    range: '2kHz–5kHz', name: 'Hi-Mid / Intimacy Zone', color: '#ff8c4a',
    desc: 'Vocal closeness lives here. Breathiness. Forward presence.',
    elements: 'Female vocal intimacy, breathy consonants, guitar pick attack',
    prompt: 'intimate vocal, breathy, close-mic, upfront vocal, dry vocal',
    avoid: 'distant, recessed vocal, buried, washed out',
  },
  {
    range: '5kHz–10kHz', name: 'Presence / Edge', color: '#ff4a4a',
    desc: 'Snap, edge, sibilance. Trap hats live here. Clarity.',
    elements: 'Trap hats, hi-hat groove, vocal sibilance, synth edge',
    prompt: 'tight trap hats, crisp, snappy, sharp edge, defined highs',
    avoid: 'harsh, piercing, sibilant, brittle',
  },
  {
    range: '10kHz–20kHz', name: 'Air', color: '#ff9aff',
    desc: 'Openness and space. Reverb tails. Ethereal quality.',
    elements: 'Reverb shimmer, synth pad air, room sound, granular echoes',
    prompt: 'airy, ethereal, lush reverb tails, open, glitchy granular',
    avoid: 'dark, muffled, no air, dead room',
  },
];

export const TRACK_MAPS = [
  {
    title: 'Taste', anchor: 'active', anchorLabel: 'Spectral Anchor v3',
    genre: 'Hybrid Electronic Trap · Nocturnal Club / Ethereal Trap · BPM 90',
    rows: [
      { element: 'Deep Sub-Bass', hz: '20–80Hz', color: '#6a4aff', listen: 'Physical floor weight under the halftime groove. Felt in chest.' },
      { element: 'Ghost-Note Kick', hz: '60–120Hz', color: '#4a7aff', listen: 'Overlaps sub intentionally. Kick felt AND heard. Seismic.' },
      { element: 'Synth Harp Shimmer', hz: '800Hz–2kHz', color: '#c8961a', listen: 'Crystalline plucked shimmer. Should feel like glass beads.' },
      { element: 'Female Vocal Intimacy', hz: '2kHz–5kHz', color: '#ff8c4a', listen: 'Closeness. Breathy consonants. Should feel like whisper in ear.' },
      { element: 'Trap Hats', hz: '6kHz–10kHz', color: '#ff4a4a', listen: 'Tight and crisp. Should snap not splash.' },
      { element: 'Granular Echoes / Air', hz: '10kHz–18kHz', color: '#ff9aff', listen: 'Nocturnal space. Reverb shimmer. Should not crowd vocal range.' },
    ],
  },
  {
    title: 'Esa Labia', anchor: 'pending', anchorLabel: 'Spectral Anchor Pending',
    genre: 'Latin Trapalachian · Bilingual Femme Trap · BPM 84',
    rows: [
      { element: 'Sidechained 808', hz: '30–80Hz', color: '#6a4aff', listen: 'Pumping sub that ducks on vocal hits. Kinetic not static.' },
      { element: 'Tom Percussion', hz: '100–300Hz', color: '#4a7aff', listen: 'Warm heavy tom body. Should feel tribal and weighted.' },
      { element: 'Dry Rap Vocal', hz: '2kHz–6kHz', color: '#ff8c4a', listen: 'Bone dry — no reverb tail. Aggressive and forward. Should cut.' },
      { element: 'Chant Anchor', hz: '800Hz–3kHz', color: '#c8961a', listen: 'EH-SAH chant should sit slightly below lead vocal. Hypnotic layer.' },
      { element: 'Club Synth Swell', hz: '4kHz–8kHz', color: '#ff4a4a', listen: 'Anthemic shimmer on chorus kick-in. Wide stereo field.' },
    ],
  },
  {
    title: 'Compass', anchor: 'active', anchorLabel: 'Spectral Anchor Active',
    genre: 'Industrial Pop · Cold Pop · BPM 112 · Rerender Pending',
    rows: [
      { element: 'Sub Pulse', hz: '20–60Hz', color: '#6a4aff', listen: 'Bridge drop element. Should pulse not sustain. Tension-based.' },
      { element: 'Deep 808 Kick', hz: '60–150Hz', color: '#4a7aff', listen: 'Saturated and deep. Should feel industrial not dance.' },
      { element: 'Industrial Synth', hz: '300Hz–800Hz', color: '#3ddc84', listen: 'Machinery-under-duress texture. Should feel processed and cold.' },
      { element: 'Near-Whisper Vocal', hz: '2kHz–4kHz', color: '#ff8c4a', listen: 'Bone dry intimacy. Must sit FORWARD not buried in reverb.' },
      { element: 'Vocal Chop Staccato', hz: '4kHz–8kHz', color: '#ff4a4a', listen: 'Sharp transient cuts. Should feel like a door slamming not fading.' },
    ],
  },
  {
    title: 'Werk and Muhnny', anchor: 'active', anchorLabel: 'Spectral Anchor Active',
    genre: 'West Coast Trap New Rap · WCTNR · BPM 78',
    rows: [
      { element: 'Heavy 808', hz: '30–90Hz', color: '#6a4aff', listen: 'Slow rolling sub. West Coast lazy weight. Not punchy — heavy.' },
      { element: 'A Minor Synth', hz: '250Hz–1kHz', color: '#3ddc84', listen: 'Rising menace. Should feel like an unanswered question.' },
      { element: 'Conversational Vocal', hz: '1kHz–4kHz', color: '#ff8c4a', listen: 'Deadpan and dry. Not intimate — matter of fact. Like talking to nobody.' },
      { element: 'Auto-tune Hook', hz: '800Hz–3kHz', color: '#c8961a', listen: 'Croon sits slightly behind verse vocal. Melodic but not polished.' },
      { element: 'Phasing Sirens', hz: '3kHz–8kHz', color: '#ff4a4a', listen: 'Should feel distant and sweeping. Not alarming — ambient menace.' },
    ],
  },
];

export const ROASTER_RULES = [
  { type: 'good', title: 'SPECTRAL_ANCHOR_ACTIVE: TRUE', body: 'Frequency overlaps are intentional. Do not flag bass collision, muddy low-mids, or crowded hi-mids as production errors. Evaluate against declared lock map only.' },
  { type: 'warn', title: 'SPECTRAL_ANCHOR_ACTIVE: FALSE', body: 'No frequency lock confirmed on this render. Flag any frequency collisions as delta mismatches. Suggest activating spectral anchor on rerender.' },
  { type: 'info', title: 'INTENTIONAL DELTA', body: 'BPM divergence and genre drift are by design. Do not classify as production failure. Evaluate whether the emotional target is being served despite the deviation.' },
  { type: 'danger', title: 'UNINTENTIONAL DELTA', body: 'Production is not executing declared intent. Flag specific frequency zones where the render failed. Provide updated remix prompt targeting those zones. Queue for rerender.' },
  { type: 'good', title: 'PHONETIC_PROTECT: TRUE', body: 'Phonetic spelling deviations are intentional pronunciation guides. Do not flag as errors. Evaluate rendered pronunciation against intended phonetic output only.' },
];

export const PROMPT_WORDS = [
  { word: 'deep sub-bass', target: '20–80Hz sub weight', color: '#6a4aff', avoid: 'thin, light, airy' },
  { word: 'punchy kick', target: '60–120Hz transient', color: '#4a7aff', avoid: 'boomy, soft kick' },
  { word: 'warm bass', target: '80–200Hz warmth', color: '#4a7aff', avoid: 'muddy, cluttered' },
  { word: 'shimmering / crystalline', target: '800Hz–2kHz harp/pluck', color: '#c8961a', avoid: 'dark, muffled, hollow' },
  { word: 'intimate vocal / close-mic', target: '2kHz–5kHz presence', color: '#ff8c4a', avoid: 'distant, washed-out, reverb-heavy' },
  { word: 'dry vocal / bone dry', target: '2kHz–5kHz no tail', color: '#ff8c4a', avoid: 'lush reverb, airy, ethereal' },
  { word: 'tight trap hats', target: '6kHz–10kHz snap', color: '#ff4a4a', avoid: 'splashy, washy cymbals' },
  { word: 'airy / ethereal', target: '10kHz–18kHz space', color: '#ff9aff', avoid: 'dry, dead room, bone dry vocal' },
  { word: 'lush reverb tails', target: '8kHz–18kHz decay', color: '#ff9aff', avoid: 'cold stop, hard cut, dry mix' },
  { word: 'industrial / cold', target: '300Hz–800Hz machine texture', color: '#3ddc84', avoid: 'warm, lush, organic' },
];

export const RULE_STYLES = {
  good: { border: '#3ddc84', color: '#3ddc84' },
  warn: { border: '#c8961a', color: '#c8961a' },
  danger: { border: '#d4006b', color: '#d4006b' },
  info: { border: '#4a9eff', color: '#4a9eff' },
};

export const ANCHOR_STYLES = {
  active: { bg: 'rgba(61,220,132,0.15)', color: '#3ddc84' },
  pending: { bg: 'rgba(74,158,255,0.12)', color: '#4a9eff' },
  inactive: { bg: 'rgba(212,0,107,0.12)', color: '#d4006b' },
};