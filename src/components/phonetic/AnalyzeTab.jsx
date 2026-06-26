import React, { useState } from 'react';
import { PR_COLORS, lookupWord, normalizeWord } from '@/utils/phoneticRoasterData';

const C = PR_COLORS;

// Detect pacing rung from token punctuation.
function detectRung(tok) {
  if (/[…]/.test(tok) || /\.\.\./.test(tok)) return "DRAWN_OUT";
  if (/-/.test(tok)) return "HYPHEN";
  if (/'/.test(tok)) return "TIGHT";
  return "NORMAL";
}

// Find which syllable carries the capital (stress). Returns { pos, total } or null.
function stressPosition(tok) {
  // split into syllable-ish chunks by hyphen, else by capital boundaries
  let parts = tok.includes("-") ? tok.split("-") : [tok];
  const total = parts.length;
  const pos = parts.findIndex(p => /[A-Z]/.test(p));
  return { pos: pos >= 0 ? pos + 1 : null, total };
}

export default function AnalyzeTab() {
  const [input, setInput] = useState("ree-MEM-buh the SHAD-ohz tuh-NITE…");
  const [rows, setRows] = useState(null);

  const analyze = () => {
    const tokens = input.split(/\s+/).filter(Boolean);
    const out = tokens.map(tok => {
      const rung = detectRung(tok);
      const sp = stressPosition(tok);
      const bare = normalizeWord(tok.replace(/[…\-.]/g, ""));
      const lookup = bare ? lookupWord(bare) : null;
      return { tok, rung, sp, lookup };
    });
    setRows(out);
  };

  const notable = (rows || []).filter(r => r.lookup?.source === 'mpl' || r.rung !== 'NORMAL' || (r.sp.total > 1 && r.sp.pos != null));

  return (
    <div className="space-y-4">
      <div>
        <label className="block font-mono text-[10px] uppercase tracking-widest mb-1" style={{ color: C.cream + "99" }}>Phonetic line</label>
        <textarea value={input} onChange={e => setInput(e.target.value)} rows={3}
          className="w-full bg-black/40 border rounded px-3 py-2 font-mono text-sm" style={{ borderColor: C.amber + "55", color: C.cream }} />
        <button onClick={analyze} className="mt-2 px-4 py-2 rounded font-mono text-xs uppercase tracking-widest border" style={{ borderColor: C.green, color: C.green, background: C.green + "11" }}>Analyze</button>
      </div>

      {rows && (
        <div className="space-y-3">
          <div className="rounded overflow-hidden" style={{ border: `1px solid ${C.amber}33` }}>
            <table className="w-full font-mono text-xs">
              <thead>
                <tr style={{ background: C.panel }}>
                  <th className="text-left px-2 py-1.5 font-normal text-[10px] uppercase" style={{ color: C.amber }}>Token</th>
                  <th className="text-left px-2 py-1.5 font-normal text-[10px] uppercase" style={{ color: C.amber }}>Rung</th>
                  <th className="text-left px-2 py-1.5 font-normal text-[10px] uppercase" style={{ color: C.amber }}>Stress</th>
                  <th className="text-left px-2 py-1.5 font-normal text-[10px] uppercase" style={{ color: C.amber }}>MPL</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} style={{ borderTop: `1px solid ${C.amber}1a` }}>
                    <td className="px-2 py-1.5" style={{ fontFamily: "'Fraunces', serif", color: C.cream }}>{r.tok}</td>
                    <td className="px-2 py-1.5" style={{ color: r.rung === 'NORMAL' ? C.cream + "88" : C.green }}>{r.rung}</td>
                    <td className="px-2 py-1.5" style={{ color: C.blue }}>{r.sp.pos != null ? `syllable ${r.sp.pos} of ${r.sp.total}` : "—"}</td>
                    <td className="px-2 py-1.5">
                      {r.lookup?.source === 'mpl'
                        ? <span style={{ color: C.gold }}>● {r.lookup.meta.st.toUpperCase()}</span>
                        : <span style={{ color: C.cream + "55" }}>{r.lookup?.source || "—"}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded p-3" style={{ background: C.panel, border: `1px solid ${C.gold}44` }}>
            <div className="font-mono text-[10px] uppercase tracking-widest mb-2" style={{ color: C.gold }}>Notable signals</div>
            {notable.length === 0 ? (
              <p className="font-mono text-[10px]" style={{ color: C.cream + "66" }}>No notable signals detected.</p>
            ) : (
              <ul className="space-y-1 font-mono text-[11px]" style={{ color: C.cream + "cc" }}>
                {notable.map((r, i) => (
                  <li key={i}>
                    <span style={{ fontFamily: "'Fraunces', serif", color: C.cream }}>{r.tok}</span>
                    {" — "}
                    {r.rung !== 'NORMAL' && <span style={{ color: C.green }}>{r.rung} </span>}
                    {r.sp.pos != null && r.sp.total > 1 && <span style={{ color: C.blue }}>stress {r.sp.pos}/{r.sp.total} </span>}
                    {r.lookup?.source === 'mpl' && <span style={{ color: C.gold }}>MPL:{r.lookup.meta.st}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}