import React, { useState } from 'react';
import DeltaScorePanel from '@/components/roast/DeltaScorePanel';

const ACCURACY_OPTS = ['Accurate', 'Partially Accurate', 'Missed'];

function FlavorFlags({ declared_intent, metrics }) {
  if (!declared_intent?.flavor_tags?.length) return null;
  const FLAVOR_MAP = {
    Sweet: { check: (m) => m?.hi_hat_energy > 0.5 || m?.vocal_presence > 0.5, label: 'hi_hat 8k-16k + vocals 1k-3k' },
    Bitter: { check: (m) => m?.sub_bass_energy > 0.5, label: 'sub_bass 20-80Hz' },
    Salty: { check: (m) => m?.kick_transient > 0.5, label: 'kick transient + snare crack' },
    Smoky: { check: (m) => m?.reverb_tail > 0.4, label: 'reverb_tail 500-8kHz' },
    Creamy: { check: (m) => m?.bass_energy > 0.5, label: 'bass 80-250Hz' },
    Sour: { check: (m) => m?.dissonance > 0.4, label: 'dissonance flags' },
    Spicy: { check: (m) => (m?.energy_level ?? 0) > 7, label: 'distortion + energy 7+' },
    Dark: { check: (m) => m?.sub_bass_energy > 0.6, label: 'sub_bass dominant' },
  };

  return (
    <div className="space-y-2">
      <div className="font-mono text-xs text-[#00ff00]/60 uppercase">Flavor Contradiction Flags</div>
      {declared_intent.flavor_tags.map((flavor, i) => {
        const map = FLAVOR_MAP[flavor];
        if (!map) return null;
        const isFirst = i === 0;
        return (
          <div key={flavor} className="px-3 py-2 bg-black/40 border border-[#00ff00]/20 rounded font-mono text-xs flex items-start gap-3">
            <span className="text-[#00ff00] shrink-0">{isFirst ? '★' : '·'} {flavor}</span>
            <span className="text-[#00ff00]/40">→ expects {map.label}</span>
          </div>
        );
      })}
      {declared_intent.flavor_free_text && (
        <div className="px-3 py-2 bg-black/40 border border-[#00ff00]/10 rounded font-mono text-xs text-white/50 italic">"{declared_intent.flavor_free_text}"</div>
      )}
    </div>
  );
}

export default function DeltaTab({ roastData }) {
  const [verdictRating, setVerdictRating] = useState(null);
  const delta = roastData?.delta;
  const detection = roastData?.detection;
  const intent = roastData?.declared_intent;

  if (!delta && !detection) {
    return <div className="px-4 py-6 text-[#00ff00]/40 font-mono text-sm text-center">No delta data available yet.</div>;
  }

  return (
    <div className="space-y-4">
      <DeltaScorePanel delta={delta} detection={detection} phoneticHandoffs={roastData?.phonetic_handoffs} passHistory={roastData?.pass_history} moodyVerdictDiscarded={roastData?.moody_verdict_discarded} previousNames={roastData?.previous_names} trackName={roastData?.track_name} />

      {/* Delta breakdown */}
      <div className="space-y-2">
        {[
          { label: 'BPM Delta', value: delta?.bpm_delta },
          { label: 'Genre Delta', value: delta?.genre_delta },
          { label: 'Energy Delta', value: delta?.energy_delta },
        ].filter(r => r.value).map(r => (
          <div key={r.label} className="px-3 py-2 bg-black/40 border border-[#00ff00]/20 rounded flex justify-between font-mono text-xs">
            <span className="text-[#00ff00]/50">{r.label}</span>
            <span className="text-white">{r.value}</span>
          </div>
        ))}
      </div>

      {/* Intentional vs Unintentional */}
      {delta?.deviation_classification && (
        <div className={`px-3 py-2 border rounded font-mono text-xs ${delta.deviation_classification === 'INTENTIONAL' ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400' : delta.deviation_classification === 'UNINTENTIONAL' ? 'bg-red-500/10 border-red-500/30 text-red-400' : 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400'}`}>
          {delta.deviation_classification} DEVIATION
          {delta.delta_note && <span className="ml-2 text-white/50">— {delta.delta_note}</span>}
        </div>
      )}

      {/* Flavor contradiction flags */}
      <FlavorFlags declared_intent={intent} metrics={roastData?.metrics} />

      {/* Verdict accuracy rating */}
      <div className="space-y-2">
        <div className="font-mono text-xs text-[#00ff00]/50 uppercase">Verdict Accuracy Rating</div>
        <div className="flex gap-2">
          {ACCURACY_OPTS.map(opt => (
            <button key={opt} onClick={() => setVerdictRating(opt)}
              className={`px-3 py-1.5 rounded border font-mono text-xs transition-all ${verdictRating === opt ? 'bg-[#00ff00]/20 border-[#00ff00] text-[#00ff00]' : 'bg-black/40 border-[#00ff00]/20 text-white/60 hover:border-[#00ff00]/50'}`}>
              {opt}
            </button>
          ))}
        </div>
        {verdictRating && <div className="text-[#00ff00]/50 font-mono text-[10px]">Marked: {verdictRating}</div>}
      </div>
    </div>
  );
}