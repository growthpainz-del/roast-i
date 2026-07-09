import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Target, Zap, CheckCircle } from 'lucide-react';
import { buildETPStatus } from '@/utils/etpProtocol';

// ETP-v1.0 Status Panel — displays real-time feedback on the current prompt
// against the three ETP rules: flagged elements, prompt gaps (Rule 1), and
// texture contradictions (Rule 3).
export default function ETPStatusPanel({ analysisData, promptText }) {
  const status = buildETPStatus(analysisData, promptText);

  if (!status) {
    // Spectral data present but no elements below 30% threshold — still show
    // the protocol badge so the user knows ETP is monitoring.
    const hasSpectral = analysisData?.has_spectral_data ||
      (analysisData?.spectral_analysis?.elements?.length > 0) ||
      (analysisData?.delta?.spectral_analysis?.elements?.length > 0);
    if (!hasSpectral) return null;
    return (
      <div className="px-3 py-2 rounded flex items-center gap-2"
        style={{ background: 'rgba(0,200,255,0.04)', border: '1px solid rgba(0,200,255,0.2)' }}>
        <Zap className="w-3 h-3 shrink-0" style={{ color: 'rgba(0,200,255,0.5)' }} />
        <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: 'rgba(0,200,255,0.5)' }}>
          ETP-v1.0 — No elements below 30% threshold
        </span>
        <CheckCircle className="w-3 h-3 ml-auto" style={{ color: '#44ff99' }} />
      </div>
    );
  }

  const hasIssues = status.contradictions.length > 0 || status.gaps.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      className="space-y-2"
    >
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 rounded"
        style={{
          background: hasIssues ? 'rgba(255,100,0,0.06)' : 'rgba(0,200,255,0.06)',
          border: hasIssues ? '1px solid rgba(255,100,0,0.3)' : '1px solid rgba(0,200,255,0.3)',
        }}>
        <Zap className="w-4 h-4 shrink-0" style={{ color: hasIssues ? '#ff6400' : '#00c8ff' }} />
        <span className="font-mono text-[10px] uppercase tracking-widest"
          style={{ color: hasIssues ? '#ff6400' : '#00c8ff' }}>
          ETP-v1.0 — Element-Targeted Prompting
        </span>
        {hasIssues ? (
          <span className="font-mono text-[10px] ml-auto" style={{ color: '#ff6400' }}>
            ⚠ {status.contradictions.length + status.gaps.length} ISSUE(S)
          </span>
        ) : (
          <CheckCircle className="w-3 h-3 ml-auto" style={{ color: '#44ff99' }} />
        )}
      </div>

      {/* Flagged Elements — below 30% relative energy */}
      {status.flagged_elements.length > 0 && (
        <div className="px-3 py-2 rounded space-y-1"
          style={{ background: 'rgba(0,200,255,0.04)', border: '1px solid rgba(0,200,255,0.15)' }}>
          <div className="flex items-center gap-1">
            <Target className="w-3 h-3" style={{ color: 'rgba(0,200,255,0.7)' }} />
            <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: 'rgba(0,200,255,0.7)' }}>
              Flagged Elements ({status.flagged_elements.length})
            </span>
          </div>
          {status.flagged_elements.map((el, i) => (
            <div key={i} className="flex items-center justify-between font-mono text-[10px] pl-4">
              <span style={{ color: 'rgba(0,200,255,0.6)' }}>{el.element}</span>
              <span style={{ color: el.relative_energy_pct < 20 ? '#ff6400' : 'rgba(0,200,255,0.5)' }}>
                {el.relative_energy_pct}%
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Prompt Gaps — Rule 1 violations: flagged elements not named in prompt */}
      {status.gaps.length > 0 && (
        <div className="px-3 py-2 rounded space-y-1"
          style={{ background: 'rgba(255,100,0,0.06)', border: '1px solid rgba(255,100,0,0.3)' }}>
          <div className="flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" style={{ color: '#ff6400' }} />
            <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: '#ff6400' }}>
              Prompt Gaps — Rule 1: Named Elements Missing ({status.gaps.length})
            </span>
          </div>
          {status.gaps.map((gap, i) => (
            <div key={i} className="font-mono text-[10px] pl-4" style={{ color: 'rgba(255,100,0,0.6)' }}>
              ✗ "{gap.element}" ({gap.relative_energy_pct}%) not found in prompt — add targeted noun phrase
            </div>
          ))}
        </div>
      )}

      {/* Texture Contradictions — Rule 3 violations */}
      {status.contradictions.length > 0 && (
        <div className="px-3 py-2 rounded space-y-1"
          style={{ background: 'rgba(255,50,50,0.06)', border: '1px solid rgba(255,50,50,0.3)' }}>
          <div className="flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" style={{ color: '#ff3232' }} />
            <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: '#ff3232' }}>
              Rule 3 Violation — Texture Contradictions ({status.contradictions.length})
            </span>
          </div>
          {status.contradictions.map((c, i) => (
            <div key={i} className="font-mono text-[10px] pl-4" style={{ color: 'rgba(255,50,50,0.6)' }}>
              ✗ "{c.contradicting_word}" contradicts declared texture "{c.texture_tag}"
            </div>
          ))}
        </div>
      )}

      {/* Clean state — all flagged elements targeted, no contradictions, no gaps */}
      {!hasIssues && status.flagged_elements.length > 0 && (
        <div className="px-3 py-1.5 rounded flex items-center gap-1"
          style={{ background: 'rgba(68,255,153,0.04)', border: '1px solid rgba(68,255,153,0.2)' }}>
          <CheckCircle className="w-3 h-3" style={{ color: '#44ff99' }} />
          <span className="font-mono text-[10px]" style={{ color: 'rgba(68,255,153,0.7)' }}>
            All flagged elements targeted · No texture contradictions · No gaps
          </span>
        </div>
      )}
    </motion.div>
  );
}