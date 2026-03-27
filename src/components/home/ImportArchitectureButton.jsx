import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { FolderOpen, Loader, ClipboardPaste, X, ChevronRight } from 'lucide-react';

const GENRE_CATEGORIES = [
  'Trap', 'Boom Bap', 'Afrobeats', 'Afro-Lofi', 'Deep House', 'House',
  'Ragamuffin', 'Dancehall', 'Folk', 'Folktronica', 'Industrial', 'Dark Americana',
  'R&B', 'Soul', 'Pop', 'Electronic', 'Ambient', 'Drill', 'Grime', 'Lo-Fi'
];

export default function ImportArchitectureButton() {
  const fileRef = useRef();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteError, setPasteError] = useState(null);

  const processJSON = async (parsed) => {
    const stateData = parsed.style_profile ? {
      project_name: parsed.project_name || 'Imported Project',
      bpm: parsed.style_profile?.bpm || 140,
      mood: parsed.style_profile?.mood || '',
      vocal_persona: parsed.style_profile?.vocal_persona || '',
      sub_genre: parsed.style_profile?.sub_genre || '',
      phonetic: parsed.phonetic_logic || { brand_tag: '', staccato_locks: [], vowel_spells: {}, hook_extension: '' },
      sections: parsed.arrangement_architecture
        ? Object.entries(parsed.arrangement_architecture).map(([key, val], i) => ({
            id: `imp-${i}`, type: key, label: key,
            energy: val.energy || '', vocal_style: val.vocal_style || '',
            production: val.production || []
          }))
        : [],
      lyrics: parsed.lyrics || '',
    } : {
      ...parsed,
      phonetic: parsed.phonetic || { brand_tag: '', staccato_locks: [], vowel_spells: {}, hook_extension: '' },
      sections: parsed.sections || [],
    };

    setStatus('AI classifying genre...');
    const classification = await base44.integrations.Core.InvokeLLM({
      prompt: `Given this music architecture data, classify it into ONE primary genre from this list: ${GENRE_CATEGORIES.join(', ')}.
Also suggest 2-3 secondary genre tags that apply.
Data: sub_genre="${stateData.sub_genre}", mood="${stateData.mood}", bpm=${stateData.bpm}, vocal_persona="${stateData.vocal_persona}"

Return JSON only.`,
      response_json_schema: {
        type: 'object',
        properties: {
          primary_genre: { type: 'string' },
          secondary_genres: { type: 'array', items: { type: 'string' } },
          genre_confidence: { type: 'number' },
          genre_note: { type: 'string' }
        }
      }
    });

    const enrichedState = { ...stateData, _genre_classification: classification };
    sessionStorage.setItem('importedArchitecture', JSON.stringify(enrichedState));
    setStatus('Loading Forge...');
    navigate(createPageUrl('Architect'));
  };

  const handleFile = async (file) => {
    if (!file) return;
    setLoading(true);
    setStatus('Reading file...');
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        await processJSON(parsed);
      } catch (e) {
        setStatus('Invalid JSON file');
        setTimeout(() => setStatus(null), 3000);
      } finally {
        setLoading(false);
      }
    };
    reader.readAsText(file);
    fileRef.current.value = '';
  };

  const handlePasteSubmit = async () => {
    setPasteError(null);
    let parsed;
    try {
      parsed = JSON.parse(pasteText.trim());
    } catch (e) {
      setPasteError('Invalid JSON — check your formatting and try again.');
      return;
    }
    setLoading(true);
    setPasteMode(false);
    setPasteText('');
    setStatus('Reading JSON...');
    try {
      await processJSON(parsed);
    } catch (e) {
      setStatus('Error processing JSON');
      setTimeout(() => setStatus(null), 3000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />

      {/* Main buttons */}
      {!pasteMode && (
        <div className="flex gap-2">
          <button
            onClick={() => !loading && fileRef.current?.click()}
            disabled={loading}
            className="flex items-center justify-center gap-2 flex-1 py-2.5 bg-transparent border border-[#00ff00]/20 text-[#00ff00]/50 font-mono text-xs rounded hover:bg-[#00ff00]/10 hover:text-[#00ff00] transition-all disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader className="w-3.5 h-3.5 animate-spin" />
                {status || 'PROCESSING...'}
              </>
            ) : (
              <>
                <FolderOpen className="w-3.5 h-3.5" />
                IMPORT JSON → FORGE
              </>
            )}
          </button>
          {!loading && (
            <button
              onClick={() => setPasteMode(true)}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-transparent border border-[#00ff00]/20 text-[#00ff00]/50 font-mono text-xs rounded hover:bg-[#00ff00]/10 hover:text-[#00ff00] transition-all"
              title="Paste JSON"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              PASTE
            </button>
          )}
        </div>
      )}

      {/* Paste modal */}
      {pasteMode && (
        <div className="border border-[#00ff00]/30 rounded-lg bg-black/80 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[#00ff00] text-xs font-bold tracking-wider flex items-center gap-2">
              <ClipboardPaste className="w-3.5 h-3.5" /> PASTE ARCHITECTURE JSON
            </span>
            <button onClick={() => { setPasteMode(false); setPasteText(''); setPasteError(null); }} className="text-[#00ff00]/40 hover:text-[#00ff00]">
              <X className="w-4 h-4" />
            </button>
          </div>
          <textarea
            value={pasteText}
            onChange={e => { setPasteText(e.target.value); setPasteError(null); }}
            placeholder='Paste your JSON here e.g. {"project_name": "...", ...}'
            rows={8}
            className="w-full bg-black border border-[#00ff00]/20 rounded px-3 py-2 font-mono text-xs text-[#00ff00]/80 focus:outline-none focus:border-[#00ff00]/50 resize-none placeholder:text-white/20"
          />
          {pasteError && <p className="font-mono text-red-400 text-xs">{pasteError}</p>}
          <div className="flex gap-2">
            <button
              onClick={handlePasteSubmit}
              disabled={!pasteText.trim()}
              className="flex items-center gap-1.5 flex-1 justify-center py-2 bg-[#00ff00]/10 border border-[#00ff00]/40 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/20 transition-all disabled:opacity-40"
            >
              <ChevronRight className="w-3.5 h-3.5" /> LOAD INTO FORGE
            </button>
            <button
              onClick={() => { setPasteMode(false); setPasteText(''); setPasteError(null); }}
              className="px-4 py-2 border border-white/10 text-white/40 font-mono text-xs rounded hover:border-white/30 transition-all"
            >
              CANCEL
            </button>
          </div>
        </div>
      )}
    </div>
  );
}