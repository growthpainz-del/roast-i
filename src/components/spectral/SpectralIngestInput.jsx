import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, FileJson, AlertCircle, Loader2, ChevronDown, ChevronRight, CloudDownload, HardDrive } from 'lucide-react';
import { base44 } from '@/api/base44Client';

const SAMPLE = `{
  "source": "specno",
  "track_id": "Taste",
  "suno_link": "https://suno.com/song/abc123",
  "elements": [
    {
      "element": "Deep Sub-Bass",
      "declared_range": [20, 80],
      "measured_peak_hz": 45,
      "measured_energy": 0.72,
      "within_lock": true,
      "sample_timestamp": 12.4,
      "note": "Solid sub presence"
    },
    {
      "element": "Female Vocal Intimacy",
      "declared_range": [2000, 5000],
      "measured_peak_hz": 3200,
      "measured_energy": 0.18,
      "within_lock": true,
      "sample_timestamp": 45.2,
      "note": "Vocal buried under synth"
    }
  ]
}`;

export default function SpectralIngestInput({ onIngest, isLoading }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [saveToDrive, setSaveToDrive] = useState(true);
  const [driveFiles, setDriveFiles] = useState(null);
  const [driveLoading, setDriveLoading] = useState(false);

  const fetchDriveList = async () => {
    setDriveLoading(true);
    try {
      const res = await base44.functions.invoke('driveRoasterSync', { mode: 'list', kind: 'spectral' });
      setDriveFiles(res.data?.files || []);
    } catch (e) {
      setError(e.message || 'Failed to list Drive files');
    } finally {
      setDriveLoading(false);
    }
  };

  const pullFromDrive = async (fileId, fileName) => {
    setDriveLoading(true);
    try {
      const res = await base44.functions.invoke('driveRoasterSync', { mode: 'get_file', file_id: fileId });
      const parsed = res.data?.data;
      if (!parsed) { setError('Drive returned empty data'); return; }
      const err = validate(parsed);
      if (err) { setError(err); return; }
      onIngest(parsed);
      setOpen(false);
    } catch (e) {
      setError(e.message || 'Failed to pull from Drive');
    } finally {
      setDriveLoading(false);
    }
  };

  const validate = (parsed) => {
    if (!parsed || typeof parsed !== 'object') return 'Invalid JSON: expected an object';
    if (!parsed.track_id) return 'Missing required field: track_id';
    if (!Array.isArray(parsed.elements) || parsed.elements.length === 0) return 'Missing or empty: elements array';
    for (const el of parsed.elements) {
      if (!el.element) return `Element missing "element" field: ${JSON.stringify(el).slice(0, 80)}`;
      if (!el.declared_range) return `Element "${el.element}" missing "declared_range" field`;
      if (typeof el.measured_peak_hz !== 'number') return `Element "${el.element}" missing or invalid "measured_peak_hz" (must be number)`;
      // measured_energy may be null/absent — SpecNo can't always measure an
      // element's energy on a given pass (e.g. cello absent from that render).
      // Reject wrong-typed values, but let unmeasured (null) pass through —
      // every downstream consumer guards with a typeof-number check.
      if (el.measured_energy != null && typeof el.measured_energy !== 'number') return `Element "${el.element}" invalid "measured_energy" (must be number or null — null = not measured)`;
      if (typeof el.within_lock !== 'boolean') return `Element "${el.element}" missing or invalid "within_lock" (must be boolean)`;
    }
    return null;
  };

  const handleParse = () => {
    setError('');
    try {
      const parsed = JSON.parse(text);
      const err = validate(parsed);
      if (err) { setError(err); return; }
      onIngest({ ...parsed, save_to_drive: saveToDrive });
    } catch (e) {
      setError(`JSON parse error: ${e.message}`);
    }
  };

  const handleFile = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      setText(e.target.result);
      setError('');
    };
    reader.readAsText(file);
  };

  return (
    <div className="border border-[#00ff88]/30 bg-black/40 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-4 py-3 text-left"
      >
        {open ? <ChevronDown className="w-4 h-4 text-[#00ff88]" /> : <ChevronRight className="w-4 h-4 text-[#00ff88]" />}
        <FileJson className="w-4 h-4 text-[#00ff88]" />
        <span className="font-mono text-xs font-bold text-[#00ff88] tracking-widest">SPECTRAL ANALYSIS INGEST</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              <p className="font-mono text-[10px] text-white/40 leading-relaxed">
                Paste JSON from the Spectrogram Trainer or upload a .json file. The file is matched to an existing
                track by <span className="text-[#00ff88]">track_id</span> (entity ID or track name) and attached as
                a <span className="text-[#00ff88]">spectral_analysis</span> field. Measured energy and within_lock
                values override LLM frequency guesses.
              </p>

              {/* Pull from Drive */}
              <div className="border border-[#00ff88]/20 bg-black/30 rounded p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <HardDrive className="w-3.5 h-3.5 text-[#00ff88]/60" />
                    <span className="font-mono text-[10px] text-white/50">PULL FROM DRIVE</span>
                  </div>
                  <button
                    onClick={fetchDriveList}
                    disabled={driveLoading}
                    className="flex items-center gap-1 px-2 py-1 border border-[#00ff88]/30 rounded font-mono text-[9px] text-[#00ff88] hover:bg-[#00ff88]/10 transition-all disabled:opacity-40"
                  >
                    {driveLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <CloudDownload className="w-3 h-3" />}
                    {driveLoading ? 'LOADING...' : 'LIST SCANS'}
                  </button>
                </div>
                {driveFiles && driveFiles.length === 0 && (
                  <p className="font-mono text-[10px] text-white/30">No spectral scans found in Drive.</p>
                )}
                {driveFiles && driveFiles.length > 0 && (
                  <div className="max-h-40 overflow-y-auto space-y-1">
                    {driveFiles.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => pullFromDrive(f.id, f.name)}
                        disabled={driveLoading}
                        className="w-full flex items-center gap-2 px-2 py-1.5 bg-black/40 border border-[#00ff88]/15 rounded hover:border-[#00ff88]/50 hover:bg-[#00ff88]/5 transition-all text-left disabled:opacity-40"
                      >
                        <FileJson className="w-3 h-3 text-[#00ff88]/50 shrink-0" />
                        <span className="font-mono text-[10px] text-white/70 truncate">{f.name}</span>
                        {f.modifiedTime && (
                          <span className="font-mono text-[9px] text-white/30 ml-auto shrink-0">
                            {new Date(f.modifiedTime).toLocaleDateString()}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Drag-and-drop zone */}
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const file = e.dataTransfer.files[0];
                  if (file) handleFile(file);
                }}
                className={`border-2 border-dashed rounded p-4 text-center transition-all cursor-pointer ${
                  dragOver ? 'border-[#00ff88] bg-[#00ff88]/10' : 'border-[#00ff88]/20 hover:border-[#00ff88]/40'
                }`}
                onClick={() => document.getElementById('spectral-file-input').click()}
              >
                <Upload className="w-5 h-5 text-[#00ff88]/50 mx-auto mb-1" />
                <p className="font-mono text-[10px] text-white/40">Drop .json file here or click to browse</p>
                <input
                  id="spectral-file-input"
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files[0]; if (f) handleFile(f); }}
                />
              </div>

              {/* JSON textarea */}
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={SAMPLE}
                className="w-full h-48 bg-black border border-[#00ff88]/20 rounded px-3 py-2 font-mono text-[10px] text-white/70 focus:outline-none focus:border-[#00ff88]/50 resize-y"
              />

              {/* Error */}
              {error && (
                <div className="flex items-start gap-2 px-3 py-2 bg-red-500/10 border border-red-500/30 rounded">
                  <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                  <p className="font-mono text-[10px] text-red-400/80">{error}</p>
                </div>
              )}

              {/* Save to Drive toggle */}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveToDrive}
                  onChange={(e) => setSaveToDrive(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#00ff88]"
                />
                <span className="font-mono text-[10px] text-white/50">Also save to Drive (spectral_{`<track>`}.json)</span>
              </label>

              {/* Actions */}
              <div className="flex gap-2">
                <button
                  onClick={handleParse}
                  disabled={!text.trim() || isLoading}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 font-mono text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-40"
                  style={{ background: 'rgba(0,255,136,0.2)', border: '1px solid rgba(0,255,136,0.5)', color: '#00ff88' }}
                >
                  {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileJson className="w-3.5 h-3.5" />}
                  {isLoading ? 'INGESTING...' : 'INGEST SPECTRAL DATA'}
                </button>
                <button
                  onClick={() => { setText(''); setError(''); }}
                  className="px-3 py-2.5 font-mono text-[10px] uppercase tracking-widest border border-white/10 text-white/40 hover:text-white/60 rounded transition-all"
                >
                  CLEAR
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}