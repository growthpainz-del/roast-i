import React, { useState, useMemo } from 'react';
import { Clock, Upload, X, Check } from 'lucide-react';
import { parseLrcSrt } from '@/lib/timingAudit';

// Timed-lyrics authoring for the DeclareWizard lyrics step. Accepts a pasted
// .lrc or .srt block (line text + start/end timestamps), parses it into the
// [{line_index, text, start_sec, end_sec}] shape stored on DeclaredIntent.timed_lyrics,
// and matches each entry to a lyric line. Distinct from the plain `lyrics` string
// (phonetic spelling stays there) — this carries the per-line timing only.
export default function TimedLyricsInput({ value, lyrics, onChange }) {
  const [raw, setRaw] = useState('');
  const [error, setError] = useState(null);
  const arr = Array.isArray(value) ? value : [];

  const parsedPreview = useMemo(() => {
    if (!raw.trim()) return null;
    try {
      return parseLrcSrt(raw, lyrics);
    } catch (e) {
      return null;
    }
  }, [raw, lyrics]);

  const apply = () => {
    if (!raw.trim()) { setError('Paste an .lrc or .srt block first.'); return; }
    const parsed = parseLrcSrt(raw, lyrics);
    if (parsed.length === 0) { setError('No timed lines found — check the format.'); return; }
    onChange(parsed);
    setRaw('');
    setError(null);
  };

  const clear = () => { onChange([]); setRaw(''); setError(null); };

  return (
    <div className="mt-4 p-3 bg-black/40 border border-[#00ff00]/20 rounded">
      <div className="flex items-center gap-2 mb-2">
        <Clock className="w-3.5 h-3.5 text-[#00ff00]/60" />
        <span className="font-mono text-xs text-[#00ff00]/70">TIMED LYRICS (optional · .lrc / .srt)</span>
      </div>
      <p className="font-mono text-[10px] text-[#00ff00]/40 mb-2 leading-relaxed">
        Paste a synced-lyrics block (line text + start/end timestamps). When present this is the field's value verbatim; when absent the roast auto-fills timing from the delivery prediction. Phonetic spelling stays in the lyrics field above — this carries timing only.
      </p>

      {arr.length > 0 ? (
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] text-[#00ff00]"><Check className="w-3 h-3 inline mr-1" />{arr.length} timed lines locked</span>
            <button onClick={clear} className="font-mono text-[10px] text-red-400/70 hover:text-red-400 flex items-center gap-1"><X className="w-3 h-3" />clear</button>
          </div>
          <div className="max-h-32 overflow-y-auto pr-1 space-y-0.5" style={{ scrollbarWidth: 'thin' }}>
            {arr.slice(0, 50).map((t, i) => (
              <div key={i} className="font-mono text-[10px] text-white/60 flex gap-2">
                <span className="text-[#00ff00]/50 flex-shrink-0">L{t.line_index} · {t.start_sec?.toFixed(2)}–{t.end_sec != null ? t.end_sec.toFixed(2) : '?'}s</span>
                <span className="truncate">{t.text}</span>
              </div>
            ))}
            {arr.length > 50 && <div className="font-mono text-[9px] text-[#00ff00]/30">+{arr.length - 50} more…</div>}
          </div>
        </div>
      ) : (
        <>
          <textarea
            value={raw}
            onChange={e => { setRaw(e.target.value); setError(null); }}
            rows={5}
            placeholder={`[00:12.50] first lyric line\n[00:16.00] second lyric line\n\n— or SRT —\n1\n00:00:12,500 --> 00:00:16,000\nfirst lyric line`}
            autoCorrect="off" autoCapitalize="off" spellCheck={false}
            className="w-full px-3 py-2 bg-black/60 border border-[#00ff00]/30 rounded font-mono text-xs text-white focus:border-[#00ff00] outline-none"
          />
          {parsedPreview && parsedPreview.length > 0 && (
            <div className="mt-1 font-mono text-[10px] text-[#00ff00]/50">
              preview: {parsedPreview.length} lines · first → {parsedPreview[0].text.slice(0, 30)}
            </div>
          )}
          {error && <div className="mt-1 font-mono text-[10px] text-red-400/80">{error}</div>}
          <button onClick={apply}
            className="mt-2 flex items-center gap-1 px-3 py-1.5 rounded font-mono text-xs border border-[#00ff00]/40 text-[#00ff00] hover:bg-[#00ff00]/10 transition-all">
            <Upload className="w-3 h-3" /> PARSE + LOCK TIMED LYRICS
          </button>
        </>
      )}
    </div>
  );
}