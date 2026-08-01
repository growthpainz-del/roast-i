import React from 'react';
import { Plus, Trash2 } from 'lucide-react';

// Focused builder for the arrangement_structure section timeline + gap slots.
// Each section: ordinal (auto), name, energy character, and gap slots (which
// element fills the section's vocal gaps + expected character/density).
// fill_element draws suggestions from the declared lock_map elements.

const ENERGIES = ['sparse', 'simmer', 'full', 'build', 'explode', 'breakdown', 'drift'];
const CHARACTERS = ['punch', 'roll', 'stab', 'sweep', 'pluck', 'sustain'];
const DENSITIES = ['sparse', 'steady', 'dense'];
const TEMPLATES = ['intro', 'verse', 'chorus', 'bridge', 'drop', 'outro'];

export default function ArrangementStructureBuilder({ sections, onChange, lockMap }) {
  const list = Array.isArray(sections) ? sections : [];
  const lockElements = (Array.isArray(lockMap) ? lockMap : []).map(e => e.element).filter(Boolean);

  const update = (i, patch) => onChange(list.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const remove = (i) => onChange(list.filter((_, j) => j !== i).map((s, j) => ({ ...s, ordinal: j + 1 })));
  const add = (name = '') => onChange([...list, { ordinal: list.length + 1, name, energy: 'full', gap_slots: [] }]);

  const addGap = (i) => update(i, { gap_slots: [...(list[i].gap_slots || []), { fill_element: '', character: 'punch', density: 'sparse' }] });
  const updateGap = (i, gi, patch) => update(i, { gap_slots: (list[i].gap_slots || []).map((g, j) => (j === gi ? { ...g, ...patch } : g)) });
  const removeGap = (i, gi) => update(i, { gap_slots: (list[i].gap_slots || []).filter((_, j) => j !== gi) });

  const fieldCls = "w-full px-2 py-1.5 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-xs text-white focus:border-[#00ff00] outline-none";
  const tileCls = (active) => `px-2.5 py-1 rounded border font-mono text-[11px] transition-all ${active ? 'bg-[#00ff00]/20 border-[#00ff00] text-[#00ff00]' : 'bg-black/40 border-[#00ff00]/20 text-white/70 hover:border-[#00ff00]/50'}`;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl md:text-2xl font-mono font-bold text-white">Section timeline</h2>
          <p className="text-[#00ff00]/50 font-mono text-xs">Declare what each section does + which element fills its gaps. The verifier checks fill peaks land in the vocal gaps — not over them.</p>
        </div>
      </div>

      {list.length === 0 && (
        <div className="flex flex-wrap gap-1.5">
          {TEMPLATES.map(t => (
            <button key={t} onClick={() => add(t)} className={tileCls(false)}>{t} +</button>
          ))}
        </div>
      )}

      {list.map((s, i) => (
        <div key={i} className="rounded border border-[#00ff00]/20 bg-black/40 p-3 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-[#00ff00]/60 font-mono text-xs w-6">{s.ordinal}.</span>
            <input value={s.name || ''} onChange={e => update(i, { name: e.target.value })} placeholder="section name" className={fieldCls + ' flex-1'} />
            <button onClick={() => remove(i)} className="text-white/40 hover:text-red-400 p-1"><Trash2 className="w-4 h-4" /></button>
          </div>
          <div>
            <div className="text-[#00ff00]/40 font-mono text-[10px] uppercase mb-1">Energy character</div>
            <div className="flex flex-wrap gap-1.5">
              {ENERGIES.map(e => (
                <button key={e} onClick={() => update(i, { energy: e })} className={tileCls(s.energy === e)}>{e}</button>
              ))}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[#00ff00]/40 font-mono text-[10px] uppercase">Gap slots — who fills the vocal gaps</span>
              <button onClick={() => addGap(i)} className="flex items-center gap-1 text-[#00ff00]/60 hover:text-[#00ff00] font-mono text-[11px]"><Plus className="w-3 h-3" /> add</button>
            </div>
            {(s.gap_slots || []).length === 0 && <p className="text-white/30 font-mono text-[11px]">No gap slots — section has no declared fill expectation.</p>}
            {(s.gap_slots || []).map((g, gi) => (
              <div key={gi} className="flex flex-wrap items-center gap-1.5 py-1">
                <input list="lock-elements-dl" value={g.fill_element} onChange={e => updateGap(i, gi, { fill_element: e.target.value })} placeholder="fill element" className={fieldCls + ' w-32'} />
                <datalist id="lock-elements-dl">{lockElements.map((el, k) => <option key={k} value={el} />)}</datalist>
                <select value={g.character || ''} onChange={e => updateGap(i, gi, { character: e.target.value })} className={fieldCls + ' w-24'}>
                  {CHARACTERS.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={g.density || ''} onChange={e => updateGap(i, gi, { density: e.target.value })} className={fieldCls + ' w-24'}>
                  {DENSITIES.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <button onClick={() => removeGap(i, gi)} className="text-white/40 hover:text-red-400 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ))}
          </div>
        </div>
      ))}

      <button onClick={() => add()} className="flex items-center gap-1 px-3 py-2 rounded border border-[#00ff00]/30 text-[#00ff00]/70 hover:bg-[#00ff00]/10 hover:text-[#00ff00] font-mono text-xs">
        <Plus className="w-4 h-4" /> add section
      </button>
    </div>
  );
}