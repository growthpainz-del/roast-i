import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { aggregateProductionPatterns, toSortedRows } from '@/lib/productionPatterns';
import DistributionBars from '@/components/patterns/DistributionBars';

function SectionTitle({ label, note }) {
  return (
    <div className="mt-8 mb-3">
      <h2 className="font-mono text-xs text-white font-bold tracking-wider">{label}</h2>
      {note && <p className="font-mono text-[9px] text-white/40 mt-0.5">{note}</p>}
    </div>
  );
}

export default function ProductionPatterns() {
  const [intents, setIntents] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    base44.entities.DeclaredIntent.list('-created_date', 500)
      .then(rows => { if (alive) setIntents(rows); })
      .catch(e => { if (alive) setError(e.message || 'Failed to load intents'); });
    return () => { alive = false; };
  }, []);

  const agg = useMemo(
    () => (intents ? aggregateProductionPatterns(intents) : null),
    [intents]
  );

  if (error) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8">
        <p className="font-mono text-xs text-red-400">ERROR: {error}</p>
      </div>
    );
  }

  if (!agg) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[#00ff00]/20 border-t-[#00ff00] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 pb-28">
      <h1 className="text-[#00ff00] font-mono font-bold text-sm tracking-wider">PRODUCTION PATTERNS</h1>
      <p className="text-white/40 font-mono text-[10px] mt-1 leading-relaxed">
        Creative habits across {agg.intentCount} declared intents — {agg.intentsWithGaps} songs declare gap slots ({agg.totalGapSlots} total slots).
      </p>

      <SectionTitle
        label="GAP GRAMMAR"
        note="How you fill the holes: which elements occupy your gaps, with what hit character and density."
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <DistributionBars title="FILL ELEMENTS" subtitle="Which element fills the gap" rows={toSortedRows(agg.fillElement)} />
        <DistributionBars title="HIT CHARACTER" subtitle="punch / roll / stab / sweep / pluck / sustain" rows={toSortedRows(agg.gapCharacter)} />
        <DistributionBars title="FILL DENSITY" subtitle="sparse / steady / dense" rows={toSortedRows(agg.gapDensity)} />
        <DistributionBars title="SECTION ENERGY" subtitle="Declared energy per arrangement section" rows={toSortedRows(agg.sectionEnergy)} />
      </div>

      <SectionTitle
        label="ENGINEERING NOTES"
        note="Recurring directives — the rules you keep writing track after track."
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <DistributionBars title="DYNAMIC THRESHOLD" subtitle="Energy expectation policy" rows={toSortedRows(agg.dynamicThreshold)} />
        <DistributionBars title="ATTACK PROFILE" subtitle="Expected transient character" rows={toSortedRows(agg.attackProfile)} />
        <DistributionBars title="FREQUENCY BIAS" subtitle="Spectrum coverage expectation" rows={toSortedRows(agg.frequencyBias)} />
        <DistributionBars title="DAW-GI RULES" subtitle="Free-form directives, verbatim" rows={toSortedRows(agg.dawgiRules)} />
      </div>

      <SectionTitle
        label="VOICE, TEXTURE & ARC"
        note="The sonic identity you declare most often."
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <DistributionBars title="TEXTURE TAGS" rows={toSortedRows(agg.textureTags)} />
        <DistributionBars title="VOCAL STYLES" rows={toSortedRows(agg.vocalStyles)} />
        <DistributionBars title="RHYTHMIC FEELS" rows={toSortedRows(agg.feels)} />
        <DistributionBars title="ENDINGS" rows={toSortedRows(agg.endings)} />
      </div>

      <SectionTitle
        label="RULINGS & POCKETS"
        note="Where you overrule the roaster, and which frequency pockets you've validated."
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <DistributionBars title="SANCTIONED COLLISIONS" subtitle="Flags you ruled intentional" rows={toSortedRows(agg.sanctioned)} />
        <DistributionBars title="EMOTIONAL STAGES" subtitle="Declared intensity baseline" rows={toSortedRows(agg.emotionalStage)} />
        <DistributionBars title="VALIDATED POCKET VERDICTS" subtitle={`${agg.validatedPocketCount} validated pockets across all intents`} rows={toSortedRows(agg.pocketVerdicts)} />
      </div>
    </div>
  );
}