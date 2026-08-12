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
  { word: 'deep sub / sub pulse', target: '20–60Hz', color: '#6a4aff', avoid: 'thin, light, no bass' },
  { word: 'heavy 808 / trap low end', target: '30–100Hz', color: '#6a4aff', avoid: 'thin, weak kick' },
  { word: 'boom bap drums', target: '60–150Hz', color: '#4a7aff', avoid: 'thin, electronic, plasticky' },
  { word: 'bowed upright bass', target: '60–250Hz', color: '#4a7aff', avoid: 'electric, slapped, plucked' },
  { word: 'warm bass / pluck bass', target: '80–500Hz', color: '#4a7aff', avoid: 'muddy, cluttered, boomy' },
  { word: 'punchy kick', target: '60–120Hz transient', color: '#4a7aff', avoid: 'boomy, soft kick' },
  { word: 'warm bass', target: '80–200Hz warmth', color: '#4a7aff', avoid: 'muddy, cluttered' },
  { word: 'female baritone vocal', target: '100–350Hz', color: '#3ddc84', avoid: 'thin, breathy, processed' },
  { word: 'guitar body / chug', target: '150–900Hz', color: '#3ddc84', avoid: 'bassy, muddy, thin' },
  { word: 'acoustic guitar / strummed guitar', target: '150–2500Hz', color: '#3ddc84', avoid: 'muddy, thin, no pick attack' },
  { word: 'acoustic guitar fingerpicking', target: '200–1800Hz', color: '#3ddc84', avoid: 'muddy, no definition, boomy' },
  { word: 'wooden snare', target: '150–3000Hz', color: '#3ddc84', avoid: 'electronic, plasticky, weak' },
  { word: 'ghost notes / brushes', target: '150–2500Hz', color: '#3ddc84', avoid: 'heavy, loud, sharp' },
  { word: 'slide guitar / delta blues', target: '200–2500Hz', color: '#3ddc84', avoid: 'clean, digital, processed' },
  { word: 'electric piano / keys', target: '250–3000Hz', color: '#c8961a', avoid: 'acoustic, thin, weak attack' },
  { word: 'brass fanfare / horns', target: '300–4000Hz', color: '#c8961a', avoid: 'soft, quiet, muted' },
  { word: 'banjo / fingerpicked', target: '300–4500Hz', color: '#c8961a', avoid: 'electric, distorted, bassy' },
  { word: 'warm pad', target: '400–1200Hz', color: '#3ddc84', avoid: 'harsh, thin, digital, cold' },
  { word: 'shimmering / crystalline', target: '800Hz–2kHz harp/pluck', color: '#c8961a', avoid: 'dark, muffled, hollow' },
  { word: 'filtered noise riser', target: '1000–8000Hz', color: '#c8961a', avoid: 'static, flat, constant' },
  { word: 'toy piano / music box', target: '1500–5000Hz', color: '#ff8c4a', avoid: 'dark, heavy, distorted' },
  { word: 'intimate vocal / close-mic', target: '2kHz–5kHz presence', color: '#ff8c4a', avoid: 'distant, washed-out, reverb-heavy' },
  { word: 'dry vocal / bone dry', target: '2kHz–5kHz no tail', color: '#ff8c4a', avoid: 'lush reverb, airy, ethereal' },
  { word: 'breathy / whisper vocal', target: '2000–4000Hz', color: '#ff8c4a', avoid: 'belted, processed, dry and distant' },
  { word: 'crisp percussion / articulate', target: '2000–6000Hz', color: '#ff8c4a', avoid: 'dull, washy, undefined' },
  { word: 'vocal chop / staccato chops', target: '4000–8000Hz', color: '#ff4a4a', avoid: 'sustained, legato, reverb-heavy' },
  { word: 'analog hiss / tape texture', target: '4000–12000Hz', color: '#ff4a4a', avoid: 'clean, digital, noise-free' },
  { word: 'tight trap hats', target: '6kHz–10kHz snap', color: '#ff4a4a', avoid: 'splashy, washy cymbals' },
  { word: 'hi-hat detail / cymbal wash', target: '5000–14000Hz', color: '#ff4a4a', avoid: 'dull, muffled, low-end heavy' },
  { word: 'shimmer / sparkle', target: '6000–12000Hz', color: '#ff9aff', avoid: 'dark, dull, muffled' },
  { word: 'airy / ethereal', target: '10kHz–18kHz space', color: '#ff9aff', avoid: 'dry, dead room, bone dry vocal' },
  { word: 'lush reverb tails', target: '8kHz–18kHz decay', color: '#ff9aff', avoid: 'cold stop, hard cut, dry mix' },
  { word: 'industrial / cold', target: '300Hz–800Hz machine texture', color: '#3ddc84', avoid: 'warm, lush, organic' },
];

// Evidence-backed pockets confirmed by real roast data.
// These take priority over PROMPT_WORDS in autosuggest lookup order.
export const VALIDATED_POCKETS = [
  { element: 'sub_pulse', hz_range: [20, 60], validated_on: 'Ghost of Good Intent', verdict: 'INTENTIONAL' },
  { element: 'deep_808_kick', hz_range: [60, 150], validated_on: 'Ghost of Good Intent', verdict: 'INTENTIONAL' },
  { element: 'industrial_synth', hz_range: [300, 800], validated_on: 'Ghost of Good Intent', verdict: 'INTENTIONAL' },
  { element: 'near_whisper_vocal', hz_range: [2000, 4000], validated_on: 'Ghost of Good Intent', verdict: 'INTENTIONAL' },
  { element: 'vocal_chop_staccato', hz_range: [4000, 8000], validated_on: 'Ghost of Good Intent', verdict: 'INTENTIONAL' },
  { element: 'kick', hz_range: [40, 100], validated_on: 'Ladies Night (Home)', verdict: 'delta-0 INTENTIONAL' },
  { element: 'sub_bass', hz_range: [30, 90], validated_on: 'Ladies Night (Home)', verdict: 'delta-0 INTENTIONAL' },
  { element: 'wooden_snare', hz_range: [150, 3000], validated_on: 'Ladies Night (Home)', verdict: 'delta-0 INTENTIONAL' },
  { element: 'ghost_notes', hz_range: [150, 2500], validated_on: 'Ladies Night (Home)', verdict: 'delta-0 INTENTIONAL' },
  { element: 'vocals', hz_range: [180, 5000], validated_on: 'Ladies Night (Home)', verdict: 'delta-0 INTENTIONAL' },
  // RATIFIED 2026-07-15 v1.0 — Permanent Registry. Origin: test_instrumental_synth_lead_01
  { element: 'synth_lead', hz_range: [500, 8000], validated_on: 'test_instrumental_synth_lead_01', verdict: 'INTENTIONAL' },
  // RATIFIED 2026-07-15 v1.0 — Permanent Registry. Origin: test_instrumental_piano_01
  { element: 'acoustic_piano', hz_range: [30, 10000], validated_on: 'test_instrumental_piano_01', verdict: 'INTENTIONAL' },
  // RATIFIED GROUND TRUTH 2026-07-15 — Piano fundamental confirmed at 129Hz (track: Piano)
  { element: 'acoustic_piano', hz_range: [120, 140], validated_on: 'Piano (ground-truth)', verdict: 'RATIFIED_GROUND_TRUTH', measured_peak_hz: 129 },
  // RATIFIED GROUND TRUTH 2026-07-15 — Piano mid-range confirmed at 586Hz (track: white-space 3)
  { element: 'acoustic_piano', hz_range: [575, 600], validated_on: 'white-space 3 (ground-truth)', verdict: 'RATIFIED_GROUND_TRUTH', measured_peak_hz: 586 },
  // RATIFIED GROUND TRUTH 2026-07-15 v1.1 — Electronic claps confirmed at 1378Hz (track: Trap claps with snap back)
  { element: 'electronic_claps', hz_range: [1370, 1390], validated_on: 'Trap claps with snap back (ground-truth)', verdict: 'RATIFIED_TRAP_STANDARD', measured_peak_hz: 1378 },
  // RATIFIED GROUND TRUTH 2026-07-15 — Sub-bass confirmed at 44Hz (track: Base 44, source: spectrogram_trainer)
  { element: 'sub_bass', hz_range: [38, 50], validated_on: 'Base 44 (ground-truth)', verdict: 'RATIFIED_GROUND_TRUTH', measured_peak_hz: 44 },
  // RATIFIED GROUND TRUTH 2026-07-15 — Snare confirmed at 215Hz (track: Snare wax2, source: spectrogram_trainer)
  { element: 'snare', hz_range: [210, 220], validated_on: 'Snare wax2 (ground-truth)', verdict: 'RATIFIED_GROUND_TRUTH', measured_peak_hz: 215 },
  // RATIFIED 2026-07-15 — Kick drum visibility directive. Origin: A L'ittle ADHD (project declaration)
  { element: 'kick_drum', hz_range: [40, 150], validated_on: "A L'ittle ADHD", verdict: 'INTENTIONAL' },
  // RATIFIED 2026-07-30 v1.2 — BRASS REGISTRY. Source: isolated trainer runs, sustained-presence detection post-fix.
  // Tuba: peak 70Hz, energy 1.0, +17.1dB steady slope. lock_map headroom range [40, 120].
  { element: 'tuba', hz_range: [40, 120], validated_on: '-brass tax (tuba isolated)', verdict: 'RATIFIED_GROUND_TRUTH', measured_peak_hz: 70 },
  // Saxophone: two-run convergence (141Hz isolated, 140Hz full-track). lock_map headroom range [100, 300].
  { element: 'saxophone', hz_range: [100, 300], validated_on: '-brass tax (saxophone isolated + full-track)', verdict: 'RATIFIED_GROUND_TRUTH', measured_peak_hz: 140 },
  // Trumpet: peak 656Hz, energy 0.96, sustained held-note take required for confirmation. lock_map headroom range [400, 900].
  { element: 'trumpet', hz_range: [400, 900], validated_on: '-brass tax (trumpet isolated, sustained-note take)', verdict: 'RATIFIED_GROUND_TRUTH', measured_peak_hz: 656 },
  // RATIFIED 2026-08-12 — XYLOPHONE SPARSITY REGISTRY. Origin: Inappropriate, spectrogram_trainer scan.
  // Prompt 'sparse glassy electronic mallet accents' beat 'single-note xylophone punctuation, electronic-leaning' on event spacing:
  // 46 events / 2.48s avg gap vs 61 events / 1.88s avg gap across matched 114s spans. Peak confirmed 2347Hz, confidence 1.0.
  { element: 'xylophone', hz_range: [1500, 5000], validated_on: 'Inappropriate', verdict: 'RATIFIED_GROUND_TRUTH', measured_peak_hz: 2347, notes: 'sparse duty-cycle confirmed via event-spacing analysis, not just energy level' },
  // RATIFIED 2026-08-12 — ARTIST-CONFIRMED ASSOCIATIONS. Origin: Inappropriate (proven in repeated prior catalog use, not a fresh isolated scan).
  { element: 'guitar_picking', hz_range: [200, 1800], validated_on: 'Inappropriate (catalog-proven)', verdict: 'INTENTIONAL' },
  { element: 'chords', hz_range: [400, 1200], validated_on: 'Inappropriate (catalog-proven)', verdict: 'INTENTIONAL' },
  { element: 'keyboard', hz_range: [250, 3000], validated_on: 'Inappropriate (catalog-proven)', verdict: 'INTENTIONAL' },
  { element: 'shaker', hz_range: [2000, 6000], validated_on: 'Inappropriate (catalog-proven)', verdict: 'INTENTIONAL' },
  { element: 'hi_hat', hz_range: [6000, 10000], validated_on: 'Inappropriate (catalog-proven)', verdict: 'INTENTIONAL', notes: 'artist-confirmed trap-hat range; supersedes STANDARD_LOCK_MAP 8000-16000 conflict for this persona/genre lane' },
];

// Hard behavioral constraints per element family — feeds "brief the guest" prompt injection.
export const ELEMENT_BEHAVIOR_RULES = [
  { match: ['808', 'sub_bass', 'sub_pulse'], rule: 'owns its low-end range alone; no other element should bleed into the bass pocket', prompt_phrase: '808 given room to breathe, nothing bleeding into the bass pocket' },
  { match: ['chug', 'guitar_chug', 'baritone'], rule: 'must be high-passed clear of the bass pocket', prompt_phrase: 'guitar chugs high-passed and tucked clear of the bass pocket' },
  { match: ['pad', 'synth_pad', 'warm_pad'], rule: 'keep clear of lead vocal core range 2kHz–5kHz', prompt_phrase: 'pads kept clear of the vocal range' },
  { match: ['analog_hiss', 'tape', 'noise_floor'], rule: 'must be a continuous floor; intermittent use creates mix inconsistency', prompt_phrase: 'tape hiss and noise floor run as a continuous floor texture, not intermittent' },
  { match: ['lo-fi', 'lofi'], rule: 'noise floor is load-bearing; do not EQ it out in mastering', prompt_phrase: 'lo-fi noise floor is load-bearing — preserved through mastering, not cleaned' },
  { match: ['mud_zone_preserve'], rule: '200–500Hz preserved intentionally (genre decision, not defect)', prompt_phrase: '200–500Hz mud zone preserved intentionally as a genre characteristic' },
  // RATIFIED 2026-07-15 v1.0 — Rule SY_01_TRANSIENT. Origin: test_instrumental_synth_lead_01
  { match: ['synth_lead', 'lead_pluck', 'lead_synth'], rule: 'if peak_hz is within [500, 8000] and attestation_slope > 10dB, ignore buried flag — transient cut-through is load-bearing; apply parallel saturation/compression to attack phase', prompt_phrase: 'synth lead transient given saturation on the attack phase to force cut-through, not buried' },
  // RATIFIED 2026-07-15 v1.0 — Rule AP_01_DYNAMICS. Origin: test_instrumental_piano_01
  { match: ['acoustic_piano', 'piano', 'grand_piano'], rule: 'suppress possible burial flag during low-energy/soft-pedal passages within [30, 10000]Hz — only flag burial if energy remains < 0.05 for duration > 5.0s (silence detection)', prompt_phrase: 'acoustic piano low-energy passages are intentional dynamics, not burial — silence detection threshold enforced at 5s' },
  // RATIFIED 2026-07-15 — Rule SB_01_SUB_PRESSURE. Origin: spectrogram_trainer (track: Base 44)
  { match: ['sub_bass', 'sub_pulse', '808', 'sub'], rule: 'if peak_hz < 60, apply sidechain trigger to snare/clap transients — tighten sidechain release to ensure sub-bass recovery before snare transient; calibration offset -3dB', prompt_phrase: 'sub-bass sidechained to snare/clap transients with tightened release for full recovery before the hit' },
  // RATIFIED 2026-07-15 — Rule SN_01_MID_CRACK. Origin: spectrogram_trainer (track: Snare wax2)
  { match: ['snare', 'clap', 'rimshot', 'wooden_snare'], rule: 'if energy_peak in [200, 500] Hz and peak_transient > 30ms, flag as MEATY — apply mid-range compression if body weight lacks punch; calibration offset +4dB', prompt_phrase: 'snare body weight given mid-range compression for punch, meaty crack at 200–500Hz' },
  // RATIFIED 2026-07-15 — Rule KICK_02_MAX_VISIBILITY. Origin: A L'ittle ADHD (project declaration)
  { match: ['kick_drum', 'kick', 'bass_drum', 'foot'], rule: 'if signal_detect == failed, increase gain +3dB and widen frequency range to [40, 150]Hz — high-pass filter at 50Hz to prevent phase cancellation with sub-bass; ensure zero masking', prompt_phrase: 'kick drum given max visibility with +3dB gain, 40–150Hz widened range, high-passed at 50Hz clear of sub-bass' },
];

// RATIFIED ENGINEERING DIRECTIVES — Permanent Registry.
// Migrated from Active Draft (DeclaredIntent.engineering_directives) after
// ratification. Each entry preserves full provenance: rule_id, logic,
// engineering_action, and origin_test. Read by the roaster to gate burial/production
// flags deterministically — no LLM interpretation required.
export const RATIFIED_ENGINEERING_DIRECTIVES = {
  ratification_metadata: {
    version: '1.0',
    status: 'APPROVED',
    updated: '2026-07-15',
  },
  synth_lead: {
    element_class: 'performing',
    rule_id: 'SY_01_TRANSIENT',
    logic: "IF element == 'synth_lead' AND peak_hz IN [500, 8000] AND attestation_slope > 10dB THEN ignore 'buried' flag.",
    engineering_action: 'Apply parallel saturation/compression to attack phase to force transient cut-through.',
    origin_test: 'test_instrumental_synth_lead_01',
  },
  acoustic_piano: {
    element_class: 'performing',
    rule_id: 'AP_01_DYNAMICS',
    logic: "IF element == 'acoustic_piano' AND peak_hz IN [30, 10000] THEN suppress 'possible burial' flag during low-energy/soft-pedal passages.",
    engineering_action: 'Verify burial only if energy remains < 0.05 for duration > 5.0s (silence detection).',
    origin_test: 'test_instrumental_piano_01',
  },
  sub_bass: {
    element_class: 'foundation',
    rule_id: 'SB_01_SUB_PRESSURE',
    logic: "IF element == 'sub_bass' AND peak_hz < 60 THEN apply sidechain trigger to Snare/Clap transients.",
    engineering_action: 'Tighten sidechain release to ensure sub-bass recovery before Snare transient.',
    calibration_offset: '-3dB',
    origin_test: 'spectrogram_trainer (track: Base 44)',
  },
  snare: {
    element_class: 'percussive',
    rule_id: 'SN_01_MID_CRACK',
    logic: "IF element == 'snare' AND energy_peak IN [200, 500] AND peak_transient > 30ms THEN flag as 'MEATY'.",
    engineering_action: 'Apply mid-range compression if body weight lacks punch.',
    calibration_offset: '+4dB',
    origin_test: 'spectrogram_trainer (track: Snare wax2)',
  },
  kick_drum: {
    element_class: 'percussive_impact',
    rule_id: 'KICK_02_MAX_VISIBILITY',
    logic: "IF signal_detect == 'failed' THEN increase_gain(3dB) AND widen_frequency_range(40-150Hz).",
    engineering_action: 'High-pass filter at 50Hz to ensure zero phase cancellation with Sub-Bass.',
    origin_test: "A L'ittle ADHD (project declaration)",
  },
  ensemble_interplay: {
    element_class: 'arrangement',
    rule_id: 'ENS_01_CALL_RESPONSE',
    logic: "Kick transient (Downbeat) followed by Guitar chug (Upbeat response) — call-and-response interplay.",
    engineering_action: 'Ensure kick transient and guitar chug are rhythmically aligned in call-and-response pattern, not overlapping.',
    origin_test: "A L'ittle ADHD (project declaration)",
  },
};

// RATIFIED GROUND TRUTH — calibration anchors confirmed by DSP measurement.
// Each entry is a verified peak-frequency capture on a specific track, used to
// validate the ratified Hz ranges and anchor future spectral analysis calibration.
export const RATIFIED_GROUND_TRUTH = {
  registry_version: '1.1',
  ratification_date: '2026-07-15',
  instruments: {
    acoustic_piano: {
      ratified_hz_range: [30, 10000],
      benchmarks: [
        { track_id: 'Piano', measured_peak_hz: 129, status: 'RATIFIED_GROUND_TRUTH', notes: 'Verified high-confidence capture.' },
        { track_id: 'white-space 3', measured_peak_hz: 586, status: 'RATIFIED_GROUND_TRUTH', notes: 'Verified high-confidence capture.' },
      ],
    },
    electronic_claps: {
      reference_prompt: 'Trap, cruising night, dry synthetic claps, chunked snap-back,',
      verification_status: 'LOCKED',
      benchmarks: [
        { track_id: 'Trap claps with snap back', measured_peak_hz: 1378, deltaDb: 11.4, status: 'RATIFIED_TRAP_STANDARD' },
      ],
      engineering_notes: 'Prompt successfully generated a dry, high-transient snap at 1378Hz, validating the "chunked snap-back" directive for Trap percussion layering.',
    },
    sub_bass: {
      source: 'spectrogram_trainer',
      ratified_hz_range: [20, 100],
      verification_status: 'LOCKED',
      benchmarks: [
        { track_id: 'Base 44', measured_peak_hz: 44, measured_energy: 0.92, within_lock: true, confidence: 1, status: 'RATIFIED_GROUND_TRUTH' },
      ],
      engineering_notes: 'Sub-bass at 44Hz with 0.92 energy confirmed within lock. Sidechain trigger to snare/clap transients with -3dB calibration offset ratified.',
    },
    snare: {
      source: 'spectrogram_trainer',
      ratified_hz_range: [200, 4000],
      verification_status: 'LOCKED',
      bpm_context: { bpm: 130, confidence: 0.24, peak_count: 157 },
      benchmarks: [
        { track_id: 'Snare wax2', measured_peak_hz: 215, measured_energy: 0.65, within_lock: true, confidence: 1, sample_timestamp: 51.5, status: 'RATIFIED_GROUND_TRUTH' },
      ],
      attestation: { pattern: 'emerges', deltaDb: 17.2, status: 'CONFIRMED', startDb: -20.9, peakDb: -3.7, floorDb: -34, peakTimestamp: 51.5, floorTimestamp: 3, windowCount: 242 },
      engineering_notes: 'Snare at 215Hz with 0.65 energy, +17.2dB emergence slope confirmed (peak at 51.5s). Mid-range compression +4dB calibration ratified for meaty crack.',
    },
    // BRASS REGISTRY — RATIFIED 2026-07-30 v1.2
    // All three confirmed via isolated trainer runs, sustained-presence detection post-fix.
    // Note: saxophone and trumpet only confirmed AFTER the sustained-presence fix in analyzeCurve.
    // Trumpet required long-sustained-note Suno prompt — staccato takes landed in HYPOTHESIS (energy 0.76-0.83).
    tuba: {
      source: 'spectrogram_trainer',
      ratified_hz_range: [40, 120],
      verification_status: 'LOCKED',
      benchmarks: [
        { track_id: '-brass tax (tuba isolated)', measured_peak_hz: 70, measured_energy: 1.0, within_lock: true, confidence: 1, status: 'RATIFIED_GROUND_TRUTH' },
        { track_id: 'Tuba custom engine FRIZ 001', measured_peak_hz: 70.3, within_lock: true, confidence: 1, status: 'ENGINE_COMPARISON_CONFIRMED' },
        { track_id: 'Tuba Custom engine FRIZ 002', measured_peak_hz: 82.0, within_lock: true, confidence: 1, status: 'ENGINE_COMPARISON_CONFIRMED' },
        { track_id: 'Tuba Suno engine 5.5 001', measured_peak_hz: 70.3, within_lock: true, confidence: 1, status: 'ENGINE_COMPARISON_CONFIRMED' },
        { track_id: 'Tuba Suno version 5.5 002', measured_peak_hz: 70.3, within_lock: true, confidence: 1, status: 'ENGINE_COMPARISON_CONFIRMED' },
      ],
      attestation: { pattern: 'steady_slope', deltaDb: 17.1, status: 'CONFIRMED', peakTimestamp: 14.3 },
      engineering_notes: 'Tuba peak at 70Hz, energy 1.0 (max), +17.1dB rise to peak at 14.3s. Natural overlap into sub_bass (59Hz) and bass (172Hz) is expected — tuba spans the full low register. ENGINE COMPARISON 2026-08-07: identical prompt ("solo tuba, kick chug, sparse drum kit, low brass growl, overblown tuba stabs...", declared 92 BPM) rendered 2x on custom FRIZ engine and 2x on default Suno v5.5. Bass-zone peak landed 70.3-82.0Hz across all four takes — no systematic engine-driven frequency shift; both engines converge on the ratified 70Hz ground truth within normal take-to-take variance. Tempo cross-check hit exactly 92.2 BPM on 3 of 4 takes (FRIZ 001, both Suno v5.5); the fourth (FRIZ 002) read as double-time (181.5) due to dense ghost-note percussion confusing the beat tracker, not an actual tempo deviation. Conclusion: custom engine does not require separate brass-registry calibration for tuba.',
    },
    saxophone: {
      source: 'spectrogram_trainer',
      ratified_hz_range: [100, 300],
      verification_status: 'LOCKED',
      benchmarks: [
        { track_id: '-brass tax (saxophone isolated)', measured_peak_hz: 141, status: 'RATIFIED_GROUND_TRUTH' },
        { track_id: '-brass tax (full-track layered)', measured_peak_hz: 140, status: 'RATIFIED_GROUND_TRUTH' },
      ],
      attestation: { pattern: 'sustained_presence', status: 'CONFIRMED', peakDb: -0.9, avgDb: -5.8, windowCount: 213 },
      engineering_notes: 'Two-run convergence: 141Hz isolated, 140Hz full-track. Single range [100,300] confirmed — do NOT use old split-range (saxophone_low 250-900 / saxophone_high 2000-3000).',
    },
    trumpet: {
      source: 'spectrogram_trainer',
      ratified_hz_range: [400, 900],
      verification_status: 'LOCKED',
      benchmarks: [
        { track_id: '-brass tax (trumpet isolated, sustained-note take)', measured_peak_hz: 656, measured_energy: 0.96, within_lock: true, confidence: 1, status: 'RATIFIED_GROUND_TRUTH' },
      ],
      attestation: { pattern: 'sustained_presence', status: 'CONFIRMED', peakDb: -0.4, avgDb: -5.9, windowCount: 183 },
      engineering_notes: 'Peak at 656Hz, energy 0.96. Confirmation required long-sustained-note Suno prompt. Prior staccato takes: energy 0.76-0.83, HYPOTHESIS only, never confirmed. Borderline instruments may need a better source take, not just a better detection algorithm.',
    },
  },
};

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