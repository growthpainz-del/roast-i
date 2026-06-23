import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, FileJson, X, Check } from 'lucide-react';
import { validateBatch } from '@/utils/batchToIntent';

export default function BulkBatchInput({ onParsed, isLoading }) {
  const [open, setOpen] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const handleParse = () => {
    setError('');
    if (!jsonText.trim()) {
      setError('Paste a JSON batch or upload a .json file.');
      return;
    }
    try {
      const parsed = JSON.parse(jsonText);
      // Accept { intent_batch: { tracks: [...] } }, { tracks: [...] }, or a single track { title, lyrics, ... }
      let batch = parsed.intent_batch || parsed;
      if (!Array.isArray(batch.tracks) && batch.title && batch.lyrics) {
        batch = { tracks: [batch] };
      }
      const result = validateBatch(batch);
      if (!result.valid) {
        setError(result.error);
        return;
      }
      onParsed(batch);
      setOpen(false);
    } catch (e) {
      setError('Invalid JSON: ' + e.message);
    }
  };

  const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      setJsonText(e.target.result);
      setError('');
    };
    reader.onerror = () => setError('Could not read file.');
    reader.readAsText(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        disabled={isLoading}
        className="w-full py-3 font-mono text-xs uppercase tracking-widest border transition-all disabled:opacity-40"
        style={{ background: 'rgba(204,255,0,0.05)', border: '1px solid rgba(204,255,0,0.25)', color: 'rgba(204,255,0,0.8)', borderRadius: 2 }}
      >
        ⬡ BULK ANALYSIS — PASTE TRACK OR BATCH JSON
      </button>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-3"
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs font-bold tracking-widest text-[#ccff00]/80">INTENT BATCH INPUT</span>
        <button
          onClick={() => { setOpen(false); setError(''); setJsonText(''); }}
          disabled={isLoading}
          className="text-white/30 hover:text-white/60 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border border-dashed rounded p-4 text-center cursor-pointer transition-all ${
          dragOver ? 'border-[#ccff00] bg-[#ccff00]/10' : 'border-[#ccff00]/30 bg-black/40 hover:border-[#ccff00]/50'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <FileJson className="w-6 h-6 mx-auto mb-1 text-[#ccff00]/40" />
        <p className="font-mono text-[10px] text-white/40">
          {jsonText ? 'JSON loaded — edit below or re-upload' : 'Drop a .json file or click to browse'}
        </p>
      </div>

      {/* Textarea */}
      <textarea
        value={jsonText}
        onChange={(e) => { setJsonText(e.target.value); setError(''); }}
        placeholder='Paste intent_batch JSON here...'
        rows={8}
        className="w-full bg-black border border-[#ccff00]/20 px-3 py-2 font-mono text-[11px] text-white/70 focus:outline-none focus:border-[#ccff00]/50 rounded resize-y"
        disabled={isLoading}
      />

      {error && (
        <p className="font-mono text-[10px] text-red-400/80">{error}</p>
      )}

      <div className="flex gap-2">
        <button
          onClick={handleParse}
          disabled={isLoading || !jsonText.trim()}
          className="flex-1 py-2.5 font-mono text-xs font-black uppercase tracking-widest transition-all disabled:opacity-40"
          style={{ background: 'rgba(204,255,0,0.2)', border: '1px solid rgba(204,255,0,0.5)', color: '#ccff00' }}
        >
          {isLoading ? 'PARSING...' : 'PARSE BATCH'}
        </button>
      </div>

      <p className="font-mono text-[9px] text-white/20">
        Accepts: {`{ intent_batch: { tracks: [...] } }`}, {`{ tracks: [...] }`}, or a single track {`{ title, lyrics, ... }`}
      </p>
    </motion.div>
  );
}