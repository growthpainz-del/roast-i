import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { PR_COLORS } from '@/utils/phoneticRoasterData';

const C = PR_COLORS;

// Strip JSON wrapper, unescape, collapse blank lines, trim leading whitespace before first '['.
function cleanLyrics(raw) {
  let s = (raw || "").trim();
  // Try JSON parse: {"_lyrics": "..."} or a bare JSON string.
  let body = s;
  try {
    const parsed = JSON.parse(s);
    body = typeof parsed === 'string' ? parsed : (parsed._lyrics ?? parsed.lyrics ?? JSON.stringify(parsed, null, 2));
  } catch (_) {
    // not JSON — treat as raw escaped string
    body = s;
  }
  // Convert literal \n escapes to real newlines (if not already).
  if (!body.includes("\n") && body.includes("\\n")) body = body.replace(/\\n/g, "\n");
  // Unescape other common sequences.
  body = body.replace(/\\r/g, "").replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  // Collapse 3+ blank lines to max 1.
  body = body.replace(/\n{3,}/g, "\n\n");
  // Trim leading whitespace before first '['.
  const bracketIdx = body.indexOf("[");
  if (bracketIdx > 0) {
    const before = body.slice(0, bracketIdx);
    if (/^\s*$/.test(before)) body = body.slice(bracketIdx);
  }
  return body.trim();
}

export default function LyricsTab() {
  const [input, setInput] = useState('{\"_lyrics\":\"[Verse 1]\\ndancing in the shadows\\n\\n\\n\\n[Chorus]\\nfreedom tonight\"}');
  const [out, setOut] = useState("");
  const [copied, setCopied] = useState(false);

  const process = () => setOut(cleanLyrics(input));
  const copy = () => { navigator.clipboard.writeText(out); setCopied(true); setTimeout(() => setCopied(false), 1200); };

  return (
    <div className="space-y-4">
      <div>
        <label className="block font-mono text-[10px] uppercase tracking-widest mb-1" style={{ color: C.cream + "99" }}>Raw _lyrics JSON string</label>
        <textarea value={input} onChange={e => setInput(e.target.value)} rows={5}
          className="w-full bg-black/40 border rounded px-3 py-2 font-mono text-xs" style={{ borderColor: C.amber + "55", color: C.cream }} />
        <button onClick={process} className="mt-2 px-4 py-2 rounded font-mono text-xs uppercase tracking-widest border" style={{ borderColor: C.green, color: C.green, background: C.green + "11" }}>Clean</button>
      </div>

      {out && (
        <div className="rounded p-3" style={{ background: C.panel, border: `1px solid ${C.gold}55` }}>
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: C.gold }}>Paste-ready</span>
            <button onClick={copy} className="flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded border" style={{ borderColor: C.gold + "55", color: C.gold }}>
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} {copied ? 'COPIED' : 'COPY'}
            </button>
          </div>
          <pre className="whitespace-pre-wrap font-mono text-sm" style={{ fontFamily: "'Fraunces', serif", color: C.cream }}>{out}</pre>
        </div>
      )}
    </div>
  );
}