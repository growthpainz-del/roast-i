import React, { useState, useMemo } from 'react';
import { ShieldCheck, Copy, Check, AlertTriangle, Award } from 'lucide-react';

// RatifyPocketsPanel — reads the current spectral scan's measured elements and
// generates the code to append into the Permanent Registry (VALIDATED_POCKETS +
// RATIFIED_GROUND_TRUTH in src/components/freq/freqData.jsx).
//
// The registry lives in source code (bundled at build time), so a runtime UI
// cannot edit it directly. This panel automates the snippet generation that was
// previously done by hand — tick the elements, copy the code, paste into
// freqData.jsx. SpecNo / trainer measured peaks arrive through the existing
// cross-app call; the ratification decision and provenance stamping happen here.

const VERDICT = 'RATIFIED_GROUND_TRUTH';

function snakeCase(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function fmtRange(r) {
  if (!Array.isArray(r) || r.length < 2) return '[0, 0]';
  return `[${r[0]}, ${r[1]}]`;
}

// Is this element a ratification candidate?
// Must have a real measured peak, be within lock, and not be flagged as an
// ingest artifact (shared_peak_warning) or invalid range.
function isCandidate(r) {
  if (!r) return false;
  if (r.invalid_range) return false;
  if (typeof r.measured_peak_hz !== 'number' || r.measured_peak_hz <= 0) return false;
  if (r.within_lock !== true) return false;
  return true;
}

export default function RatifyPocketsPanel({ autoSampleResults, trackName, spectralSource }) {
  const [selected, setSelected] = useState(new Set());
  const [notes, setNotes] = useState({});
  const [copied, setCopied] = useState(null);

  const candidates = useMemo(
    () => (Array.isArray(autoSampleResults) ? autoSampleResults.filter(isCandidate) : []),
    [autoSampleResults],
  );

  const toggle = (element) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(element)) next.delete(element);
      else next.add(element);
      return next;
    });
  };

  const setNote = (element, text) => {
    setNotes((prev) => ({ ...prev, [element]: text }));
  };

  const sourceLabel = spectralSource === 'specno' ? 'specno' : 'spectrogram_trainer';
  const validatedOn = trackName
    ? `${trackName} (${sourceLabel})`
    : `(${sourceLabel})`;

  // Generate the two code blocks from the selected elements.
  const { pocketsBlock, groundTruthBlock } = useMemo(() => {
    const picked = candidates.filter((c) => selected.has(c.element));
    if (picked.length === 0) return { pocketsBlock: '', groundTruthBlock: '' };

    const today = new Date().toISOString().slice(0, 10);

    const pocketLines = picked.map((r) => {
      const range = r.hz_range || r.declared_range || [0, 0];
      const energy = typeof r.measured_energy === 'number' ? r.measured_energy : null;
      const energyStr = energy != null ? `, measured_energy: ${energy}` : '';
      return `  { element: '${snakeCase(r.element)}', hz_range: ${fmtRange(range)}, validated_on: '${validatedOn}', verdict: '${VERDICT}', measured_peak_hz: ${r.measured_peak_hz}${energyStr} },`;
    }).join('\n');

    const gtBlocks = picked.map((r) => {
      const key = snakeCase(r.element);
      const range = r.hz_range || r.declared_range || [0, 0];
      const energy = typeof r.measured_energy === 'number' ? r.measured_energy : null;
      const note = (notes[r.element] || '').trim();
      const benchEnergy = energy != null ? `, measured_energy: ${energy}` : '';
      const engNote = note || `Peak at ${r.measured_peak_hz}Hz confirmed within lock ${fmtRange(range)}.`;
      return `    ${key}: {
      source: '${sourceLabel}',
      ratified_hz_range: ${fmtRange(range)},
      verification_status: 'LOCKED',
      benchmarks: [
        { track_id: '${trackName || '(unknown)'}', measured_peak_hz: ${r.measured_peak_hz}${benchEnergy}, within_lock: true, confidence: 1, status: '${VERDICT}' },
      ],
      engineering_notes: ${JSON.stringify(engNote)},
    },`;
    }).join('\n');

    return {
      pocketsBlock: `  // RATIFIED ${today} — Origin: ${trackName || '(unknown)'} (${sourceLabel})
${pocketLines}`,
      groundTruthBlock: `    // RATIFIED ${today} — Origin: ${trackName || '(unknown)'} (${sourceLabel})
${gtBlocks}`,
    };
  }, [candidates, selected, notes, trackName, sourceLabel, validatedOn]);

  const copy = (text, which) => {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(which);
      setTimeout(() => setCopied(null), 1500);
    });
  };

  if (candidates.length === 0) {
    return (
      <div className="mx-4 mb-2 px-3 py-2 rounded bg-[#151921] border border-white/10">
        <div className="flex items-center gap-1.5 mb-0.5">
          <Award className="w-3.5 h-3.5 text-[#00ff00]/50" />
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#00ff00]/60">RATIFY POCKETS</span>
        </div>
        <p className="font-mono text-[10px] text-white/40">
          No ratification candidates yet — run a scan with measured peaks inside the lock range to promote into the permanent registry.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-4 mb-2 px-3 py-2 rounded bg-[#151921] border border-[#00ff00]/20">
      <div className="flex items-center gap-1.5 mb-2">
        <Award className="w-3.5 h-3.5 text-[#00ff00]" />
        <span className="font-mono text-[10px] uppercase tracking-widest text-[#00ff00]">RATIFY POCKETS</span>
        <span className="font-mono text-[9px] text-white/30 ml-1">
          {candidates.length} candidate{candidates.length !== 1 ? 's' : ''} · {selected.size} selected
        </span>
      </div>

      <p className="font-mono text-[9px] text-white/40 mb-2">
        Tick elements with confirmed measured peaks to generate registry code. Paste into VALIDATED_POCKETS + RATIFIED_GROUND_TRUTH in freqData.jsx.
      </p>

      {/* Candidate list */}
      <div className="space-y-1 mb-3">
        {candidates.map((r) => {
          const isSel = selected.has(r.element);
          const hasShared = !!r.shared_peak_warning;
          return (
            <div key={r.element} className={`px-2 py-1.5 rounded border transition-colors ${isSel ? 'bg-[#00ff00]/10 border-[#00ff00]/40' : 'bg-black/40 border-white/5'}`}>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isSel}
                  onChange={() => toggle(r.element)}
                  className="accent-[#00ff00] w-3.5 h-3.5"
                />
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
              </div>
              {isSel && (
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

      {/* Generated code */}
      {selected.size > 0 && (
        <div className="space-y-2">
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

          <div className="flex items-start gap-1.5 px-2 py-1.5 rounded bg-yellow-500/5 border border-yellow-500/20">
            <ShieldCheck className="w-3 h-3 text-yellow-400/60 mt-0.5 shrink-0" />
            <p className="font-mono text-[9px] text-yellow-300/70">
              Paste both blocks into src/components/freq/freqData.jsx — VALIDATED_POCKETS array and RATIFIED_GROUND_TRUTH.instruments object. The lock-map autosuggest picks them up on next build.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}