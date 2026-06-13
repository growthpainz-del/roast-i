import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, AlertTriangle, Zap } from 'lucide-react';

const DELTA_FIELDS = [
  { key: 'bpm_delta', label: 'BPM' },
  { key: 'energy_level_delta', label: 'Energy Level' },
  { key: 'vocal_presence_delta', label: 'Vocal Presence' },
  { key: 'rhythmic_pocket_delta', label: 'Rhythmic Pocket' },
  { key: 'freq_health_delta', label: 'Freq Health' },
  { key: 'commercial_grit_delta', label: 'Commercial Grit' },
];

const GAP_STATE_COLORS = {
  CLOSED: 'text-green-400 border-green-500/40 bg-green-500/10',
  PARTIAL: 'text-yellow-400 border-yellow-500/40 bg-yellow-500/10',
  PERSISTS: 'text-red-400 border-red-500/40 bg-red-500/10',
  OVERCORRECTED: 'text-orange-400 border-orange-500/40 bg-orange-500/10',
};

const GAP_STATE_ICONS = {
  CLOSED: '✅',
  PARTIAL: '🟡',
  PERSISTS: '🔴',
  OVERCORRECTED: '⚠️',
};

function DeltaRow({ label, value }) {
  if (value === undefined || value === null) return null;
  const isPositive = value > 0;
  const isNeutral = value === 0;
  return (
    <div className="flex items-center justify-between text-xs font-mono py-1 border-b border-[#00ff00]/5">
      <span className="text-[#00ff00]/50">{label}</span>
      <div className={`flex items-center gap-1 font-bold ${isNeutral ? 'text-[#00ff00]/30' : isPositive ? 'text-green-400' : 'text-red-400'}`}>
        {isNeutral
          ? <Minus className="w-3 h-3" />
          : isPositive
          ? <TrendingUp className="w-3 h-3" />
          : <TrendingDown className="w-3 h-3" />}
        {isNeutral ? '⚪ UNCHANGED' : isPositive ? `✅ +${value.toFixed(1)}` : `🔴 ${value.toFixed(1)}`}
      </div>
    </div>
  );
}

export default function SideEffectReport({ report }) {
  if (!report) return null;

  const { gap_result, target_gap, fix_applied, side_effects_positive, side_effects_negative,
    net_delta_movement, field_deltas, archi_voice, is_overcorrected, compensating_tag } = report;

  const gapColor = GAP_STATE_COLORS[gap_result] || 'text-[#00ff00]/50 border-[#00ff00]/20';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="border border-purple-500/30 rounded bg-black/60 font-mono"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-purple-500/20 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-purple-400" />
          <span className="text-xs font-bold text-purple-400 uppercase tracking-wider">Side Effect Report</span>
        </div>
        <div className={`px-2 py-0.5 rounded border text-xs font-bold ${gapColor}`}>
          {GAP_STATE_ICONS[gap_result]} {gap_result}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* ARCHI voice */}
        {archi_voice && (
          <div className="bg-purple-500/5 border border-purple-500/20 rounded p-3 text-xs text-purple-300/80 leading-relaxed">
            {archi_voice}
          </div>
        )}

        {/* Overcorrection warning */}
        {is_overcorrected && compensating_tag && (
          <div className="flex items-start gap-2 bg-orange-500/10 border border-orange-500/30 rounded p-3">
            <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <div className="text-orange-400 font-bold mb-1">OVERCORRECTION DETECTED</div>
              <div className="text-orange-300/70">Recommended compensating tag for next attempt:</div>
              <div className="text-orange-300 font-mono mt-1 bg-black/40 px-2 py-1 rounded">{compensating_tag}</div>
            </div>
          </div>
        )}

        {/* Target gap */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="bg-black/40 border border-[#00ff00]/10 rounded p-2">
            <div className="text-[#00ff00]/40 text-[10px] mb-1">TARGET GAP</div>
            <div className="text-[#00ff00]/80">{target_gap?.replace(/_/g, ' ') || '—'}</div>
          </div>
          <div className="bg-black/40 border border-[#00ff00]/10 rounded p-2">
            <div className="text-[#00ff00]/40 text-[10px] mb-1">NET DELTA</div>
            <div className={`font-bold ${net_delta_movement >= 50 ? 'text-green-400' : net_delta_movement >= 25 ? 'text-yellow-400' : 'text-red-400'}`}>
              {net_delta_movement ?? '—'}/100 toward intent
            </div>
          </div>
        </div>

        {/* Field deltas */}
        {field_deltas && (
          <div>
            <div className="text-[10px] text-[#00ff00]/40 uppercase tracking-wider mb-2">Field Comparison</div>
            <div className="space-y-0">
              {DELTA_FIELDS.map(f => (
                <DeltaRow key={f.key} label={f.label} value={field_deltas[f.key]} />
              ))}
            </div>
          </div>
        )}

        {/* Side effects */}
        {(side_effects_positive?.length > 0 || side_effects_negative?.length > 0) && (
          <div className="grid grid-cols-2 gap-3">
            {side_effects_positive?.length > 0 && (
              <div>
                <div className="text-[10px] text-green-400/60 uppercase tracking-wider mb-1">+ Positive</div>
                <div className="space-y-1">
                  {side_effects_positive.map((e, i) => (
                    <div key={i} className="text-[10px] text-green-400/70 bg-green-500/5 border border-green-500/20 rounded px-2 py-1">
                      {e}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {side_effects_negative?.length > 0 && (
              <div>
                <div className="text-[10px] text-red-400/60 uppercase tracking-wider mb-1">− Negative</div>
                <div className="space-y-1">
                  {side_effects_negative.map((e, i) => (
                    <div key={i} className="text-[10px] text-red-400/70 bg-red-500/5 border border-red-500/20 rounded px-2 py-1">
                      {e}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}