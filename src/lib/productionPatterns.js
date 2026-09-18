// Aggregates recurring production patterns across DeclaredIntent records:
// gap-slot grammar (fill element / character / density), arrangement energy,
// engineering directives, texture/vocal habits, and sanctioned collisions.
export function aggregateProductionPatterns(intents) {
  const tally = (map, key) => { if (key) map[key] = (map[key] || 0) + 1; };
  const agg = {
    intentCount: intents.length,
    gapCharacter: {},
    gapDensity: {},
    fillElement: {},
    sectionEnergy: {},
    endings: {},
    textureTags: {},
    vocalStyles: {},
    feels: {},
    dynamicThreshold: {},
    attackProfile: {},
    frequencyBias: {},
    dawgiRules: {},
    sanctioned: {},
    emotionalStage: {},
    validatedPocketCount: 0,
    pocketVerdicts: {},
    intentsWithGaps: 0,
    totalGapSlots: 0,
  };

  intents.forEach(intent => {
    let hasGap = false;
    (intent.arrangement_structure || []).forEach(section => {
      tally(agg.sectionEnergy, section.energy);
      (section.gap_slots || []).forEach(gap => {
        hasGap = true;
        agg.totalGapSlots += 1;
        tally(agg.gapCharacter, gap.character);
        tally(agg.gapDensity, gap.density);
        tally(agg.fillElement, gap.fill_element);
      });
    });
    if (hasGap) agg.intentsWithGaps += 1;

    tally(agg.endings, intent.ending_type);
    (intent.texture_tags || []).forEach(t => tally(agg.textureTags, t));
    (intent.vocal_style || []).forEach(v => tally(agg.vocalStyles, v));
    tally(agg.feels, intent.feel);
    if (intent.emotional_stage) tally(agg.emotionalStage, `Stage ${intent.emotional_stage}`);

    const ed = intent.engineering_directives || {};
    tally(agg.dynamicThreshold, ed.dynamic_threshold);
    tally(agg.attackProfile, ed.attack_profile);
    tally(agg.frequencyBias, ed.frequency_bias);
    tally(agg.dawgiRules, ed.dawgi_rules);
    (ed.validated_pockets || []).forEach(pocket => {
      agg.validatedPocketCount += 1;
      tally(agg.pocketVerdicts, pocket.verdict);
    });

    (intent.sanctioned_collisions || []).forEach(s => tally(agg.sanctioned, s.collision_type));
  });

  return agg;
}

// Converts a tally object into rows sorted by count, descending.
export function toSortedRows(tally) {
  return Object.entries(tally).sort((a, b) => b[1] - a[1]);
}