import { base44 } from '@/api/base44Client';

/**
 * Fire-and-forget sync of new phonetic entries to MasterPhoneticLibrary.
 * Accepts an array of entry objects or a single entry object.
 * Silent on failure — never blocks the UI.
 */
export async function syncPhonetics(entries, context = {}) {
  if (!entries) return;
  const arr = Array.isArray(entries) ? entries : [entries];
  if (!arr.length) return;

  const payload = arr
    .filter(e => e?.phonetic_override?.trim() && e?.input_word?.trim() && e.input_word.trim().toLowerCase() !== '(staccato lock)')
    .map(e => ({
      input_word: e.input_word.trim(),
      phonetic_override: e.phonetic_override.trim(),
      source_type: e.source_type || 'custom',
      source_name: e.source_name || context.source_name || '',
      sonic_effect: e.sonic_effect || '',
      use_case: e.use_case || '',
      score: e.score || null,
      bpm_context: context.bpm || null,
      project_name: context.project_name || '',
    }));

  if (!payload.length) return;

  // Fire and forget — don't await, don't block UI
  base44.functions.invoke('syncPhoneticEntry', { entries: payload }).catch(() => {});
}

/**
 * Sync all phonetics from a full phonetic state object (vowel_spells + staccato_locks)
 */
export function syncPhoneticState(phonetic, context = {}) {
  const entries = [];

  Object.entries(phonetic?.vowel_spells || {}).forEach(([word, override]) => {
    entries.push({
      input_word: word,
      phonetic_override: override,
      source_type: 'vowel_spell',
      source_name: context.source_name || '',
    });
  });

  // Staccato locks without a seed word are NOT synced to the Master Library.
  // They are bare lock strings with no input_word — syncing them created 208
  // placeholder entries. SyncPhonetics now filters out entries without input_word.

  if (entries.length) syncPhonetics(entries, context);
}