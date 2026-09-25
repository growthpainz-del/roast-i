import React, { useRef, useState } from 'react';
import { ShieldCheck, Upload, Loader2, Music2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { runMasterGate } from '@/lib/masterGateEngine';
import { evaluateMasterGate, overallStatus } from '@/lib/masterGateRules';

// MASTER GATE — streaming-readiness pass on the finished master. A sibling of
// the roast's creative verdict: it never touches intent, delta, phonetics or
// catalyst logic. The artist drops the export they intend to upload; the
// browser measures it (BS.1770 loudness, true peak, clipping, silence) and
// rules PASS / WARN / FAIL. Only true peak and clipping can FAIL; every WARN
// is rulable intentional (artist ears sovereign).

const STATUS_META = {
  PASS: { label: 'PASS', color: 'text-[#00ff00]', bg: 'bg-[#00ff00]/10', border: 'border-[#00ff00]/40' },
  WARN: { label: 'WARN', color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/40' },
  FAIL: { label: 'FAIL', color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/40' },
  PENDING: { label: 'PENDING', color: 'text-white/50', bg: 'bg-white/5', border: 'border-white/15' },
};
const CHIP_META = {
  PASS: 'text-[#00ff00] bg-[#00ff00]/10 border-[#00ff00]/40',
  WARN: 'text-amber-400 bg-amber-500/10 border-amber-500/40',
  FAIL: 'text-red-400 bg-red-500/10 border-red-500/40',
};

const fmtSecs = (s) => {
  if (typeof s !== 'number' || !isFinite(s)) return '—';
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r.toFixed(1).padStart(4, '0')}`;
};

export default function MasterGatePanel({ analysisId, analysisData, declaredIntent, onSeek, onUpdate }) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ pct: 0, stage: '' });
  const [error, setError] = useState('');
  const [savingNote, setSavingNote] = useState('');
  const fileInputRef = useRef(null);
  // Latest-known master_gate — the truth toggleIntentional computes against.
  // Rulings fired in quick succession must stack (the props only update after
  // each save round-trips, so computing from props alone drops the earlier
  // ruling whenever a second toggle lands before the first save resolves).
  const mgRef = useRef(null);

  const mg = analysisData?.master_gate;
  const status = mg?.status || 'PENDING';
  const meta = STATUS_META[status] || STATUS_META.PENDING;
  const history = Array.isArray(analysisData?.master_gate_history) ? analysisData.master_gate_history : [];

  const persist = async (nextMg, historyNext) => {
    mgRef.current = nextMg;
    // build_stamp — stamp the master-gate engine version onto the record so
    // future engine versions can be told apart, without double-appending.
    const prevStamp = typeof analysisData?.build_stamp === 'string' ? analysisData.build_stamp : '';
    const stamp = (prevStamp ? prevStamp.replace(/\+mg-v[\w.-]+$/, '') : '') + '+mg-v1';
    if (analysisId) {
      await base44.entities.Analysis.update(analysisId, {
        master_gate: nextMg,
        ...(historyNext ? { master_gate_history: historyNext } : {}),
        build_stamp: stamp,
      });
      // Re-read the saved record: the panel's truth is what the database kept,
      // never the optimistic object — after a ruling the UI can never drift
      // from the stored status (PASS shown while the record still says WARN).
      const saved = await base44.entities.Analysis.get(analysisId).catch(() => null);
      const savedMg = saved?.master_gate || nextMg;
      mgRef.current = savedMg;
      onUpdate?.(savedMg, saved?.master_gate_history || historyNext);
      return;
    } else {
      setSavingNote('Roast not saved yet — Master Gate result shown here only.');
    }
    onUpdate?.(nextMg, historyNext);
  };

  const onFileChange = async (e) => {
    const f = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!f) return;
    setError('');
    setSavingNote('');
    setRunning(true);
    setProgress({ pct: 0.02, stage: 'Reading file…' });
    try {
      const measured = await runMasterGate({
        file: f,
        onProgress: (pct, stage) => setProgress({ pct, stage }),
      });
      const { checks, status: verdict } = evaluateMasterGate(measured, measured.source_file, {
        endingType: declaredIntent?.ending_type || analysisData?.declared_intent?.ending_type,
      });
      const nextMg = {
        schema_version: 'mg-v1',
        status: verdict,
        measured_at: new Date().toISOString(),
        source_file: measured.source_file,
        loudness: measured.loudness,
        peaks: measured.peaks,
        silence: measured.silence,
        checks,
        engine: 'browser-bs1770-v1',
      };
      // Re-run on a new export overwrites master_gate; the previous result
      // moves to master_gate_history (same approach as pass_history).
      const prevMg = mg && mg.measured_at && mg.schema_version ? mg : null;
      const historyNext = prevMg ? [...history, prevMg] : history;
      await persist(nextMg, historyNext);
    } catch (err) {
      setError(err?.message || 'Master Gate failed — try again.');
    } finally {
      setRunning(false);
    }
  };

  const toggleIntentional = async (checkId) => {
    // Compute against the ref, not the (possibly lagging) props — see mgRef.
    const current = mgRef.current && (!mg || mgRef.current.measured_at === mg.measured_at) ? mgRef.current : mg;
    if (!current || !Array.isArray(current.checks)) return;
    const checks = current.checks.map((c) =>
      c.id === checkId ? { ...c, artist_ruled_intentional: !c.artist_ruled_intentional } : c
    );
    const nextMg = { ...current, checks, status: overallStatus(checks) };
    try {
      await persist(nextMg);
    } catch (err) {
      setError(err?.message || 'Could not save the ruling.');
    }
  };

  const sf = mg?.source_file;

  return (
    <section className="border border-cyan-400/30 rounded-lg bg-black/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="flex items-center gap-2 text-cyan-400 font-mono text-sm font-bold">
          <ShieldCheck className="w-4 h-4" /> MASTER GATE
        </h2>
        <div className="flex items-center gap-2">
          {history.length > 0 && (
            <span className="text-white/30 font-mono text-[10px]" title="Previous master-gate runs kept on the record">
              {history.length} prior run{history.length === 1 ? '' : 's'}
            </span>
          )}
          <span
            className={`px-2 py-1 rounded border font-mono text-[10px] font-bold tracking-wider ${meta.bg} ${meta.border} ${meta.color}`}
            title={
              status === 'PENDING'
                ? 'No mastered file checked yet — separate from the creative verdict'
                : `Upload-readiness: ${status}`
            }
          >
            MASTER {meta.label}
          </span>
        </div>
      </div>
      <p className="text-white/40 font-mono text-[10px] mb-3 leading-relaxed">
        Streaming-readiness of the <span className="text-white/60">finished master</span> — the export you intend to
        upload, after mixdown (not the raw render). Measured in your browser; loudness, true peak, clipping and
        silence. Only peaks and clipping can fail — everything else you can rule intentional.
      </p>

      {/* Drop zone */}
      <button
        type="button"
        onClick={() => !running && fileInputRef.current?.click()}
        disabled={running}
        className={`w-full flex items-center gap-2 border rounded-lg px-3 py-2.5 font-mono text-sm transition-all mb-3 ${
          running
            ? 'border-cyan-400/30 text-cyan-400/60 bg-cyan-400/5 cursor-wait'
            : 'border-dashed border-cyan-400/40 text-cyan-300/70 hover:border-cyan-400 hover:text-cyan-300'
        }`}
      >
        {running ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : sf ? <Music2 className="w-4 h-4 shrink-0" /> : <Upload className="w-4 h-4 shrink-0" />}
        <span className="truncate">{running ? `${progress.stage || 'Measuring…'}` : sf ? 'DROP A NEW EXPORT TO RE-RUN' : 'MASTERED FILE — DROP MP3 / WAV / FLAC / M4A'}</span>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.flac,.m4a,.aac,.ogg"
        className="hidden"
        onChange={onFileChange}
      />

      {running && (
        <div className="mb-3">
          <div className="h-1.5 bg-white/5 rounded overflow-hidden">
            <div
              className="h-full bg-cyan-400 transition-all"
              style={{ width: `${Math.min(100, Math.round((progress.pct ?? 0) * 100))}%` }}
            />
          </div>
          <p className="text-cyan-400/60 font-mono text-[10px] mt-1">
            {Math.round((progress.pct ?? 0) * 100)}% — the file never leaves your machine
          </p>
        </div>
      )}

      {error && (
        <p className="text-red-400 font-mono text-xs border border-red-400/30 rounded-lg px-3 py-2 mb-3 bg-red-400/5">
          {error}
        </p>
      )}
      {savingNote && (
        <p className="text-amber-400/80 font-mono text-[10px] mb-3">{savingNote}</p>
      )}

      {/* Results */}
      {sf && (
        <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] text-white/40">
          <span className="text-cyan-400/80 truncate max-w-[220px]" title={sf.name}>{sf.name}</span>
          <span>{(sf.format || '?').toUpperCase()}</span>
          <span>{sf.sample_rate ? `${(sf.sample_rate / 1000).toFixed(1)} kHz` : '?'}</span>
          <span>{sf.bit_depth ? `${sf.bit_depth}-bit` : 'lossy'}</span>
          <span>{sf.channels === 1 ? 'mono' : `${sf.channels}ch`}</span>
          <span>{fmtSecs(sf.duration_sec)}</span>
        </div>
      )}

      {Array.isArray(mg?.checks) && mg.checks.length > 0 && (
        <div className="space-y-1.5">
          {mg.checks.map((c) => {
            const chip = CHIP_META[c.result] || CHIP_META.WARN;
            const ruled = c.result === 'WARN' && c.artist_ruled_intentional;
            const eff = c.result === 'PASS' || ruled;
            return (
              <div
                key={c.id}
                className={`px-3 py-2 bg-black/40 border rounded ${ruled ? 'border-white/10 opacity-60' : 'border-white/10'}`}
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] text-white/70 w-[130px] shrink-0">{c.label}</span>
                  <span className={`font-mono text-xs ${eff ? 'text-white/50' : 'text-white'}`}>{c.value}</span>
                  <span className="font-mono text-[9px] text-white/25 hidden sm:inline truncate flex-1">{c.target}</span>
                  <span className={`shrink-0 px-1.5 py-0.5 border rounded font-mono text-[9px] font-bold ${chip} ${ruled ? 'line-through' : ''}`}>
                    {c.result}
                  </span>
                </div>
                {c.message && (
                  <p className={`font-mono text-[10px] mt-1 ${eff ? 'text-white/30' : 'text-white/50'}`}>{c.message}</p>
                )}
                {c.fix && !eff && (
                  <p className="font-mono text-[10px] mt-1 text-cyan-300/70">→ {c.fix}</p>
                )}
                {Array.isArray(c.timestamps) && c.timestamps.length > 0 && !eff && (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {c.timestamps.map((sec, i) => (
                      <button
                        key={i}
                        onClick={() => onSeek && onSeek(sec)}
                        className="px-1.5 py-0.5 border border-cyan-400/30 rounded font-mono text-[9px] text-cyan-300 hover:bg-cyan-400/10"
                        title="Jump the player to this point"
                      >
                        {fmtSecs(sec)}
                      </button>
                    ))}
                  </div>
                )}
                {c.result === 'WARN' && (
                  <button
                    onClick={() => toggleIntentional(c.id)}
                    className={`mt-1.5 font-mono text-[9px] px-2 py-1 rounded border transition-all ${
                      ruled
                        ? 'border-[#00ff00]/40 text-[#00ff00] bg-[#00ff00]/10'
                        : 'border-white/15 text-white/40 hover:text-white/80'
                    }`}
                  >
                    {ruled ? '✓ INTENTIONAL — UNDO' : 'MARK INTENTIONAL'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!mg && !running && (
        <p className="text-white/30 font-mono text-[10px]">
          Master PENDING — run the gate once your mixdown export is ready. The creative verdict above stays
          untouched: a track can be locked creatively and still master pending.
        </p>
      )}
    </section>
  );
}