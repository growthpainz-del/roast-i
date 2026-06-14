import React, { useRef, useState } from 'react';
import { Download, Upload, CheckCircle, AlertCircle, ClipboardPaste, X } from 'lucide-react';

export default function ProjectExportImport({ state, onLoad }) {
  const fileInputRef = useRef(null);
  const [importStatus, setImportStatus] = useState(null); // 'ok' | 'error'
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');

  const handlePasteImport = () => {
    try {
      const parsed = JSON.parse(pasteText);
      const { _export_version, _exported_at, _app, ...projectData } = parsed;
      onLoad(projectData);
      setImportStatus('ok');
      setShowPaste(false);
      setPasteText('');
      setTimeout(() => setImportStatus(null), 2500);
    } catch {
      setImportStatus('error');
      setTimeout(() => setImportStatus(null), 2500);
    }
  };

  const handleExport = () => {
    const exportData = {
      _export_version: '2.0',
      _exported_at: new Date().toISOString(),
      _app: 'AI Roaster — Growth pAInz',
      ...state,
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const slug = (state.project_name || 'project').replace(/[^a-z0-9]/gi, '_');
    a.download = `${slug}_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        // Strip export metadata keys before loading
        const { _export_version, _exported_at, _app, ...projectData } = parsed;
        onLoad(projectData);
        setImportStatus('ok');
        setTimeout(() => setImportStatus(null), 2500);
      } catch {
        setImportStatus('error');
        setTimeout(() => setImportStatus(null), 2500);
      }
    };
    reader.readAsText(file);
    // Reset input so same file can be re-imported
    e.target.value = '';
  };

  return (
    <div className="flex flex-col gap-2">
      {showPaste && (
        <div className="flex flex-col gap-2 p-3 border border-[#00ff00]/30 rounded bg-black/60">
          <textarea
            value={pasteText}
            onChange={e => setPasteText(e.target.value)}
            placeholder="Paste your project JSON here..."
            className="w-full h-32 bg-black text-[#00ff00] font-mono text-xs p-2 border border-[#00ff00]/20 rounded resize-none outline-none placeholder-[#00ff00]/20"
            autoFocus
          />
          <div className="flex gap-2">
            <button
              onClick={handlePasteImport}
              disabled={!pasteText.trim()}
              className="flex-1 py-1.5 bg-[#00ff00]/20 border border-[#00ff00]/40 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/30 transition-all disabled:opacity-30"
            >
              LOAD JSON
            </button>
            <button
              onClick={() => { setShowPaste(false); setPasteText(''); }}
              className="px-3 py-1.5 border border-[#00ff00]/20 text-[#00ff00]/40 font-mono text-xs rounded hover:text-[#00ff00] transition-all"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    <div className="flex items-center gap-2">
      {/* Export */}
      <button
        onClick={handleExport}
        title="Export full project as JSON"
        className="flex items-center gap-1.5 px-3 py-1.5 border border-[#00ff00]/30 text-[#00ff00]/60 hover:text-[#00ff00] hover:bg-[#00ff00]/10 font-mono text-xs rounded transition-all"
      >
        <Download className="w-3 h-3" />
        EXPORT
      </button>

      {/* Import file */}
      <button
        onClick={() => fileInputRef.current?.click()}
        title="Import project from JSON file"
        className="flex items-center gap-1.5 px-3 py-1.5 border border-[#00ff00]/30 text-[#00ff00]/60 hover:text-[#00ff00] hover:bg-[#00ff00]/10 font-mono text-xs rounded transition-all"
      >
        <Upload className="w-3 h-3" />
        IMPORT
      </button>

      {/* Paste JSON */}
      <button
        onClick={() => setShowPaste(v => !v)}
        title="Paste JSON directly"
        className={`flex items-center gap-1.5 px-3 py-1.5 border font-mono text-xs rounded transition-all ${showPaste ? 'border-[#00ff00]/60 text-[#00ff00] bg-[#00ff00]/10' : 'border-[#00ff00]/30 text-[#00ff00]/60 hover:text-[#00ff00] hover:bg-[#00ff00]/10'}`}
      >
        <ClipboardPaste className="w-3 h-3" />
        PASTE
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleImport}
      />

      {/* Status flash */}
      {importStatus === 'ok' && (
        <span className="flex items-center gap-1 font-mono text-xs text-[#00ff00] animate-pulse">
          <CheckCircle className="w-3 h-3" /> LOADED
        </span>
      )}
      {importStatus === 'error' && (
        <span className="flex items-center gap-1 font-mono text-xs text-red-400">
          <AlertCircle className="w-3 h-3" /> INVALID FILE
        </span>
      )}
    </div>
    </div>
  );
}