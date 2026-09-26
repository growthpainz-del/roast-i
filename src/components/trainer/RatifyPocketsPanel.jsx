import React, { useState, useEffect, useMemo } from 'react';
import { ShieldCheck, Copy, Check, AlertTriangle, Award, Lock } from 'lucide-react';
import { base44 } from '@/api/base44Client';

// RatifyPocketsPanel — the official ratification surface for the Permanent
// Frequency Registry. Reads verified pockets from the current spectral scan
// (elements with a real measured peak inside their lock range) and, on Ratify,
// persists a RatifiedPocket DB record with full provenance (who, when, measured
// peak, energy, source track, source).
//
// The static autosuggest in freqSuggest.js still imports VALIDATED_POCKETS /
// RATIFIED_GROUND_TRUTH from freqData.jsx (bundled at build time), so the panel
// also generates the matching code snippet to paste into freqData.jsx — that
// keeps autosuggest picking up new pockets without waiting for a DB-backed
// suggest path. The DB record is the official registry of record; the code
// snippet is the bridge to the static autosuggest.

const VERDICT = 'RATIFIED_GROUND_TRUTH';

function snakeCase(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function fmtRange(r) {
  if (!Array.isArray(r) || r.length < 2) return '[0, 0]';
  return `[${r[0]}, ${r[1]}]`;
}

// A verified candidate: real measured peak, within lock, not an ingest artifact.
function isCandidate(r) {
  if (!r) return false;
  if (r.invalid_range) return false;
  if (typeof r.measured_peak_hz !== 'number' || r.measured_peak_hz <= 0) return false;
  if (r.within_lock !== true) return false;
  return true;
}

export default function RatifyPocketsPanel({ autoSampleResults, trackName, spectralSource }) {
  const [ratified, setRatified] = useState([]);
  const [loadingRegistry, setLoadingRegistry] = useState(true);
  const [ratifying, setRatifying] = useState({});
  const [notes, setNotes] = useState({});
  const [copied, setCopied] = useState(null);
  const [showCode, setShowCode] = useState(false);

  // Load existing ratified pockets so we can mark already-ratified elements
  // and avoid duplicate ratifications.
  useEffect(() => {
    let active = true;
    base44.entities.RatifiedPocket.list('-ratified_at', 200)
      .then((rows) => { if (active) setRatified(rows || []); })
      .catch(() => { if (active) setRatified([]); })
      .finally(() => { if (active) setLoadingRegistry(false); });
    return () => { active = false; };
  }, []);

  // Index ratified elements by snake_case name for quick lookup.
  const ratifiedByName = useMemo(() => {
    const map = new Map();
    for (const r of ratified) {
      const key = snakeCase(r.element);
      if (!map.has(key)) map.set(key, r);
    }
    return map;
  }, [ratified]);

  // RANGE-CALIBRATION GUARD: peaks merged in from a Spec-Sight Lab SERVER
  // scan (marked specno_override by mergeSpecnoPeaks) have no clean-window
  // peak pass yet — server-scan measured peaks must not lock ranges into
  // the registry. Energies and inseparable pairs from the same scan still
  // flow everywhere else; only range ratification waits.
  const candidates = useMemo(
    () =>
      (Array.isArray(autoSampleResults) ? autoSampleResults.filter(isCandidate) : []).filter(
        (r) => !r.specno_override
      ),
    [autoSampleResults],
  );
  const withheldServerPeaks = useMemo(
    () =>
      (Array.isArray(autoSampleResults)
        ? autoSampleResults.filter((r) => isCandidate(r) && r.specno_override)
        : []
      ).length,
    [autoSampleResults],
  );

  const setNote = (element, text) => {
    setNotes((prev) => ({ ...prev, [element]: text }));
  };

  const handleRatify = async (r) => {
    const key = r.element;
    setRatifying((prev) => ({ ...prev, [key]: true }));
    try {
      const range = r.hz_range || r.declared_range || [0, 0];
      const record = await base44.entities.RatifiedPocket.create({
        element: snakeCase(r.element),
        hz_range: range,
        measured_peak_hz: r.measured_peak_hz,
        measured_energy: typeof r.measured_energy === 'number' ? r.measured_energy : null,
        source_track: trackName || '(unknown)',
        source: spectralSource === 'specno' ? 'specno' : 'spectrogram_trainer',
        engineering_notes: (notes[r.element] || '').trim() || null,
        ratified_by: null, // backend stamps created_by_id; user name resolved on read
        ratified_at: new Date().toISOString(),
        verdict: VERDICT,
        verification_status: 'LOCKED',
      });
      setRatified((prev) => [record, ...prev]);
    } catch (e) {
      console.error('Ratify failed', e);
    } finally {
      setRatifying((prev) => ({ ...prev, [key]: false }));
    }
  };

  const sourceLabel = spectralSource === 'specno' ? 'specno' : 'spectrogram_trainer';

  // Generate the static-registry code snippet from ratified pockets that
  // don't already exist in the static file. We generate for all ratified
  // records so the user can paste the full set.
  const { pocketsBlock, groundTruthBlock } = useMemo(() => {
    if (ratified.length === 0) return { pocketsBlock: '', groundTruthBlock: '' };
    const today = new Date().toISOString().slice(0, 10);

    const pocketLines = ratified.map((r) => {
      const energy = typeof r.measured_energy === 'number' ? `, measured_energy: ${r.measured_energy}` : '';
      return `  { element: '${r.element}', hz_range: ${fmtRange(r.hz_range)}, validated_on: '${r.source_track || ''} (${r.source})', verdict: '${VERDICT}', measured_peak_hz: ${r.measured_peak_hz}${energy} },`;
    }).join('\n');

    const gtBlocks = ratified.map((r) => {
      const energy = typeof r.measured_energy === 'number' ? `, measured_energy: ${r.measured_energy}` : '';
      const engNote = r.engineering_notes || `Peak at ${r.measured_peak_hz}Hz confirmed within lock ${fmtRange(r.hz_range)}.`;
      return `    ${r.element}: {
      source: '${r.source}',
      ratified_hz_range: ${fmtRange(r.hz_range)},
      verification_status: 'LOCKED',
      benchmarks: [
        { track_id: '${r.source_track || '(unknown)'}', measured_peak_hz: ${r.measured_peak_hz}${energy}, within_lock: true, confidence: 1, status: '${VERDICT}' },
      ],
      engineering_notes: ${JSON.stringify(engNote)},
    },`;
    }).join('\n');

    return {
      pocketsBlock: `  // RATIFIED ${today} — ${ratified.length} pocket(s)\n${pocketLines}`,
      groundTruthBlock: `    // RATIFIED ${today} — ${ratified.length} pocket(s)\n${gtBlocks}`,
    };
  }, [ratified]);

  const copy = (text, which) => {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(which);
      setTimeout(() => setCopied(null), 1500);
    });
  };

  const hasCandidates = candidates.length > 0;

  return (
    <div className="mx-4 mb-2 px-3 py-2 rounded bg-[#151921] border border-[#00ff00]/20">
      <div className="flex items-center gap-1.5 mb-2">
        <Award className="w-3.5 h-3.5 text-[#00ff00]" />
        <span className="font-mono text-[10px] uppercase tracking-widest text-[#00ff00]">RATIFY POCKETS</span>
        <span className="font-mono text-[9px] text-white/30 ml-1">
          {ratified.length} in registry · {candidates.length} verified candidate{candidates.length !== 1 ? 's' : ''}
        </span>
      </div>

      {!hasCandidates && !loadingRegistry && (
        <p className="font-mono text-[10px] text-white/40 mb-2">
          No verified candidates in this scan — run a scan with measured peaks inside the lock range to ratify new pockets.
        </p>
      )}

      {withheldServerPeaks > 0 && (
        <p className="font-mono text-[9px] text-amber-400/80 mb-2">
          {withheldServerPeaks} candidate{withheldServerPeaks !== 1 ? 's' : ''} withheld — peak{withheldServerPeaks !== 1 ? 's' : ''} measured by the Spec-Sight Lab server scan (no clean-window peak pass yet). Server scans feed energies and inseparable pairs only, never range locks.
        </p>
      )}

      {/* Candidate list — each has its own Ratify button */}
      {hasCandidates && (
        <>
          <p className="font-mono text-[9px] text-white/40 mb-2">
            Verified elements below have a measured peak confirmed inside their lock range. Ratify to officially enter the Permanent Registry.
          </p>
          <div className="space-y-1 mb-3">
            {candidates.map((r) => {
              const key = snakeCase(r.element);
              const already = ratifiedByName.has(key);
              const isRatifying = !!ratifying[r.element];
              const hasShared = !!r.shared_peak_warning;
              return (
                <div key={r.element} className={`px-2 py-1.5 rounded border transition-colors ${already ? 'bg-green-500/5 border-green-500/30' : 'bg-black/40 border-white/5'}`}>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-white/90 font-bold flex-1">{r.element}</span>
                    <span className="font-mono text-[10px] text-[#00ff00]/70">{r.measured_peak_hz}Hz</span>
                    {typeof r.measured_energy === 'number' && (
                      <span className="font-mono text-[10px] text-white/40">E:{r.measured_energy.toFixed(2)}</span>
                    )}
                    <span className="font-mono text-[10px] text-white/30">{fmtRange(r.hz_range || r.declared_range)}</span>
                    {r.specno_override && (
                      <span className="font-mono text-[8px] px-1 rounded bg-emerald-500/20 text-emerald-400 uppercase">specno</span>
                    )}
                    {hasShared && (
                      <span className="font-mono text-[8px] px-1 rounded bg-orange-500/20 text-orange-400 uppercase flex items-center gap-0.5">
                        <AlertTriangle className="w-2.5 h-2.5" /> shared
                      </span>
                    )}
                    {already ? (
                      <span className="flex items-center gap-0.5 font-mono text-[9px] text-green-400 px-1.5 py-0.5 rounded bg-green-500/15 border border-green-500/30">
                        <Lock className="w-2.5 h-2.5" /> RATIFIED
                      </span>
                    ) : (
                      <button
                        onClick={() => handleRatify(r)}
                        disabled={isRatifying}
                        className="shrink-0 flex items-center gap-1 px-2 py-0.5 text-[10px] border border-green-500/50 text-green-400 rounded hover:bg-green-500/20 disabled:opacity-40 transition-all font-mono"
                      >
                        {isRatifying ? '...' : '✓ RATIFY'}
                      </button>
                    )}
                  </div>
                  {!already && (
                    <input
                      type="text"
                      value={notes[r.element] || ''}
                      onChange={(e) => setNote(r.element, e.target.value)}
                      placeholder="Engineering note (optional) — e.g. sustained-note take, +17.1dB slope at 14.3s"
                      className="w-full mt-1.5 px-2 py-1 bg-black/60 border border-[#00ff00]/20 rounded font-mono text-[10px] text-white/70 placeholder-white/20 focus:border-[#00ff00]/50 outline-none"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Already-ratified registry summary */}
      {ratified.length > 0 && (
        <div className="mb-3">
          <div className="flex items-center gap-1.5 mb-1">
            <ShieldCheck className="w-3 h-3 text-green-400/60" />
            <span className="font-mono text-[9px] uppercase tracking-widest text-white/50">Permanent Registry</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {ratified.slice(0, 12).map((r) => (
              <span key={r.id} className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-green-500/10 border border-green-500/20 text-green-400/70">
                {r.element} · {r.measured_peak_hz}Hz
              </span>
            ))}
            {ratified.length > 12 && (
              <span className="font-mono text-[9px] text-white/30 px-1.5 py-0.5">+{ratified.length - 12} more</span>
            )}
          </div>
        </div>
      )}

      {/* Code snippet bridge to static autosuggest — collapsible */}
      {ratified.length > 0 && (
        <div>
          <button
            onClick={() => setShowCode((s) => !s)}
            className="font-mono text-[9px] text-[#00ff00]/40 hover:text-[#00ff00]/70 transition-colors"
          >
            {showCode ? '▾' : '▸'} Copy registry code for freqData.jsx (static autosuggest bridge)
          </button>
          {showCode && (
            <div className="space-y-2 mt-1">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[9px] uppercase tracking-widest text-white/50">→ VALIDATED_POCKETS</span>
                  <button
                    onClick={() => copy(pocketsBlock, 'pockets')}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#00ff00]/10 border border-[#00ff00]/30 text-[#00ff00]/80 hover:bg-[#00ff00]/20 transition-colors"
                  >
                    {copied === 'pockets' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span className="font-mono text-[9px]">{copied === 'pockets' ? 'COPIED' : 'COPY'}</span>
                  </button>
                </div>
                <pre className="px-2 py-1.5 bg-black/60 border border-white/5 rounded font-mono text-[9px] text-[#00ff00]/80 overflow-x-auto max-h-24 overflow-y-auto">
{pocketsBlock}
                </pre>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[9px] uppercase tracking-widest text-white/50">→ RATIFIED_GROUND_TRUTH.instruments</span>
                  <button
                    onClick={() => copy(groundTruthBlock, 'gt')}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#00ff00]/10 border border-[#00ff00]/30 text-[#00ff00]/80 hover:bg-[#00ff00]/20 transition-colors"
                  >
                    {copied === 'gt' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span className="font-mono text-[9px]">{copied === 'gt' ? 'COPIED' : 'COPY'}</span>
                  </button>
                </div>
                <pre className="px-2 py-1.5 bg-black/60 border border-white/5 rounded font-mono text-[9px] text-[#00ff00]/80 overflow-x-auto max-h-32 overflow-y-auto">
{groundTruthBlock}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}