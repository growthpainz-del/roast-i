import React from 'react';
import { Plus, X } from 'lucide-react';
import { syncPhonetics } from '@/hooks/usePhoneticSync';

export default function PhoneticDNA({ phonetic = {}, onChange }) {
  const update = (key, val) => onChange({ ...phonetic, [key]: val });

  const addLock = () => {
    const val = prompt('Enter staccato lock (phonetic)');
    if (val) {
      update('staccato_locks', [...(phonetic.staccato_locks || []), val]);
      syncPhonetics([{ input_word: '(staccato lock)', phonetic_override: val, source_type: 'staccato_lock' }]);
    }
  };

  const removeLock = (i) => {
    const locks = [...phonetic.staccato_locks];
    locks.splice(i, 1);
    update('staccato_locks', locks);
  };

  const updateVowelSpell = (key, val) => {
    update('vowel_spells', { ...phonetic.vowel_spells, [key]: val });
  };

  const addVowelSpell = () => {
    const key = prompt('Standard word (e.g. "focus")');
    if (!key) return;
    const val = prompt('Phonetic spelling (e.g. "Foh-kuss")');
    if (val) {
      updateVowelSpell(key, val);
      syncPhonetics([{ input_word: key, phonetic_override: val, source_type: 'vowel_spell' }]);
    }
  };

  const removeVowelSpell = (key) => {
    const spells = { ...phonetic.vowel_spells };
    delete spells[key];
    update('vowel_spells', spells);
  };

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-5">
      <h2 className="font-mono text-[#00ff00] text-sm font-bold mb-4 tracking-wider">
        II. PHONETIC DNA
      </h2>

      <div className="space-y-4">
        <div>
          <label className="font-mono text-[#00ff00]/60 text-xs block mb-1">BRAND TAG</label>
          <input
            value={phonetic.brand_tag || ''}
            onChange={e => update('brand_tag', e.target.value)}
            className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-[#00ff00] font-mono text-sm focus:outline-none focus:border-[#00ff00]/70"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="font-mono text-[#00ff00]/60 text-xs">STACCATO LOCKS</label>
            <button onClick={addLock} className="flex items-center gap-1 text-[#00ff00]/50 hover:text-[#00ff00] font-mono text-xs">
              <Plus className="w-3 h-3" /> ADD
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(phonetic.staccato_locks || []).map((lock, i) => (
              <span key={i} className="flex items-center gap-1 px-2 py-1 bg-[#00ff00]/10 border border-[#00ff00]/30 rounded font-mono text-xs text-[#00ff00]">
                {lock}
                <button onClick={() => removeLock(i)}><X className="w-3 h-3" /></button>
              </span>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="font-mono text-[#00ff00]/60 text-xs">VOWEL SPELL MAP</label>
            <button onClick={addVowelSpell} className="flex items-center gap-1 text-[#00ff00]/50 hover:text-[#00ff00] font-mono text-xs">
              <Plus className="w-3 h-3" /> ADD
            </button>
          </div>
          <div className="space-y-2">
            {Object.entries(phonetic.vowel_spells || {}).map(([k, v]) => (
              <div key={k} className="flex items-center gap-2">
                <span className="font-mono text-white/50 text-xs w-20 shrink-0">{k}</span>
                <span className="text-[#00ff00]/40 text-xs">→</span>
                <input
                  value={v}
                  onChange={e => updateVowelSpell(k, e.target.value)}
                  className="flex-1 bg-black border border-[#00ff00]/20 rounded px-2 py-1 text-[#00ff00] font-mono text-xs focus:outline-none focus:border-[#00ff00]/50"
                />
                <button onClick={() => removeVowelSpell(k)} className="text-red-500/50 hover:text-red-400">
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="font-mono text-[#00ff00]/60 text-xs block mb-1">HOOK EXTENSION</label>
          <input
            value={phonetic.hook_extension || ''}
            onChange={e => update('hook_extension', e.target.value)}
            className="w-full bg-black border border-[#00ff00]/30 rounded px-3 py-2 text-white font-mono text-sm focus:outline-none focus:border-[#00ff00]/70"
          />
        </div>
      </div>
    </div>
  );
}