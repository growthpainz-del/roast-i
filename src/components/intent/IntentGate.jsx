/**
 * Part 4 — INTENT GATE
 * Fires before any scan. If intent is null or missing genre/emotional_target/ending_type:
 * - Blocks scan
 * - Shows prior-intent loader (fuzzy match, newest first)
 * - Requires explicit confirmation before loading — never auto-loads
 * - Always offers "declare fresh intent" escape
 */
import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { AlertTriangle, Clock } from 'lucide-react';

function isIntentComplete(intent) {
  if (!intent) return false;
  return !!(intent.genre && (intent.emotional_target || (intent.emotional_arc?.length > 0)) && intent.ending_type);
}

function fuzzyMatch(title, query) {
  if (!title || !query) return false;
  return title.toLowerCase().includes(query.toLowerCase().substring(0, 4));
}

export default function IntentGate({ intent, onLoad, onFresh, trackName }) {
  const [priorIntents, setPriorIntents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  // 2026-08-10: search was completely dead — `|| true` at the end of the filter
  // predicate below made fuzzyMatch's result get computed and then discarded on
  // every row, so the list always just showed whatever came back from the initial
  // fetch, never anything matching what the artist typed. Combined with the fixed
  // 20-record fetch cap, any track more than ~20 records back (a few days of work,
  // easily) was completely unreachable through this screen no matter what you
  // searched. Real search box + real filtering, both fixed below.
  const [searchQuery, setSearchQuery] = useState(trackName || '');

  useEffect(() => {
    setLoading(true);
    (async () => {
      try {
        // Was capped at 20 — raised to 200 so a real search box has something to
        // search across. This is a client-side filter, not a backend query, so it
        // still costs one network fetch either way; 200 records is a light payload.
        const all = await base44.entities.DeclaredIntent.list('-created_date', 200);
        setPriorIntents(all || []);
      } catch (_) {}
      setLoading(false);
    })();
  }, []);

  const filtered = priorIntents.filter(r =>
    !searchQuery || (r.track_name || '').toLowerCase().includes(searchQuery.toLowerCase())
  ).slice(0, 30);

  const handleConfirm = () => {
    if (!selected) return;
    const intent = {
      track_name: selected.track_name, genre: selected.genre, subgenre: selected.subgenre || '',
      bpm: selected.bpm ?? null, feel: selected.feel || '',
      emotional_target: (selected.emotional_arc || []).join(' → '),
      emotional_arc: selected.emotional_arc || [],
      flavor_tags: selected.flavor_tags || [], flavor_free_text: selected.flavor_free_text || '',
      vocal_style: (selected.vocal_style || []).join(', '),
      phonetic_system: !!selected.phonetic_system, phonetic_protect: !!selected.phonetic_system,
      arrangement_intent: selected.arrangement_intent || '',
      ending_type: selected.ending_type || '',
      style_spec: selected.style_spec || '',
      deviation_is_intentional: !!selected.deviation_is_intentional,
      lyrics: selected.lyrics || '', _lyrics: selected.lyrics || '',
      energy_type: '',
      _intent_id: selected.id,
      _loaded_from_prior: true, // flag so wizard knows to allow edit
      // 2026-08-10: same field-drop bug as the Home.jsx mount-restore whitelist —
      // this was silently stripping lock_map and suno_link on every prior-intent
      // load, which meant loading a track through THIS screen (the normal path
      // for "load an existing intent to scan") lost the spectral element map and
      // the audio source link every time. delivery_anchors/anchor_history/
      // candidate_anchors added too so alignment work carried over the same way.
      lock_map: Array.isArray(selected.lock_map) ? selected.lock_map : [],
      lock_map_provenance: selected.lock_map_provenance || null,
      spectral_anchor: Array.isArray(selected.lock_map) && selected.lock_map.length >= 2,
      suno_link: selected.suno_link || null,
      delivery_anchors: Array.isArray(selected.delivery_anchors) ? selected.delivery_anchors : [],
      anchor_history: Array.isArray(selected.anchor_history) ? selected.anchor_history : [],
      candidate_anchors: Array.isArray(selected.candidate_anchors) ? selected.candidate_anchors : [],
      timed_lyrics: Array.isArray(selected.timed_lyrics) ? selected.timed_lyrics : [],
      arrangement_structure: Array.isArray(selected.arrangement_structure) ? selected.arrangement_structure : [],
      emotional_stage: selected.emotional_stage ?? null,
      sanctioned_collisions: Array.isArray(selected.sanctioned_collisions) ? selected.sanctioned_collisions : [],
      status: selected.status || null,
      audit_summary: selected.audit_summary || null,
    };
    onLoad(intent);
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <div className="flex items-start gap-3 px-4 py-3 bg-yellow-500/10 border border-yellow-500/30 rounded">
        <AlertTriangle className="w-5 h-5 text-yellow-400 shrink-0 mt-0.5" />
        <div className="font-mono text-sm">
          <div className="text-yellow-400 font-bold mb-1">INTENT REQUIRED</div>
          <div className="text-white/60 text-xs">
            {!intent ? 'No intent declared.' : 'Intent is missing required fields: '}
            {intent && !intent.genre && <span className="text-red-400">genre </span>}
            {intent && !(intent.emotional_target || intent.emotional_arc?.length) && <span className="text-red-400">emotional arc </span>}
            {intent && !intent.ending_type && <span className="text-red-400">ending type</span>}
            <br />No verdict, delta, or gaps will be produced until intent is complete.
          </div>
        </div>
      </div>

      {/* Prior intents */}
      <div className="space-y-2">
        <div className="font-mono text-xs text-[#00ff00]/50 uppercase">Prior Intents — newest first</div>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by track name…"
          className="w-full px-3 py-2 bg-black/40 border border-[#00ff00]/30 rounded font-mono text-sm text-[#00ff00] placeholder-white/20 focus:outline-none focus:border-[#00ff00]"
        />
        {loading && <div className="text-[#00ff00]/40 font-mono text-xs">Loading…</div>}
        {!loading && filtered.length === 0 && <div className="text-white/30 font-mono text-xs">No prior intents match "{searchQuery}".</div>}
        {filtered.map(rec => {
          const arc = (rec.emotional_arc || []).join(' → ') || rec.emotional_target || '—';
          const date = rec.created_date ? new Date(rec.created_date).toLocaleDateString() : '';
          const isSelected = selected?.id === rec.id;
          return (
            <button key={rec.id} onClick={() => { setSelected(rec); setConfirmed(false); }}
              className={`w-full text-left px-4 py-3 rounded border transition-all ${isSelected ? 'bg-[#00ff00]/20 border-[#00ff00] text-[#00ff00]' : 'bg-black/40 border-[#00ff00]/20 text-white/80 hover:border-[#00ff00]/50'}`}>
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-sm font-bold">{rec.track_name}</span>
                <span className="font-mono text-[10px] text-[#00ff00]/40 flex items-center gap-1"><Clock className="w-3 h-3" />{date}</span>
              </div>
              <div className="font-mono text-xs text-white/50">{rec.genre} · {arc}</div>
            </button>
          );
        })}
      </div>

      {/* Confirmation required before loading */}
      {selected && (
        <div className="space-y-2 px-4 py-3 bg-black/60 border border-[#00ff00]/30 rounded">
          <div className="font-mono text-xs text-[#00ff00]">Selected: {selected.track_name}</div>
          <div className="font-mono text-[10px] text-white/50">
            Loading this intent will copy it into the current record. You can edit before scanning — we will never auto-scan off a loaded copy.
          </div>
          <button onClick={handleConfirm} className="w-full py-2 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00] font-mono text-sm rounded hover:bg-[#00ff00]/30 transition-all">
            CONFIRM — LOAD + ALLOW EDIT →
          </button>
        </div>
      )}

      {/* Fresh intent escape */}
      <button onClick={onFresh}
        className="w-full py-3 bg-transparent border border-white/20 text-white/60 font-mono text-sm rounded hover:bg-white/5 transition-all">
        None of these — DECLARE FRESH INTENT
      </button>
    </div>
  );
}