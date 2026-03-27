import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { FolderOpen, Loader } from 'lucide-react';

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

  const handleFile = async (file) => {
    if (!file) return;
    setLoading(true);
    setStatus('Reading file...');

    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);

        // Normalize to architect state format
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

        // AI genre classification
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

        // Attach genre classification to state
        const enrichedState = {
          ...stateData,
          _genre_classification: classification,
        };

        sessionStorage.setItem('importedArchitecture', JSON.stringify(enrichedState));
        setStatus('Loading Forge...');
        navigate(createPageUrl('Architect'));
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

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />
      <button
        onClick={() => !loading && fileRef.current?.click()}
        disabled={loading}
        className="flex items-center justify-center gap-2 w-full py-2.5 bg-transparent border border-[#00ff00]/20 text-[#00ff00]/50 font-mono text-xs rounded hover:bg-[#00ff00]/10 hover:text-[#00ff00] transition-all disabled:opacity-60"
      >
        {loading ? (
          <>
            <Loader className="w-3.5 h-3.5 animate-spin" />
            {status || 'PROCESSING...'}
          </>
        ) : (
          <>
            <FolderOpen className="w-3.5 h-3.5" />
            📂 IMPORT ARCHITECTURE JSON → FORGE
          </>
        )}
      </button>
    </div>
  );
}