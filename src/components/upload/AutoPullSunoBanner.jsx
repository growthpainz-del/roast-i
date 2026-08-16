import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Link2 } from 'lucide-react';

/**
 * Searches DeclaredIntent + prior Analysis records for a Suno link
 * matching the locked track name. If found, shows a one-click auto-pull
 * banner that feeds the audio URL straight into the roast pipeline.
 */
export default function AutoPullSunoBanner({ trackName, declaredIntent, onPull }) {
  const [foundLink, setFoundLink] = useState(null);
  const [source, setSource] = useState('');
  const [searching, setSearching] = useState(true);

  useEffect(() => {
    if (!trackName) { setFoundLink(null); setSearching(false); return; }
    let cancelled = false;
    setSearching(true);
    setFoundLink(null);
    setSource('');
    (async () => {
      try {
        // 1. Active declared intent may already carry the link
        if (declaredIntent?.suno_link) {
          if (!cancelled) { setFoundLink(declaredIntent.suno_link); setSource('intent'); setSearching(false); }
          return;
        }
        // 2. Prior DeclaredIntent records for this track
        const intents = await base44.entities.DeclaredIntent.filter(
          { track_name: trackName }, '-updated_date', 5
        );
        const intentWithLink = intents?.find(i => i.suno_link);
        if (intentWithLink?.suno_link) {
          if (!cancelled) { setFoundLink(intentWithLink.suno_link); setSource('prior intent'); setSearching(false); }
          return;
        }
        // 2b. Same-arch_id lineage — a rename keeps the architecture identity
        // (arch_id) stable across versions while the track_name changes, so the
        // Suno link often lives on a PRIOR version under the old name. Query the
        // lineage and pull the most recent version that still carries a link.
        const archId = declaredIntent?.arch_id;
        if (archId) {
          const lineage = await base44.entities.DeclaredIntent.filter(
            { arch_id: archId }, '-updated_date', 20
          );
          const lineageWithLink = lineage?.find(i => i.suno_link);
          if (lineageWithLink?.suno_link) {
            if (!cancelled) { setFoundLink(lineageWithLink.suno_link); setSource('prior version (' + lineageWithLink.track_name + ')'); setSearching(false); }
            return;
          }
        }
        // 3. Fallback: prior Analysis records with track_url or spectral suno_link
        const analyses = await base44.entities.Analysis.filter(
          { track_name: trackName }, '-created_date', 5
        );
        const analysisWithLink = analyses?.find(
          a => a.track_url || a.spectral_analysis?.suno_link
        );
        const link = analysisWithLink?.track_url || analysisWithLink?.spectral_analysis?.suno_link;
        if (link) {
          if (!cancelled) { setFoundLink(link); setSource('prior render'); setSearching(false); }
          return;
        }
        if (!cancelled) { setSearching(false); }
      } catch (e) {
        console.error('[AutoPullSunoBanner] search failed:', e);
        if (!cancelled) { setSearching(false); }
      }
    })();
    return () => { cancelled = true; };
  }, [trackName, declaredIntent?.suno_link, declaredIntent?.arch_id]);

  if (searching || !foundLink) return null;

  const displayLink = foundLink.length > 60
    ? foundLink.substring(0, 57) + '...'
    : foundLink;

  return (
    <div className="flex items-center gap-3 px-4 py-3 bg-[#00ccff]/10 border border-[#00ccff]/40 rounded">
      <Link2 className="w-4 h-4 text-[#00ccff] flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="font-mono text-xs text-[#00ccff] font-bold">
          SUNO LINK FOUND — {source}
        </p>
        <p className="font-mono text-[10px] text-[#00ccff]/50 truncate">{displayLink}</p>
      </div>
      <button
        onClick={() => onPull({ audioUrl: foundLink, trackName })}
        className="px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider bg-[#00ccff]/20 border border-[#00ccff]/50 text-[#00ccff] rounded hover:bg-[#00ccff]/30 transition-all flex-shrink-0"
      >
        AUTO-PULL ▶
      </button>
    </div>
  );
}