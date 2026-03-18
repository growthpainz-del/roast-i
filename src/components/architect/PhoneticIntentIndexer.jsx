import React, { useState, useEffect } from 'react';
import { Brain, Pen, Zap, CheckCircle2, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';

const STORAGE_KEY = 'phonetic_intent_index';
const EMOTIONAL_IMPACT_OPTIONS = [
  'Calculated/Tactical move',
  'Insistent on the listener',
  'Sarcastic/Dismissive',
  'Determined Attention-Grab',
  'Confident Authority',
  'Physical Aggression',
  'Cold Precision',
  'Bone-felt Urgency',
  'Grid-locked Power',
  'Defiance Loop',
];

const SEED_ENTRIES = [
  {
    id: 'seed-1',
    glitch: 'FISSSSS-T HARD',
    ai_predicted_intent: 'Physical Aggression',
    user_override_intent: 'Determined Attention-Grab',
    human_emotional_impact: 'Calculated/Tactical move',
  },
  {
    id: 'seed-2',
    glitch: "Rebel-'Lee'uhhnn'",
    ai_predicted_intent: 'Defiance',
    user_override_intent: 'Confident Authority',
    human_emotional_impact: 'Insistent on the listener',
  },
  {
    id: 'seed-3',
    glitch: 'SYS-tem',
    ai_predicted_intent: 'Technical',
    user_override_intent: 'Mockery',
    human_emotional_impact: 'Sarcastic/Dismissive',
  },
  // AL-go-h-RIH-thum — Gold Sealed 2026-03-17
  {
    id: 'alg-1',
    glitch: 'Ahh-naummmm-AhLee',
    ai_predicted_intent: 'Technical Error',
    user_override_intent: 'Somatic System Lag',
    human_emotional_impact: 'Machine struggling with truth.',
  },
  {
    id: 'alg-2',
    glitch: "Anna-litix law'kd",
    ai_predicted_intent: 'Data Logic',
    user_override_intent: 'Impactful Precision',
    human_emotional_impact: 'Cold, clinical, sharp strike.',
  },
  {
    id: 'alg-3',
    glitch: "FISSSSS-T at'THE",
    ai_predicted_intent: 'Aggression',
    user_override_intent: 'Determined Attention-Grab',
    human_emotional_impact: 'Calculated move; the pause.',
  },
  {
    id: 'alg-4',
    glitch: 'SIHSSSSS-tumb',
    ai_predicted_intent: 'Descent',
    user_override_intent: 'Hydraulic Release',
    human_emotional_impact: 'Pressure venting; finality.',
  },
  {
    id: 'alg-5',
    glitch: 'SYS-tem [Chorus]',
    ai_predicted_intent: 'Technical Term',
    user_override_intent: 'Mockery',
    human_emotional_impact: 'Sarcastic robotic parody.',
  },
];

function loadEntries() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return stored?.length ? stored : SEED_ENTRIES;
  } catch { return SEED_ENTRIES; }
}

function isGold(entry) {
  return !!(entry.user_override_intent?.trim() && entry.human_emotional_impact?.trim());
}

function GoldBadge() {
  return (
    <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-400/10 border border-yellow-400/40">
      <CheckCircle2 className="w-3 h-3 text-yellow-400" />
      <span className="font-mono text-[9px] text-yellow-400 font-bold tracking-widest">100% GOLD</span>
    </div>
  );
}

function IntentRow({ entry, onChange, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const gold = isGold(entry);

  return (
    <div className={`rounded border transition-all ${gold ? 'border-yellow-400/30 bg-yellow-400/5' : 'border-white/10 bg-black/40'}`}>
      {/* Row header */}
      <div
        className="flex items-center justify-between gap-2 px-3 py-2 cursor-pointer"
        onClick={() => setExpanded(v => !v)}
      >
        <div className="flex items-center gap-2 min-w-0">
          {gold
            ? <CheckCircle2 className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
            : <Brain className="w-3.5 h-3.5 text-[#00ff00]/40 shrink-0" />
          }
          <span className={`font-mono text-xs font-bold truncate ${gold ? 'text-yellow-300' : 'text-white/80'}`}>
            {entry.glitch || <span className="text-white/30 italic">unnamed glitch</span>}
          </span>
          {gold && <GoldBadge />}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(entry.id); }}
            className="text-red-500/30 hover:text-red-400 transition-all p-0.5"
          >
            <Trash2 className="w-3 h-3" />
          </button>
          {expanded ? <ChevronUp className="w-3.5 h-3.5 text-white/30" /> : <ChevronDown className="w-3.5 h-3.5 text-white/30" />}
        </div>
      </div>

      {expanded && (
        <div className="px-3 pb-3 space-y-3 border-t border-white/5 pt-3">

          {/* Phonetic Glitch label */}
          <div>
            <label className="font-mono text-[9px] text-white/30 tracking-widest uppercase block mb-1">Phonetic Glitch / Trigger</label>
            <input
              value={entry.glitch}
              onChange={e => onChange(entry.id, 'glitch', e.target.value)}
              placeholder="e.g. FISSSSS-T HARD"
              className="w-full bg-black border border-white/10 rounded px-2 py-1.5 font-mono text-xs text-white/80 focus:outline-none focus:border-[#00ff00]/40"
            />
          </div>

          {/* Layer 1: AI Predicted Intent (read-only display) */}
          <div>
            <label className="font-mono text-[9px] text-[#00ff00]/50 tracking-widest uppercase flex items-center gap-1 mb-1">
              <Brain className="w-3 h-3" /> AI Predicted Intent
              <span className="text-white/20 normal-case tracking-normal font-normal">— machine hand</span>
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1 bg-black/60 border border-[#00ff00]/10 rounded px-2 py-1.5 font-mono text-xs text-[#00ff00]/70">
                {entry.ai_predicted_intent || <span className="text-white/20 italic">Not yet predicted</span>}
              </div>
              <input
                value={entry.ai_predicted_intent}
                onChange={e => onChange(entry.id, 'ai_predicted_intent', e.target.value)}
                placeholder="enter AI prediction..."
                className="flex-1 bg-black border border-[#00ff00]/20 rounded px-2 py-1.5 font-mono text-xs text-[#00ff00]/60 focus:outline-none focus:border-[#00ff00]/50"
              />
            </div>
            <p className="font-mono text-[8px] text-white/20 mt-0.5">What the machine thinks it's doing — declare its logic.</p>
          </div>

          {/* Layer 2: Machete Override */}
          <div>
            <label className="font-mono text-[9px] text-red-400/70 tracking-widest uppercase flex items-center gap-1 mb-1">
              <Pen className="w-3 h-3" /> Machete Override
              <span className="text-white/20 normal-case tracking-normal font-normal">— human hand</span>
            </label>
            <input
              value={entry.user_override_intent}
              onChange={e => onChange(entry.id, 'user_override_intent', e.target.value)}
              placeholder="e.g. Determined Attention-Grab"
              className={`w-full bg-black rounded px-2 py-1.5 font-mono text-xs focus:outline-none transition-all ${
                entry.user_override_intent?.trim()
                  ? 'border border-red-400/50 text-red-300 focus:border-red-400'
                  : 'border border-white/10 text-white/60 focus:border-red-400/40'
              }`}
            />
            <p className="font-mono text-[8px] text-white/20 mt-0.5">Kill Pseudo-Dementia — re-index the sound to your vocabulary. Prioritized over AI for all future songs.</p>
          </div>

          {/* Layer 3: Human Emotional Impact */}
          <div>
            <label className="font-mono text-[9px] text-yellow-400/70 tracking-widest uppercase flex items-center gap-1 mb-1">
              <Zap className="w-3 h-3" /> Human Emotional Impact
              <span className="text-white/20 normal-case tracking-normal font-normal">— somatic record</span>
            </label>
            <div className="flex gap-2">
              <select
                value={EMOTIONAL_IMPACT_OPTIONS.includes(entry.human_emotional_impact) ? entry.human_emotional_impact : ''}
                onChange={e => onChange(entry.id, 'human_emotional_impact', e.target.value)}
                className="flex-1 bg-black border border-yellow-400/20 rounded px-2 py-1.5 font-mono text-xs text-yellow-300/70 focus:outline-none focus:border-yellow-400/50"
              >
                <option value="">— select vibe —</option>
                {EMOTIONAL_IMPACT_OPTIONS.map(o => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
              <input
                value={entry.human_emotional_impact}
                onChange={e => onChange(entry.id, 'human_emotional_impact', e.target.value)}
                placeholder="or type custom..."
                className="flex-1 bg-black border border-yellow-400/20 rounded px-2 py-1.5 font-mono text-xs text-yellow-300/70 focus:outline-none focus:border-yellow-400/50"
              />
            </div>
            <p className="font-mono text-[8px] text-white/20 mt-0.5">Post-listening somatic anchor — turns a glitch into a replicable frequency.</p>
          </div>

          {/* Layer 4: Status Gold indicator */}
          <div className={`rounded px-3 py-2 border transition-all ${gold ? 'border-yellow-400/40 bg-yellow-400/10' : 'border-white/5 bg-black/20'}`}>
            <div className="flex items-center gap-2">
              <CheckCircle2 className={`w-4 h-4 ${gold ? 'text-yellow-400' : 'text-white/20'}`} />
              <div>
                <p className={`font-mono text-xs font-bold ${gold ? 'text-yellow-400' : 'text-white/20'}`}>
                  {gold ? 'STATUS: 100% GOLD — Architect-Approved' : 'STATUS: RAW — Machine Output'}
                </p>
                <p className="font-mono text-[8px] text-white/20">
                  {gold
                    ? 'Intent indexed. Pseudo-Dementia prevented. Growth pAInz specialization locked.'
                    : 'Fill Machete Override + Human Emotional Impact to lock Gold status.'}
                </p>
              </div>
            </div>
          </div>

          {/* Master Logic summary */}
          {(entry.user_override_intent || entry.ai_predicted_intent) && (
            <div className="rounded px-3 py-2 bg-[#00ff00]/5 border border-[#00ff00]/10">
              <p className="font-mono text-[9px] text-[#00ff00]/40 tracking-widest uppercase mb-1">Master Logic (Active)</p>
              <p className="font-mono text-xs text-[#00ff00]/80 font-bold">
                {entry.user_override_intent?.trim() || entry.ai_predicted_intent}
              </p>
              <p className="font-mono text-[8px] text-white/20 mt-0.5">
                {entry.user_override_intent?.trim() ? '← Override active' : '← AI prediction fallback'}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function PhoneticIntentIndexer() {
  const [entries, setEntries] = useState(loadEntries);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  }, [entries]);

  const addEntry = () => {
    const id = `entry-${Date.now()}`;
    setEntries(prev => [...prev, { id, glitch: '', ai_predicted_intent: '', user_override_intent: '', human_emotional_impact: '' }]);
  };

  const updateEntry = (id, field, value) => {
    setEntries(prev => prev.map(e => e.id === id ? { ...e, [field]: value } : e));
  };

  const deleteEntry = (id) => {
    setEntries(prev => prev.filter(e => e.id !== id));
  };

  const goldCount = entries.filter(isGold).length;

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 border-b border-[#00ff00]/10"
      >
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-[#00ff00]/60" />
          <span className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">PHONETIC INTENT INDEXER</span>
          <span className="font-mono text-[9px] text-[#00ff00]/30">— Smarter Predictor</span>
        </div>
        <div className="flex items-center gap-3">
          {goldCount > 0 && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-400/10 border border-yellow-400/30">
              <CheckCircle2 className="w-3 h-3 text-yellow-400" />
              <span className="font-mono text-[9px] text-yellow-400">{goldCount}/{entries.length} GOLD</span>
            </div>
          )}
          {open ? <ChevronUp className="w-4 h-4 text-[#00ff00]/40" /> : <ChevronDown className="w-4 h-4 text-[#00ff00]/40" />}
        </div>
      </button>

      {open && (
        <div className="px-4 py-4 space-y-3">
          <p className="font-mono text-[9px] text-white/30 leading-relaxed">
            Declare the AI's hand. Override with yours. Lock the somatic anchor. Gold = Architect-Approved.
          </p>

          {entries.map(entry => (
            <IntentRow
              key={entry.id}
              entry={entry}
              onChange={updateEntry}
              onDelete={deleteEntry}
            />
          ))}

          <button
            onClick={addEntry}
            className="w-full flex items-center justify-center gap-2 py-2 border border-dashed border-[#00ff00]/20 text-[#00ff00]/40 font-mono text-xs rounded hover:border-[#00ff00]/50 hover:text-[#00ff00]/70 transition-all"
          >
            <Plus className="w-3.5 h-3.5" /> ADD PHONETIC GLITCH
          </button>
        </div>
      )}
    </div>
  );
}