import React, { useEffect, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import ChecklistSection from '@/components/checklist/ChecklistSection';
import { SHOW_NIGHT_SECTIONS, buildShowNightChecklistPdf } from '@/lib/showNightChecklist';

const STORAGE_KEY = 'shownight-checklist-checked';

// Show-night runbook — kept open in a tab while streaming. Ticks persist in
// this browser; the PDF download prints the same state as a one-pager.
export default function ShowNightChecklist() {
  const [checkedIds, setCheckedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedIds));
  }, [checkedIds]);

  const toggle = (id) =>
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );

  const reset = () => setCheckedIds([]);
  const downloadPdf = () => {
    buildShowNightChecklistPdf(checkedIds).save('ROAST-I_Show_Night_Checklist.pdf');
  };

  return (
    <div className="container mx-auto px-4 py-6 max-w-2xl">
      <header className="mb-5">
        <h1 className="font-mono font-bold text-[#00ff00] text-lg tracking-wider">
          ROAST-I <span className="text-white/50">//</span> SHOW NIGHT
        </h1>
        <p className="text-white/50 text-xs mt-1 font-mono">
          Keep this open while streaming — tap to check off.
        </p>
      </header>

      <div className="flex gap-2 mb-6">
        <button
          type="button"
          onClick={downloadPdf}
          className="flex-1 flex items-center justify-center gap-2 h-11 rounded border border-[#00ff00]/50 bg-[#00ff00]/10 text-[#00ff00] font-mono text-sm font-bold active:bg-[#00ff00]/20"
          style={{ WebkitTapHighlightColor: 'transparent' }}
        >
          <Download className="w-4 h-4" /> DOWNLOAD ONE-PAGER
        </button>
        <button
          type="button"
          onClick={reset}
          className="flex items-center justify-center gap-2 h-11 px-4 rounded border border-[#00ff00]/25 text-[#00ff00]/60 font-mono text-sm active:bg-[#00ff00]/10"
          style={{ WebkitTapHighlightColor: 'transparent' }}
        >
          <RotateCcw className="w-4 h-4" /> RESET
        </button>
      </div>

      {SHOW_NIGHT_SECTIONS.map((section) => (
        <ChecklistSection
          key={section.id}
          title={section.title}
          items={section.items}
          checkedIds={checkedIds}
          onToggle={toggle}
        />
      ))}
    </div>
  );
}