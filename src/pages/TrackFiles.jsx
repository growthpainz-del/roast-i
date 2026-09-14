import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Download } from 'lucide-react';
import TrackFilesRow from '@/components/files/TrackFilesRow';

// SONG FILES — a separate file menu with exactly ONE entry per song.
// For every unique track name it surfaces the latest version of each artifact
// type: the newest roast (Analysis), the newest record carrying spectral data,
// and the latest locked intent (is_current wins, else newest). Older versions
// stay in their archives — this menu never lists duplicates.
export default function TrackFiles() {
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        let user = null;
        try { user = await base44.auth.me(); } catch (_) {}
        const mine = (q) => (user?.id ? { ...q, created_by_id: user.id } : q);
        const [roasts, intents] = await Promise.all([
          base44.entities.Analysis.filter(mine({}), '-created_date', 500),
          base44.entities.DeclaredIntent.filter(mine({ is_draft: false }), '-created_date', 500),
        ]);
        const norm = (n) => (n || '').trim().toLowerCase();
        const map = new Map();
        const entry = (name) => {
          const k = norm(name);
          if (!map.has(k)) map.set(k, { track_name: name, roast: null, spectral: null, intent: null });
          return map.get(k);
        };
        // Both lists are sorted newest-first, so the first record seen per song
        // IS the latest version of that artifact.
        for (const r of roasts || []) {
          if (!r.track_name) continue;
          const e = entry(r.track_name);
          if (!e.roast) e.roast = r;
          if (!e.spectral && r.spectral_analysis) e.spectral = r;
        }
        for (const i of intents || []) {
          if (!i.track_name) continue;
          const e = entry(i.track_name);
          if (!e.intent || (i.is_current && !e.intent.is_current)) e.intent = i;
        }
        setSongs([...map.values()]);
      } catch (_) {}
      setLoading(false);
    };
    load();
  }, []);

  // One-click batch export — packs every song's LATEST roast, spectral, and
  // intent into a single JSON download (same deduped set the menu shows).
  const exportAll = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      count: songs.length,
      songs: songs.map(({ track_name, roast, spectral, intent }) => ({
        track_name,
        roast: roast || null,
        spectral: spectral?.spectral_analysis || null,
        intent: intent || null,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `song_files_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-[#00ff00] font-mono font-bold text-sm tracking-wider">SONG FILES</h1>
          <p className="text-white/40 font-mono text-[10px] mt-1 leading-relaxed">
            One entry per song — the latest roast, spectral scan, and intent for each. Older versions stay in their archives.
          </p>
        </div>

        <button
          onClick={exportAll}
          disabled={loading || songs.length === 0}
          className="w-full mb-4 flex items-center justify-center gap-2 py-3 bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] font-mono text-xs rounded-lg hover:bg-[#00ff00]/20 transition-all disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5" /> EXPORT ALL — ONE PER SONG ({songs.length})
        </button>

        {loading && (
          <div className="text-[#00ff00]/40 font-mono text-xs text-center py-8">Loading…</div>
        )}
        {!loading && songs.length === 0 && (
          <div className="text-center py-8">
            <p className="text-[#00ff00]/40 font-mono text-xs">No roasts or intents yet.</p>
          </div>
        )}
        {!loading && songs.length > 0 && (
          <div className="space-y-2">
            {songs.map((s) => (
              <TrackFilesRow key={s.track_name} song={s} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}