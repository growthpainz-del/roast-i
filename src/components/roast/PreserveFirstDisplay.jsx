import React from 'react';
import { Lock, Wand2 } from 'lucide-react';

// Renders the preserve-first two-block prompt with visual distinction:
// - PRESERVE block: locked-padlock chips (elements being kept as-is)
// - REMIX block: wand chips (elements being adjusted + mix/texture/rhythm tags)
//
// Per spec: "UI: show preserve block visually distinct (e.g., locked-padlock chips)
// from remix block in the RemixPrompt card"
export default function PreserveFirstDisplay({ prompt }) {
  if (!prompt) {
    return (
      <span className="text-[#444] font-mono text-sm">Generate a prompt to get started...</span>
    );
  }

  const sepIdx = prompt.indexOf('//');

  // Not in preserve-first format — render as plain text
  if (sepIdx === -1) {
    return (
      <p className="font-mono text-sm leading-relaxed min-h-[3rem]" style={{ color: 'rgba(204,255,0,0.9)' }}>
        {prompt}
      </p>
    );
  }

  const preservePart = prompt.slice(0, sepIdx).trim();
  const remixPart = prompt.slice(sepIdx + 2).trim();

  const preserveElements = preservePart
    .split('/')
    .map(s => s.trim())
    .filter(Boolean);

  const remixTags = remixPart
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2 min-h-[3rem]">
      {/* PRESERVE BLOCK — locked padlock chips */}
      {preserveElements.length > 0 && (
        <div className="space-y-1">
          <div className="flex items-center gap-1">
            <Lock className="w-3 h-3" style={{ color: '#CCFF00' }} />
            <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: 'rgba(204,255,0,0.6)' }}>
              PRESERVE
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            {preserveElements.map((el, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10px]"
                style={{
                  background: 'rgba(204,255,0,0.1)',
                  border: '1px solid rgba(204,255,0,0.3)',
                  color: '#CCFF00',
                }}
              >
                <Lock className="w-2 h-2" /> {el}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* REMIX BLOCK — wand chips */}
      {remixTags.length > 0 && (
        <div className="space-y-1">
          <div className="flex items-center gap-1">
            <Wand2 className="w-3 h-3" style={{ color: 'rgba(204,255,0,0.5)' }} />
            <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: 'rgba(204,255,0,0.4)' }}>
              REMIX
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            {remixTags.map((tag, i) => (
              <span
                key={i}
                className="px-2 py-0.5 rounded font-mono text-[10px]"
                style={{
                  background: 'rgba(204,255,0,0.04)',
                  border: '1px solid rgba(204,255,0,0.15)',
                  color: 'rgba(204,255,0,0.7)',
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}