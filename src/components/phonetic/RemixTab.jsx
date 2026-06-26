import React, { useState } from 'react';
import { Copy, Check, AlertTriangle } from 'lucide-react';
import { PR_COLORS } from '@/utils/phoneticRoasterData';

const C = PR_COLORS;

const MUD_RISK = ["granular", "lo-fi", "lofi", "muddy", "mud", "boomy", "woolly", "hazy", "tape-saturated"];
const REVERB_CUES = ["reverb", "hall", "cathedral", "plate", "shimmer", "ambience", "echo", "delay"];
const NOOP_TERMS = ["mix", "mastered", "produced", "arranged", "good", "nice", "clean"];

function asList(v) { if (!v) return []; return Array.isArray(v) ? v : String(v).split(",").map(s => s.trim()).filter(Boolean); }

export default function RemixTab() {
  const [input, setInput] = useState(JSON.stringify({
    genre: "dark tribal house", emotional_target: "euphoric dread", ending_type: "cold stop",
    groove: "syncopated 4-on-floor", kick_bass: "punchy sub", vocal_style: "raspy chant",
    atmosphere: "cathedral reverb, granular haze", exclude: "lo-fi, muddy, autotune"
  }, null, 2));
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState("");

  const build = () => {
    let intent;
    try { intent = JSON.parse(input); } catch { setResult({ error: "Invalid JSON" }); return; }
    const genre = intent.genre || "";
    const groove = intent.groove || "";
    const kick = intent.kick_bass || "";
    const vocal = intent.vocal_style || "";
    const atmo = asList(intent.atmosphere)[0] || "";
    const exclude = asList(intent.exclude);

    const promptParts = [genre, groove, kick, vocal, atmo].filter(Boolean);
    const remix_prompt = promptParts.join(", ");

    // Flags
    const allText = [genre, groove, kick, vocal, asList(intent.atmosphere).join(" "), exclude.join(" ")].join(" ").toLowerCase();
    const mud = MUD_RISK.filter(t => allText.includes(t));
    const reverbHits = REVERB_CUES.filter(t => allText.includes(t));
    const stackedReverb = reverbHits.length >= 2 ? reverbHits : [];
    const vocals = asList(intent.vocal_style);
    const vocalConflict = vocals.length >= 2 && vocals.some(v => /rasp|scream|shout/i.test(v)) && vocals.some(v => /soft|breath|whisper|smooth/i.test(v)) ? vocals : [];
    const noop = NOOP_TERMS.filter(t => allText.includes(t));

    // remix_exclude: negatives only — exclude field + mud risk (negatives)
    const excludeOut = [...new Set([...exclude, ...mud])].filter(Boolean);

    setResult({ remix_prompt, remix_exclude: excludeOut.join(", "), mud, stackedReverb, vocalConflict, noop });
  };

  const copy = (k) => { if (result?.[k]) { navigator.clipboard.writeText(result[k]); setCopied(k); setTimeout(() => setCopied(""), 1200); } };

  const Flag = ({ label, items, color }) => items && items.length > 0 ? (
    <div className="flex items-start gap-2 font-mono text-[11px]" style={{ color }}>
      <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
      <span><b>{label}:</b> {items.join(", ")}</span>
    </div>
  ) : null;

  return (
    <div className="space-y-4">
      <div>
        <label className="block font-mono text-[10px] uppercase tracking-widest mb-1" style={{ color: C.cream + "99" }}>declared_intent JSON</label>
        <textarea value={input} onChange={e => setInput(e.target.value)} rows={8}
          className="w-full bg-black/40 border rounded px-3 py-2 font-mono text-xs" style={{ borderColor: C.amber + "55", color: C.cream }} />
        <button onClick={build} className="mt-2 px-4 py-2 rounded font-mono text-xs uppercase tracking-widest border" style={{ borderColor: C.green, color: C.green, background: C.green + "11" }}>Build Remix</button>
      </div>

      {result?.error && <p className="font-mono text-xs" style={{ color: C.vermilion }}>{result.error}</p>}

      {result && !result.error && (
        <div className="space-y-3">
          <div className="rounded p-3" style={{ background: C.panel, border: `1px solid ${C.green}55` }}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: C.green }}>remix_prompt</span>
              <button onClick={() => copy("remix_prompt")} className="flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded border" style={{ borderColor: C.green + "55", color: C.green }}>
                {copied === "remix_prompt" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} COPY
              </button>
            </div>
            <p className="font-mono text-sm" style={{ color: C.cream }}>{result.remix_prompt}</p>
          </div>

          <div className="rounded p-3" style={{ background: C.panel, border: `1px solid ${C.vermilion}55` }}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: C.vermilion }}>remix_exclude</span>
              <button onClick={() => copy("remix_exclude")} className="flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded border" style={{ borderColor: C.vermilion + "55", color: C.vermilion }}>
                {copied === "remix_exclude" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} COPY
              </button>
            </div>
            <p className="font-mono text-sm" style={{ color: C.cream }}>{result.remix_exclude || "—"}</p>
          </div>

          <div className="rounded p-3 space-y-1.5" style={{ background: C.panel, border: `1px solid ${C.amber}33` }}>
            <div className="font-mono text-[10px] uppercase tracking-widest mb-1" style={{ color: C.amber }}>Flags</div>
            <Flag label="Mud-risk terms" items={result.mud} color={C.vermilion} />
            <Flag label="Stacked reverb cues" items={result.stackedReverb} color={C.amber} />
            <Flag label="Vocal conflicts" items={result.vocalConflict} color={C.purple} />
            <Flag label="No-op mix terms" items={result.noop} color={C.blue} />
            {!result.mud.length && !result.stackedReverb.length && !result.vocalConflict.length && !result.noop.length &&
              <p className="font-mono text-[11px]" style={{ color: C.green }}>✓ No flags — prompt is clean.</p>}
          </div>
        </div>
      )}
    </div>
  );
}