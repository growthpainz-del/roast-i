import React, { useState, useMemo, useEffect } from 'react';
import { Copy, Check, Lock } from 'lucide-react';
import LyricEditor from '@/components/roast/LyricEditor';
import TimingAuditPanel from '@/components/roast/TimingAuditPanel';
import { base44 } from '@/api/base44Client';

/**
 * Part 5 — COPY FOR SUNO transformation.
 * Transforms stored lyrics into clean Suno-ready text:
 * 1. Read _lyrics or lyrics
 * 2. Convert literal \n to real newlines
 * 3. Collapse 3+ blank lines to 1
 * 4. Strip JSON wrapper leaks
 * 5. Trim leading/trailing whitespace
 * Preserves: bracket tags, parentheticals, ALL phonetic spellings byte-for-byte.
 */
function cleanForSuno(raw) {
  if (!raw) return '';
  let text = raw;
  // Strip JSON wrapper leaks: leading "_lyrics": key or leading/trailing quotes
  text = text.replace(/^\s*"?_?lyrics"?\s*:\s*"?/, '');
  text = text.replace(/"?\s*$/, '');
  // Convert literal \n escape sequences to real newlines
  text = text.replace(/\\n/g, '\n');
  // Collapse 3+ consecutive blank lines to 1 blank line
  text = text.replace(/\n{3,}/g, '\n\n');
  // Trim whole result
  text = text.trim();
  return text;
}

function CopyForSunoBox({ lyrics }) {
  const [copied, setCopied] = useState(false);
  const cleaned = useMemo(() => cleanForSuno(lyrics), [lyrics]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cleaned);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (_) {}
  };

  if (!cleaned) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[10px] text-[#00ff00]/50 uppercase">COPY FOR SUNO — clean extraction</span>
        <button onClick={copy} className="flex items-center gap-1.5 px-3 py-1.5 bg-[#00ff00]/20 border border-[#00ff00]/50 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/30 transition-all">
          {copied ? <><Check className="w-3 h-3" /> COPIED</> : <><Copy className="w-3 h-3" /> COPY FOR SUNO</>}
        </button>
      </div>
      <pre className="w-full px-4 py-3 bg-black/60 border border-[#00ff00]/20 rounded font-mono text-xs text-white/80 whitespace-pre-wrap break-words max-h-64 overflow-y-auto">{cleaned}</pre>
    </div>
  );
}

export default function LyricsTab({ roastData, suggestions, onLyricsSaved }) {
  const [vaulting, setVaulting] = useState(false);
  const [vaulted, setVaulted] = useState(false);
  const [fetchedLyrics, setFetchedLyrics] = useState('');
  const inlineLyrics = roastData?.lyrics || roastData?._lyrics || roastData?.declared_intent?._lyrics || roastData?.declared_intent?.lyrics || '';
  const trackName = roastData?.track_name || roastData?.declared_intent?.track_name;
  const lyrics = inlineLyrics || fetchedLyrics;

  // Fallback: if lyrics are absent from the analysis snapshot, try the DeclaredIntent entity
  useEffect(() => {
    if (inlineLyrics || !trackName) return;
    let cancelled = false;
    (async () => {
      try {
        const intents = await base44.entities.DeclaredIntent.filter({ track_name: trackName }, '-updated_date', 5);
        const withLyrics = intents.find(i => i.lyrics);
        if (withLyrics && !cancelled) setFetchedLyrics(withLyrics.lyrics);
      } catch (_) {}
    })();
    return () => { cancelled = true; };
  }, [trackName, inlineLyrics]);
  const bpm = roastData?.metrics?.declared_bpm || roastData?.declared_intent?.bpm || roastData?.metrics?.detected_bpm || 0;
  const feel = roastData?.declared_intent?.feel;
  const hasArrangementFlags = roastData?.commentary?.some(c =>
    c.message?.toLowerCase().includes('arrangement') || c.message?.toLowerCase().includes('structure')
  );

  const handleVaultLyrics = async () => {
    if (!lyrics || vaulting) return;
    setVaulting(true);
    try {
      const currentId = sessionStorage.getItem('currentAnalysisId');
      if (currentId) {
        await base44.entities.Analysis.update(currentId, { lyrics });
      }
      setVaulted(true);
    } catch (_) {}
    setVaulting(false);
  };

  return (
    <div className="space-y-4">
      {/* Copy for Suno — top of tab, most used action */}
      <CopyForSunoBox lyrics={lyrics} />

      {/* Empty state — no lyrics vaulted on this analysis or its intent */}
      {!lyrics && (
        <div className="px-4 py-3 bg-yellow-500/5 border border-yellow-500/20 rounded font-mono text-xs text-yellow-400/70">
          No lyrics vaulted for this track. Enter lyrics in the Declare Intent wizard or paste them into the editor below to enable syllable/timing analysis.
        </div>
      )}

      {/* Lyrics editor */}
      <LyricEditor
        commentary={roastData?.commentary || []}
        lyrics={lyrics}
        suggestions={suggestions}
        onLyricsSaved={onLyricsSaved}
      />

      {/* Timing audit */}
      <TimingAuditPanel
        lyrics={lyrics}
        bpm={bpm}
        feel={feel}
        onLyricsChange={onLyricsSaved}
      />

      {/* Footer actions */}
      <div className="flex gap-2 flex-wrap">
        {hasArrangementFlags && (
          <button className="px-3 py-2 bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 font-mono text-xs rounded hover:bg-yellow-500/20 transition-all">
            APPLY FIXES
          </button>
        )}
        <button onClick={handleVaultLyrics} disabled={vaulting || vaulted || !lyrics}
          className="flex items-center gap-1.5 px-3 py-2 bg-[#00ff00]/10 border border-[#00ff00]/30 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/20 transition-all disabled:opacity-40">
          <Lock className="w-3 h-3" />
          {vaulted ? 'LYRICS VAULTED ✓' : vaulting ? 'VAULTING…' : 'VAULT LYRICS'}
        </button>
      </div>
    </div>
  );
}