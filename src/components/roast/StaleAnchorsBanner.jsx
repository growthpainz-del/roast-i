import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { AlertTriangle } from 'lucide-react';

// Surfaces the exact gap that caused today's confusion: Vocal DAWgI alignment
// (delivery_anchors on DeclaredIntent) can be saved successfully while the
// most recent Analysis for the same track still reflects the OLD timing —
// normalizeResult only rebuilds delivery_prediction / dawgi_srt / timing_audit
// when a roast actually runs, it doesn't watch the intent for changes.
// Without this banner, alignment work silently sits unconsumed and the artist
// has no way to tell "saved" from "actually reflected in the last roast."
export default function StaleAnchorsBanner({ declaredIntent }) {
  const [staleInfo, setStaleInfo] = useState(null); // { anchorCount, newestAnchorAt, lastRoastAt } | null

  useEffect(() => {
    setStaleInfo(null);
    const trackName = declaredIntent?.track_name;
    const anchors = Array.isArray(declaredIntent?.delivery_anchors) ? declaredIntent.delivery_anchors : [];
    if (!trackName || anchors.length === 0) return;

    const newestAnchorAt = anchors.reduce((max, a) => {
      const t = a?.set_at ? new Date(a.set_at).getTime() : 0;
      return t > max ? t : max;
    }, 0);
    if (!newestAnchorAt) return;

    let cancelled = false;
    (async () => {
      try {
        const recent = await base44.entities.Analysis.filter({ track_name: trackName }, '-created_date', 1);
        const last = recent?.[0];
        const lastRoastAt = last?.created_date ? new Date(last.created_date).getTime() : 0;
        if (cancelled) return;
        if (newestAnchorAt > lastRoastAt) {
          setStaleInfo({
            anchorCount: anchors.length,
            newestAnchorAt,
            lastRoastAt: lastRoastAt || null,
          });
        }
      } catch (_) {
        // Silent — this is an advisory banner, not a blocking check.
      }
    })();
    return () => { cancelled = true; };
  }, [declaredIntent?.track_name, declaredIntent?.delivery_anchors]);

  if (!staleInfo) return null;

  return (
    <div className="flex items-start gap-2 px-4 py-3 bg-amber-500/10 border border-amber-500/40 rounded font-mono text-xs text-amber-300">
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="font-bold">
          ANCHORS UPDATED SINCE LAST ROAST — {staleInfo.anchorCount} delivery anchor{staleInfo.anchorCount === 1 ? '' : 's'} on this intent
          {staleInfo.lastRoastAt ? ' postdate the most recent roast.' : ', but no roast has run yet.'}
        </p>
        <p className="text-amber-300/70 mt-1">
          delivery_prediction, dawgi_srt, and timing_audit only rebuild when the roast runs — your alignment work is saved
          but not yet reflected in any Analysis record. Re-roast to apply it.
        </p>
      </div>
    </div>
  );
}
