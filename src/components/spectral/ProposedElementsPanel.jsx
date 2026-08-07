import React, { useState, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { runElementPreScan } from '@/lib/elementPreScan';
import { Waves, Loader2, AlertCircle, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';

// §2.2 — Proposed Elements pre-scan panel. Lives on the Spectral Ingest page
// and runs a band-energy pre-scan against raw audio BEFORE any lock_map is
// declared. Requires an existing DeclaredIntent for the track (even a draft
// stub with track_name) — never silently creates one, so proposed_elements
// always has a record to attach to. Writes proposed_elements[] only; the
// artist confirms candidates into lock_map (and stamps proposed_range) in the
// wizard. Artist-sovereign: the system PROPOSES, never auto-writes lock_map.

const TIER_STYLE = {
  ratified_ground_truth: { color: '#3ddc84', label: 'RATIFIED', Icon: ShieldCheck },
  standard_range: { color: '#4a9eff', label: 'VALIDATED', Icon: CheckCircle2 },
  generic_zone: { color: '#c8961a', label: 'ZONE', Icon: Waves },
  unmatched: { color: '#ff4a4a', label: 'UNMATCHED', Icon: AlertCircle },
};

export default function ProposedElementsPanel({ audioBuffer, trackName }) {
  const [scanning, setScanning] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [intentId, setIntentId] = useState(null);
  const [intentMissing, setIntentMissing] = useState(false);
  const [error, setError] = useState('');
  const [persisted, setPersisted] = useState(false);

  // Resolve the target intent on mount / track change. Require an existing
  // intent — orphaned proposed_elements with nothing to attach to is worse
  // than a clear "create an intent first" gate. Prefer is_current, fall back
  // to most recent.
  useEffect(() => {
    let cancelled = false;
    setPersisted(false);
    setError('');
    if (!trackName) { setIntentId(null); setIntentMissing(false); setCandidates([]); return; }
    (async () => {
      try {
        const intents = await base44.entities.DeclaredIntent.filter({ track_name: trackName }, '-created_date', 10);
        if (cancelled) return;
        const current = intents.find((i) => i.is_current) || intents[0];
        if (!current) { setIntentId(null); setIntentMissing(true); setCandidates([]); return; }
        setIntentId(current.id);
        setIntentMissing(false);
        setCandidates(Array.isArray(current.proposed_elements) ? current.proposed_elements : []);
      } catch (e) {
        if (!cancelled) setError('Could not resolve intent for this track.');
      }
    })();
    return () => { cancelled = true; };
  }, [trackName]);

  const handleScan = useCallback(async () => {
    if (!audioBuffer || !intentId) return;
    setScanning(true); setError(''); setPersisted(false);
    try {
      const proposed = await runElementPreScan(audioBuffer);
      if (proposed.length === 0) {
        setError('No measurable element peaks found in this audio.');
        setCandidates([]);
        setScanning(false);
        return;
      }
      setCandidates(proposed);
      // Persist — replace wholesale per spec so stale candidates don't
      // accumulate across scans of the same track.
      await base44.entities.DeclaredIntent.update(intentId, { proposed_elements: proposed });
      setPersisted(true);
    } catch (e) {
      setError(e.message || 'Pre-scan failed.');
    } finally {
      setScanning(false);
    }
  }, [audioBuffer, intentId]);

  // Gate 1 — no track name yet. The Spectral Ingest page sets trackName from
  // the audio source; until then there's nothing to attach proposals to.
  if (!trackName) {
    return (
      <div className="mx-4 mb-2 px-3 py-2 bg-[#0b0e14] border border-[#00ff00]/20 rounded">
        <p className="font-mono text-[11px] text-white/50 flex items-center gap-2">
          <Waves className="w-3.5 h-3.5 text-[#00ff00]/50" />
          Load audio (or a Suno link) to run the element pre-scan.
        </p>
      </div>
    );
  }

  // Gate 2 — track named but no DeclaredIntent exists. Do NOT auto-create.
  if (intentMissing) {
    return (
      <div className="mx-4 mb-2 px-3 py-2 bg-amber-500/5 border border-amber-500/30 rounded">
        <p className="font-mono text-[11px] text-amber-400/90 flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            No DeclaredIntent found for &ldquo;{trackName}&rdquo;. Create one (even a draft stub with this track name) first —
            the pre-scan writes <code className="text-amber-300">proposed_elements</code> to an existing intent and never creates one silently.
          </span>
        </p>
      </div>
    );
  }

  return (
    <div className="mx-4 mb-3 px-3 py-3 bg-[#0b0e14] border border-[#00ff00]/20 rounded">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-[#00ff00]/70 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-[#00ff00] font-mono font-bold text-xs">ELEMENT PRE-SCAN</h3>
            <p className="text-white/40 font-mono text-[10px] truncate">
              §2.2 · proposes candidate elements from raw audio before any lock_map is declared
            </p>
          </div>
        </div>
        <button
          onClick={handleScan}
          disabled={scanning}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#00ff00]/40 text-[#00ff00] hover:bg-[#00ff00]/10 font-mono text-[11px] transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        >
          {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Waves className="w-3.5 h-3.5" />}
          {scanning ? 'SCANNING…' : 'SCAN ELEMENTS'}
        </button>
      </div>

      {error && (
        <p className="font-mono text-[11px] text-red-400/90 flex items-start gap-1.5 mb-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          {error}
        </p>
      )}

      {persisted && !scanning && (
        <p className="font-mono text-[10px] text-[#00ff00]/70 flex items-center gap-1.5 mb-2">
          <CheckCircle2 className="w-3 h-3" />
          {candidates.length} candidate{candidates.length === 1 ? '' : 's'} saved to this track&rsquo;s intent — confirm them into the lock map in the wizard.
        </p>
      )}

      {candidates.length > 0 && (
        <div className="space-y-1.5">
          {candidates.map((c, i) => {
            const tier = TIER_STYLE[c.registry_match] || TIER_STYLE.unmatched;
            const TierIcon = tier.Icon;
            return (
              <div key={i} className="flex items-center gap-2 px-2.5 py-1.5 bg-black/40 border border-[#00ff00]/15 rounded">
                <TierIcon className="w-3.5 h-3.5 shrink-0" style={{ color: tier.color }} />
                <span className="font-mono text-xs text-white truncate flex-1 min-w-0">{c.candidate_name}</span>
                <span className="font-mono text-[10px] text-white/60 shrink-0">{Math.round(c.measured_peak_hz)}Hz</span>
                <span className="font-mono text-[10px] text-white/40 shrink-0">{c.measured_energy_pct}%</span>
                <span
                  className="font-mono text-[9px] px-1.5 py-0.5 rounded shrink-0"
                  style={{ color: tier.color, border: `1px solid ${tier.color}55`, background: `${tier.color}11` }}
                >
                  {tier.label}
                </span>
              </div>
            );
          })}
          <p className="font-mono text-[10px] text-white/30 pt-0.5">
            Proposals only — the artist confirms each into the lock map. <code className="text-white/40">proposed_range</code> is stamped at confirm time, not here.
          </p>
        </div>
      )}

      {!scanning && candidates.length === 0 && !error && (
        <p className="font-mono text-[10px] text-white/30">
          No candidates yet — run a scan to detect element peaks across the 7 frequency zones.
        </p>
      )}
    </div>
  );
}