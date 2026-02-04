import React from 'react';
import { Download } from 'lucide-react';

export default function ExportButton({ data, filename, label = "EXPORT JSON" }) {
  const handleExport = () => {
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    URL.revokeObjectURL(url);
    a.remove();
  };

  return (
    <button
      onClick={handleExport}
      className="px-4 py-2 bg-[#00ff00]/10 hover:bg-[#00ff00]/20 border border-[#00ff00]/30 
               text-[#00ff00] font-mono text-xs rounded transition-all flex items-center gap-2
               hover:shadow-[0_0_15px_rgba(0,255,0,0.3)]"
    >
      <Download className="w-3 h-3" />
      {label}
    </button>
  );
}