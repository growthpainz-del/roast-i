import React, { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { FolderOpen, Save, Upload, Trash2, ChevronRight, X, Database, HardDrive, Layers, CloudUpload } from 'lucide-react';

const DRAFT_KEY = 'architect_drafts';

function getDrafts() {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || '[]'); } catch { return []; }
}
function saveDraft(project) {
  const drafts = getDrafts().filter(d => d.arch_id !== project.arch_id);
  drafts.unshift({ ...project, savedAt: Date.now() });
  localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts.slice(0, 10)));
}
function deleteDraft(arch_id) {
  const drafts = getDrafts().filter(d => d.arch_id !== arch_id);
  localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
}

export default function ProjectVault({ currentState, onLoad }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('db'); // 'db' | 'drafts'
  const [dbProjects, setDbProjects] = useState([]);
  const [drafts, setDrafts] = useState(getDrafts);
  const [harvest, setHarvest] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const fileRef = useRef();

  const syncToDrive = async () => {
    setSyncing(true);
    setSyncMsg('');
    try {
      const res = await base44.functions.invoke('syncArchitectProjectsToDrive', {});
      const d = res.data || {};
      if (d.error) setSyncMsg(`ERR: ${d.error}`);
      else setSyncMsg(`SYNCED ${d.synced}/${d.total ?? d.synced}${d.errors?.length ? ` · ${d.errors.length} ERR` : ''}`);
    } catch (e) {
      setSyncMsg(`ERR: ${e?.message || e}`);
    }
    setSyncing(false);
  };

  const openVault = async () => {
    setOpen(true);
    setLoading(true);
    try {
      const [list, sigs] = await Promise.all([
        base44.entities.ArchitectProject.list('-created_date', 50),
        base44.entities.MarketextureSignature.list('-created_date', 50),
      ]);
      setDbProjects(list);
      setHarvest(sigs);
    } catch (e) { setDbProjects([]); setHarvest([]); }
    setLoading(false);
  };

  const saveToDb = async () => {
    setSaving(true);
    try {
      const arch_id = currentState.project_name.toLowerCase().replace(/[^a-z0-9]/g, '-');
      await base44.entities.ArchitectProject.create({
        project_name: currentState.project_name,
        project_data: currentState,
        arch_id,
        status: 'draft',
        sub_genre: currentState.sub_genre,
        bpm: currentState.bpm,
        mood: currentState.mood,
      });
      const list = await base44.entities.ArchitectProject.list('-created_date', 50);
      setDbProjects(list);
    } catch (e) { console.error(e); }
    setSaving(false);
  };

  const saveToDraft = () => {
    const arch_id = `draft-${Date.now()}`;
    saveDraft({ ...currentState, arch_id });
    setDrafts(getDrafts());
  };

  const loadProject = (data, id) => {
    // Ensure phonetic field always exists to prevent undefined errors
    const safeData = {
      ...data,
      phonetic: data.phonetic || { brand_tag: '', staccato_locks: [], vowel_spells: {}, hook_extension: '' },
      sections: data.sections || [],
    };
    onLoad(safeData, id);
    setOpen(false);
  };

  const deleteFromDb = async (id, e) => {
    e.stopPropagation();
    await base44.entities.ArchitectProject.delete(id);
    setDbProjects(prev => prev.filter(p => p.id !== id));
  };

  const removeDraft = (arch_id, e) => {
    e.stopPropagation();
    deleteDraft(arch_id);
    setDrafts(getDrafts());
  };

  const handleUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        // Support both raw state and vault-export format
        const stateData = parsed.style_profile ? {
          project_name: parsed.project_name || 'Imported Project',
          bpm: parsed.style_profile?.bpm || 140,
          mood: parsed.style_profile?.mood || '',
          vocal_persona: parsed.style_profile?.vocal_persona || '',
          sub_genre: parsed.style_profile?.sub_genre || '',
          phonetic: parsed.phonetic_logic || {},
          sections: parsed.sections || [],
          lyrics: parsed.lyrics || '',
        } : parsed;
        loadProject(stateData);
      } catch { alert('Invalid JSON file'); }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <>
      {/* Trigger button */}
      <button
        onClick={openVault}
        className="flex items-center gap-2 px-3 py-2 bg-black border border-[#00ff00]/30 text-[#00ff00]/70 font-mono text-xs rounded hover:border-[#00ff00]/60 hover:text-[#00ff00] transition-all"
      >
        <FolderOpen className="w-3.5 h-3.5" />
        VAULT
      </button>

      {/* Drawer overlay */}
      {open && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="w-full max-w-sm bg-[#0a0a0a] border-l border-[#00ff00]/20 flex flex-col h-full overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-4 border-b border-[#00ff00]/20">
              <span className="font-mono text-[#00ff00] font-bold text-sm">[ PROJECT VAULT ]</span>
              <button onClick={() => setOpen(false)} className="text-[#00ff00]/50 hover:text-[#00ff00]">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Actions */}
            <div className="px-4 py-3 border-b border-[#00ff00]/10 flex gap-2 flex-wrap">
              <button
                onClick={saveToDb}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#00ff00]/10 border border-[#00ff00]/30 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/20 transition-all disabled:opacity-50"
              >
                <Save className="w-3 h-3" />
                {saving ? 'SAVING…' : 'SAVE TO DB'}
              </button>
              <button
                onClick={saveToDraft}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-black border border-[#00ff00]/20 text-[#00ff00]/60 font-mono text-xs rounded hover:border-[#00ff00]/40 hover:text-[#00ff00] transition-all"
              >
                <HardDrive className="w-3 h-3" />
                SAVE DRAFT
              </button>
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-black border border-[#00ff00]/20 text-[#00ff00]/60 font-mono text-xs rounded hover:border-[#00ff00]/40 hover:text-[#00ff00] transition-all"
              >
                <Upload className="w-3 h-3" />
                UPLOAD JSON
              </button>
              <button
                onClick={syncToDrive}
                disabled={syncing}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#00ff00]/10 border border-[#00ff00]/30 text-[#00ff00] font-mono text-xs rounded hover:bg-[#00ff00]/20 transition-all disabled:opacity-50"
              >
                <CloudUpload className="w-3 h-3" />
                {syncing ? 'SYNCING…' : 'BACKUP TO DRIVE'}
              </button>
              <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleUpload} />
              {syncMsg && <span className="font-mono text-[10px] text-[#00ff00]/60 w-full">{syncMsg}</span>}
            </div>

            {/* Tabs */}
            <div className="flex border-b border-[#00ff00]/10">
              {['db', 'harvest', 'drafts'].map(t => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`flex-1 py-2 font-mono text-xs flex items-center justify-center gap-1.5 transition-all ${tab === t ? 'text-[#00ff00] border-b border-[#00ff00]' : 'text-[#00ff00]/40 hover:text-[#00ff00]/70'}`}
                >
                  {t === 'db' ? <><Database className="w-3 h-3" /> DB SAVED</> : t === 'harvest' ? <><Layers className="w-3 h-3" /> HARVEST ({harvest.length})</> : <><HardDrive className="w-3 h-3" /> DRAFTS ({drafts.length})</>}
                </button>
              ))}
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
              {tab === 'db' && (
                loading ? (
                  <p className="text-[#00ff00]/30 font-mono text-xs text-center py-6">LOADING VAULT…</p>
                ) : dbProjects.length === 0 ? (
                  <p className="text-[#00ff00]/30 font-mono text-xs text-center py-6">NO SAVED PROJECTS YET</p>
                ) : dbProjects.map(p => (
                  <ProjectCard
                    key={p.id}
                    name={p.project_name}
                    meta={`${p.sub_genre || '—'} · ${p.bpm || '?'} BPM`}
                    onLoad={() => loadProject(p.project_data, p.id)}
                    onDelete={(e) => deleteFromDb(p.id, e)}
                  />
                ))
              )}
              {tab === 'harvest' && (
                harvest.length === 0 ? (
                  <p className="text-[#00ff00]/30 font-mono text-xs text-center py-6">NO HARVEST SIGNATURES</p>
                ) : harvest.map(s => (
                  <ProjectCard
                    key={s.id}
                    name={s.track_name}
                    meta={`${s.arch_id} · ${s.bpm || '?'} BPM · ${s.harvest_status}`}
                    onLoad={() => loadProject({ project_name: s.track_name, bpm: s.bpm || 120, mood: s.marketexture_summary || '', sub_genre: s.arch_id, phonetic: { brand_tag: '', staccato_locks: [], vowel_spells: {}, hook_extension: '' }, sections: [] })}
                    onDelete={null}
                  />
                ))
              )}
              {tab === 'drafts' && (
                drafts.length === 0 ? (
                  <p className="text-[#00ff00]/30 font-mono text-xs text-center py-6">NO LOCAL DRAFTS</p>
                ) : drafts.map(d => (
                  <ProjectCard
                    key={d.arch_id}
                    name={d.project_name}
                    meta={`${d.sub_genre || '—'} · ${d.bpm || '?'} BPM`}
                    onLoad={() => loadProject(d)}
                    onDelete={(e) => removeDraft(d.arch_id, e)}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ProjectCard({ name, meta, onLoad, onDelete }) {
  return (
    <div
      onClick={onLoad}
      className="group flex items-center justify-between gap-2 px-3 py-3 bg-black border border-[#00ff00]/10 rounded cursor-pointer hover:border-[#00ff00]/40 hover:bg-[#00ff00]/5 transition-all"
    >
      <div className="min-w-0">
        <p className="font-mono text-white text-xs font-bold truncate">{name}</p>
        <p className="font-mono text-[#00ff00]/40 text-xs truncate">{meta}</p>
      </div>
      <div className="flex items-center gap-1 flex-shrink-0">
        {onDelete && (
          <button
            onClick={onDelete}
            className="opacity-0 group-hover:opacity-100 text-red-500/60 hover:text-red-400 transition-all p-1"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
        <ChevronRight className="w-3.5 h-3.5 text-[#00ff00]/30 group-hover:text-[#00ff00]" />
      </div>
    </div>
  );
}