import React, { useState } from 'react';
import { ShieldAlert, Check } from 'lucide-react';
import { PR_COLORS } from '@/utils/phoneticRoasterData';

const C = PR_COLORS;

// 3 sample Taste records — newest first.
const SAMPLE_TASTES = [
  { id: "t3", date: "2026-06-20", version: "v3", genre: "dark tribal house", emotional_target: "euphoric dread", ending_type: "cold stop", groove: "syncopated 4-on-floor", kick_bass: "punchy sub", vocal_style: "raspy chant", atmosphere: "cathedral reverb", exclude: "lo-fi, muddy" },
  { id: "t2", date: "2026-06-12", version: "v2", genre: "sour-cherry lullaby", emotional_target: "tender ache", ending_type: "fade out", groove: "half-time sway", kick_bass: "soft felt", vocal_style: "breath whisper", atmosphere: "warm vinyl", exclude: "autotune, harsh" },
  { id: "t1", date: "2026-06-03", version: "v1", genre: "tribal-chrome rave", emotional_target: "manic joy", ending_type: "hard cut", groove: "breakneck breakbeat", kick_bass: "distorted 909", vocal_style: "staccato MC", atmosphere: "metallic plate", exclude: "reverb wash" },
];

const REQUIRED = ["genre", "emotional_target", "ending_type"];

function validateIntent(intent) {
  if (!intent) return { ok: false, missing: REQUIRED };
  const missing = REQUIRED.filter(k => !intent[k]);
  return { ok: missing.length === 0, missing };
}

export default function GateTab() {
  const [input, setInput] = useState(JSON.stringify({ track_name: "demo", declared_intent: null }, null, 2));
  const [status, setStatus] = useState(null);
  const [loaded, setLoaded] = useState(null); // intent being edited
  const [confirmed, setConfirmed] = useState(null);

  const check = () => {
    let rec;
    try { rec = JSON.parse(input); } catch { setStatus({ error: "Invalid JSON" }); return; }
    const intent = rec?.declared_intent;
    const v = validateIntent(intent);
    setStatus({ ok: v.ok, missing: v.missing, intent });
    if (v.ok) setLoaded(intent);
  };

  const loadTaste = (t) => {
    const { id, date, version, ...intent } = t;
    setLoaded(intent);
    setStatus({ ok: true, missing: [], intent });
    setConfirmed(null);
  };

  const field = (k) => (
    <div key={k}>
      <label className="block font-mono text-[10px] uppercase tracking-widest mb-0.5" style={{ color: C.cream + "99" }}>{k}</label>
      <input value={loaded?.[k] ?? ""} onChange={e => setLoaded({ ...loaded, [k]: e.target.value })}
        className="w-full bg-black/40 border rounded px-2 py-1 font-mono text-xs" style={{ borderColor: C.amber + "44", color: C.cream }} />
    </div>
  );

  return (
    <div className="space-y-4">
      <div>
        <label className="block font-mono text-[10px] uppercase tracking-widest mb-1" style={{ color: C.cream + "99" }}>Track record JSON (with declared_intent)</label>
        <textarea value={input} onChange={e => setInput(e.target.value)} rows={6}
          className="w-full bg-black/40 border rounded px-3 py-2 font-mono text-xs" style={{ borderColor: C.amber + "55", color: C.cream }} />
        <button onClick={check} className="mt-2 px-4 py-2 rounded font-mono text-xs uppercase tracking-widest border" style={{ borderColor: C.blue, color: C.blue, background: C.blue + "11" }}>Check Gate</button>
      </div>

      {status?.error && <p className="font-mono text-xs" style={{ color: C.vermilion }}>{status.error}</p>}

      {status && !status.ok && !status.error && (
        <div className="rounded p-3 flex items-start gap-2" style={{ background: C.vermilion + "1a", border: `1px solid ${C.vermilion}` }}>
          <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" style={{ color: C.vermilion }} />
          <div>
            <div className="font-mono text-xs font-bold uppercase tracking-widest" style={{ color: C.vermilion }}>INTENT_REQUIRED</div>
            <p className="font-mono text-[11px] mt-1" style={{ color: C.cream }}>Missing: {status.missing.join(", ")}. No verdict, no gaps, no writes until intent is confirmed.</p>
          </div>
        </div>
      )}

      {status && !status.error && (
        <div className="space-y-3">
          <div className="rounded p-3" style={{ background: C.panel, border: `1px solid ${C.amber}33` }}>
            <div className="font-mono text-[10px] uppercase tracking-widest mb-2" style={{ color: C.amber }}>Prior Intent Loader · Taste records</div>
            <div className="space-y-2">
              {SAMPLE_TASTES.map(t => (
                <button key={t.id} onClick={() => loadTaste(t)} className="w-full text-left p-2 rounded border transition-all"
                  style={{ borderColor: loaded && loaded.genre === t.genre ? C.gold : C.amber + "22", background: loaded && loaded.genre === t.genre ? C.gold + "11" : "transparent" }}>
                  <div className="flex justify-between font-mono text-[10px]" style={{ color: C.cream + "99" }}>
                    <span>{t.date} · {t.version}</span>
                    <span style={{ color: C.green }}>{t.genre}</span>
                  </div>
                  <div className="font-mono text-[11px] mt-0.5" style={{ color: C.cream }}>{t.emotional_target} · {t.ending_type}</div>
                </button>
              ))}
            </div>
          </div>

          {loaded && (
            <div className="rounded p-3 space-y-2" style={{ background: C.panel, border: `1px solid ${C.green}44` }}>
              <div className="font-mono text-[10px] uppercase tracking-widest mb-1" style={{ color: C.green }}>Edit Intent</div>
              {["genre", "emotional_target", "ending_type", "groove", "kick_bass", "vocal_style", "atmosphere", "exclude"].map(field)}
              <button onClick={() => setConfirmed(loaded)} className="mt-1 px-4 py-2 rounded font-mono text-xs uppercase tracking-widest border flex items-center gap-1.5"
                style={{ borderColor: C.green, color: C.green, background: C.green + "11" }}>
                <Check className="w-3 h-3" /> Confirm Intent
              </button>
            </div>
          )}

          {confirmed && (
            <div className="rounded p-3" style={{ background: C.green + "1a", border: `1px solid ${C.green}` }}>
              <div className="font-mono text-xs font-bold uppercase tracking-widest mb-1" style={{ color: C.green }}>✓ INTENT CONFIRMED</div>
              <pre className="font-mono text-[11px] whitespace-pre-wrap" style={{ color: C.cream }}>{JSON.stringify(confirmed, null, 2)}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}