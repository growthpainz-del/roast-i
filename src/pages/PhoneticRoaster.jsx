import React, { useState } from 'react';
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

  return (
    <div className="min-h-screen pb-10" style={{ background: C.bg, fontFamily: "'IBM Plex Mono', monospace" }}>
      <div className="max-w-3xl mx-auto px-4 pt-6">
        <h1 className="text-2xl md:text-3xl tracking-widest" style={{ fontFamily: "'Big Shoulders Stencil Text', display", color: C.amber }}>
          PHONETIC ROASTER
        </h1>
        <p className="text-[11px] mt-0.5 mb-4" style={{ color: C.cream + "88" }}>GrowthpAInz · MPL → CMUdict → heuristic</p>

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