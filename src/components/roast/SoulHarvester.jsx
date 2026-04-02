import React, { useState } from 'react';
import { Zap, Grid, Brain, Scissors, Save, ChevronDown, Lock, Unlock } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import { syncPhonetics } from '@/hooks/usePhoneticSync';

const PSYCHO_TAGS = ['Hypnotic', 'Aggressive', 'Disorienting', 'Seductive', 'Glitchy', 'Electric'];
const HARVEST_QUALITY = ['Fresh', 'Cooked', 'Powerful', 'Transcendent'];
const SOMATIC_TAGS = ['Chest Thud', 'Spine Tingle', 'Jaw Drop', 'Gut Punch', 'Ear Worm', 'Body Lock'];

function ScoreMeter({ score, onChange }) {
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: 10 }).map((_, i) => (
        <button
          key={i}
          onClick={() => onChange(i + 1)}
          className={`w-5 h-7 rounded-sm transition-all font-mono text-[9px] font-bold ${
            i < score
              ? i < 4 ? 'bg-green-500/80 text-black' : i < 7 ? 'bg-yellow-400/80 text-black' : 'bg-red-500/80 text-black'
              : 'bg-white/10 text-white/20'
          }`}
        >
          {i + 1}
        </button>
      ))}
    </div>
  );
}

function TagRow({ tags, selected, onToggle, color = 'green' }) {
  const colorMap = {
    green: 'border-[#00ff00]/40 text-[#00ff00] bg-[#00ff00]/10',
    purple: 'border-purple-500/40 text-purple-300 bg-purple-900/20',
    yellow: 'border-yellow-400/40 text-yellow-300 bg-yellow-900/20',
  };
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map(tag => (
        <button
          key={tag}
          onClick={() => onToggle(tag)}
          className={`font-mono text-[10px] px-2 py-1 rounded border transition-all ${
            selected.includes(tag)
              ? colorMap[color]
              : 'border-white/10 text-white/30 hover:border-white/30'
          }`}
        >
          {tag}
        </button>
      ))}
    </div>
  );
}

function PhoneticRow({ entry, bpm, onOverride, onSomaticTag, onScore, onSyncTag }) {
  const [expanded, setExpanded] = useState(false);
  const syncPct = Math.round(((bpm % entry.phonetic.length) / bpm) * 100 + 50);
  const locked = syncPct >= 70;

  return (
    <div className={`border rounded-lg overflow-hidden transition-all ${
      entry.harvested ? 'border-[#00ff00]/40 bg-[#00ff00]/5' : 'border-white/10 bg-black/40'
    }`}>
      <div
        className="flex items-center justify-between px-3 py-2 cursor-pointer"
        onClick={() => setExpanded(v => !v)}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className={`font-mono text-xs font-bold ${entry.isCustom ? 'text-yellow-300' : 'text-[#00ff00]'}`}>
            {entry.isCustom ? '✦' : '◆'} {entry.phonetic}
          </span>
          {entry.override && (
            <span className="font-mono text-[9px] text-purple-300/70">→ {entry.override}</span>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-mono text-[9px] text-white/30">{syncPct}% sync</span>
          {locked ? <Lock className="w-3 h-3 text-[#00ff00]/60" /> : <Unlock className="w-3 h-3 text-white/20" />}
          <ChevronDown className={`w-3.5 h-3.5 text-white/30 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </div>

      {expanded && (
        <div className="px-3 pb-3 space-y-3 border-t border-white/5 pt-3">
          {/* Psychoacoustic Score */}
          <div>
            <p className="font-mono text-[9px] text-white/30 mb-1.5 tracking-widest uppercase">Psychoacoustic Score</p>
            <ScoreMeter score={entry.score || 5} onChange={v => onScore(entry.id, v)} />
          </div>

          {/* Vibe Tags */}
          <div>
            <p className="font-mono text-[9px] text-white/30 mb-1.5 tracking-widest uppercase">Vibe Tags</p>
            <TagRow tags={PSYCHO_TAGS} selected={entry.vibeTags || []} onToggle={tag => onSyncTag(entry.id, 'vibeTags', tag)} color="green" />
          </div>

          {/* Somatic Tags */}
          <div>
            <p className="font-mono text-[9px] text-white/30 mb-1.5 tracking-widest uppercase">Somatic Impact</p>
            <TagRow tags={SOMATIC_TAGS} selected={entry.somaticTags || []} onToggle={tag => onSyncTag(entry.id, 'somaticTags', tag)} color="purple" />
          </div>

          {/* Machete Override */}
          <div>
            <p className="font-mono text-[9px] text-white/30 mb-1.5 tracking-widest uppercase">Machete Override</p>
            <input
              value={entry.override || ''}
              onChange={e => onOverride(entry.id, e.target.value)}
              placeholder="e.g. FIISSSSS-T HARD"
              className="w-full bg-black border border-purple-500/30 rounded px-2 py-1.5 font-mono text-xs text-purple-200 focus:outline-none focus:border-purple-400/60 placeholder:text-white/20"
            />
          </div>

          {/* Harvest Quality */}
          <div>
            <p className="font-mono text-[9px] text-white/30 mb-1.5 tracking-widest uppercase">Harvest Quality</p>
            <TagRow tags={HARVEST_QUALITY} selected={entry.quality ? [entry.quality] : []} onToggle={tag => onSyncTag(entry.id, 'quality', tag)} color="yellow" />
          </div>
        </div>
      )}
    </div>
  );
}

export default function SoulHarvester({ phonetic, lyrics, bpm = 128, onSaveHarvest }) {
  const { toast } = useToast();
  const [running, setRunning] = useState(false);
  const [entries, setEntries] = useState([]);
  const [analysed, setAnalysed] = useState(false);

  const buildInitialEntries = (detected) =>
    detected.map((p, i) => ({
      id: `ph-${i}`,
      phonetic: p,
      isCustom: false,
      override: '',
      score: 5,
      vibeTags: [],
      somaticTags: [],
      quality: '',
      harvested: false,
    }));

  const runAnalysis = async () => {
    setRunning(true);
    try {
      // Build phonetic list from vowel_spells + custom_phonetics
      const auto = Object.values(phonetic?.vowel_spells || {});
      const custom = (phonetic?.custom_phonetics || []).map(p => ({ ...buildInitialEntries([p])[0], isCustom: true }));
      const autoEntries = buildInitialEntries(auto);

      // AI pre-score
      const res = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a psychoacoustic music evaluator. Given these phonetic elongations from a ${bpm} BPM track:
${[...auto, ...(phonetic?.custom_phonetics || [])].join('\n')}

Lyrics context: ${lyrics?.slice(0, 300) || '(none)'}

For each phonetic (in order), return a psychoacoustic score 1-10, primary vibe tag (one of: Hypnotic, Aggressive, Disorienting, Seductive, Glitchy, Electric), and one somatic tag (one of: Chest Thud, Spine Tingle, Jaw Drop, Gut Punch, Ear Worm, Body Lock).

Return JSON only.`,
        response_json_schema: {
          type: 'object',
          properties: {
            scores: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  score: { type: 'number' },
                  vibe: { type: 'string' },
                  somatic: { type: 'string' },
                }
              }
            }
          }
        }
      });

      const aiScores = res?.scores || [];
      const merged = [
        ...autoEntries.map((e, i) => ({
          ...e,
          score: aiScores[i]?.score || 5,
          vibeTags: aiScores[i]?.vibe ? [aiScores[i].vibe] : [],
          somaticTags: aiScores[i]?.somatic ? [aiScores[i].somatic] : [],
        })),
        ...custom,
      ];
      setEntries(merged);
      setAnalysed(true);
    } catch (e) {
      // Fallback: just load without AI scores
      const auto = Object.values(phonetic?.vowel_spells || {});
      const custom = (phonetic?.custom_phonetics || []).map(p => ({ ...buildInitialEntries([p])[0], isCustom: true }));
      setEntries([...buildInitialEntries(auto), ...custom]);
      setAnalysed(true);
    }
    setRunning(false);
  };

  const updateEntry = (id, field, value) => {
    setEntries(prev => prev.map(e => {
      if (e.id !== id) return e;
      if (field === 'vibeTags' || field === 'somaticTags') {
        const arr = e[field] || [];
        return { ...e, [field]: arr.includes(value) ? arr.filter(t => t !== value) : [...arr, value] };
      }
      if (field === 'quality') {
        return { ...e, quality: e.quality === value ? '' : value };
      }
      return { ...e, [field]: value };
    }));
  };

  const handleSave = () => {
    const library = {};
    entries.forEach(e => {
      library[e.phonetic] = {
        override: e.override || e.phonetic,
        score: e.score,
        vibeTags: e.vibeTags,
        somaticTags: e.somaticTags,
        quality: e.quality,
        isCustom: e.isCustom,
      };
    });
    if (onSaveHarvest) onSaveHarvest(library);

    // Sync all harvested entries to master DB
    syncPhonetics(entries.map(e => ({
      input_word: e.phonetic,
      phonetic_override: e.override || e.phonetic,
      source_type: 'soul_harvest',
      sonic_effect: e.vibeTags?.join(', ') || '',
      score: e.score,
    })));

    toast({ title: "Soul harvested.", description: "Tab synced. Vibe match at 100%." });
  };

  const totalEntries = entries.length;
  const harvestedCount = entries.filter(e => e.quality).length;
  const avgScore = totalEntries ? (entries.reduce((a, e) => a + (e.score || 5), 0) / totalEntries).toFixed(1) : '—';

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      {analysed && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Phonetics', value: totalEntries },
            { label: 'Avg Score', value: avgScore },
            { label: 'Harvested', value: `${harvestedCount}/${totalEntries}` },
          ].map(s => (
            <div key={s.label} className="bg-black/60 border border-[#00ff00]/20 rounded p-3 text-center">
              <p className="font-mono text-[#00ff00] text-lg font-bold">{s.value}</p>
              <p className="font-mono text-white/30 text-[9px] tracking-widest uppercase">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Run Button */}
      {!analysed && (
        <button
          onClick={runAnalysis}
          disabled={running}
          className="w-full flex items-center justify-center gap-2 py-4 bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] font-mono text-sm rounded-lg hover:bg-[#00ff00]/20 transition-all disabled:opacity-50"
        >
          <Brain className="w-5 h-5" />
          {running ? 'SCANNING PHONETICS…' : 'RUN SOUL HARVEST ANALYSIS'}
        </button>
      )}

      {running && (
        <div className="space-y-2">
          {['Auto-detecting phonetic elongations…', 'Running psychoacoustic score…', 'Syncing to BPM grid…'].map((s, i) => (
            <div key={i} className="flex items-center gap-2 font-mono text-xs text-[#00ff00]/50 animate-pulse" style={{ animationDelay: `${i * 0.3}s` }}>
              <Zap className="w-3 h-3" /> {s}
            </div>
          ))}
        </div>
      )}

      {/* BPM Grid visual */}
      {analysed && entries.length > 0 && (
        <div className="bg-black/60 border border-[#00ff00]/20 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <Grid className="w-4 h-4 text-[#00ff00]/60" />
            <span className="font-mono text-[#00ff00] text-xs font-bold tracking-wider">MECHANICAL RHYTHM SYNC — {bpm} BPM</span>
          </div>
          <div className="flex gap-1 flex-wrap">
            {entries.map((e, i) => {
              const pct = Math.round(((bpm % e.phonetic.length) / bpm) * 100 + 50);
              return (
                <div key={e.id} className="flex flex-col items-center gap-1">
                  <div
                    className="w-6 rounded-sm transition-all"
                    style={{
                      height: `${Math.max(8, pct * 0.5)}px`,
                      background: pct >= 70 ? '#00ff00' : pct >= 50 ? '#facc15' : '#ef4444',
                      opacity: 0.7,
                    }}
                    title={`${e.phonetic} — ${pct}% sync`}
                  />
                  <span className="font-mono text-[7px] text-white/20 w-6 text-center truncate">{pct}%</span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-4 mt-2">
            {[['#00ff00', '≥70% locked'], ['#facc15', '50–70% tension'], ['#ef4444', '<50% free']].map(([c, l]) => (
              <div key={l} className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-sm" style={{ background: c }} />
                <span className="font-mono text-[9px] text-white/30">{l}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Phonetic Entries */}
      {analysed && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-[#00ff00]/60" />
            <span className="font-mono text-[#00ff00] text-xs font-bold tracking-wider">PHONETIC BREAKDOWN — {entries.length} ENTRIES</span>
          </div>
          <p className="font-mono text-[9px] text-white/30">Every stretched sound, live. Let's see what the machine caught. Expand each to override.</p>
          {entries.map(entry => (
            <PhoneticRow
              key={entry.id}
              entry={entry}
              bpm={bpm}
              onOverride={(id, val) => setEntries(prev => prev.map(e => e.id === id ? { ...e, override: val } : e))}
              onScore={(id, val) => setEntries(prev => prev.map(e => e.id === id ? { ...e, score: val } : e))}
              onSyncTag={updateEntry}
            />
          ))}
        </div>
      )}

      {/* Save Harvest */}
      {analysed && (
        <button
          onClick={handleSave}
          className="w-full flex items-center justify-center gap-2 py-3 bg-[#00ff00]/20 border border-[#00ff00]/60 text-[#00ff00] font-mono text-sm font-bold rounded-lg hover:bg-[#00ff00]/30 transition-all"
        >
          <Save className="w-4 h-4" />
          SAVE HARVEST → MASTER PHONETIC LIBRARY
        </button>
      )}

      {analysed && (
        <button
          onClick={() => { setAnalysed(false); setEntries([]); }}
          className="w-full font-mono text-[9px] text-white/20 hover:text-white/40 transition-all py-1"
        >
          RE-RUN ANALYSIS
        </button>
      )}
    </div>
  );
}