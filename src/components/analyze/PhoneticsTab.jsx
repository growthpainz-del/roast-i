import React, { useMemo } from 'react';
import { buildPhoneticsReport } from '@/utils/phoneticsEngine';

const PACING_COLORS = {
  normal: 'text-white/60',
  tight: 'text-yellow-400',
  hyphen: 'text-orange-400',
  drawn_out: 'text-red-400',
};

const PACING_LABELS = {
  normal: 'normal',
  tight: 'tight',
  hyphen: 'hyphen',
  drawn_out: 'drawn out',
};

function FrictionBar({ score }) {
  const pct = Math.round((score / 10) * 100);
  const color = score >= 7 ? 'bg-red-500' : score >= 4 ? 'bg-yellow-500' : 'bg-[#00ff00]';
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-16 h-1.5 bg-white/10 rounded overflow-hidden">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[10px] font-mono text-white/40">{score}</span>
    </div>
  );
}

function PocketBar({ score }) {
  const pct = Math.round((score / 10) * 100);
  const color = score >= 8 ? 'bg-cyan-400' : score >= 5 ? 'bg-[#00ff00]/60' : 'bg-white/20';
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-16 h-1.5 bg-white/10 rounded overflow-hidden">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[10px] font-mono text-white/40">{score}</span>
    </div>
  );
}

export default function PhoneticsTab({ lyrics, bpm }) {
  const report = useMemo(() => {
    if (!lyrics || !lyrics.trim()) return null;
    return buildPhoneticsReport(lyrics, bpm || 90);
  }, [lyrics, bpm]);

  if (!lyrics || !lyrics.trim()) {
    return <div className="px-4 py-6 text-[#00ff00]/40 font-mono text-sm text-center">No lyrics available for phonetic analysis.</div>;
  }
  if (!report) return null;

  const { lines, summary } = report;

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <SummaryCard label="Friction Flags" value={summary.totalFrictionFlags} accent="red" />
        <SummaryCard label="Pocket Locks" value={summary.totalPocketLocks} accent="cyan" />
        <SummaryCard label="Stressed Lines" value={summary.stressedLines} accent="yellow" />
        <SummaryCard label="Lines Analyzed" value={summary.totalLines} accent="green" />
      </div>

      {/* Pacing distribution */}
      <div className="px-3 py-2 bg-black/40 border border-[#00ff00]/20 rounded">
        <div className="font-mono text-[10px] text-[#00ff00]/50 mb-1 uppercase">Pacing Distribution</div>
        <div className="flex flex-wrap gap-3 font-mono text-xs">
          {Object.entries(summary.pacingDistribution).map(([k, v]) => (
            <span key={k} className={PACING_COLORS[k]}>{PACING_LABELS[k]}: {v}</span>
          ))}
        </div>
      </div>

      {/* Per-line table */}
      <div className="space-y-1">
        {/* Header */}
        <div className="hidden sm:grid grid-cols-12 gap-1 px-3 py-1 font-mono text-[10px] text-[#00ff00]/30 uppercase">
          <span className="col-span-4">Line</span>
          <span className="col-span-1">Syl</span>
          <span className="col-span-2">Pacing</span>
          <span className="col-span-2">Stress</span>
          <span className="col-span-1">Friction</span>
          <span className="col-span-1">Pocket</span>
          <span className="col-span-1">Flags</span>
        </div>
        {lines.map((line, i) => (
          <div key={i} className={`px-3 py-2 bg-black/40 border rounded font-mono text-xs ${line.flags.length > 0 ? 'border-yellow-500/30' : 'border-[#00ff00]/10'}`}>
            {/* Mobile: stacked */}
            <div className="sm:hidden space-y-1">
              <div className="text-white/80 break-words">{line.text}</div>
              <div className="flex flex-wrap gap-2 text-[10px]">
                <span className="text-[#00ff00]/50">Syl: <span className="text-white">{line.syllableCount}</span></span>
                <span className={PACING_COLORS[line.pacing]}>{PACING_LABELS[line.pacing]}</span>
                <span className="text-yellow-400/70">{line.stress !== 'none' ? line.stress : ''}</span>
              </div>
              {line.flags.length > 0 && (
                <div className="flex flex-wrap gap-1">{line.flags.map((f, j) => <span key={j} className="px-1.5 py-0.5 bg-yellow-500/10 text-yellow-400 rounded text-[9px]">{f}</span>)}</div>
              )}
            </div>
            {/* Desktop: grid */}
            <div className="hidden sm:grid grid-cols-12 gap-1 items-center">
              <span className="col-span-4 text-white/80 truncate" title={line.text}>{line.text}</span>
              <span className="col-span-1 text-[#00ff00]">{line.syllableCount}</span>
              <span className={`col-span-2 ${PACING_COLORS[line.pacing]}`}>{PACING_LABELS[line.pacing]}</span>
              <span className="col-span-2 text-yellow-400/70 text-[10px]">{line.stress !== 'none' ? line.stress : '—'}</span>
              <span className="col-span-1"><FrictionBar score={line.frictionScore} /></span>
              <span className="col-span-1"><PocketBar score={line.pocketScore} /></span>
              <span className="col-span-1">
                {line.flags.length > 0 && <span className="text-yellow-400 text-[10px]">⚑ {line.flags.length}</span>}
              </span>
            </div>
          </div>
        ))}
      </div>

      <p className="text-[#00ff00]/20 font-mono text-[10px] text-center">Detection only — lyrics never altered</p>
    </div>
  );
}

function SummaryCard({ label, value, accent }) {
  const colors = {
    red: 'text-red-400',
    cyan: 'text-cyan-400',
    yellow: 'text-yellow-400',
    green: 'text-[#00ff00]',
  };
  return (
    <div className="px-3 py-3 bg-black/40 border border-[#00ff00]/20 rounded">
      <div className="font-mono text-[10px] text-[#00ff00]/40 uppercase">{label}</div>
      <div className={`font-mono text-2xl font-bold ${colors[accent] || 'text-white'}`}>{value}</div>
    </div>
  );
}