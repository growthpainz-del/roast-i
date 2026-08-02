import React from 'react';
import { AlertTriangle, Activity, Zap } from 'lucide-react';

// Renders SpecNo's RI-00x collision report — the per-collision diagnosis
// (Phase Masking / Transient Bleed / Sibilance Clash) with remediation actions
// that SpecNo's spectralAnalyze endpoint already returns. This is SpecNo's
// tool, surfaced here; it is labeled "via SpecNo" so the provenance is honest.
// Reads collision_report off spectral_analysis, which is persisted by
// roasterAnalysis and set live by the scan flow.

const TYPE_ICON = {
  'Phase Masking': AlertTriangle,
  'Transient Bleed': Activity,
  'Sibilance Clash': Zap,
};

export default function SpecNoCollisionReport({ collisionReport }) {
  if (!collisionReport || !collisionReport.collision_detected) return null;
  const reports = Array.isArray(collisionReport.reports) ? collisionReport.reports : [];
  if (reports.length === 0) return null;

  return (
    <div className="rounded-lg border border-[#00ff00]/30 bg-black/40 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-mono text-sm font-bold text-[#00ff00]">COLLISION REPORT</h3>
        <span className="font-mono text-[10px] text-[#00ff00]/50">
          via SpecNo · severity {collisionReport.severity_index ?? '—'}
        </span>
      </div>
      <div className="space-y-2">
        {reports.map((r, i) => {
          const Icon = TYPE_ICON[r.collision_type] || AlertTriangle;
          const dd = r.diagnostic_data || {};
          return (
            <div key={r.report_id || i} className="rounded border border-red-500/30 bg-red-500/5 p-3">
              <div className="flex items-center gap-2 mb-1">
                <Icon className="w-4 h-4 text-red-400 shrink-0" />
                <span className="font-mono text-xs font-bold text-red-400">
                  {r.report_id || `RI-${String(i + 1).padStart(3, '0')}`}
                </span>
                <span className="font-mono text-xs text-white/70">{r.collision_type}</span>
              </div>
              {Array.isArray(r.affected_bands) && r.affected_bands.length > 0 && (
                <p className="font-mono text-[11px] text-white/50 mb-1">
                  Bands: {r.affected_bands.join(' \u2194 ')}
                </p>
              )}
              {dd.diagnosis && (
                <p className="font-mono text-[11px] text-white/70 mb-1">{dd.diagnosis}</p>
              )}
              <div className="flex flex-wrap gap-3 font-mono text-[10px] text-[#00ff00]/60">
                {typeof dd.frequency_collision_hz === 'number' && (
                  <span>{'\u2248'} {dd.frequency_collision_hz}Hz</span>
                )}
                {typeof dd.overlap_threshold_db === 'number' && (
                  <span>overlap {dd.overlap_threshold_db}dB</span>
                )}
              </div>
              {dd.remediation_action && (
                <p className="font-mono text-[11px] text-[#00ff00] mt-1">
                  &rarr; {dd.remediation_action}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}