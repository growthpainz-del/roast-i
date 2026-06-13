import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import { BarChart2, Shield, AlertTriangle, TrendingUp, ChevronDown, ChevronUp } from 'lucide-react';

export default function AGTLPatternReport() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const generateReport = async () => {
    setLoading(true);
    const res = await base44.functions.invoke('agtlEngine', { action: 'generate_pattern_report' });
    setReport(res.data?.pattern_report);
    setOpen(true);
    setLoading(false);
  };

  return (
    <div className="border border-[#00ff00]/20 rounded bg-black/60 font-mono">
      <button
        onClick={() => open ? setOpen(false) : (report ? setOpen(true) : generateReport())}
        className="w-full flex items-center justify-between p-3 text-[#00ff00]/70 hover:text-[#00ff00] transition-colors"
      >
        <div className="flex items-center gap-2">
          <BarChart2 className="w-4 h-4" />
          <span className="text-xs font-bold">PATTERN INTELLIGENCE REPORT</span>
          {report && <span className="text-xs opacity-40">{report.current_protocol}</span>}
        </div>
        <div className="flex items-center gap-2">
          {!report && (
            <button
              onClick={e => { e.stopPropagation(); generateReport(); }}
              className="text-[10px] border border-[#00ff00]/30 px-2 py-0.5 rounded hover:bg-[#00ff00]/10"
            >
              GENERATE
            </button>
          )}
          {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </div>
      </button>

      <AnimatePresence>
        {open && report && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 space-y-4 border-t border-[#00ff00]/10 pt-3">
              
              {/* Top Recurring Gaps */}
              <div>
                <div className="flex items-center gap-2 text-red-400 text-xs mb-2">
                  <AlertTriangle className="w-3 h-3" />
                  <span className="font-bold">TOP RECURRING GAPS</span>
                </div>
                {report.top_recurring_gaps?.length > 0 ? report.top_recurring_gaps.map((g, i) => (
                  <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-[#00ff00]/5">
                    <span className="text-[#00ff00]/70">{g.gap_type?.replace(/_/g, ' ')}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-yellow-400/60">{g.severity}</span>
                      <span className="text-[#00ff00]/40">×{g.count}</span>
                    </div>
                  </div>
                )) : <div className="text-xs text-[#00ff00]/30">No patterns logged yet.</div>}
              </div>

              {/* Top Confirmed Fixes */}
              <div>
                <div className="flex items-center gap-2 text-green-400 text-xs mb-2">
                  <Shield className="w-3 h-3" />
                  <span className="font-bold">TOP CONFIRMED FIXES</span>
                </div>
                {report.top_confirmed_fixes?.length > 0 ? report.top_confirmed_fixes.map((f, i) => (
                  <div key={i} className="text-xs py-1 border-b border-[#00ff00]/5">
                    <div className="text-[#00ff00]/70">{f.gap_type?.replace(/_/g, ' ')}</div>
                    <div className="text-green-400/60 text-[10px] mt-0.5">{f.fix_tag} · closed {f.closed_count}×</div>
                  </div>
                )) : <div className="text-xs text-[#00ff00]/30">No confirmed fixes yet.</div>}
              </div>

              {/* Suno Ceilings */}
              {report.suno_ceilings?.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 text-blue-400 text-xs mb-2">
                    <TrendingUp className="w-3 h-3" />
                    <span className="font-bold">CONFIRMED SUNO CEILINGS</span>
                  </div>
                  {report.suno_ceilings.map((c, i) => (
                    <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-[#00ff00]/5">
                      <span className="text-blue-400/60">{c.gap_type?.replace(/_/g, ' ')}</span>
                      <span className="text-[#00ff00]/30">{c.attempts} attempts</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Emotional Stage Distribution */}
              {report.emotional_stage_distribution && Object.keys(report.emotional_stage_distribution).length > 0 && (
                <div>
                  <div className="text-[#00ff00]/50 text-xs font-bold mb-2">EMOTIONAL STAGE DISTRIBUTION</div>
                  <div className="flex gap-2 flex-wrap">
                    {Object.entries(report.emotional_stage_distribution).map(([stage, count]) => (
                      <div key={stage} className="text-xs border border-[#00ff00]/20 px-2 py-1 rounded">
                        <span className="text-[#00ff00]/50">Stage {stage}</span>
                        <span className="text-[#00ff00] ml-1">×{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Stats */}
              <div className="flex gap-4 text-xs text-[#00ff00]/30 pt-1 border-t border-[#00ff00]/10">
                <span>{report.total_scans} total scans</span>
                <span>{report.protocol_versions} protocol versions</span>
                <span>{report.current_protocol}</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {loading && (
        <div className="px-3 pb-3 text-xs text-[#00ff00]/40 animate-pulse">Generating pattern intelligence report...</div>
      )}
    </div>
  );
}