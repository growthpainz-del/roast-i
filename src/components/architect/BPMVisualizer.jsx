import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Play, Square, Activity } from 'lucide-react';

const BEAT_COUNT = 16; // 16th notes per bar

function getPhoneticAnchors(phonetic, lyrics) {
  const anchors = [];
  const vowelSpells = phonetic?.vowel_spells || {};
  const staccatoLocks = phonetic?.staccato_locks || [];

  const lyricsLower = (lyrics || '').toLowerCase();

  Object.entries(vowelSpells).forEach(([word]) => {
    const idx = lyricsLower.indexOf(word.toLowerCase());
    if (idx !== -1) anchors.push({ word, type: 'vowel', idx });
  });

  staccatoLocks.forEach(lock => {
    const idx = lyricsLower.indexOf(lock.toLowerCase());
    if (idx !== -1) anchors.push({ word: lock, type: 'staccato', idx });
  });

  return anchors;
}

function buildBeatMap(lyrics, phonetic, bpm) {
  if (!lyrics?.trim() || !bpm) return Array(BEAT_COUNT).fill(null);

  const lines = lyrics.trim().split('\n').filter(l => l.trim());
  const anchors = getPhoneticAnchors(phonetic, lyrics);
  const vowelWords = new Set(Object.keys(phonetic?.vowel_spells || {}).map(w => w.toLowerCase()));
  const staccatoWords = new Set((phonetic?.staccato_locks || []).map(w => w.toLowerCase()));

  const beatMap = Array(BEAT_COUNT).fill(null).map((_, i) => ({
    slot: i,
    words: [],
    type: 'empty',
    intensity: 0,
  }));

  // Distribute lyric words across 16th-note grid
  const allWords = lines.join(' ').split(/\s+/).filter(w => w.trim());
  allWords.forEach((word, i) => {
    const slot = i % BEAT_COUNT;
    const clean = word.toLowerCase().replace(/[^a-z\-]/g, '');
    const isVowel = vowelWords.has(clean);
    const isStaccato = staccatoWords.has(clean);
    beatMap[slot].words.push(word);
    if (isStaccato) beatMap[slot].type = 'staccato';
    else if (isVowel) beatMap[slot].type = 'vowel';
    else if (beatMap[slot].type === 'empty') beatMap[slot].type = 'word';
    beatMap[slot].intensity = Math.min(1, beatMap[slot].intensity + 0.4);
  });

  return beatMap;
}

export default function BPMVisualizer({ bpm, lyrics, phonetic }) {
  const [playing, setPlaying] = useState(false);
  const [currentBeat, setCurrentBeat] = useState(-1);
  const [open, setOpen] = useState(false);
  const intervalRef = useRef(null);
  const beatRef = useRef(0);

  const bpmNum = parseInt(bpm) || 120;
  // 16th note interval = quarter note / 4
  const interval16th = Math.round((60000 / bpmNum) / 4);

  const beatMap = buildBeatMap(lyrics, phonetic, bpmNum);

  const start = useCallback(() => {
    beatRef.current = 0;
    setCurrentBeat(0);
    intervalRef.current = setInterval(() => {
      beatRef.current = (beatRef.current + 1) % BEAT_COUNT;
      setCurrentBeat(beatRef.current);
    }, interval16th);
    setPlaying(true);
  }, [interval16th]);

  const stop = useCallback(() => {
    clearInterval(intervalRef.current);
    setPlaying(false);
    setCurrentBeat(-1);
  }, []);

  useEffect(() => {
    return () => clearInterval(intervalRef.current);
  }, []);

  // Restart if BPM changes while playing
  useEffect(() => {
    if (playing) {
      clearInterval(intervalRef.current);
      intervalRef.current = setInterval(() => {
        beatRef.current = (beatRef.current + 1) % BEAT_COUNT;
        setCurrentBeat(beatRef.current);
      }, interval16th);
    }
  }, [interval16th]);

  const BEAT_COLORS = {
    empty:    { base: 'bg-white/5 border-white/10',         active: 'bg-white/30 border-white/50 shadow-white/30' },
    word:     { base: 'bg-[#00ff00]/10 border-[#00ff00]/20', active: 'bg-[#00ff00]/80 border-[#00ff00] shadow-[#00ff00]/60' },
    vowel:    { base: 'bg-purple-500/15 border-purple-500/30', active: 'bg-purple-400/90 border-purple-300 shadow-purple-400/70' },
    staccato: { base: 'bg-yellow-400/15 border-yellow-400/30', active: 'bg-yellow-300/90 border-yellow-200 shadow-yellow-300/70' },
  };

  const beatLabels = ['1', 'e', '+', 'a', '2', 'e', '+', 'a', '3', 'e', '+', 'a', '4', 'e', '+', 'a'];

  return (
    <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 border-b border-[#00ff00]/10"
      >
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#00ff00]/60" />
          <span className="font-mono text-[#00ff00] text-sm font-bold tracking-wider">BPM GRID VISUALIZER</span>
          <span className="font-mono text-[9px] text-[#00ff00]/30">— Real-time phonetic alignment</span>
        </div>
        <div className="flex items-center gap-2">
          {bpmNum && (
            <span className="font-mono text-[10px] text-[#00ff00]/50 border border-[#00ff00]/20 px-2 py-0.5 rounded">
              {bpmNum} BPM
            </span>
          )}
          <span className="font-mono text-[9px] text-[#00ff00]/40">{open ? '▲' : '▼'}</span>
        </div>
      </button>

      {open && (
        <div className="px-4 py-4 space-y-4">
          {/* Play/Stop */}
          <div className="flex items-center gap-3">
            <button
              onClick={playing ? stop : start}
              disabled={!bpmNum}
              className={`flex items-center gap-2 px-4 py-2 rounded border font-mono text-xs font-bold tracking-wider transition-all disabled:opacity-30 ${
                playing
                  ? 'border-red-500/60 text-red-400 bg-red-900/20 hover:bg-red-900/30'
                  : 'border-[#00ff00]/50 text-[#00ff00] bg-[#00ff00]/10 hover:bg-[#00ff00]/20'
              }`}
            >
              {playing ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {playing ? 'STOP' : 'PLAY GRID'}
            </button>
            <div className="flex items-center gap-3 font-mono text-[9px] text-white/30">
              <span>1/16th = {interval16th}ms</span>
              {playing && (
                <span className="text-[#00ff00]/60 animate-pulse">
                  ● BEAT {(currentBeat % 4) + 1}.{beatLabels[currentBeat]}
                </span>
              )}
            </div>
          </div>

          {/* 16-step grid */}
          <div className="space-y-1">
            <div className="grid grid-cols-16 gap-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(16, 1fr)', gap: '3px' }}>
              {beatMap.map((beat, i) => {
                if (!beat) return <div key={i} />;
                const isActive = playing && currentBeat === i;
                const colors = BEAT_COLORS[beat.type] || BEAT_COLORS.empty;
                const isBeat = i % 4 === 0;
                return (
                  <div key={i} className="flex flex-col items-center gap-0.5">
                    <div
                      className={`w-full rounded transition-all border ${
                        isActive ? colors.active : colors.base
                      } ${isBeat ? 'ring-1 ring-white/10' : ''}`}
                      style={{
                        height: `${Math.max(20, 20 + beat.intensity * 32)}px`,
                        boxShadow: isActive ? `0 0 8px var(--shadow)` : 'none',
                        transition: isActive ? 'all 0.04s ease' : 'all 0.12s ease',
                      }}
                      title={beat.words.join(', ') || `slot ${i}`}
                    />
                    <span className={`font-mono text-center ${isBeat ? 'text-white/40' : 'text-white/15'}`} style={{ fontSize: 7 }}>
                      {beatLabels[i]}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Word labels under grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(16, 1fr)', gap: '3px' }}>
              {beatMap.map((beat, i) => (
                <div key={i} className="overflow-hidden" style={{ maxWidth: '100%' }}>
                  {beat.words[0] && (
                    <span className={`block font-mono truncate ${
                      beat.type === 'staccato' ? 'text-yellow-400/70' :
                      beat.type === 'vowel'    ? 'text-purple-400/70' :
                      'text-white/25'
                    }`} style={{ fontSize: 7 }}>
                      {beat.words[0].replace(/[^a-zA-Z\-']/g, '').slice(0, 6)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Beat bar label */}
          <div className="flex items-center justify-between px-0.5">
            {[1,2,3,4].map(b => (
              <span key={b} className={`font-mono text-[8px] transition-all ${
                playing && Math.floor(currentBeat / 4) + 1 === b
                  ? 'text-[#00ff00] font-bold'
                  : 'text-white/20'
              }`}>BEAT {b}</span>
            ))}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-3 pt-1 border-t border-white/5">
            {[
              { color: 'bg-[#00ff00]/40', label: 'Lyric word' },
              { color: 'bg-purple-500/40', label: 'Vowel spell' },
              { color: 'bg-yellow-400/40', label: 'Staccato lock' },
              { color: 'bg-white/15', label: 'Empty slot' },
            ].map(({ color, label }) => (
              <div key={label} className="flex items-center gap-1.5">
                <div className={`w-2.5 h-2.5 rounded-sm ${color}`} />
                <span className="font-mono text-[9px] text-white/30">{label}</span>
              </div>
            ))}
          </div>

          {!lyrics?.trim() && (
            <p className="font-mono text-[9px] text-white/20 text-center py-1">
              Add lyrics to see phonetic alignment on the grid
            </p>
          )}
        </div>
      )}
    </div>
  );
}