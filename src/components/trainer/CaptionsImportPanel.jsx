import React, { useMemo, useRef, useState } from 'react';
import { Upload, Lock, AlertTriangle, Check, FileText } from 'lucide-react';
import { parseSRT, anchorsFromSrtCues } from '@/lib/captionsExport';
import { persistAnchors } from '@/lib/anchorPersistence';

// SRT IMPORT — the reverse of CaptionsExportPanel. Paste or upload an .srt,
// the cues are matched to the delivery-prediction lyric lines BY TEXT (so a
// prior export with "estimated excluded" — fewer cues than lines — still
// re-locks the right lines instead of ordinal-guessing and shifting every
// anchor). Matched cues become delivery_anchors through the same
// persistAnchors path as a graph-tap, so the audit trail + monotonicity stay
// intact. Existing anchors on matched lines are overwritten by the import;
// anchors on lines the SRT didn't cover are preserved.
export default function CaptionsImportPanel({ prediction, intentMeta, predictedByLine, onAnchorsChanged }) {
  const [srtText, setSrtText] = useState('');
  const [stage, setStage] = useState('idle'); // idle | preview | saving | done
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const fileRef = useRef(null);

  const preview = useMemo(() => {
    if (!srtText.trim()) return null;
    const cues = parseSRT(srtText);
    if (cues.length === 0) return { cues: [], matched: [], unmatched: [] };
    const { matched, unmatched } = anchorsFromSrtCues(cues, prediction);
    return { cues, matched, unmatched };
  }, [srtText, prediction]);

  const canImport = stage === 'preview' && preview && preview.matched.length > 0 && intentMeta;

  const handleFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const txt = await f.text();
    setSrtText(txt);
    setStage('preview');
    setError('');
    setResult(null);
  };

  const handlePaste = (e) => {
    setSrtText(e.target.value);
    setStage('preview');
    setError('');
    setResult(null);
  };

  const handleLock = async () => {
    if (!canImport) return;
    setStage('saving');
    setError('');
    try {
      const prev = Array.isArray(intentMeta.delivery_anchors) ? intentMeta.delivery_anchors : [];
      const byLine = new Map(prev.map((a) => [a.line_index, a]));
      for (const m of preview.matched) {
        byLine.set(m.line_index, {
          line_index: m.line_index,
          line_id: m.line_id,
          anchored_start_sec: m.anchored_start_sec,
          set_by: 'artist',
          set_at: new Date().toISOString(),
          method: 'srt_import',
        });
      }
      const next = [...byLine.values()].sort((a, b) => a.line_index - b.line_index);
      const res = await persistAnchors({
        intentMeta,
        prevAnchors: prev,
        prevHistory: intentMeta.anchor_history,
        nextAnchors: next,
        predictedByLine,
      });
      onAnchorsChanged?.(res);
      setResult({ locked: preview.matched.length, unmatched: preview.unmatched.length });
      setStage('done');
    } catch (e) {
      setError(e.message || 'Import failed');
      setStage('preview');
    }
  };

  const reset = () => {
    setSrtText('');
    setStage('idle');
    setError('');
    setResult(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="mx-4 mt-2 px-3 py-3 rounded bg-[#0b0e14] border border-cyan-500/20">
      <div className="flex items-center gap-2 mb-2">
        <Upload className="w-4 h-4 text-cyan-400/80" />
        <h3 className="font-mono text-[11px] font-bold text-cyan-300">IMPORT SRT → LOCK ANCHORS</h3>
      </div>

      <div className="flex items-center gap-2 flex-wrap mb-2">
        <label className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/20 cursor-pointer text-[11px] font-mono font-bold">
          <FileText className="w-3.5 h-3.5" /> LOAD .SRT
          <input ref={fileRef} type="file" accept=".srt,text/plain" onChange={handleFile} className="hidden" />
        </label>
        {srtText && (
          <button onClick={reset} className="px-2 py-1.5 rounded border border-white/15 text-white/50 hover:text-white text-[10px] font-mono">
            CLEAR
          </button>
        )}
        <span className="font-mono text-[10px] text-white/40">
          cues matched by lyric text — locks anchors through the same path as a graph tap
        </span>
      </div>

      <textarea
        value={srtText}
        onChange={handlePaste}
        placeholder="Or paste SRT here…"
        className="w-full h-20 bg-black/40 border border-white/10 rounded p-2 font-mono text-[10px] text-white/70 resize-y leading-relaxed"
      />

      {stage === 'preview' && preview && (
        <div className="mt-2 space-y-1.5">
          <p className="font-mono text-[10px] text-white/70">
            <span className="text-[#d4ff00] font-bold">{preview.matched.length}</span> cue{preview.matched.length === 1 ? '' : 's'} match lyrics ·{' '}
            <span className="text-amber-300/90">{preview.unmatched.length}</span> unmatched ·{' '}
            <span className="text-white/40">{preview.cues.length} total</span>
          </p>
          {preview.unmatched.length > 0 && (
            <div className="flex items-start gap-2 px-2 py-1.5 rounded bg-amber-500/10 border border-amber-500/25">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <div className="font-mono text-[10px] text-amber-300/90 leading-relaxed">
                {preview.unmatched.length} cue{preview.unmatched.length === 1 ? '' : 's'} didn't match any lyric line — their text differs from the declared lyrics. Update the intent lyrics to match, or these won't lock.
                <ul className="mt-1 space-y-0.5">
                  {preview.unmatched.slice(0, 3).map((u, i) => (
                    <li key={i} className="truncate text-amber-200/70">"{u.cue.text.slice(0, 60)}{u.cue.text.length > 60 ? '…' : ''}"</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {stage === 'done' && result && (
        <div className="mt-2 flex items-start gap-2 px-2 py-1.5 rounded bg-emerald-500/10 border border-emerald-500/25">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
          <p className="font-mono text-[10px] text-emerald-300/90 leading-relaxed">
            Locked {result.locked} anchor{result.locked === 1 ? '' : 's'} from SRT{result.unmatched > 0 ? ` · ${result.unmatched} unmatched skipped` : ''}. Anchors persisted to the intent.
          </p>
        </div>
      )}

      {error && (
        <div className="mt-2 px-2 py-1.5 rounded bg-red-500/10 border border-red-500/25 text-red-400 font-mono text-[10px]">
          {error}
        </div>
      )}

      <div className="flex items-center gap-2 mt-2">
        <button
          onClick={handleLock}
          disabled={!canImport || stage === 'saving'}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-mono font-bold"
        >
          <Lock className="w-3.5 h-3.5" /> {stage === 'saving' ? 'LOCKING…' : 'LOCK ANCHORS'}
        </button>
        {!intentMeta && (
          <span className="font-mono text-[10px] text-amber-300/80">load an intent first</span>
        )}
      </div>
    </div>
  );
}