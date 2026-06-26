import React, { useState, useRef, useEffect } from 'react';
import { Copy, Check } from 'lucide-react';
import { PR_COLORS, PACING_RUNGS, lookupWord, respell, normalizeWord } from '@/utils/phoneticRoasterData';

const C = PR_COLORS;

export default function DialTab() {
  const [line, setLine] = useState("dancing in the shadows tonight");
  const [selIdx, setSelIdx] = useState(null);
  const [stressPos, setStressPos] = useState(0.5);
  const [emphasis, setEmphasis] = useState(0.5);
  const [rungIdx, setRungIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const svgRef = useRef(null);
  const dragging = useRef(false);

  const words = line.split(/\s+/).filter(Boolean);
  const rung = PACING_RUNGS[rungIdx];

  const result = selIdx != null && words[selIdx] ? lookupWord(words[selIdx]) : null;
  const out = result ? respell(result, stressPos, emphasis, rung.sep) : "";

  const setFromPointer = (e) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    setStressPos(Math.min(1, Math.max(0, x)));
    setEmphasis(Math.min(1, Math.max(0, 1 - y))); // top = forceful
  };

  const onDown = (e) => { dragging.current = true; setFromPointer(e); };
  useEffect(() => {
    const move = (e) => { if (dragging.current) setFromPointer(e); };
    const up = () => { dragging.current = false; };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, []);

  const copy = () => { navigator.clipboard.writeText(out); setCopied(true); setTimeout(() => setCopied(false), 1200); };

  const SIZE = 220, PAD = 28;
  const cx = PAD + stressPos * (SIZE - 2 * PAD);
  const cy = PAD + (1 - emphasis) * (SIZE - 2 * PAD);

  const stBadge = result?.meta?.st ? { dna: "DNA", master: "MASTER", lock: "LOCK" }[result.meta.st] : null;

  return (
    <div className="space-y-4">
      <div>
        <label className="block font-mono text-[10px] uppercase tracking-widest mb-1" style={{ color: C.cream + "99" }}>Lyric line</label>
        <input value={line} onChange={e => { setLine(e.target.value); setSelIdx(null); }}
          className="w-full bg-black/40 border rounded px-3 py-2 font-mono text-sm"
          style={{ borderColor: C.amber + "55", color: C.cream }} placeholder="type a lyric line…" />
        <p className="font-mono text-[10px] mt-1" style={{ color: C.cream + "80" }}>tap a word to respell →</p>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {words.map((w, i) => (
            <button key={i} onClick={() => setSelIdx(i)}
              className="px-2 py-1 rounded font-mono text-sm border transition-all"
              style={{
                fontFamily: "'Fraunces', serif",
                borderColor: selIdx === i ? C.gold : C.amber + "33",
                background: selIdx === i ? C.gold + "22" : "transparent",
                color: selIdx === i ? C.gold : C.cream,
              }}>
              {w}
            </button>
          ))}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Dial */}
        <div className="rounded p-3" style={{ background: C.panel, border: `1px solid ${C.amber}33` }}>
          <div className="font-mono text-[10px] uppercase tracking-widest mb-2" style={{ color: C.amber }}>Stress Dial</div>
          <svg ref={svgRef} width={SIZE} height={SIZE} onPointerDown={onDown}
            className="w-full touch-none cursor-crosshair" style={{ maxWidth: SIZE }}>
            <rect x={PAD} y={PAD} width={SIZE - 2 * PAD} height={SIZE - 2 * PAD} fill="none" stroke={C.amber + "33"} strokeDasharray="3 3" />
            <line x1={PAD} y1={SIZE / 2} x2={SIZE - PAD} y2={SIZE / 2} stroke={C.cream + "22"} />
            <line x1={SIZE / 2} y1={PAD} x2={SIZE / 2} y2={SIZE - PAD} stroke={C.cream + "22"} />
            <circle cx={cx} cy={cy} r={11} fill={C.gold} stroke={C.bg} strokeWidth={2} />
            <text x={PAD} y={SIZE - 8} fontSize={9} fill={C.cream + "88"} fontFamily="'IBM Plex Mono', monospace">EARLY</text>
            <text x={SIZE - PAD} y={SIZE - 8} fontSize={9} fill={C.cream + "88"} textAnchor="end" fontFamily="'IBM Plex Mono', monospace">LATE</text>
            <text x={4} y={PAD + 4} fontSize={9} fill={C.cream + "88"} fontFamily="'IBM Plex Mono', monospace">FORCE</text>
            <text x={4} y={SIZE - PAD} fontSize={9} fill={C.cream + "88"} fontFamily="'IBM Plex Mono', monospace">SMOOTH</text>
          </svg>
          <div className="flex justify-between font-mono text-[10px] mt-1" style={{ color: C.cream + "99" }}>
            <span>stress: {Math.round(stressPos * 100)}%</span>
            <span>emphasis: {Math.round(emphasis * 100)}%</span>
          </div>
        </div>

        {/* Pacing + output */}
        <div className="space-y-3">
          <div className="rounded p-3" style={{ background: C.panel, border: `1px solid ${C.amber}33` }}>
            <div className="font-mono text-[10px] uppercase tracking-widest mb-2" style={{ color: C.amber }}>Pacing Rung</div>
            <div className="flex gap-1">
              {PACING_RUNGS.map((r, i) => (
                <button key={r.key} onClick={() => setRungIdx(i)}
                  className="flex-1 py-2 rounded font-mono text-[10px] uppercase border transition-all"
                  style={{
                    borderColor: rungIdx === i ? C.green : C.green + "33",
                    background: rungIdx === i ? C.green + "22" : "transparent",
                    color: rungIdx === i ? C.green : C.cream + "99",
                  }}>{r.label}</button>
              ))}
            </div>
            <p className="font-mono text-[10px] mt-2" style={{ color: C.cream + "80" }}>{rung.desc} · separator "{rung.sep || '(none)'}"</p>
          </div>

          <div className="rounded p-3" style={{ background: C.panel, border: `1px solid ${C.gold}55` }}>
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: C.gold }}>Respelled</span>
              {out && (
                <button onClick={copy} className="flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded border" style={{ borderColor: C.gold + "55", color: C.gold }}>
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} {copied ? 'COPIED' : 'COPY'}
                </button>
              )}
            </div>
            {result ? (
              <div className="space-y-2">
                <div className="font-mono text-xl break-all" style={{ fontFamily: "'Fraunces', serif", color: result.source === 'mpl' ? C.gold : C.cream }}>{out || "—"}</div>
                <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                  <span className="px-1.5 py-0.5 rounded" style={{ background: C.blue + "22", color: C.blue }}>{result.source.toUpperCase()}</span>
                  {stBadge && <span className="px-1.5 py-0.5 rounded" style={{ background: C.purple + "22", color: C.purple }}>{stBadge}</span>}
                  {result.meta?.uc && <span className="px-1.5 py-0.5 rounded" style={{ background: C.green + "22", color: C.green }}>{result.meta.uc}</span>}
                  {result.meta?.pa && <span className="px-1.5 py-0.5 rounded" style={{ background: C.vermilion + "22", color: C.vermilion }}>{result.meta.pa}</span>}
                </div>
                {result.meta?.fx && <p className="font-mono text-[10px]" style={{ color: C.cream + "99" }}>fx: {result.meta.fx}</p>}
              </div>
            ) : (
              <p className="font-mono text-[10px]" style={{ color: C.cream + "66" }}>Select a word to respell.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}