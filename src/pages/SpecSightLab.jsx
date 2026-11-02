import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import UploadZone from '@/components/upload/UploadZone';
import ScanResults from '@/components/specsight/ScanResults';
import { runSpecSightScan } from '@/lib/specSightScan';
import { ZONES } from '@/lib/spectralAnalysis';
import { FlaskConical, Link2, Play, Loader2, Layers } from 'lucide-react';

export default function SpecSightLab() {
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioName, setAudioName] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [intents, setIntents] = useState([]);
  const [lockMap, setLockMap] = useState(null); // null = default 7 zones
  const [lockLabel, setLockLabel] = useState('7 STANDARD ZONES');
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [runs, setRuns] = useState([]);

  // Recent locked intents with lock maps — the natural element set to scan against
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await base44.entities.DeclaredIntent.filter({ is_draft: false }, '-created_date', 30);
        if (cancelled) return;
        setIntents((list || []).filter((d) => Array.isArray(d.lock_map) && d.lock_map.length > 0).slice(0, 8));
      } catch (e) {
        console.error('Intent list load failed:', e?.message || e);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // A Lab scan used to die with the tab. Load the most recent saved run back
  // into the page so leaving and returning shows the same numbers.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { items } = await base44.entities.SpecSightRun.filter({}, { sort: '-created_date', limit: 6 });
        if (cancelled || !items?.length) return;
        setRuns(items);
        const last = items[0];
        if (last.scan) {
          setResult(last.scan);
          if (last.lock_label) setLockLabel(last.lock_label);
          if (last.audio_name) setAudioName(last.audio_name);
          if (last.audio_url) setAudioUrl(last.audio_url);
        }
      } catch (e) {
        console.warn('Saved scan runs could not load:', e?.message || e);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const reopenRun = (run) => {
    if (!run?.scan) return;
    setResult(run.scan);
    setError(null);
    if (run.lock_label) setLockLabel(run.lock_label);
    setAudioName(run.audio_name || null);
    setAudioUrl(run.audio_url || null);
  };

  const downsample = (series, factor) => {
    if (!Array.isArray(series)) return [];
    const out = [];
    for (let i = 0; i < series.length; i += factor) {
      const slice = series.slice(i, i + factor);
      out.push(+(slice.reduce((a, b) => a + b, 0) / slice.length).toFixed(4));
    }
    return out;
  };

  // Persist a finished scan: per-frame element series dropped, zone curves
  // downsampled to 1s windows — the numbers the page shows, nothing heavier.
  const saveRun = async (scan) => {
    const thin = {
      engine: scan.engine,
      scan_info: scan.scan_info,
      elements: (scan.elements || []).map((e) => ({
        element: e.element,
        declared_range: e.declared_range,
        measured_peak_hz: e.measured_peak_hz,
        measured_energy: e.measured_energy,
        within_lock: e.within_lock,
        note: e.note,
      })),
      zones: (scan.zones || []).map((z) => ({ ...z, time_series: downsample(z.time_series, 4) })),
      collisions: scan.collisions || [],
      inseparable_pairs: scan.inseparable_pairs || [],
    };
    try {
      const created = await base44.entities.SpecSightRun.create({
        track_name: lockLabel !== '7 STANDARD ZONES' ? lockLabel : (audioName || 'untitled scan'),
        lock_label: lockLabel,
        audio_name: audioName || null,
        audio_url: audioUrl || null,
        scanned_at: scan.scan_info?.scanned_at || new Date().toISOString(),
        engine: scan.engine || null,
        scan: thin,
      });
      setRuns((prev) => [created, ...prev].slice(0, 6));
    } catch (e) {
      console.warn('Scan save failed (result stays in this tab only):', e?.message || e);
    }
  };

  const handleUpload = async (file) => {
    setUploading(true);
    setError(null);
    setResult(null);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      setAudioUrl(file_url);
      setAudioName(file.name);
    } catch (e) {
      setError(`Upload failed: ${e?.message || e}`);
    } finally {
      setUploading(false);
    }
  };

  const loadUrl = () => {
    const u = urlInput.trim();
    if (!u) return;
    setAudioUrl(u);
    setAudioName(u.split('/').pop() || 'remote audio');
    setResult(null);
    setError(null);
  };

  // Artist-sovereign relabeling: rename a scanned zone as the instrument it
  // actually is. Remaps elements AND collision entries so the exported
  // SpecNo ingest JSON carries the instrument names.
  const renameElement = (oldName, newName) => {
    setResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        elements: prev.elements.map((el) => (el.element === oldName ? { ...el, element: newName } : el)),
        collisions: prev.collisions.map((c) => ({ ...c, elements: c.elements.map((n) => (n === oldName ? newName : n)) })),
      };
    });
  };

  const runScan = async () => {
    if (!audioUrl || scanning) return;
    setScanning(true);
    setError(null);
    setResult(null);
    setProgress(null);
    try {
      const effectiveMap = lockMap ?? ZONES.map((z) => ({ element: z.key, hz_range: [z.min, z.max] }));
      const res = await runSpecSightScan({
        audioUrl,
        lockMap: effectiveMap,
        onProgress: (f, total) => setProgress(`${f}/${total} frames`),
      });
      setResult(res);
      saveRun(res);
    } catch (e) {
      setError(e?.message || String(e));
    } finally {
      setScanning(false);
      setProgress(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-4 space-y-4 pb-12">
      {/* Header */}
      <div className="flex items-center gap-3 pt-2">
        <FlaskConical className="w-7 h-7 text-[#00ff00]" />
        <div>
          <h1 className="font-mono font-bold text-xl text-[#00ff00]">SPEC-SIGHT LAB</h1>
          <p className="font-mono text-[11px] text-[#00ff00]/50">SpecNo, built in — full-rate scan · real peak separation</p>
        </div>
      </div>

      {/* Source */}
      <div className="bg-black border border-[#00ff00]/20 rounded-lg p-4 space-y-3">
        <h2 className="font-mono text-sm font-bold text-[#00ff00]">AUDIO SOURCE</h2>
        <UploadZone onUpload={handleUpload} isLoading={uploading} />
        <div className="flex gap-2">
          <div className="flex items-center gap-2 flex-1">
            <Link2 className="w-4 h-4 text-[#00ff00]/50 shrink-0" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="or paste an audio URL"
              className="flex-1 bg-[#0a0a0a] border border-[#00ff00]/30 rounded px-3 py-2 font-mono text-xs text-white placeholder:text-[#00ff00]/25 focus:border-[#00ff00] focus:outline-none"
            />
          </div>
          <button
            onClick={loadUrl}
            className="font-mono text-xs font-bold text-black bg-[#00ff00] rounded px-3 hover:bg-[#00ff00]/90 transition-colors"
          >
            USE URL
          </button>
        </div>
        {audioUrl && (
          <p className="font-mono text-[11px] text-[#00ff00]/60 truncate">LOADED: {audioName}</p>
        )}
      </div>

      {/* Lock map */}
      <div className="bg-black border border-[#00ff00]/20 rounded-lg p-4 space-y-3">
        <h2 className="font-mono text-sm font-bold text-[#00ff00] flex items-center gap-1.5">
          <Layers className="w-4 h-4" /> LOCK MAP — WHAT TO SEPARATE
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => { setLockMap(null); setLockLabel('7 STANDARD ZONES'); }}
            className={`font-mono text-[11px] px-2.5 py-1.5 rounded border transition-colors ${lockMap === null ? 'text-black bg-[#00ff00] border-[#00ff00] font-bold' : 'text-[#00ff00] border-[#00ff00]/40 hover:bg-[#00ff00]/10'}`}
          >
            7 STANDARD ZONES
          </button>
          {intents.map((d) => (
            <button
              key={d.id}
              onClick={() => { setLockMap(d.lock_map); setLockLabel(d.track_name); }}
              className={`font-mono text-[11px] px-2.5 py-1.5 rounded border transition-colors truncate max-w-[200px] ${lockMap === d.lockMap ? 'font-bold' : ''} ${lockLabel === d.track_name && lockMap !== null ? 'text-black bg-[#00ff00] border-[#00ff00] font-bold' : 'text-[#00ff00] border-[#00ff00]/40 hover:bg-[#00ff00]/10'}`}
            >
              {d.track_name}
            </button>
          ))}
        </div>
        <p className="font-mono text-[10px] text-[#00ff00]/40">USING: {lockLabel}</p>
      </div>

      {/* Run */}
      <button
        onClick={runScan}
        disabled={!audioUrl || scanning || uploading}
        className="w-full flex items-center justify-center gap-2 font-mono text-sm font-bold rounded px-4 py-3 transition-colors disabled:opacity-30 disabled:cursor-not-allowed text-black bg-[#00ff00] hover:bg-[#00ff00]/90"
      >
        {scanning ? <><Loader2 className="w-4 h-4 animate-spin" /> SCANNING{progress ? ` — ${progress}` : ''}</> : <><Play className="w-4 h-4" /> RUN SPEC-SIGHT SCAN</>}
      </button>

      {error && (
        <div className="border border-red-400/40 bg-red-400/5 rounded p-3">
          <p className="font-mono text-[11px] text-red-400 break-words">{error}</p>
        </div>
      )}

      {runs.length > 0 && (
        <div className="bg-black border border-[#00ff00]/20 rounded-lg p-4 space-y-2">
          <h2 className="font-mono text-sm font-bold text-[#00ff00]">SAVED RUNS</h2>
          <div className="flex flex-wrap gap-2">
            {runs.map((r) => (
              <button
                key={r.id}
                onClick={() => reopenRun(r)}
                className="font-mono text-[11px] px-2.5 py-1.5 rounded border border-[#00ff00]/40 text-[#00ff00] hover:bg-[#00ff00]/10 transition-colors truncate max-w-[220px]"
                title={r.scanned_at ? new Date(r.scanned_at).toLocaleString() : ''}
              >
                {r.track_name}
                <span className="text-[#00ff00]/40"> · {(r.lock_label || '').slice(0, 22)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {result && <ScanResults scan={result} trackName={lockMap !== null ? lockLabel : null} onRename={renameElement} />}
    </div>
  );
}