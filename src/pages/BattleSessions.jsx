import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { Swords, X, Zap } from 'lucide-react';
import LoadingState from '@/components/roast/LoadingState';
import SessionBattleResults from '@/components/battle/SessionBattleResults';

export default function BattleSessions() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pickA, setPickA] = useState(null);
  const [pickB, setPickB] = useState(null);
  const [personality, setPersonality] = useState('brutal');
  const [battling, setBattling] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        let user = null;
        try { user = await base44.auth.me(); } catch (_) {}
        const query = { session_type: 'analysis' };
        if (user?.id) query.created_by_id = user.id;
        const recs = await base44.entities.SessionLibrary.filter(query, '-created_date', 60);
        // only sessions that have an analysis + declared intent can be judged against target
        const clean = (recs || []).filter(r =>
          r.track_name &&
          !r.track_name.startsWith('[COLD_STOP_FAIL') &&
          (r.analysis_id || r.report_data?.declared_intent)
        );
        setSessions(clean);
      } catch (_) {}
      setLoading(false);
    };
    load();
  }, []);

  const chosen = (s) => pickA?.id === s.id || pickB?.id === s.id;

  const choose = (s) => {
    if (pickA?.id === s.id) { setPickA(null); return; }
    if (pickB?.id === s.id) { setPickB(null); return; }
    if (!pickA) { setPickA(s); return; }
    if (!pickB) { setPickB(s); return; }
    // both full — replace B
    setPickB(s);
  };

  const handleReset = () => { setResult(null); setError(null); };

  const handleStartBattle = async () => {
    if (!pickA || !pickB) return;
    setBattling(true); setError(null); setResult(null);
    try {
      // fetch freshest Analysis records (declared intent + metrics + detected bpm)
      const [aFull, bFull] = await Promise.all([
        pickA.analysis_id ? base44.entities.Analysis.get(pickA.analysis_id).catch(() => null) : null,
        pickB.analysis_id ? base44.entities.Analysis.get(pickB.analysis_id).catch(() => null) : null,
      ]);
      const snapshot = (sess, full) => {
        const rd = full || sess.report_data || {};
        const di = rd.declared_intent || {};
        return {
          track_name: sess.track_name,
          analysis_id: sess.analysis_id,
          target_bpm: di.bpm ?? null,
          bpm_skipped: !!di.bpm_skipped,
          detected_bpm: rd.bpm ?? rd.metrics?.detected_bpm ?? null,
          emotional_arc: di.emotional_arc || [],
          emotional_target: di.emotional_target || '',
          emotional_stage: di.emotional_stage ?? null,
          genre: di.genre || '',
          subgenre: di.subgenre || '',
          feel: di.feel || '',
          flavor_tags: di.flavor_tags || [],
          vocal_style: di.vocal_style || (di.vocal_style_tags || []),
          verdict: rd.verdict || '',
          delta_score: rd.delta?.delta_score ?? null,
          metrics: rd.metrics || {},
          suno_link: rd.suno_link || rd.spectral_analysis?.suno_link || '',
        };
      };
      const aSnap = snapshot(pickA, aFull);
      const bSnap = snapshot(pickB, bFull);

      const personalities = {
        brutal: "You are a ruthlessly honest music producer with no filter. Be savage, brutal, and merciful. Call out every miss with surgical precision and dark humor.",
        sarcastic: "You are a sarcastic, witty producer who roasts with clever wordplay and ironic praise. Use dry humor, backhanded compliments, and sardonic observations.",
        technical: "You are a technical audio engineer focused purely on measurable execution. Judge BPM accuracy and emotional-intent delivery with clinical, number-driven detail.",
      };
      const pPrompt = personalities[personality] || personalities.brutal;

      const llm = await base44.integrations.Core.InvokeLLM({
        prompt: `${pPrompt}

You are judging a ROAST BATTLE between two AI-generated tracks. The ONLY question: which one HITS ITS DECLARED TARGET BPM and EMOTIONAL INTENT better?

TRACK A: "${aSnap.track_name}"
- Declared target BPM: ${aSnap.bpm_skipped ? 'skipped (artist let roaster detect)' : aSnap.target_bpm}
- Detected BPM: ${aSnap.detected_bpm ?? 'unknown'}
- Declared emotional arc: ${aSnap.emotional_arc.join(' → ') || 'none'}
- Emotional target: ${aSnap.emotional_target || 'none'}
- Emotional stage (1-3): ${aSnap.emotional_stage ?? 'none'}
- Genre/subgenre: ${aSnap.genre} / ${aSnap.subgenre}
- Feel: ${aSnap.feel}
- Flavor tags: ${aSnap.flavor_tags.join(', ')}
- Prior roast verdict: ${aSnap.verdict || 'none'}
- Prior delta score: ${aSnap.delta_score ?? 'none'}
- Metrics: ${JSON.stringify(aSnap.metrics || {})}

TRACK B: "${bSnap.track_name}"
- Declared target BPM: ${bSnap.bpm_skipped ? 'skipped (artist let roaster detect)' : bSnap.target_bpm}
- Detected BPM: ${bSnap.detected_bpm ?? 'unknown'}
- Declared emotional arc: ${bSnap.emotional_arc.join(' → ') || 'none'}
- Emotional target: ${bSnap.emotional_target || 'none'}
- Emotional stage (1-3): ${bSnap.emotional_stage ?? 'none'}
- Genre/subgenre: ${bSnap.genre} / ${bSnap.subgenre}
- Feel: ${bSnap.feel}
- Flavor tags: ${bSnap.flavor_tags.join(', ')}
- Prior roast verdict: ${bSnap.verdict || 'none'}
- Prior delta score: ${bSnap.delta_score ?? 'none'}
- Metrics: ${JSON.stringify(bSnap.metrics || {})}

Score each track 0-100 on TWO axes and combined:
1. BPM_HIT — how close detected BPM lands on the declared target (skipped target = judge by internal tempo consistency only, cap 70).
2. EMOTIONAL_INTENT — how well the render's measured energy/metrics deliver the declared emotional arc, stage weight, and feel.
Then declare a WINNER and a savage 2-3 sentence verdict explaining why. NO TIES.`,
        response_json_schema: {
          type: "object",
          properties: {
            track_a: {
              type: "object",
              properties: {
                bpm_hit: { type: "number" },
                emotional_intent: { type: "number" },
                overall_score: { type: "number" },
                bpm_note: { type: "string" },
                emotional_note: { type: "string" },
                strengths: { type: "array", items: { type: "string" } },
                flaws: { type: "array", items: { type: "string" } },
              },
            },
            track_b: {
              type: "object",
              properties: {
                bpm_hit: { type: "number" },
                emotional_intent: { type: "number" },
                overall_score: { type: "number" },
                bpm_note: { type: "string" },
                emotional_note: { type: "string" },
                strengths: { type: "array", items: { type: "string" } },
                flaws: { type: "array", items: { type: "string" } },
              },
            },
            winner: { type: "string", enum: ["track_a", "track_b"] },
            verdict: { type: "string" },
          },
        },
      });

      setResult({ ...llm, track_a: aSnap, track_b: bSnap, personality });
    } catch (err) {
      console.error('Session battle failed:', err);
      setError(err?.message || 'Battle analysis failed. Try again.');
    } finally {
      setBattling(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <div className="max-w-2xl mx-auto px-4 py-10 md:py-12">
        <motion.header initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-8">
          <motion.div animate={{ rotate: [0, 6, -6, 0] }} transition={{ duration: 2.4, repeat: Infinity }} className="flex justify-center mb-3">
            <Swords className="w-12 h-12 text-[#00ff00]" />
          </motion.div>
          <h1 className="text-2xl md:text-3xl font-mono font-bold tracking-wider">
            <span className="text-red-500">SESSION</span>{' '}
            <span className="text-[#00ff00]">ROAST</span>{' '}
            <span className="text-orange-500">BATTLE</span>
          </h1>
          <p className="text-[#00ff00]/60 font-mono text-xs mt-2 max-w-md mx-auto">
            Pick two past roasts. AI judges which one hit its declared target BPM + emotional intent harder.
          </p>
        </motion.header>

        <AnimatePresence mode="wait">
          {battling && (
            <motion.div key="battling" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <LoadingState message="Judging both renders against their declared intent…" />
            </motion.div>
          )}

          {!battling && !result && (
            <motion.div key="setup" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-5">
              {/* Picked slots */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'TRACK A', pick: pickA, set: setPickA, color: 'red' },
                  { label: 'TRACK B', pick: pickB, set: setPickB, color: 'blue' },
                ].map(slot => (
                  <div key={slot.label} className={`bg-black/60 border rounded-lg p-3 min-h-[96px] flex flex-col justify-center ${slot.pick ? (slot.color === 'red' ? 'border-red-500/60' : 'border-blue-500/60') : 'border-[#00ff00]/20'}`}>
                    <p className={`font-mono text-[10px] mb-1 ${slot.color === 'red' ? 'text-red-500/70' : 'text-blue-500/70'}`}>{slot.label}</p>
                    {slot.pick ? (
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-bold uppercase truncate">{slot.pick.track_name}</p>
                          <p className="font-mono text-[10px] text-white/40">
                            target {slot.pick.report_data?.declared_intent?.bpm ?? '—'} · detected {slot.pick.report_data?.bpm ?? slot.pick.report_data?.metrics?.detected_bpm ?? '—'}
                          </p>
                        </div>
                        <button onClick={() => slot.set(null)} className="text-white/30 hover:text-red-500"><X className="w-4 h-4" /></button>
                      </div>
                    ) : (
                      <p className="font-mono text-[10px] text-white/30">tap a track below</p>
                    )}
                  </div>
                ))}
              </div>

              {/* Personality */}
              <div className="flex items-center gap-2 bg-black/60 border border-[#00ff00]/30 rounded-lg px-3 py-2">
                <span className="text-[#00ff00]/50 font-mono text-[10px]">PERSONALITY</span>
                <select value={personality} onChange={e => setPersonality(e.target.value)} className="bg-transparent text-[#00ff00] font-mono text-xs outline-none flex-1">
                  <option value="brutal" className="bg-black">BRUTAL</option>
                  <option value="sarcastic" className="bg-black">SARCASTIC</option>
                  <option value="technical" className="bg-black">TECHNICAL</option>
                </select>
              </div>

              {/* Session list */}
              <div className="bg-black/40 border border-[#00ff00]/15 rounded-lg p-2 max-h-[420px] overflow-y-auto">
                {loading && <p className="text-[#00ff00]/40 font-mono text-xs text-center py-6">Loading sessions…</p>}
                {!loading && sessions.length === 0 && (
                  <p className="text-[#00ff00]/40 font-mono text-xs text-center py-6">No roasts with declared intent yet — roast two tracks first.</p>
                )}
                <div className="space-y-2">
                  {sessions.map(s => {
                    const di = s.report_data?.declared_intent || {};
                    const sel = chosen(s);
                    return (
                      <button key={s.id} onClick={() => choose(s)}
                        className={`w-full text-left px-3 py-2.5 rounded border transition-all flex items-center justify-between ${sel ? 'bg-[#00ff00]/15 border-[#00ff00]/60' : 'bg-black/50 border-[#00ff00]/15 hover:border-[#00ff00]/40'}`}>
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-bold uppercase truncate">{s.track_name}</p>
                          <p className="font-mono text-[10px] text-white/40">
                            tgt {di.bpm ?? '—'} BPM · {di.emotional_target || di.emotional_arc?.[0] || 'no emotional intent'}
                          </p>
                        </div>
                        <span className={`font-mono text-[10px] ml-2 shrink-0 ${sel ? 'text-[#00ff00]' : 'text-white/30'}`}>
                          {sel ? '✓ PICKED' : 'TAP'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {pickA && pickB && (
                <motion.button initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  onClick={handleStartBattle}
                  className="w-full py-4 bg-gradient-to-r from-red-500/20 via-orange-500/20 to-[#00ff00]/20 border-2 border-[#00ff00] text-[#00ff00] font-mono font-bold rounded-xl hover:bg-[#00ff00]/10 transition-all uppercase tracking-wider flex items-center justify-center gap-2">
                  <Zap className="w-4 h-4" /> START BATTLE
                </motion.button>
              )}

              {error && (
                <div className="bg-black border-2 border-red-500/50 rounded-lg p-4 text-center">
                  <p className="text-red-500 font-mono text-xs">⚠ {error}</p>
                  <button onClick={handleReset} className="mt-3 px-4 py-2 text-red-500 border border-red-500/50 rounded font-mono text-xs hover:bg-red-500/10">[ TRY AGAIN ]</button>
                </div>
              )}
            </motion.div>
          )}

          {!battling && result && (
            <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <SessionBattleResults result={result} onReset={handleReset} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}