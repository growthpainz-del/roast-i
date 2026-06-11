import React, { useRef, useState } from 'react';
import { Download, Upload, CheckCircle, AlertCircle } from 'lucide-react';

export default function ProjectExportImport({ state, onLoad }) {
  const fileInputRef = useRef(null);
  const [importStatus, setImportStatus] = useState(null); // 'ok' | 'error'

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

      {/* Import */}
      <button
        onClick={() => fileInputRef.current?.click()}
        title="Import project from JSON file"
        className="flex items-center gap-1.5 px-3 py-1.5 border border-[#00ff00]/30 text-[#00ff00]/60 hover:text-[#00ff00] hover:bg-[#00ff00]/10 font-mono text-xs rounded transition-all"
      >
        <Upload className="w-3 h-3" />
        IMPORT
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
  );
}