import React, { useState, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Loader2, AlertTriangle, Database, ChevronDown, ChevronRight, Search, Wand2 } from 'lucide-react';
import { Link } from 'react-router-dom';

const PLACEHOLDER = '(staccato lock)';

export default function PhoneticAudit() {
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState([]);
  const [tracks, setTracks] = useState([]);
  const [expanded, setExpanded] = useState(new Set());
  const [search, setSearch] = useState('');
  const [error, setError] = useState(null);

  const runAudit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const all = await base44.entities.MasterPhoneticLibrary.filter(
        { input_word: PLACEHOLDER },
        '-created_date',
        500
      );
      setEntries(all);

      // Group by source_name (track)
      const trackMap = new Map();
      all.forEach(e => {
        const track = e.source_name || '(no source)';
        if (!trackMap.has(track)) {
          trackMap.set(track, {
            track_name: track,
            count: 0,
            overrides: [],
            persona_alignment: e.persona_alignment || '',
            rev_history: e.rev_history || '',
          });
        }
        const t = trackMap.get(track);
        t.count++;
        t.overrides.push({
          phonetic_override: e.phonetic_override,
          id: e.id,
          sonic_effect: e.sonic_effect || '',
          use_case: e.use_case || '',
        });
      });

      const sorted = [...trackMap.values()].sort((a, b) => b.count - a.count);
      setTracks(sorted);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }, []);

  const toggle = (track) => {
    const next = new Set(expanded);
    if (next.has(track)) next.delete(track);
    else next.add(track);
    setExpanded(next);
  };

  const filteredTracks = tracks.filter(t =>
    t.track_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#00ff00] font-mono p-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-2 mb-6">
          <Database className="w-6 h-6 text-[#00ff00]" />
          <h1 className="text-xl font-bold">PHONETIC LIBRARY AUDIT — Placeholder Scan</h1>
        </div>

        <Card className="bg-black border-[#00ff00]/20 p-4 mb-4">
          <p className="text-sm text-[#00ff00]/60 mb-3">
            Scans the Master Phonetic Library for entries written with the
            <span className="text-yellow-500/70"> "(staccato lock)"</span> placeholder — the bug that wrote
            <span className="text-[#00ff00]"> input_word</span> as a fallback instead of the real seed word.
            Report groups affected entries by track so you can prioritize recovery.
          </p>
          <div className="flex items-center gap-3">
            <Button onClick={runAudit} disabled={loading}
              className="bg-[#00ff00] text-black hover:bg-[#00ff00]/80">
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Search className="w-4 h-4 mr-2" />}
              {loading ? 'Scanning...' : 'Run Audit'}
            </Button>
            {entries.length > 0 && (
              <Link to="/PhoneticRecovery">
                <Button variant="outline" size="sm"
                  className="bg-transparent border-[#00ff00]/30 text-[#00ff00] hover:bg-[#00ff00]/10">
                  <Wand2 className="w-4 h-4 mr-2" /> Go to Recovery
                </Button>
              </Link>
            )}
          </div>
        </Card>

        {error && (
          <Card className="bg-red-950/30 border-red-800 p-3 mb-4 text-red-400 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" /> {error}
          </Card>
        )}

        {/* Summary */}
        {tracks.length > 0 && (
          <div className="grid grid-cols-3 gap-3 mb-4">
            <Card className="bg-black border-[#00ff00]/20 p-3 text-center">
              <p className="text-2xl font-bold text-[#00ff00]">{tracks.length}</p>
              <p className="text-[10px] text-[#00ff00]/50 uppercase tracking-wider">Affected Tracks</p>
            </Card>
            <Card className="bg-black border-[#00ff00]/20 p-3 text-center">
              <p className="text-2xl font-bold text-yellow-500/70">{entries.length}</p>
              <p className="text-[10px] text-[#00ff00]/50 uppercase tracking-wider">Placeholder Entries</p>
            </Card>
            <Card className="bg-black border-[#00ff00]/20 p-3 text-center">
              <p className="text-2xl font-bold text-[#00ff00]">
                {tracks.length > 0 ? Math.round(entries.length / tracks.length) : 0}
              </p>
              <p className="text-[10px] text-[#00ff00]/50 uppercase tracking-wider">Avg per Track</p>
            </Card>
          </div>
        )}

        {/* Search */}
        {tracks.length > 0 && (
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#00ff00]/40" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Filter tracks..."
              className="w-full bg-black border border-[#00ff00]/20 rounded px-9 py-2 text-sm text-[#00ff00] placeholder-[#00ff00]/30 focus:border-[#00ff00]/50 focus:outline-none"
            />
          </div>
        )}

        {/* Report */}
        {filteredTracks.length > 0 && (
          <div className="space-y-2">
            {filteredTracks.map(track => {
              const isOpen = expanded.has(track.track_name);
              return (
                <Card key={track.track_name}
                  className="bg-black border-[#00ff00]/20 p-3 transition-all">
                  <button
                    onClick={() => toggle(track.track_name)}
                    className="w-full flex items-center gap-3 text-left"
                  >
                    {isOpen
                      ? <ChevronDown className="w-4 h-4 text-[#00ff00]/40 flex-shrink-0" />
                      : <ChevronRight className="w-4 h-4 text-[#00ff00]/40 flex-shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[#00ff00] truncate">{track.track_name}</p>
                      <p className="text-[10px] text-[#00ff00]/40">
                        {track.rev_history && <span>{track.rev_history} · </span>}
                        {track.overrides[0]?.sonic_effect || 'staccato lock'}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-yellow-500/70 bg-yellow-500/10 px-2 py-1 rounded border border-yellow-500/20 flex-shrink-0">
                      {track.count} missing
                    </span>
                  </button>

                  {isOpen && (
                    <div className="mt-3 pt-3 border-t border-[#00ff00]/10 space-y-1">
                      {track.overrides.map(o => (
                        <div key={o.id} className="flex items-center gap-2 text-xs py-1 px-2 bg-[#00ff00]/5 rounded">
                          <span className="text-yellow-500/50 flex-shrink-0">⚠</span>
                          <span className="text-[#00ff00] font-bold flex-1 truncate">{o.phonetic_override}</span>
                          {o.use_case && (
                            <span className="text-[9px] text-[#00ff00]/40 bg-[#00ff00]/5 px-1.5 py-0.5 rounded flex-shrink-0">
                              {o.use_case}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        {!loading && tracks.length === 0 && entries.length === 0 && (
          <Card className="bg-black border-[#00ff00]/20 p-8 text-center">
            <p className="text-sm text-[#00ff00]/40">No audit run yet. Click "Run Audit" to scan the library.</p>
          </Card>
        )}
      </div>
    </div>
  );
}