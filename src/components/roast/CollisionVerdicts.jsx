import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, Shield, Layers, ChevronDown, ChevronUp } from 'lucide-react';

// Displays LLM-generated collision cluster verdicts from the roasterAnalysis backend.
// BORN GATED (v2026-07-12): verdicts are ADVISORY ONLY — they do not auto-sanction,
// auto-correct, or feed the remix prompt. Sanctioned + shared-band clusters are
// skipped before the LLM sees them and shown here as "skipped" cards.
export default function CollisionVerdicts({ commentary }) {
  const [showLog, setShowLog] = useState(false);

  if (!commentary) return null;
  const verdicts = commentary.cluster_verdicts || [];
  const skipped = commentary.skipped_clusters || [];
  const log = commentary.enforcement_log;
  if (verdicts.length === 0 && skipped.length === 0) return null;

  const iconFor = (verdict) => {
    if (verdict === 'reads_as_climax') return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
    if (verdict === 'reads_as_crowding') return <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />;
    return <HelpCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
  };

  const colorFor = (verdict) =>
    verdict === 'reads_as_climax' ? 'text-emerald-400'
    : verdict === 'reads_as_crowding' ? 'text-red-400'
    : 'text-amber-400';

  const labelFor = (verdict) =>
    verdict === 'reads_as_climax' ? 'READS AS CLIMAX'
    : verdict === 'reads_as_crowding' ? 'READS AS CROWDING'
    : 'AMBIGUOUS';

  return (
    <div className="bg-[#0b0e14] border border-[#00ff00]/15 rounded-lg p-3 space-y-2">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[#00ff00]/60" />
          <span className="text-[#00ff00]/60 font-mono text-[10px] font-bold tracking-wider">COLLISION ANALYSIS</span>
          {log && (
            <span className="text-white/20 font-mono text-[9px]">{log.build_version}</span>
          )}
        </div>
        {log && (
          <button
            onClick={() => setShowLog(v => !v)}
            className="text-white/30 hover:text-white/60 font-mono text-[9px] flex items-center gap-1"
          >
            {showLog ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            LOG
          </button>
        )}
      </div>

      {/* Advisory-only notice */}
      <div className="text-white/30 font-mono text-[9px] leading-relaxed border-b border-white/5 pb-2">
        ADVISORY ONLY — the artist retains sole ruling authority. These readings do not auto-correct, auto-sanction, or feed the remix prompt.
      </div>

      {/* Verdict cards (LLM-ruled clusters only) */}
      {verdicts.map((cv, i) => (
        <div key={`v-${i}`} className="bg-[#151921] rounded-lg px-3 py-2 flex items-start gap-2">
          {iconFor(cv.verdict)}
          <div className="flex-1 min-w-0">
            <span className={`text-xs font-mono font-bold ${colorFor(cv.verdict)}`}>
              {labelFor(cv.verdict)}
            </span>
            <p className="text-white/60 text-xs mt-0.5 leading-relaxed">{cv.commentary}</p>
          </div>
        </div>
      ))}

      {/* Skipped cards (sanctioned or shared-band — never sent to LLM) */}
      {skipped.map((sc, i) => (
        <div key={`s-${i}`} className="bg-[#151921] rounded-lg px-3 py-2 flex items-start gap-2 border border-white/5">
          {sc.reason === 'sanctioned'
            ? <Shield className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            : <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
          <div className="flex-1 min-w-0">
            <span className={`text-xs font-mono font-bold ${sc.reason === 'sanctioned' ? 'text-indigo-400' : 'text-cyan-400'}`}>
              {sc.reason === 'sanctioned' ? 'SANCTIONED — SKIPPED' : 'SHARED BAND — SKIPPED'}
            </span>
            <p className="text-white/40 text-xs mt-0.5 leading-relaxed">
              {sc.reason === 'sanctioned'
                ? 'Artist ruled this collision intentional. Not sent to LLM.'
                : 'Elements share declared frequency ranges by design. Not a collision.'}
              {' '}[{(sc.elements || []).join(', ')}] at {sc.start}s–{sc.end}s
            </p>
          </div>
        </div>
      ))}

      {/* Duplicate-peak guard — DUPLICATE_PEAK_GUARD output. Elements whose
          measured_peak_hz is identical to another element's across
          non-identical declared ranges. ARTIFACT LIKELY = ranges barely overlap
          → suspect a leaked/inherited peak (don't calibrate off it). SHARED
          BAND = ranges substantially overlap → expected, but still review. */}
      {commentary.shared_peak_warnings?.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 pt-1">
            <AlertTriangle className="w-3 h-3 text-amber-400" />
            <span className="text-amber-400 font-mono text-[9px] font-bold tracking-wider">DUPLICATE PEAK — REVIEW BEFORE CALIBRATING</span>
          </div>
          {commentary.shared_peak_warnings.map((w, i) => {
            const others = (w.shared_with || []).filter(e => e !== w.element);
            return (
              <div key={`sp-${i}`} className="bg-[#151921] rounded-lg px-3 py-2 flex items-start gap-2 border border-amber-500/20">
                <span className={`text-[10px] font-mono font-bold shrink-0 ${w.severity === 'artifact_likely' ? 'text-red-400' : 'text-amber-400'}`}>
                  {w.severity === 'artifact_likely' ? 'ARTIFACT LIKELY' : 'SHARED BAND'}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-white/60 text-xs leading-relaxed">
                    <span className="text-white font-mono">{w.element}</span> measured{' '}
                    <span className="text-amber-300 font-mono">{w.hz}Hz</span>
                    {others.length > 0 ? <> — identical to <span className="text-white/80 font-mono">{others.join(', ')}</span></> : ' — identical to another element'}.
                    {w.severity === 'artifact_likely'
                      ? ' Ranges barely overlap — likely inheriting a neighbor\u2019s peak, not its own content. Do not calibrate off this value.'
                      : ' Ranges overlap by design — expected, but confirm before tightening.'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Overall assessment */}
      {commentary.overall_assessment && (
        <div className="bg-[#151921] rounded-lg px-3 py-2">
          <span className="text-indigo-400 text-xs font-mono font-bold">ASSESSMENT</span>
          <p className="text-white/60 text-xs mt-0.5 leading-relaxed">{commentary.overall_assessment}</p>
        </div>
      )}

      {/* Enforcement log (collapsible) */}
      {showLog && log && (
        <div className="bg-black/40 rounded-lg px-3 py-2 border border-white/5">
          <span className="text-white/40 font-mono text-[9px] font-bold">ENFORCEMENT LOG</span>
          <div className="mt-1 space-y-0.5 font-mono text-[9px] text-white/50">
            <div>source: {log.source}</div>
            <div>total_clusters: {log.total_clusters}</div>
            <div className="text-indigo-400/60">sanctioned_skipped: {log.sanctioned_skipped}</div>
            <div className="text-cyan-400/60">shared_band_skipped: {log.shared_band_skipped}</div>
            <div className="text-emerald-400/60">sent_to_llm: {log.sent_to_llm}</div>
            <div>build: {log.build_version}</div>
          </div>
        </div>
      )}
    </div>
  );
}