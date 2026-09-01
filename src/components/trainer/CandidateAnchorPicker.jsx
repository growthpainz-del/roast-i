import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Layers, Check, Loader2, AlertCircle } from 'lucide-react';

// Candidate anchor picker — a settings card that lets the artist quickly toggle
// WHICH saved candidate-anchors set currently feeds the roast engine.
//
// The roast only ever reads DeclaredIntent.delivery_anchors (the active set).
// candidate_anchors is the side store of per-render snapshots. "Use" copies a
// candidate's anchors into delivery_anchors (overwriting the active set) so the
// next roast run picks up that render's timing model without re-pinning.
//
// Visible as soon as an intent with saved candidates is loaded — no audio/graph
// mount required — so timing models can be swapped pre-scan.
export default function CandidateAnchorPicker({ intentMeta, onApplied }) {
  const candidates = Array.isArray(intentMeta?.candidate_anchors) ? intentMeta.candidate_anchors : [];
  const activeAnchors = Array.isArray(intentMeta?.delivery_anchors) ? intentMeta.delivery_anchors : [];
  const intentId = intentMeta?.id;

  const [selIdx, setSelIdx] = useState(0);
  const [status, setStatus] = useState(null); // 'applying' | 'applied' | 'error'

  if (!candidates.length) return null;

  const apply = async () => {
    if (!intentId || selIdx >= candidates.length) return;
    const c = candidates[selIdx];
    if (!Array.isArray(c.anchors) || !c.anchors.length) return;
    setStatus('applying');
    try {
      const updated = await base44.entities.DeclaredIntent.update(intentId, {
        delivery_anchors: c.anchors,
      });
      setStatus('applied');
      if (onApplied) onApplied(updated);
      setTimeout(() => setStatus(null), 1400);
    } catch (e) {
      setStatus('error');
      setTimeout(() => setStatus(null), 2200);
    }
  };

  // Detect which candidate currently matches the active set. Signature is
  // keyed by line_id (stable across inserts/reorders/text edits) with a
  // line_index fallback for legacy anchors minted before the line_id
  // migration — so a candidate saved against the pre-insert line order still
  // matches the active set by identity, not by a now-shifted index. Keying
  // by line_index alone would make every insert look like an edit and hide
  // the real match.
  const sigKey = a => (a && a.line_id != null) ? a.line_id : `__li:${a?.line_index}`;
  const sigCmp = (x, y) => String(x[0]).localeCompare(String(y[0]));
  const activeSignature = JSON.stringify(
    activeAnchors.map(a => [sigKey(a), a.anchored_start_sec]).sort(sigCmp)
  );
  const activeCandidateIdx = candidates.findIndex(c =>
    JSON.stringify(
      (c.anchors || []).map(a => [sigKey(a), a.anchored_start_sec]).sort(sigCmp)
    ) === activeSignature
  );

  return (
    <div className="mx-4 mt-3 px-3 py-2.5 bg-[#0b0e14] border border-[#d4ff00]/15 rounded">
      <div className="flex items-center gap-2 mb-2">
        <Layers className="w-3.5 h-3.5 text-[#d4ff00] shrink-0" />
        <span className="text-[#d4ff00] text-[10px] font-mono font-bold">CANDIDATE ANCHORS</span>
        <span className="text-white/30 text-[9px] font-mono">
          {candidates.length} saved · active: {activeAnchors.length}⚓
        </span>
      </div>

      <div className="flex items-center gap-2">
        <select
          value={selIdx}
          onChange={(e) => setSelIdx(Number(e.target.value))}
          className="flex-1 font-mono text-[11px] bg-black border border-white/15 rounded px-2 py-1.5 text-white/80 focus:border-[#d4ff00]/50 focus:outline-none"
        >
          {candidates.map((c, i) => {
            const tag = c.label || (c.suno_link ? c.suno_link.split('/').pop().slice(0, 16) : `Candidate ${i + 1}`);
            const isActive = i === activeCandidateIdx;
            return (
              <option key={i} value={i}>
                {tag} · {c.anchors?.length || 0}⚓{isActive ? ' · ACTIVE' : ''}
              </option>
            );
          })}
        </select>

        <button
          onClick={apply}
          disabled={status === 'applying' || selIdx === activeCandidateIdx}
          className="flex items-center gap-1 font-mono text-[10px] px-3 py-1.5 rounded border border-[#d4ff00]/30 text-[#d4ff00] hover:bg-[#d4ff00]/10 disabled:opacity-30 disabled:cursor-not-allowed whitespace-nowrap"
        >
          {status === 'applying' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
          USE
        </button>
      </div>

      {status === 'applied' && (
        <p className="mt-1.5 text-[9px] font-mono text-emerald-400">Active timing model updated — next roast will use this candidate.</p>
      )}
      {status === 'error' && (
        <p className="mt-1.5 text-[9px] font-mono text-red-400 flex items-center gap-1">
          <AlertCircle className="w-3 h-3" /> Failed to apply — try again.
        </p>
      )}
      {activeCandidateIdx === -1 && activeAnchors.length > 0 && (
        <p className="mt-1.5 text-[9px] font-mono text-amber-400/70">
          Active anchors don't match any saved candidate (edited since last save).
        </p>
      )}
    </div>
  );
}