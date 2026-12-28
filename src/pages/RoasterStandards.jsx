import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Gavel, Loader2, X, Plus, Archive, ExternalLink } from 'lucide-react';

// PRODUCTION & REVIEW STANDARD MANUAL
//
// This page is the human-readable face of RoasterCorrection — the standing
// rules that carry forward into EVERY song's analysis, as opposed to a single
// DeclaredIntent (which only ever governs the one track it's declared on).
//
// Where the artist's taste/style lives for one song: DeclaredIntent.
// Where it lives across the whole catalog, permanently, until retired: here.
//
// A correction gets here one of two ways:
//  1. Promoted from a confirmed PendingRuling via "APPLY TO ALL TRACKS" on
//     the co-listen flag card (PendingRulingCard.jsx).
//  2. Authored directly on this page, when the artist wants to state a
//     standing rule without it ever having been a flag/ruling in the first
//     place (e.g. "never mention children").
//
// Every roast (Home.jsx x3, BulkAnalysis.jsx x2) reads status:'active'
// corrections fresh and injects them into the LLM prompt — see
// src/lib/roasterCorrections.js.

const COLLISION_TYPES = [
  'chair_escape', 'zone_crowding', 'vocal_burial', 'buried_element',
  'production_issue', 'delta_mismatch', 'intentional', 'praise', 'tone', 'other',
];

function GroupHeader({ label, count }) {
  return (
    <div className="flex items-center gap-2 mt-8 mb-3">
      <h2 className="font-mono text-xs text-[#CCFF00] font-bold tracking-wider">{label}</h2>
      <span className="font-mono text-[9px] text-white/30">({count})</span>
    </div>
  );
}

function CorrectionCard({ correction, onRetire, busy }) {
  return (
    <div
      className="p-3 rounded-lg space-y-2"
      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-mono text-xs text-white/85 leading-relaxed flex-1">{correction.rule_text}</p>
        <button
          onClick={() => onRetire(correction)}
          disabled={busy}
          title="Retire this rule (kept in history, no longer applied to roasts)"
          className="shrink-0 p-1.5 rounded border border-white/10 text-white/40 hover:text-white/70 hover:border-white/30 transition-colors"
        >
          {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Archive className="w-3 h-3" />}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9px] text-white/35">
        {correction.element && <span>scope: {correction.element}</span>}
        <span>{correction.collision_type}</span>
        {correction.source_track_name && <span>from: {correction.source_track_name}</span>}
        {correction.confirmed_at && <span>{new Date(correction.confirmed_at).toLocaleDateString()}</span>}
      </div>
      {correction.rationale && correction.rationale !== correction.rule_text && (
        <p className="font-mono text-[9px] text-white/30 italic">"{correction.rationale}"</p>
      )}
    </div>
  );
}

function NewRuleForm({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ruleText, setRuleText] = useState('');
  const [element, setElement] = useState('');
  const [collisionType, setCollisionType] = useState('other');
  const [error, setError] = useState(null);

  const submit = async () => {
    if (!ruleText.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await base44.entities.RoasterCorrection.create({
        collision_type: collisionType,
        element: element.trim() || null,
        rule_text: ruleText.trim(),
        rationale: ruleText.trim(),
        status: 'active',
        ruled_by: 'artist',
        confirmed_at: new Date().toISOString(),
      });
      setRuleText('');
      setElement('');
      setCollisionType('other');
      setOpen(false);
      onCreated();
    } catch (err) {
      setError(err?.message || 'Failed to save rule');
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="mt-4 px-3 py-2 rounded border border-dashed border-white/20 text-white/50 hover:text-[#CCFF00] hover:border-[#CCFF00]/40 transition-colors font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5"
      >
        <Plus className="w-3 h-3" /> ADD STANDING RULE
      </button>
    );
  }

  return (
    <div className="mt-4 p-3 rounded-lg space-y-2" style={{ background: 'rgba(204,255,0,0.04)', border: '1px solid rgba(204,255,0,0.25)' }}>
      <textarea
        autoFocus
        value={ruleText}
        onChange={e => setRuleText(e.target.value)}
        placeholder="State the rule as a standing instruction, e.g. 'Never flag intros as sparse-sounding when the declared intent says sparse intro.'"
        rows={3}
        className="w-full bg-black/40 border border-white/10 rounded px-2 py-1.5 font-mono text-xs text-white/90 placeholder:text-white/25 resize-none focus:outline-none focus:border-[#CCFF00]/50"
      />
      <div className="flex flex-wrap gap-2">
        <input
          value={element}
          onChange={e => setElement(e.target.value)}
          placeholder="element scope (optional, e.g. saxophone)"
          className="flex-1 min-w-[160px] bg-black/40 border border-white/10 rounded px-2 py-1 font-mono text-[10px] text-white/80 placeholder:text-white/25 focus:outline-none focus:border-[#CCFF00]/50"
        />
        <select
          value={collisionType}
          onChange={e => setCollisionType(e.target.value)}
          className="bg-black/40 border border-white/10 rounded px-2 py-1 font-mono text-[10px] text-white/80 focus:outline-none focus:border-[#CCFF00]/50"
        >
          {COLLISION_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      {error && <p className="font-mono text-[9px] text-red-400">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={saving || !ruleText.trim()}
          className="px-3 py-1.5 rounded font-mono text-[10px] uppercase tracking-wider border border-[#CCFF00] text-[#CCFF00] flex items-center gap-1.5 disabled:opacity-40"
        >
          {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Gavel className="w-3 h-3" />}
          {saving ? 'SAVING' : 'RATIFY'}
        </button>
        <button
          onClick={() => { setOpen(false); setError(null); }}
          disabled={saving}
          className="px-3 py-1.5 rounded font-mono text-[10px] uppercase tracking-wider border border-white/15 text-white/40 flex items-center gap-1.5"
        >
          <X className="w-3 h-3" /> CANCEL
        </button>
      </div>
    </div>
  );
}

export default function RoasterStandards() {
  const [corrections, setCorrections] = useState(null);
  const [retired, setRetired] = useState([]);
  const [showRetired, setShowRetired] = useState(false);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    base44.entities.RoasterCorrection.list('-confirmed_at', 300)
      .then(rows => {
        setCorrections((rows || []).filter(r => r.status === 'active'));
        setRetired((rows || []).filter(r => r.status === 'retired'));
      })
      .catch(e => setError(e.message || 'Failed to load corrections'));
  };

  useEffect(() => { load(); }, []);

  const retire = async (correction) => {
    setBusyId(correction.id);
    try {
      await base44.entities.RoasterCorrection.update(correction.id, { status: 'retired' });
      load();
    } catch (err) {
      setError(err?.message || 'Failed to retire rule');
    } finally {
      setBusyId(null);
    }
  };

  if (error) {
    return <div className="max-w-2xl mx-auto px-4 py-8"><p className="font-mono text-xs text-red-400">ERROR: {error}</p></div>;
  }
  if (!corrections) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[#00ff00]/20 border-t-[#00ff00] rounded-full animate-spin" />
      </div>
    );
  }

  const grouped = corrections.reduce((acc, c) => {
    const key = c.collision_type || 'other';
    (acc[key] = acc[key] || []).push(c);
    return acc;
  }, {});

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 pb-28">
      <h1 className="text-[#CCFF00] font-mono font-bold text-sm tracking-wider flex items-center gap-2">
        <Gavel className="w-4 h-4" /> PRODUCTION &amp; REVIEW STANDARDS
      </h1>
      <p className="text-white/40 font-mono text-[10px] mt-1 leading-relaxed max-w-xl">
        House rules for the roaster — judgment calls you've ratified to apply to
        every song, permanently, not just the track they were argued on. These
        load into every roast prompt alongside (and before) each song's own
        declared intent. Per-track exemptions still live on that song's intent
        — see <span className="text-white/60">IntentHistory</span> /
        <span className="text-white/60"> sanctioned collisions</span> for those.
      </p>

      {corrections.length === 0 && (
        <p className="font-mono text-[10px] text-white/30 mt-6">No standing rules yet.</p>
      )}

      {Object.entries(grouped).map(([type, items]) => (
        <div key={type}>
          <GroupHeader label={type.toUpperCase().replace(/_/g, ' ')} count={items.length} />
          <div className="space-y-2">
            {items.map(c => (
              <CorrectionCard key={c.id} correction={c} onRetire={retire} busy={busyId === c.id} />
            ))}
          </div>
        </div>
      ))}

      <NewRuleForm onCreated={load} />

      {retired.length > 0 && (
        <div className="mt-10 pt-4 border-t border-white/10">
          <button
            onClick={() => setShowRetired(s => !s)}
            className="font-mono text-[9px] uppercase tracking-wider text-white/30 hover:text-white/50 flex items-center gap-1"
          >
            <ExternalLink className="w-3 h-3" /> {showRetired ? 'HIDE' : 'SHOW'} RETIRED RULES ({retired.length})
          </button>
          {showRetired && (
            <div className="space-y-2 mt-3 opacity-50">
              {retired.map(c => <CorrectionCard key={c.id} correction={c} onRetire={() => {}} busy={false} />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
