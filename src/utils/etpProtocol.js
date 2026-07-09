// ETP-v2.0 — Element-Targeted Prompting Protocol
// When spectral data exists, identify the weakest elements by measured_energy
// and map them to positional/treatment language that forces the LLM to name
// them specifically and push them forward in the mix.

const PRIORITY_LANGUAGE = [
  {
    id: 'high_transient',
    keywords: ['pluck', 'snare', 'shaker', 'click', 'washboard', 'cowbell', 'cow_bell', 'hihat', 'hat', 'rim', 'snap', 'clap', 'presence', 'cymbal'],
    language: ['crisp', 'sharp', 'surgical', 'cutting', 'tight'],
    effect: 'Raises relative energy',
  },
  {
    id: 'atmospheric',
    keywords: ['reverb', 'tail', 'room', 'spring', 'ambience', 'atmosphere', 'pad', 'wash', 'air'],
    language: ['controlled tail', 'tight decay', 'short reverb'],
    effect: 'Prevents mud + low energy',
  },
  {
    id: 'lead_vocal',
    keywords: ['vocal', 'vox', 'lead', 'voice', 'topline', 'adlib'],
    language: ['forward', 'upfront', 'dry and present', 'razor-edged'],
    effect: 'Beats masking',
  },
  {
    id: 'bass',
    keywords: ['bass', 'kick', 'sub', '808', 'low', 'floor'],
    language: ['punchy', 'driving', 'pocket', 'clean sub'],
    effect: 'Strengthens foundation',
  },
  {
    id: 'mid_melodic',
    keywords: ['guitar', 'banjo', 'organ', 'keys', 'piano', 'synth', 'mid', 'resonator'],
    language: ['clear', 'defined', 'forward in the pocket'],
    effect: 'Improves separation',
  },
  {
    id: 'groove',
    keywords: ['groove', 'energy', 'drive', 'rhythm', 'pulse'],
    language: ['tenacious', 'relentless', 'building to euphoric'],
    effect: 'Supports emotional arc',
  },
];

function classifyElement(elementName) {
  const name = (elementName || '').toLowerCase();
  for (const cat of PRIORITY_LANGUAGE) {
    if (cat.keywords.some(kw => name.includes(kw))) return cat;
  }
  return null;
}

// Extract the weakest elements from spectral data and map to ETP targeting language.
// Returns null when no usable spectral data is present.
export function buildETPTargets(spectralAnalysis, maxElements = 2) {
  const elements = spectralAnalysis?.elements;
  if (!Array.isArray(elements) || elements.length === 0) return null;

  const withEnergy = elements
    .filter(e => typeof e.measured_energy === 'number' && isFinite(e.measured_energy))
    .sort((a, b) => a.measured_energy - b.measured_energy);

  if (withEnergy.length === 0) return null;

  const weakest = withEnergy.slice(0, maxElements);

  const targets = weakest.map(el => {
    const cat = classifyElement(el.element);
    return {
      element: el.element,
      measured_energy: el.measured_energy,
      measured_peak_hz: el.measured_peak_hz,
      category: cat?.id || 'unknown',
      treatment_language: cat?.language || ['forward', 'present', 'defined'],
      effect: cat?.effect || 'Improves presence',
    };
  });

  return {
    weakest_elements: targets,
    all_ranked: withEnergy.map(e => ({ element: e.element, measured_energy: e.measured_energy })),
  };
}

// Build the ETP directive block for injection into the LLM prompt.
// Returns null when spectral data is not available (protocol does not activate).
export function buildETPDirective(analysisData) {
  const spectral = analysisData?.spectral_analysis || analysisData?.delta?.spectral_analysis;
  const hasSpectral = analysisData?.has_spectral_data || (spectral?.elements?.length > 0);
  if (!hasSpectral) return null;

  const etp = buildETPTargets(spectral);
  if (!etp) return null;

  const lines = etp.weakest_elements.map(t => {
    const lang = t.treatment_language.join(', ');
    return `- ${t.element} (measured_energy: ${t.measured_energy}, peak: ${t.measured_peak_hz}Hz) → use: ${lang}`;
  });

  const emotionalArc = analysisData?.declared_intent?.emotional_arc;
  const arcLine = Array.isArray(emotionalArc) && emotionalArc.length > 0
    ? `\n- Emotional arc: ${emotionalArc.join(' → ')}. Include language that supports this progression.`
    : '';

  return `ETP-v2.0 ACTIVE — Element-Targeted Prompting Protocol (spectral data present)
RULES (MANDATORY):
1. Name the exact struggling element(s) below. Never rely on generic texture words alone.
2. Pair each element with its positional/treatment language.
3. LEAD the remix_prompt with the weakest element(s).
4. Support the declared emotional arc if present.
WEAKEST ELEMENTS (lead with these):
${lines.join('\n')}${arcLine}
CONSTRUCTION TEMPLATE: [Element-specific treatment] on [weakest element 1] and [weakest element 2], [positional language], [emotional arc support], [core groove description], [phonetic/lyric protection if needed].`;
}