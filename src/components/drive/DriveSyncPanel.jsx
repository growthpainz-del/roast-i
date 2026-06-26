import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { FolderTree, Save, RefreshCw, AlertTriangle, Check, ShieldCheck, FileDown } from 'lucide-react';

// Admin-only Google Drive sync panel for the GrowthpAInz/Roaster folder tree.
// Auto-pulls spectral_<track>.json from Spectral/ on mount; merges into the roast.
// Enforces Archetypes/ overwrite protection (confirm before overwrite).
export default function DriveSyncPanel({ roastData, onSpectralMerged }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [folders, setFolders] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [spectralStatus, setSpectralStatus] = useState(null);
  const [archetypeBlocked, setArchetypeBlocked] = useState(null);

  const trackName = roastData?.track_name;

  useEffect(() => {
    base44.auth.me().then(u => setIsAdmin(u?.role === 'admin')).catch(() => {});
  }, []);

  // Auto-pull spectral STATUS for this track on mount / track change.
  // Status-only — does NOT merge into the roast. Merging is an explicit user action.
  useEffect(() => {
    if (!isAdmin || !trackName) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await base44.functions.invoke('driveRoasterSync', { mode: 'pull_spectral', track_name: trackName });
        if (cancelled) return;
        setSpectralStatus(res.data || res);
      } catch (e) {
        setSpectralStatus({ found: false, warning: 'SPECTRAL_DATA_MISSING', error: e.message });
      }
    })();
    return () => { cancelled = true; };
  }, [isAdmin, trackName]);

  if (!isAdmin) return null;

  const call = async (label, payload) => {
    setBusy(label); setMsg('');
    try {
      const res = await base44.functions.invoke('driveRoasterSync', payload);
      return res.data || res;
    } catch (e) {
      setMsg(`✗ ${e.message}`);
      return null;
    } finally { setBusy(''); }
  };

  const ensureFolders = async () => {
    const d = await call('folders', { mode: 'ensure_folders' });
    if (d?.status === 'ok') { setFolders(d.folders); setMsg('✓ Folder tree ready'); }
  };

  const saveSpectral = async () => {
    if (!roastData?.spectral_analysis) { setMsg('✗ No spectral_analysis on this roast to save'); return; }
    const d = await call('spectral', { mode: 'save', kind: 'spectral', track_name: trackName, data: roastData.spectral_analysis });
    if (d?.status === 'ok') setMsg(`✓ Saved ${d.fileName}`);
  };

  const saveIntent = async (force) => {
    const d = await call('intent', { mode: 'save', kind: 'intent', track_name: trackName, data: roastData?.declared_intent || {}, force });
    if (d?.blocked) { setArchetypeBlocked(d); setMsg('⚠ Archetype exists — confirm to overwrite'); return; }
    if (d?.status === 'ok') { setArchetypeBlocked(null); setMsg(`✓ Saved ${d.fileName}${d.overwritten ? ' (overwritten)' : ''}`); }
  };

  const saveSession = async () => {
    const d = await call('session', { mode: 'save', kind: 'session', track_name: trackName, data: roastData });
    if (d?.status === 'ok') setMsg(`✓ Saved ${d.fileName}`);
  };

  const refreshPull = async () => {
    const d = await call('pull', { mode: 'pull_spectral', track_name: trackName });
    if (d) setSpectralStatus(d);
  };

  // Explicit merge — only when the user chooses to inject the pulled spectral sheet.
  const mergeSpectral = () => {
    if (spectralStatus?.found && spectralStatus?.data && onSpectralMerged) {
      onSpectralMerged(spectralStatus.data);
      setMsg('✓ Spectral merged into roast');
    }
  };

  const btn = (label, onClick, Icon, disabled) => (
    <button
      onClick={onClick}
      disabled={disabled || busy !== ''}
      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded border font-mono text-[11px] uppercase tracking-wider transition-all bg-black/40 border-[#00ff00]/30 text-[#00ff00]/80 hover:border-[#00ff00]/60 hover:text-[#00ff00] disabled:opacity-40"
    >
      <Icon className="w-3 h-3" /> {label}
    </button>
  );

  return (
    <div className="bg-black rounded p-4 space-y-3" style={{ border: '1px dashed rgba(204,255,0,0.3)' }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FolderTree className="w-4 h-4 text-[#CCFF00]" />
          <h3 className="text-[#CCFF00] font-mono text-xs font-bold tracking-widest uppercase">Drive Sync</h3>
          <span className="font-mono text-[9px] text-[#CCFF00]/40">admin</span>
        </div>
        <button onClick={ensureFolders} disabled={busy === 'folders'} className="flex items-center gap-1 px-2 py-1 rounded font-mono text-[10px] border border-[#CCFF00]/40 text-[#CCFF00] hover:bg-[#CCFF00]/10 disabled:opacity-50">
          <FolderTree className="w-3 h-3" /> {folders ? 'REFRESH FOLDERS' : 'CREATE FOLDERS'}
        </button>
      </div>

      {/* Folder tree status */}
      <div className="flex flex-wrap gap-2 font-mono text-[10px]">
        {['Spectral', 'Archetypes', 'Sessions'].map(f => (
          <span key={f} className="px-2 py-0.5 rounded border border-[#00ff00]/20 text-[#00ff00]/60">
            {folders ? <><Check className="w-2.5 h-2.5 inline mr-1" />{f}</> : f.toLowerCase()}
          </span>
        ))}
      </div>

      {/* Spectral auto-pull status */}
      <div className="px-3 py-2 rounded flex items-center gap-2" style={{ background: 'rgba(204,255,0,0.04)', border: '1px solid rgba(204,255,0,0.15)' }}>
        {spectralStatus?.found ? (
          <span className="font-mono text-[10px] text-[#00ff00] flex items-center gap-1.5">
            <Check className="w-3 h-3" /> SPECTRAL PULLED: {spectralStatus.fileName}
          </span>
        ) : (
          <span className="font-mono text-[10px] text-yellow-300 flex items-center gap-1.5">
            <AlertTriangle className="w-3 h-3" /> {spectralStatus?.warning || 'SPECTRAL_DATA_MISSING'} — no spectral_{(trackName||'').toLowerCase().replace(/[^a-z0-9]+/g,'_')}.json in Spectral/
          </span>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          {spectralStatus?.found && (
            <button onClick={mergeSpectral} className="px-2 py-0.5 rounded font-mono text-[10px] border border-[#00ff00]/50 text-[#00ff00] hover:bg-[#00ff00]/10 flex items-center gap-1">
              <Check className="w-3 h-3" /> MERGE
            </button>
          )}
          <button onClick={refreshPull} disabled={busy === 'pull'} className="px-2 py-0.5 rounded font-mono text-[10px] border border-[#CCFF00]/30 text-[#CCFF00]/70 hover:bg-[#CCFF00]/10 disabled:opacity-50 flex items-center gap-1">
            <RefreshCw className={`w-3 h-3 ${busy === 'pull' ? 'animate-spin' : ''}`} /> RE-PULL
          </button>
        </div>
      </div>

      {/* Save actions */}
      <div className="grid grid-cols-3 gap-2">
        {btn('SPECTRAL', saveSpectral, Save, !roastData?.spectral_analysis)}
        {btn('INTENT', () => saveIntent(false), ShieldCheck, !roastData?.declared_intent)}
        {btn('SESSION', saveSession, FileDown, !roastData)}
      </div>

      {/* Archetype overwrite confirmation */}
      {archetypeBlocked && (
        <div className="px-3 py-2 rounded flex items-center gap-2" style={{ background: 'rgba(255,180,0,0.08)', border: '1px solid rgba(255,180,0,0.4)' }}>
          <AlertTriangle className="w-3.5 h-3.5 text-yellow-400" />
          <span className="font-mono text-[10px] text-yellow-300 flex-1">
            Archetype "{archetypeBlocked.existing?.name}" already exists. Overwrite?
          </span>
          <button onClick={() => saveIntent(true)} disabled={busy === 'intent'} className="px-2 py-1 rounded font-mono text-[10px] border border-yellow-400/50 text-yellow-300 hover:bg-yellow-400/10 disabled:opacity-50">
            CONFIRM OVERWRITE
          </button>
          <button onClick={() => setArchetypeBlocked(null)} className="px-2 py-1 rounded font-mono text-[10px] border border-white/20 text-white/50 hover:bg-white/5">
            CANCEL
          </button>
        </div>
      )}

      {msg && <p className="font-mono text-[10px] text-[#CCFF00]/70">{msg}</p>}
    </div>
  );
}