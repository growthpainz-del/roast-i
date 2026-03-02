import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, X, ChevronRight, GitCompare, Download, Shield, Lock } from 'lucide-react';
import { ARCHITECTURES } from './ArchitectureSwitcher';
import { base44 } from '@/api/base44Client';

const REGISTRY = ARCHITECTURES.filter(a => a.id !== 'none').map((a, i) => ({
  ...a,
  privateSessionId: `${a.id.toUpperCase()}-REX${(i + 1).toString().padStart(3, '0')}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
}));

function HoveredMask({ id }) {
  const [revealed, setRevealed] = useState(false);
  const masked = id.split('-')[0] + '-***';
  return (
    <span
      onMouseEnter={() => setRevealed(true)}
      onMouseLeave={() => setRevealed(false)}
      className="font-mono text-[10px] px-2 py-0.5 transition-all cursor-default"
      style={{
        background: '#0a0a0a',
        border: `1px solid ${revealed ? '#CCFF00' : '#333'}`,
        color: '#CCFF00',
        letterSpacing: '2px',
        boxShadow: 'inset 0 0 5px #000',
        borderRadius: 2,
      }}
    >
      {revealed ? id : masked}
    </span>
  );
}

export default function BibleLog({ analyses = [], onCompare }) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeTab, setActiveTab] = useState('REGISTRY');
  const [passcode, setPasscode] = useState('');
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [showPasscodeInput, setShowPasscodeInput] = useState(false);
  const [exportStatus, setExportStatus] = useState(null);
  const ADMIN_PASSCODE = 'REX75';

  const handlePasscodeSubmit = () => {
    if (passcode === ADMIN_PASSCODE) {
      setAdminUnlocked(true);
      setShowPasscodeInput(false);
      setPasscode('');
    } else {
      setPasscode('');
    }
  };

  const handleSeverance = async () => {
    setExportStatus('pulling');
    try {
      const [architectures, sessions] = await Promise.all([
        base44.entities.ArchitectureManifest.list(),
        base44.entities.Analysis.list(),
      ]);
      const trunk = {
        timestamp: new Date().toISOString(),
        version: 'REX_75_TRUNK',
        architect: 'Rex_v2.1',
        payload: { architectures, sessions },
      };
      const blob = new Blob([JSON.stringify(trunk, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `BASE44_TRUNK_${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportStatus('done');
      setTimeout(() => setExportStatus(null), 3000);
    } catch (err) {
      setExportStatus('error');
      setTimeout(() => setExportStatus(null), 3000);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : prev.length < 2 ? [...prev, id] : [prev[1], id]
    );
  };

  const handleCompare = () => {
    if (selectedIds.length === 2 && onCompare) {
      const [a, b] = selectedIds.map(id => analyses.find(x => x.id === id));
      onCompare(a, b);
    }
  };

  return (
    <>
      {/* Trigger button */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 px-4 py-2 bg-black/60 border border-[#00ff00]/30 
                   text-[#00ff00] font-mono text-xs rounded hover:border-[#00ff00]/60 transition-all"
      >
        <BookOpen className="w-4 h-4" />
        BIBLE LOG
        {analyses.length > 0 && (
          <span className="bg-[#00ff00]/20 text-[#00ff00] rounded px-1">{analyses.length}</span>
        )}
      </motion.button>

      {/* Side panel */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-black/50 z-40"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 h-full w-80 bg-[#0a0a0a] border-l border-[#00ff00]/20 z-50 flex flex-col"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-[#00ff00]/20">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#00ff00]" />
                  <span className="text-[#00ff00] font-mono text-sm font-bold">CREATIVE BIBLE</span>
                </div>
                <button onClick={() => setIsOpen(false)} className="text-[#00ff00]/50 hover:text-[#00ff00]">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Compare controls */}
              {selectedIds.length === 2 && (
                <div className="p-3 bg-cyan-500/10 border-b border-cyan-500/20">
                  <button
                    onClick={handleCompare}
                    className="w-full flex items-center justify-center gap-2 py-2 bg-cyan-500/20 
                               border border-cyan-500/40 text-cyan-400 font-mono text-xs rounded 
                               hover:bg-cyan-500/30 transition-all"
                  >
                    <GitCompare className="w-3 h-3" />
                    COMBAT MODE: COMPARE
                  </button>
                </div>
              )}
              {selectedIds.length === 1 && (
                <div className="p-3 border-b border-[#00ff00]/10">
                  <p className="text-[#00ff00]/40 font-mono text-[10px] text-center">Select one more to compare</p>
                </div>
              )}

              {/* Tab: Registry | Sessions | Admin */}
              <div className="flex border-b border-[#00ff00]/20">
                {['REGISTRY', 'SESSIONS', '⚙'].map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 py-2 font-mono text-[10px] uppercase tracking-widest transition-all ${
                      activeTab === tab
                        ? 'text-[#CCFF00] border-b-2 border-[#CCFF00]'
                        : 'text-[#00ff00]/30 hover:text-[#00ff00]/60'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {/* Registry tab */}
              {activeTab === 'REGISTRY' && (
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {REGISTRY.map((arch, i) => (
                    <motion.div
                      key={arch.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.06 }}
                      className="pb-3 border-b border-[#1a1a1a]"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-white font-mono text-sm">{arch.label}</span>
                        <span
                          className="font-mono text-[10px] px-2 py-0.5 text-black font-bold"
                          style={{ background: '#CCFF00', boxShadow: '0 0 10px rgba(204,255,0,0.4)' }}
                        >
                          {arch.swaggerRating}/10
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[#444] font-mono text-[10px] uppercase tracking-tighter">Session:</span>
                        <HoveredMask id={arch.privateSessionId} />
                      </div>
                      <p className="text-[#555] font-mono text-[9px] uppercase italic">Engine: {arch.engineType}</p>
                    </motion.div>
                  ))}
                </div>
              )}

              {/* Sessions tab */}
              {activeTab === 'SESSIONS' && (
                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {analyses.length === 0 ? (
                    <div className="text-center py-12">
                      <p className="text-[#00ff00]/30 font-mono text-xs">No revisions logged yet.</p>
                      <p className="text-[#00ff00]/20 font-mono text-[10px] mt-1">Upload a track to begin.</p>
                    </div>
                  ) : (
                    analyses.map((a, i) => {
                      const isSelected = selectedIds.includes(a.id);
                      const masteryScore = a.metrics ? Math.round(
                        Object.values(a.metrics).reduce((s, v) => s + (v <= 1 ? v * 100 : v), 0) /
                        Object.keys(a.metrics).length
                      ) : null;
                      return (
                        <motion.div
                          key={a.id}
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.05 }}
                          onClick={() => toggleSelect(a.id)}
                          className={`p-3 border cursor-pointer transition-all ${
                            isSelected
                              ? 'border-cyan-500/60 bg-cyan-500/10'
                              : 'border-[#00ff00]/20 bg-black/40 hover:border-[#00ff00]/40'
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                              <p className="text-white font-mono text-xs truncate">{a.track_name}</p>
                              <p className="text-[#00ff00]/40 font-mono text-[10px] mt-0.5">
                                {new Date(a.created_date).toLocaleDateString()}
                              </p>
                              {a.verdict && (
                                <p className="text-white/40 font-mono text-[9px] mt-1 line-clamp-2">{a.verdict}</p>
                              )}
                            </div>
                            <div className="ml-2 flex flex-col items-end gap-1">
                              {masteryScore !== null && (
                                <span className={`font-mono text-xs font-bold ${
                                  masteryScore >= 80 ? 'text-cyan-400' : masteryScore >= 60 ? 'text-[#00ff00]' : 'text-red-400'
                                }`}>
                                  {masteryScore}%
                                </span>
                              )}
                              {isSelected && <ChevronRight className="w-3 h-3 text-cyan-400" />}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })
                  )}
                </div>
              )}
            

              {/* Admin / Severance Tab */}
              {activeTab === '⚙' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {!adminUnlocked ? (
                    <div className="flex flex-col items-center gap-4 pt-8">
                      <Shield className="w-8 h-8 text-[#CCFF00]/40" />
                      <p className="text-[#CCFF00]/60 font-mono text-xs text-center">ADMIN ZONE<br/>PASSCODE REQUIRED</p>
                      {showPasscodeInput ? (
                        <div className="w-full space-y-2">
                          <input
                            type="password"
                            value={passcode}
                            onChange={e => setPasscode(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handlePasscodeSubmit()}
                            placeholder="ENTER PASSCODE"
                            className="w-full bg-black border border-[#CCFF00]/30 text-[#CCFF00] font-mono text-xs px-3 py-2 text-center tracking-widest focus:outline-none focus:border-[#CCFF00]"
                          />
                          <button
                            onClick={handlePasscodeSubmit}
                            className="w-full py-2 font-mono text-xs tracking-widest uppercase"
                            style={{ background: '#CCFF00', color: '#000' }}
                          >
                            UNLOCK
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setShowPasscodeInput(true)}
                          className="flex items-center gap-2 px-4 py-2 border border-[#CCFF00]/30 text-[#CCFF00]/60 font-mono text-xs hover:border-[#CCFF00]/60 transition-all"
                        >
                          <Lock className="w-3 h-3" /> ENTER ADMIN
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-[#CCFF00]" />
                        <span className="text-[#CCFF00] font-mono text-xs tracking-widest">ADMIN UNLOCKED</span>
                      </div>
                      <div className="p-3 border border-[#CCFF00]/30 bg-[#CCFF00]/5 space-y-2">
                        <p className="text-[#CCFF00] font-mono text-[10px] uppercase tracking-widest">EXPORT MANIFEST</p>
                        <p className="text-[#555] font-mono text-[9px]">Download all ArchitectureManifest records as a local blueprint JSON file.</p>
                        <button
                          onClick={async () => {
                            const manifests = await base44.entities.ArchitectureManifest.list();
                            const blob = new Blob([JSON.stringify({ timestamp: new Date().toISOString(), manifests }, null, 2)], { type: 'application/json' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `CREATIVE_BIBLE_MANIFESTS_${Date.now()}.json`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="w-full flex items-center justify-center gap-2 py-2 font-mono text-xs uppercase tracking-widest transition-all"
                          style={{ background: '#0a1a00', border: '1px solid #CCFF00', color: '#CCFF00' }}
                        >
                          <Download className="w-3 h-3" />
                          DOWNLOAD BLUEPRINTS
                        </button>
                      </div>

                      <div className="p-3 border border-red-500/30 bg-red-500/5 space-y-2">
                        <p className="text-red-400 font-mono text-[10px] uppercase tracking-widest">MASTER SEVERANCE</p>
                        <p className="text-[#555] font-mono text-[9px]">Pulls all ArchitectureManifest + Analysis records into a local JSON trunk file.</p>
                        <button
                          onClick={handleSeverance}
                          disabled={exportStatus === 'pulling'}
                          className="w-full flex items-center justify-center gap-2 py-2 font-mono text-xs uppercase tracking-widest transition-all disabled:opacity-50"
                          style={{ background: exportStatus === 'done' ? '#00ff00' : '#1a0000', border: '1px solid #ff3333', color: exportStatus === 'done' ? '#000' : '#ff3333' }}
                        >
                          <Download className="w-3 h-3" />
                          {exportStatus === 'pulling' ? 'PULLING DATA...' : exportStatus === 'done' ? 'TRUNK SAVED ✓' : exportStatus === 'error' ? 'PULL FAILED' : 'EXECUTE SEVERANCE'}
                        </button>
                      </div>
                      <button
                        onClick={() => { setAdminUnlocked(false); setShowPasscodeInput(false); }}
                        className="w-full py-1 text-[#333] font-mono text-[9px] hover:text-[#555] transition-all"
                      >
                        LOCK ADMIN
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Footer */}
              <div className="p-3 border-t border-[#00ff00]/20">
                <p className="text-[#00ff00]/30 font-mono text-[9px] text-center">
                  SELECT 2 REVISIONS FOR COMBAT MODE
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}