import React from 'react';
import { Download, ChevronDown, ChevronUp } from 'lucide-react';
import { ARCHITECTURES } from '../roast/ArchitectureSwitcher';
import { loadHistory } from '../roast/PromptHistory';

function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const VAULT_ITEMS = [
  {
    id: 'prompt_history',
    label: 'PROMPT HISTORY',
    desc: 'All saved remix prompts + settings',
    color: '#CCFF00',
    getData: () => ({
      exported_at: new Date().toISOString(),
      count: loadHistory().length,
      prompts: loadHistory(),
    }),
    filename: () => `prompt_history_${Date.now()}.json`,
  },
  {
    id: 'arch_signatures',
    label: 'ARCH SIGNATURES',
    desc: 'All architecture DNA + context tags',
    color: '#aaaaff',
    getData: () => ({
      exported_at: new Date().toISOString(),
      count: ARCHITECTURES.filter(a => a.id !== 'none').length,
      architectures: ARCHITECTURES.filter(a => a.id !== 'none').map(a => ({
        id: a.id,
        label: a.label,
        engineType: a.engineType,
        swaggerRating: a.swaggerRating,
        contextTag: a.contextTag,
        dna: a.dna || null,
      })),
    }),
    filename: () => `arch_signatures_${Date.now()}.json`,
  },
];

export default function DataVault({ analysisData }) {
  const [open, setOpen] = React.useState(false);

  const analysisItem = {
    id: 'analysis',
    label: 'ANALYSIS DATA',
    desc: analysisData ? `"${analysisData.track_name}"` : 'No analysis loaded',
    color: '#ff9944',
    disabled: !analysisData,
    getData: () => {
      const rawLyrics = analysisData?.lyrics || null;
      let lyricsStructured = null;
      if (rawLyrics) {
        const sections = [];
        const lines = rawLyrics.split('\n');
        let currentTag = null;
        let currentLines = [];
        lines.forEach(line => {
          const tagMatch = line.match(/^\[([^\]]+)\]/);
          if (tagMatch) {
            if (currentTag !== null) {
              sections.push({ tag: `[${currentTag}]`, content: currentLines.join('\n').trim() });
            }
            currentTag = tagMatch[1];
            currentLines = [];
          } else {
            currentLines.push(line);
          }
        });
        if (currentTag !== null) {
          sections.push({ tag: `[${currentTag}]`, content: currentLines.join('\n').trim() });
        }
        // If no tags found, treat the whole thing as one block
        if (sections.length === 0 && rawLyrics.trim()) {
          lyricsStructured = { raw: rawLyrics, sections: [{ tag: '[RAW]', content: rawLyrics.trim() }] };
        } else {
          lyricsStructured = { raw: rawLyrics, sections };
        }
      }
      return {
        exported_at: new Date().toISOString(),
        track_name: analysisData?.track_name,
        verdict: analysisData?.verdict,
        metrics: analysisData?.metrics,
        commentary: analysisData?.commentary || [],
        remix_prompt: analysisData?.remix_prompt || null,
        lyrics: lyricsStructured,
        // include everything else on analysisData (e.g. applied_fixes, is_remix, etc.)
        ...Object.fromEntries(
          Object.entries(analysisData || {}).filter(([k]) =>
            !['track_name','verdict','metrics','commentary','remix_prompt','lyrics'].includes(k)
          )
        ),
      };
    },
    filename: () => `${analysisData?.track_name?.replace(/\s+/g, '_') || 'analysis'}_${Date.now()}.json`,
  };

  const allItems = [...VAULT_ITEMS, analysisItem];

  const downloadAll = () => {
    allItems.forEach(item => {
      if (!item.disabled) {
        downloadJson(item.getData(), item.filename());
      }
    });
  };

  return (
    <div className="rounded" style={{ border: '1px solid rgba(204,255,0,0.2)', background: '#0a0a0a' }}>
      {/* Header */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-3 py-2.5 transition-all"
        style={{ background: open ? 'rgba(204,255,0,0.05)' : 'transparent' }}
      >
        <div className="flex items-center gap-2">
          <Download className="w-3.5 h-3.5" style={{ color: '#CCFF00' }} />
          <span className="font-mono text-xs uppercase tracking-widest" style={{ color: '#CCFF00' }}>
            DATA VAULT
          </span>
        </div>
        {open ? (
          <ChevronUp className="w-3 h-3" style={{ color: '#CCFF00' }} />
        ) : (
          <ChevronDown className="w-3 h-3" style={{ color: '#CCFF00' }} />
        )}
      </button>

      {open && (
        <div className="px-3 pb-3 space-y-2" style={{ borderTop: '1px solid rgba(204,255,0,0.1)' }}>
          <div className="pt-2 space-y-1.5">
            {allItems.map(item => (
              <button
                key={item.id}
                onClick={() => !item.disabled && downloadJson(item.getData(), item.filename())}
                disabled={item.disabled}
                className="w-full flex items-center justify-between px-3 py-2 rounded transition-all"
                style={{
                  background: item.disabled ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${item.disabled ? '#222' : item.color + '33'}`,
                  opacity: item.disabled ? 0.4 : 1,
                  cursor: item.disabled ? 'not-allowed' : 'pointer',
                }}
                onMouseEnter={e => { if (!item.disabled) e.currentTarget.style.background = `${item.color}0d`; }}
                onMouseLeave={e => { e.currentTarget.style.background = item.disabled ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.03)'; }}
              >
                <div className="text-left">
                  <div className="font-mono text-[10px] uppercase tracking-widest" style={{ color: item.color }}>
                    {item.label}
                  </div>
                  <div className="font-mono text-[9px] mt-0.5 truncate max-w-[160px]" style={{ color: '#555' }}>
                    {item.desc}
                  </div>
                </div>
                <Download className="w-3 h-3 flex-shrink-0" style={{ color: item.disabled ? '#333' : item.color }} />
              </button>
            ))}
          </div>

          <button
            onClick={downloadAll}
            className="w-full px-3 py-2 rounded font-mono text-[10px] uppercase tracking-widest transition-all flex items-center justify-center gap-2"
            style={{
              background: 'rgba(204,255,0,0.1)',
              border: '1px solid rgba(204,255,0,0.4)',
              color: '#CCFF00',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(204,255,0,0.2)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(204,255,0,0.1)'}
          >
            <Download className="w-3 h-3" />
            DOWNLOAD ALL
          </button>
        </div>
      )}
    </div>
  );
}