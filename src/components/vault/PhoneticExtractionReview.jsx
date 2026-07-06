import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, CheckCircle2, AlertCircle, ArrowLeft, Mic, Search } from 'lucide-react';

export default function PhoneticExtractionReview() {
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedScan, setSelectedScan] = useState(null);
  const [extracting, setExtracting] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [approved, setApproved] = useState(new Set());
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => { loadScans(); }, []);

  const loadScans = async () => {
    setLoading(true);
    try {
      const all = await base44.entities.Analysis.list('-created_date', 500);
      const withPhonetic = all.filter(a =>
        (a.delta && a.delta.phonetic_protect === true) ||
        (a.metrics && a.metrics.phonetic_integrity != null) ||
        (a.declared_intent && a.declared_intent.phonetic_system === true)
      );
      setScans(withPhonetic);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  const handleExtract = async (analysisId) => {
    setExtracting(true);
    setCandidates([]);
    setApproved(new Set());
    setSyncResult(null);
    setError(null);
    try {
      const res = await base44.functions.invoke('extractPhoneticCandidates', { analysis_id: analysisId });
      setCandidates(res.data.candidates || []);
      setSelectedScan(res.data);
      const newOnes = new Set(
        (res.data.candidates || [])
          .map((c, idx) => !c.already_in_mpl ? idx : -1)
          .filter(idx => idx >= 0)
      );
      setApproved(newOnes);
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    }
    setExtracting(false);
  };

  const toggleApprove = (idx) => {
    const next = new Set(approved);
    if (next.has(idx)) next.delete(idx);
    else next.add(idx);
    setApproved(next);
  };

  const approveAllNew = () => {
    const next = new Set();
    candidates.forEach((c, idx) => { if (!c.already_in_mpl) next.add(idx); });
    setApproved(next);
  };

  const clearAll = () => setApproved(new Set());

  const handleSync = async () => {
    setSyncing(true);
    setSyncResult(null);
    try {
      const entries = candidates
        .filter((_, idx) => approved.has(idx))
        .map(c => ({
          input_word: c.input_word,
          phonetic_override: c.phonetic_override,
          source_type: 'soul_harvest',
          source_name: selectedScan.track_name,
          sonic_effect: c.sonic_effect,
          use_case: c.use_case,
          bpm_context: selectedScan.bpm,
          project_name: selectedScan.track_name,
        }));
      const res = await base44.functions.invoke('syncPhoneticEntry', { entries });
      setSyncResult(res.data);
      setCandidates(prev => prev.map((c, idx) =>
        approved.has(idx) ? { ...c, already_in_mpl: true } : c
      ));
      setApproved(new Set());
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    }
    setSyncing(false);
  };

  const filteredScans = scans.filter(s =>
    (s.track_name || '').toLowerCase().includes(search.toLowerCase())
  );

  // ─── Scan list view ──────────────────────────────────────────────
  if (!selectedScan && !extracting) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-[#00ff00] font-mono p-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-2 mb-6">
            <Mic className="w-6 h-6 text-[#00ff00]" />
            <h1 className="text-xl font-bold">PHONETIC EXTRACTION — REVIEW-FIRST</h1>
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-[#00ff00]" />
            </div>
          ) : error ? (
            <Card className="bg-red-950/30 border-red-800 p-4 text-red-400 text-sm">{error}</Card>
          ) : (
            <>
              <p className="text-[#00ff00]/60 text-sm mb-4">
                {scans.length} scans with phonetic data. Click a track to extract candidates for review.
                <br />
                <span className="text-[#00ff00]/40">Nothing writes to the Master Library until you approve it.</span>
              </p>

              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#00ff00]/40" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search tracks..."
                  className="w-full bg-black border border-[#00ff00]/20 rounded px-9 py-2 text-sm text-[#00ff00] placeholder-[#00ff00]/30 focus:border-[#00ff00]/50 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                {filteredScans.map(scan => (
                  <button
                    key={scan.id}
                    onClick={() => handleExtract(scan.id)}
                    className="w-full text-left bg-black border border-[#00ff00]/20 rounded-lg p-3 hover:border-[#00ff00]/50 transition-all group"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-[#00ff00] truncate group-hover:text-white transition-colors">
                          {scan.track_name}
                        </p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {scan.delta?.phonetic_protect && (
                            <span className="text-[9px] bg-[#00ff00]/10 text-[#00ff00]/70 px-1.5 py-0.5 rounded border border-[#00ff00]/20">PROTECT</span>
                          )}
                          {scan.declared_intent?.phonetic_system && (
                            <span className="text-[9px] bg-[#00ff00]/10 text-[#00ff00]/70 px-1.5 py-0.5 rounded border border-[#00ff00]/20">PHONETIC SYS</span>
                          )}
                          {scan.bpm && (
                            <span className="text-[9px] text-[#00ff00]/40">{scan.bpm} BPM</span>
                          )}
                          {scan.lyrics && (
                            <span className="text-[9px] text-[#00ff00]/40">HAS LYRICS</span>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] text-[#00ff00]/30 ml-2">
                        {new Date(scan.created_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  </button>
                ))}
                {filteredScans.length === 0 && (
                  <p className="text-center text-[#00ff00]/40 py-8 text-sm">No scans found</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // ─── Candidate review view ───────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#00ff00] font-mono p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <button
            onClick={() => { setSelectedScan(null); setCandidates([]); setSyncResult(null); }}
            className="flex items-center gap-1 text-[#00ff00]/60 hover:text-[#00ff00] text-sm"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
        </div>

        {extracting ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-[#00ff00] mb-3" />
            <p className="text-sm text-[#00ff00]/60">Extracting phonetic candidates from lyrics...</p>
          </div>
        ) : error ? (
          <Card className="bg-red-950/30 border-red-800 p-4 text-red-400 text-sm">{error}</Card>
        ) : (
          <>
            {/* Track summary */}
            <Card className="bg-black border-[#00ff00]/20 p-4 mb-4">
              <h2 className="text-lg font-bold text-[#00ff00] mb-2">{selectedScan.track_name}</h2>
              <div className="flex items-center gap-4 text-xs text-[#00ff00]/50 flex-wrap">
                <span>{selectedScan.bpm} BPM</span>
                {selectedScan.subgenre && <span>{selectedScan.subgenre}</span>}
                <span>{candidates.length} candidates found</span>
                <span className="text-[#00ff00]/70">{selectedScan.new_candidates} new</span>
                <span className="text-[#00ff00]/40">{selectedScan.already_exists} already in MPL</span>
              </div>
            </Card>

            {syncResult && (
              <Card className="bg-[#00ff00]/5 border-[#00ff00]/30 p-3 mb-4">
                <div className="flex items-center gap-2 text-sm">
                  <CheckCircle2 className="w-4 h-4 text-[#00ff00]" />
                  <span className="text-[#00ff00]">Synced {syncResult.synced} entries to Master Phonetic Library</span>
                  {syncResult.skipped > 0 && <span className="text-[#00ff00]/40">({syncResult.skipped} skipped as duplicates)</span>}
                </div>
              </Card>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              <Button size="sm" variant="outline" onClick={approveAllNew}
                className="bg-transparent border-[#00ff00]/30 text-[#00ff00] hover:bg-[#00ff00]/10 hover:text-[#00ff00]">
                Approve All New
              </Button>
              <Button size="sm" variant="outline" onClick={clearAll}
                className="bg-transparent border-[#00ff00]/20 text-[#00ff00]/50 hover:bg-[#00ff00]/10">
                Clear All
              </Button>
              <div className="flex-1" />
              <span className="text-xs text-[#00ff00]/50">{approved.size} approved</span>
              <Button size="sm" onClick={handleSync} disabled={approved.size === 0 || syncing}
                className="bg-[#00ff00] text-black hover:bg-[#00ff00]/80 disabled:opacity-30">
                {syncing ? <Loader2 className="w-4 h-4 animate-spin" /> : `Sync ${approved.size} to MPL`}
              </Button>
            </div>

            {/* Candidate list */}
            <div className="space-y-2">
              {candidates.map((c, idx) => (
                <Card key={idx}
                  className={`p-3 border transition-all ${
                    c.already_in_mpl
                      ? 'bg-[#00ff00]/5 border-[#00ff00]/10 opacity-50'
                      : approved.has(idx)
                        ? 'bg-[#00ff00]/10 border-[#00ff00]/40'
                        : 'bg-black border-[#00ff00]/20'
                  }`}>
                  <div className="flex items-start gap-3">
                    <Checkbox
                      checked={approved.has(idx)}
                      onCheckedChange={() => toggleApprove(idx)}
                      disabled={c.already_in_mpl}
                      className="mt-1 border-[#00ff00]/40 data-[state=checked]:bg-[#00ff00] data-[state=checked]:text-black"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-[#00ff00]">{c.phonetic_override}</span>
                        <span className="text-[#00ff00]/30 text-xs">←</span>
                        <span className="text-sm text-[#00ff00]/50">{c.input_word}</span>
                        <span className="text-[9px] bg-[#00ff00]/10 text-[#00ff00]/60 px-1.5 py-0.5 rounded border border-[#00ff00]/20">
                          {c.use_case}
                        </span>
                        {c.already_in_mpl && (
                          <span className="text-[9px] bg-yellow-500/10 text-yellow-500/70 px-1.5 py-0.5 rounded border border-yellow-500/20 flex items-center gap-1">
                            <AlertCircle className="w-2.5 h-2.5" /> IN MPL
                          </span>
                        )}
                      </div>
                      {c.sonic_effect && (
                        <p className="text-xs text-[#00ff00]/40 mt-1">{c.sonic_effect}</p>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
              {candidates.length === 0 && (
                <p className="text-center text-[#00ff00]/40 py-8 text-sm">No phonetic mutations found in these lyrics</p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}