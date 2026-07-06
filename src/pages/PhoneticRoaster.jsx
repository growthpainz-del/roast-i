import React, { useState } from 'react';
import { Download, CloudUpload, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { PR_COLORS } from '@/utils/phoneticRoasterData';
import DialTab from '@/components/phonetic/DialTab';
import AnalyzeTab from '@/components/phonetic/AnalyzeTab';
import LyricsTab from '@/components/phonetic/LyricsTab';
import RemixTab from '@/components/phonetic/RemixTab';
import GateTab from '@/components/phonetic/GateTab';

const C = PR_COLORS;
const TABS = [
  { key: "dial", label: "DIAL" },
  { key: "analyze", label: "ANALYZE" },
  { key: "lyrics", label: "LYRICS" },
  { key: "remix", label: "REMIX" },
  { key: "gate", label: "GATE" },
];

export default function PhoneticRoaster() {
  const [tab, setTab] = useState("dial");
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState(null);

  const handleExportDrive = async () => {
    setExporting(true);
    setExportMsg(null);
    try {
      const all = await base44.entities.MasterPhoneticLibrary.list('-created_date', 500);
      const entries = all.map(e => ({
        input_word: e.input_word || '',
        phonetic_override: e.phonetic_override,
        source_type: e.source_type || '',
        source: e.source_name || '',
        use_case: e.use_case || '',
        sonic_effect: e.sonic_effect || '',
        persona_alignment: e.persona_alignment || '',
        rev_history: e.rev_history || '',
      }));
      const res = await base44.functions.invoke('driveRoasterFolders', { action: 'save_phonetics', phonetics_data: { entries } });
      setExportMsg(`Saved ${entries.length} entries to Drive`);
    } catch (err) {
      setExportMsg(`Error: ${err.message || 'failed'}`);
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadJson = async () => {
    setExporting(true);
    setExportMsg(null);
    try {
      const all = await base44.entities.MasterPhoneticLibrary.list('-created_date', 500);
      const payload = {
        generated_at: new Date().toISOString(),
        proprietary_asset_id: 'PHONO-MASTER-ALL',
        project_owner: 'Growth pAInz',
        total_entries: all.length,
        entries: all.map(e => ({
          input_word: e.input_word || '',
          phonetic_override: e.phonetic_override,
          source_type: e.source_type || '',
          source: e.source_name || '',
          use_case: e.use_case || '',
          sonic_effect: e.sonic_effect || '',
          persona_alignment: e.persona_alignment || '',
          rev_history: e.rev_history || '',
        })),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `GrowthPAInz_MasterPhonetics_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportMsg(`Downloaded ${all.length} entries`);
    } catch (err) {
      setExportMsg(`Error: ${err.message || 'failed'}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen pb-10" style={{ background: C.bg, fontFamily: "'IBM Plex Mono', monospace" }}>
      <div className="max-w-3xl mx-auto px-4 pt-6">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h1 className="text-2xl md:text-3xl tracking-widest" style={{ fontFamily: "'Big Shoulders Stencil Text', display", color: C.amber }}>
              PHONETIC ROASTER
            </h1>
            <p className="text-[11px] mt-0.5" style={{ color: C.cream + "88" }}>GrowthpAInz · MPL → CMUdict → heuristic</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleDownloadJson} disabled={exporting}
              className="flex items-center gap-1 px-3 py-1.5 rounded text-[11px] font-mono uppercase tracking-wider border transition-all disabled:opacity-40"
              style={{ borderColor: C.amber + "44", color: C.cream, background: C.panel }}>
              {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              JSON
            </button>
            <button onClick={handleExportDrive} disabled={exporting}
              className="flex items-center gap-1 px-3 py-1.5 rounded text-[11px] font-mono uppercase tracking-wider border transition-all disabled:opacity-40"
              style={{ borderColor: C.amber + "44", color: C.amber, background: C.panel }}>
              {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CloudUpload className="w-3.5 h-3.5" />}
              Drive
            </button>
          </div>
        </div>
        {exportMsg && <p className="text-[11px] mt-1.5 mb-2" style={{ color: C.amber }}>{exportMsg}</p>}

        {/* Tab bar */}
        <div className="flex gap-1 mb-4 overflow-x-auto">
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className="flex-1 min-w-[60px] py-2 px-2 rounded-t font-mono text-[11px] uppercase tracking-widest border-b-2 transition-all"
              style={{
                borderColor: tab === t.key ? C.amber : "transparent",
                color: tab === t.key ? C.amber : C.cream + "66",
                background: tab === t.key ? C.panel : "transparent",
              }}>{t.label}</button>
          ))}
        </div>

        <div className="rounded p-4" style={{ background: C.panel, border: `1px solid ${C.amber}22` }}>
          {tab === "dial" && <DialTab />}
          {tab === "analyze" && <AnalyzeTab />}
          {tab === "lyrics" && <LyricsTab />}
          {tab === "remix" && <RemixTab />}
          {tab === "gate" && <GateTab />}
        </div>
      </div>
    </div>
  );
}