import React, { useState, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Loader2, CheckCircle2, AlertCircle, Upload, FileText, ArrowLeft } from 'lucide-react';

const PLACEHOLDER = '(staccato lock)';

const JSON_EXAMPLE = '[{"phonetic_override": "Don\'Treat mee", "input_word": "Don\'t treat me"}]';
const CSV_EXAMPLE = 'phonetic_override, input_word';

export default function PhoneticRecovery() {
  const [placeholders, setPlaceholders] = useState([]);
  const [mappings, setMappings] = useState([]);
  const [matched, setMatched] = useState([]);
  const [unmatched, setUnmatched] = useState([]);
  const [loading, setLoading] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [llmLoading, setLlmLoading] = useState(false);
  const [llmProgress, setLlmProgress] = useState(0);

  const loadPlaceholders = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const all = await base44.entities.MasterPhoneticLibrary.filter(
        { input_word: PLACEHOLDER },
        '-created_date',
        500
      );
      setPlaceholders(all);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }, []);

  const parseFile = useCallback((file) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target.result;
        let parsed = [];
        if (file.name.endsWith('.json')) {
          parsed = JSON.parse(text);
        } else if (file.name.endsWith('.csv')) {
          const lines = text.split('\n').filter(l => l.trim());
          const header = lines[0].split(',').map(h => h.trim().toLowerCase());
          const ovIdx = header.indexOf('phonetic_override');
          const iwIdx = header.indexOf('input_word');
          if (ovIdx === -1 || iwIdx === -1) {
            setError('CSV must have "phonetic_override" and "input_word" columns');
            return;
          }
          parsed = lines.slice(1).map(line => {
            const cols = line.split(',');
            return {
              phonetic_override: (cols[ovIdx] || '').trim().replace(/^"|"$/g, ''),
              input_word: (cols[iwIdx] || '').trim().replace(/^"|"$/g, ''),
            };
          }).filter(r => r.phonetic_override && r.input_word);
        } else {
          setError('Upload a .json or .csv file');
          return;
        }
        setMappings(parsed);

        // Match against placeholders (case-insensitive on phonetic_override)
        const placeholderMap = new Map();
        placeholders.forEach(p => {
          const key = (p.phonetic_override || '').toLowerCase().trim();
          if (key && !placeholderMap.has(key)) placeholderMap.set(key, p);
        });

        const m = [];
        const u = [];
        parsed.forEach(row => {
          const key = (row.phonetic_override || '').toLowerCase().trim();
          const entry = placeholderMap.get(key);
          if (entry) {
            m.push({ ...entry, new_input_word: row.input_word });
          } else {
            u.push(row);
          }
        });
        setMatched(m);
        setUnmatched(u);
      } catch (err) {
        setError('Failed to parse file: ' + err.message);
      }
    };
    reader.readAsText(file);
  }, [placeholders]);

  const runRecovery = useCallback(async () => {
    setRecovering(true);
    setError(null);
    try {
      const updates = matched.map(m => ({
        id: m.id,
        input_word: m.new_input_word,
      }));
      // bulkUpdate accepts up to 500 records — we have 208 max
      await base44.entities.MasterPhoneticLibrary.bulkUpdate(updates);
      setResult({ recovered: updates.length });
      setPlaceholders(prev => prev.filter(p => !matched.find(m => m.id === p.id)));
      setMatched([]);
      setUnmatched([]);
      setMappings([]);
    } catch (e) {
      setError(e.message);
    }
    setRecovering(false);
  }, [matched]);

  const runLLMRecovery = useCallback(async () => {
    setLlmLoading(true);
    setLlmProgress(0);
    setError(null);
    setResult(null);
    setMatched([]);
    setUnmatched([]);
    try {
      const overrides = placeholders.map(p => p.phonetic_override).filter(Boolean);
      const batchSize = 50;
      const allRecovered = [];

      for (let i = 0; i < overrides.length; i += batchSize) {
        const batch = overrides.slice(i, i + batchSize);
        const numbered = batch.map((o, idx) => `${idx + 1}. ${o}`).join('\n');

        const res = await base44.integrations.Core.InvokeLLM({
          prompt: `You are a phonetic reversal expert. Given phonetic respellings of English words or phrases, derive the most likely original English word or phrase that each respelling represents.

Phonetic respellings use capitalization, hyphens, apostrophes, and creative spelling to force specific pronunciations in text-to-speech systems. Return ONLY the original English word or phrase in normal spelling, not the pronunciation guide.

Return a JSON object with a "recovered" array. Each element must have "phonetic_override" (the exact input string, copied verbatim) and "input_word" (your derived original word/phrase in normal English spelling, preserving apostrophes in contractions).

Phonetic overrides to reverse:
${numbered}`,
          response_json_schema: {
            type: "object",
            properties: {
              recovered: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    phonetic_override: { type: "string" },
                    input_word: { type: "string" }
                  },
                  required: ["phonetic_override", "input_word"]
                }
              }
            },
            required: ["recovered"]
          }
        });

        allRecovered.push(...(res.recovered || []));
        setLlmProgress(Math.min(i + batchSize, overrides.length));
      }

      // Match recovered to placeholders (case-insensitive on phonetic_override)
      const placeholderMap = new Map();
      placeholders.forEach(p => {
        const key = (p.phonetic_override || '').toLowerCase().trim();
        if (key) placeholderMap.set(key, p);
      });

      const m = [];
      const u = [];
      allRecovered.forEach(row => {
        const key = (row.phonetic_override || '').toLowerCase().trim();
        const entry = placeholderMap.get(key);
        if (entry && row.input_word?.trim()) {
          m.push({ ...entry, new_input_word: row.input_word.trim() });
        } else {
          u.push(row);
        }
      });
      setMatched(m);
      setUnmatched(u);
    } catch (e) {
      setError(e.message);
    }
    setLlmLoading(false);
  }, [placeholders]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#00ff00] font-mono p-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-2 mb-6">
          <FileText className="w-6 h-6 text-[#00ff00]" />
          <h1 className="text-xl font-bold">PHONETIC RECOVERY — input_word RESTORE</h1>
        </div>

        <Card className="bg-black border-[#00ff00]/20 p-4 mb-4">
          <p className="text-sm text-[#00ff00]/60 mb-3">
            Recovers the <span className="text-[#00ff00]">input_word</span> field on MasterPhoneticLibrary entries
            that were written with the <span className="text-yellow-500/70">"(staccato lock)"</span> placeholder.
            Upload a JSON or CSV file mapping each <span className="text-[#00ff00]/80">phonetic_override</span> to
            its real seed word.
          </p>
          <div className="text-xs text-[#00ff00]/40 space-y-1">
            <p>
              <span className="text-[#00ff00]/60">JSON format:</span>{' '}
              <code className="text-[#00ff00]/50">{JSON_EXAMPLE}</code>
            </p>
            <p>
              <span className="text-[#00ff00]/60">CSV format:</span>{' '}
              <code className="text-[#00ff00]/50">{CSV_EXAMPLE}</code>
            </p>
          </div>
        </Card>

        {error && (
          <Card className="bg-red-950/30 border-red-800 p-3 mb-4 text-red-400 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" /> {error}
          </Card>
        )}

        {/* Step 1: Load placeholders */}
        <Card className="bg-black border-[#00ff00]/20 p-4 mb-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#00ff00]">Step 1 — Load placeholder entries</p>
              <p className="text-xs text-[#00ff00]/50">
                {placeholders.length > 0
                  ? `${placeholders.length} entries with input_word = "(staccato lock)" loaded`
                  : 'Fetch all entries needing recovery from the database'}
              </p>
            </div>
            <Button size="sm" onClick={loadPlaceholders} disabled={loading}
              className="bg-[#00ff00] text-black hover:bg-[#00ff00]/80">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Load'}
            </Button>
          </div>
        </Card>

        {/* Step 2: Upload mapping file */}
        {placeholders.length > 0 && (
          <Card className="bg-black border-[#00ff00]/20 p-4 mb-4">
            <p className="text-sm font-bold text-[#00ff00] mb-2">Step 2 — Upload recovery mapping</p>
            <div className="space-y-3">
              <label className="flex items-center gap-3 cursor-pointer bg-[#00ff00]/5 border border-dashed border-[#00ff00]/30 rounded-lg p-4 hover:border-[#00ff00]/50 transition-all">
                <Upload className="w-5 h-5 text-[#00ff00]/60" />
                <span className="text-sm text-[#00ff00]/60">
                  {mappings.length > 0
                    ? `${mappings.length} mappings loaded`
                    : 'Choose .json or .csv file'}
                </span>
                <input
                  type="file"
                  accept=".json,.csv"
                  className="hidden"
                  onChange={e => e.target.files[0] && parseFile(e.target.files[0])}
                />
              </label>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-[#00ff00]/10" />
                <span className="text-xs text-[#00ff00]/30">OR</span>
                <div className="flex-1 h-px bg-[#00ff00]/10" />
              </div>

              <button
                onClick={runLLMRecovery}
                disabled={llmLoading}
                className="w-full flex items-center justify-center gap-2 bg-[#00ff00]/5 border border-[#00ff00]/30 rounded-lg p-4 hover:border-[#00ff00]/50 transition-all text-sm text-[#00ff00]/60 disabled:opacity-50"
              >
                {llmLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Deriving seed words... {llmProgress}/{placeholders.length}</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-5 h-5" />
                    <span>Derive input_word via LLM ({placeholders.length} entries)</span>
                  </>
                )}
              </button>
            </div>
          </Card>
        )}

        {/* Step 3: Preview & recover */}
        {matched.length > 0 && (
          <Card className="bg-black border-[#00ff00]/20 p-4 mb-4">
            <div className="flex items-center justify-between gap-4 mb-3">
              <div>
                <p className="text-sm font-bold text-[#00ff00]">Step 3 — Review & recover</p>
                <p className="text-xs text-[#00ff00]/50">
                  <span className="text-[#00ff00]">{matched.length} matched</span>
                  {unmatched.length > 0 && <span className="text-yellow-500/70"> · {unmatched.length} unmatched (override not found in DB)</span>}
                </p>
              </div>
              <Button size="sm" onClick={runRecovery} disabled={recovering || matched.length === 0}
                className="bg-[#00ff00] text-black hover:bg-[#00ff00]/80">
                {recovering ? <Loader2 className="w-4 h-4 animate-spin" /> : `Recover ${matched.length}`}
              </Button>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-1">
              {matched.map(m => (
                <div key={m.id} className="flex items-center gap-2 text-xs py-1 px-2 bg-[#00ff00]/5 rounded border border-[#00ff00]/10">
                  <span className="text-[#00ff00] font-bold flex-1 truncate">{m.phonetic_override}</span>
                  <ArrowLeft className="w-3 h-3 text-[#00ff00]/30 flex-shrink-0" />
                  <span className="text-[#00ff00]/60 flex-1 truncate">{m.new_input_word}</span>
                  <span className="text-[9px] text-[#00ff00]/30 flex-shrink-0">{m.source_name}</span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Result */}
        {result && (
          <Card className="bg-[#00ff00]/5 border-[#00ff00]/30 p-3 mb-4">
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="w-4 h-4 text-[#00ff00]" />
              <span className="text-[#00ff00]">Recovered {result.recovered} entries — input_word restored.</span>
            </div>
          </Card>
        )}

        {/* Unmatched overrides (for reference) */}
        {unmatched.length > 0 && (
          <Card className="bg-black border-yellow-500/20 p-4">
            <p className="text-sm font-bold text-yellow-500/70 mb-2">
              Unmapped overrides ({unmatched.length} — not found in placeholder set)
            </p>
            <div className="max-h-40 overflow-y-auto space-y-1">
              {unmatched.map((u, i) => (
                <div key={i} className="flex items-center gap-2 text-xs py-0.5">
                  <span className="text-yellow-500/50 flex-1 truncate">{u.phonetic_override}</span>
                  <ArrowLeft className="w-3 h-3 text-yellow-500/20" />
                  <span className="text-yellow-500/40 flex-1 truncate">{u.input_word}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}