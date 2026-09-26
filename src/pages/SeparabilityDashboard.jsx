import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { aggregateSeparability } from '@/lib/separabilityDashboard';
import PairTimelineChart from '@/components/separability/PairTimelineChart';
import TopClashingPairs from '@/components/separability/TopClashingPairs';
import ZoneFrequencyChart from '@/components/separability/ZoneFrequencyChart';

function StatCard({ label, value, sub }) {
  return (
    <div className="border border-[#00ff00]/20 rounded p-3 bg-black/40">
      <div className="font-mono text-[10px] text-[#00ff00]/50 uppercase tracking-wide">{label}</div>
      <div className="font-mono text-xl text-[#00ff00] mt-1 truncate">{value}</div>
      {sub && <div className="font-mono text-[10px] text-[#00ff00]/40 mt-0.5 truncate">{sub}</div>}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="border border-[#00ff00]/20 rounded p-4 bg-black/30">
      <h2 className="font-mono text-xs text-[#00ff00]/70 uppercase tracking-wide mb-3">{title}</h2>
      {children}
    </section>
  );
}

export default function SeparabilityDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await base44.entities.Analysis.filter(
          { has_spectral_data: true },
          '-created_date',
          50
        );
        if (!cancelled) setStats(aggregateSeparability(list || []));
      } catch (e) {
        if (!cancelled) setError(String(e?.message || e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="font-mono text-[#00ff00]/60 animate-pulse">Loading separability data…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="border border-red-500/40 rounded p-4 bg-black/40 font-mono text-sm text-red-400">
          Failed to load roasts: {error}
        </div>
      </div>
    );
  }

  const hasPairs = stats && stats.totalOccurrences > 0;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
      <header>
        <h1 className="font-mono text-lg text-[#00ff00] uppercase tracking-wide">
          Separability Dashboard
        </h1>
        <p className="font-mono text-[11px] text-[#00ff00]/50 mt-1 leading-relaxed">
          Inseparable element pairs (energy curves correlated r ≥ 0.90 — they rise and fall as one
          blob) across your 50 most recent measured roasts. The pairs and frequency bands that keep
          recurring are your real spectral overlap patterns.
        </p>
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatCard label="Roasts scanned" value={stats.scannedCount} />
        <StatCard label="With inseparable pairs" value={stats.withPairsCount} />
        <StatCard label="Pair occurrences" value={stats.totalOccurrences} />
        <StatCard
          label="Most-clashing pair"
          value={stats.topPair ? stats.topPair.elements.join(' × ') : '—'}
          sub={stats.topPair ? `${stats.topPair.occurrences} roasts` : 'no pairs found'}
        />
      </div>

      {!hasPairs ? (
        <Section title="No inseparable pairs detected">
          <p className="font-mono text-xs text-[#00ff00]/50 leading-relaxed">
            {stats.scannedCount === 0
              ? 'No measured roasts found yet. Roasts get their spectral scan attached when Spec-Sight or the studio auto-sample runs.'
              : 'None of your recent roasts contain element pairs correlated at r ≥ 0.90, and older records did not keep per-element time series to compute pairs from.'}
          </p>
        </Section>
      ) : (
        <>
          <Section title="Clash frequency by zone">
            <ZoneFrequencyChart zoneCounts={stats.zoneCounts} />
          </Section>
          <Section title="Most-clashing element pairs">
            <TopClashingPairs pairStats={stats.pairStats} />
          </Section>
          <Section title="Inseparable pairs per roast (oldest → newest)">
            <PairTimelineChart timeline={stats.timeline} />
          </Section>
        </>
      )}
    </div>
  );
}