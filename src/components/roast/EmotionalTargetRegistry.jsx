import React, { useState, useEffect } from 'react';

// Permanent registry — stage-indexed
export const EMOTIONAL_REGISTRY = [
  { stage: 0, label: 'Stage 0 — The Void Before', entries: ['Empty Overwhelm', 'ManicFested Syncopation'] },
  { stage: 1, label: 'Stage 1 — Still In It',     entries: ['Lost and Founded', 'Ran on Fumes', 'Midnight Chase', 'Restless Urgency', 'Kinetic Dread'] },
  { stage: 2, label: 'Stage 2 — Holding the Line', entries: ['Bitter Resolve', 'Tenacious Heart', 'Bone Dry Whisper', 'Quiet-Lee Worn Down'] },
  { stage: 3, label: 'Stage 3 — The Turn',         entries: ['Somatic Weapon', 'Controlled Burn', 'Sour Cherry Spite', 'Cold Dominance'] },
  { stage: 4, label: 'Stage 4 — Kinetic Master',   entries: ['Tribal Surge', 'Arrogant Clarity', 'DNA Locked'] },
];

// Flat lookup: name → stage number
export function getStageForTarget(name) {
  for (const group of EMOTIONAL_REGISTRY) {
    if (group.entries.includes(name)) return group.stage;
  }
  return null;
}

const CUSTOM_USAGE_KEY = 'rkz_custom_emotional_targets';

function loadCustomTargets() {
  try { return JSON.parse(localStorage.getItem(CUSTOM_USAGE_KEY) || '{}'); } catch { return {}; }
}
function saveCustomTargets(map) {
  try { localStorage.setItem(CUSTOM_USAGE_KEY, JSON.stringify(map)); } catch {}
}

export default function EmotionalTargetRegistry({ value, stage, onChange }) {
  const [customMode, setCustomMode] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [customUsage, setCustomUsage] = useState(loadCustomTargets);
  const [proposalAlert, setProposalAlert] = useState(null);

  // All known custom entries that have been used at least once
  const knownCustom = Object.keys(customUsage);

  const handleSelect = (e) => {
    const v = e.target.value;
    if (v === '__custom__') { setCustomMode(true); return; }
    onChange(v, getStageForTarget(v));
  };

  const handleCustomSubmit = () => {
    const trimmed = customInput.trim();
    if (!trimmed) return;
    const updated = { ...customUsage, [trimmed]: (customUsage[trimmed] || 0) + 1 };
    saveCustomTargets(updated);
    setCustomUsage(updated);
    if (updated[trimmed] >= 3) {
      setProposalAlert(`"${trimmed}" has been used 3+ times — propose for permanent registry?`);
    }
    onChange(trimmed, null); // custom = no stage
    setCustomMode(false);
    setCustomInput('');
  };

  const fieldClass = "w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-[#00ff00] font-mono text-xs focus:border-[#00ff00] focus:outline-none transition-colors placeholder-[#00ff00]/20 cursor-pointer";

  return (
    <div className="space-y-1">
      {!customMode ? (
        <select value={value || ''} onChange={handleSelect} className={fieldClass}>
          <option value="">— select emotional target —</option>
          {EMOTIONAL_REGISTRY.map(group => (
            <optgroup key={group.stage} label={group.label}>
              {group.entries.map(e => (
                <option key={e} value={e}>{e}</option>
              ))}
            </optgroup>
          ))}
          {knownCustom.length > 0 && (
            <optgroup label="— Custom (used before) —">
              {knownCustom.map(c => <option key={c} value={c}>{c}</option>)}
            </optgroup>
          )}
          <option value="__custom__">+ Custom entry…</option>
        </select>
      ) : (
        <div className="flex gap-2">
          <input
            autoFocus
            type="text"
            value={customInput}
            onChange={e => setCustomInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleCustomSubmit()}
            placeholder="type custom emotional target…"
            className={fieldClass + " flex-1"}
          />
          <button
            type="button"
            onClick={handleCustomSubmit}
            className="px-3 py-1 bg-[#00ff00]/20 border border-[#00ff00]/40 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/30 transition-all"
          >
            SET
          </button>
          <button
            type="button"
            onClick={() => setCustomMode(false)}
            className="px-2 py-1 border border-[#00ff00]/20 text-[#00ff00]/40 font-mono text-xs rounded hover:text-[#00ff00] transition-all"
          >
            ✕
          </button>
        </div>
      )}

      {/* Stage badge */}
      {value && stage !== null && stage !== undefined && (
        <div className="flex items-center gap-2 mt-1">
          <span className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
            stage <= 1 ? 'text-orange-400 border-orange-400/30 bg-orange-400/5' :
            stage === 2 ? 'text-yellow-400 border-yellow-400/30 bg-yellow-400/5' :
            stage === 3 ? 'text-purple-400 border-purple-400/30 bg-purple-400/5' :
            'text-[#00ff00] border-[#00ff00]/30 bg-[#00ff00]/5'
          }`}>
            STAGE {stage} — {EMOTIONAL_REGISTRY[stage]?.label.split('—')[1]?.trim()}
          </span>
        </div>
      )}
      {value && stage === null && (
        <span className="font-mono text-[10px] text-[#00ff00]/30">CUSTOM — no stage assigned</span>
      )}

      {/* Proposal alert */}
      {proposalAlert && (
        <div className="flex items-center justify-between px-3 py-2 bg-yellow-400/10 border border-yellow-400/30 rounded font-mono text-[10px] text-yellow-400">
          <span>⚡ {proposalAlert}</span>
          <button
            type="button"
            onClick={() => setProposalAlert(null)}
            className="ml-3 text-yellow-400/50 hover:text-yellow-400"
          >✕</button>
        </div>
      )}
    </div>
  );
}