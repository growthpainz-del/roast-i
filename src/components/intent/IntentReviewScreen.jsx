import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Copy, Check, Lock, Unlock, AlertTriangle, ChevronLeft } from 'lucide-react';
import SyllableAnnotationView from './SyllableAnnotationView';
import { analyzeLyrics } from '../../utils/syllableMath';

const LOCKED_FIELDS = ['track_name', 'genre', 'bpm', 'feel', 'phonetic_system', 'deviation_is_intentional', 'ending_type'];

const TAG_COLORS = {
  '[PHONETIC_PROTECT]': 'text-cyan-400',
  '[INTENTIONAL_ARCH]': 'text-purple-400',
  '[LOCKED]': 'text-yellow-400',
  '[CANONICAL]': 'text-yellow-300',
  '[ANTI_DYNAMICS_BIAS]': 'text-orange-400',
  '[SPECTRAL_ANCHOR]': 'text-yellow-500',
};

function highlightTags(jsonStr) {
  // Replace known tags with colored spans (rendered as text in <pre>)
  return jsonStr;
}

export default function IntentReviewScreen({ intent, warnings = [], mode, onBack, onConfirm, onSwitchToWizard }) {
  const [copied, setCopied] = useState(false);
  const [isLocked, setIsLocked] = useState(!!intent?.lock_notes?.locked);
  const [lockRationale, setLockRationale] = useState('');
  const [perFieldNotes, setPerFieldNotes] = useState({});
  const [showLockForm, setShowLockForm] = useState(false);

  const finalIntent = {
    ...intent,
    schema_version: 'v2',
    lock_notes: isLocked ? {
      locked: true,
      purpose: `Canonical — supersedes all prior declared intents for "${intent.track_name}"`,
      timestamp: new Date().toISOString(),
      rationale: lockRationale || undefined,
      per_field_notes: Object.keys(perFieldNotes).length > 0 ? perFieldNotes : undefined,
    } : null,
  };

  // Remove null/undefined lock_notes if not locked
  if (!isLocked) delete finalIntent.lock_notes;

  const jsonString = JSON.stringify(finalIntent, null, 2);

  const annotations = analyzeLyrics(
    intent._lyrics || '',
    intent.bpm ? Number(intent.bpm) : null,
    intent.feel
  );

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const systemTags = [
    intent.phonetic_system && '[PHONETIC_PROTECT]',
    intent.deviation_is_intentional && '[INTENTIONAL_ARCH]',
    intent.anti_dynamics_bias_override && '[ANTI_DYNAMICS_BIAS]',
    intent.style_spec?.includes('💩') && '[SPECTRAL_ANCHOR]',
    isLocked && '[LOCKED]',
  ].filter(Boolean);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="flex items-center gap-1 font-mono text-[10px] text-[#00ff00]/40 hover:text-[#00ff00] transition-colors"
            >
              <ChevronLeft className="w-3 h-3" /> EDIT
            </button>
          )}
          <span className="font-mono text-xs text-[#00ff00] font-bold tracking-widest">
            ▸ INTENT REVIEW — {mode === 'wash' ? 'WASH PROPOSAL' : 'WIZARD OUTPUT'}
          </span>
        </div>
        <span className="font-mono text-[9px] text-[#00ff00]/30">schema_version: v2</span>
      </div>

      {/* System tag badges */}
      {systemTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {systemTags.map(tag => (
            <span key={tag} className={`font-mono text-[9px] px-2 py-0.5 border rounded ${TAG_COLORS[tag] || 'text-[#00ff00]/50'} border-current opacity-80`}>
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Wash-mode delta warning */}
      {mode === 'wash' && intent._washDelta && (
        <div className="border border-yellow-400/30 rounded p-3 bg-yellow-400/5 space-y-1">
          <span className="font-mono text-[10px] text-yellow-400 font-bold tracking-widest">▸ WASH DELTA — LOCKED FIELDS PROTECTED</span>
          <p className="font-mono text-[10px] text-yellow-300/70 leading-relaxed">{intent._washDelta}</p>
        </div>
      )}

      {/* Contradiction warnings */}
      {warnings.length > 0 && (
        <div className="space-y-2">
          {warnings.map((w, i) => (
            <div key={i} className="flex gap-2 p-3 border border-yellow-400/40 rounded bg-yellow-400/5">
              <AlertTriangle className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
              <p className="font-mono text-[11px] text-yellow-300 leading-relaxed">{w}</p>
            </div>
          ))}
          <p className="font-mono text-[10px] text-yellow-400/40">Contradictions above are soft warnings. Proceed or edit.</p>
        </div>
      )}

      {/* JSON Output */}
      <div className="relative">
        <div className="flex items-center justify-between px-3 py-1.5 bg-[#00ff00]/5 border-b border-[#00ff00]/10 rounded-t">
          <span className="font-mono text-[9px] text-[#00ff00]/40 tracking-widest">declared_intent.json</span>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 px-2 py-1 border border-[#00ff00]/30 rounded font-mono text-[9px] text-[#00ff00]/60 hover:text-[#00ff00] hover:border-[#00ff00]/60 transition-colors"
          >
            {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
            {copied ? 'COPIED' : 'COPY JSON'}
          </button>
        </div>
        <pre className="bg-black border border-[#00ff00]/20 border-t-0 rounded-b p-3 text-[#00ff00]/80 font-mono text-[10px] overflow-auto max-h-72 leading-relaxed">
          {jsonString}
        </pre>
      </div>

      {/* Syllable Math */}
      {intent._lyrics && (
        <SyllableAnnotationView
          annotations={annotations}
          bpm={intent.bpm ? Number(intent.bpm) : null}
          feel={intent.feel}
        />
      )}

      {/* Lock toggle */}
      <div className="border border-[#00ff00]/20 rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => { setIsLocked(p => !p); setShowLockForm(false); }}
          className={`w-full flex items-center justify-between px-4 py-3 transition-colors ${
            isLocked ? 'bg-yellow-400/10 hover:bg-yellow-400/15' : 'bg-black hover:bg-[#00ff00]/5'
          }`}
        >
          <div className="flex items-center gap-2">
            {isLocked
              ? <Lock className="w-4 h-4 text-yellow-400" />
              : <Unlock className="w-4 h-4 text-[#00ff00]/30" />
            }
            <span className={`font-mono text-xs font-bold tracking-widest ${isLocked ? 'text-yellow-400' : 'text-[#00ff00]/40'}`}>
              {isLocked ? '[LOCKED] — CANONICAL' : 'LOCK THIS AS CANONICAL?'}
            </span>
          </div>
          <span className={`font-mono text-[9px] ${isLocked ? 'text-yellow-300/50' : 'text-[#00ff00]/20'}`}>
            {isLocked ? 'Supersedes all prior intents for this track' : 'Click to lock'}
          </span>
        </button>

        {isLocked && (
          <div className="px-4 pb-4 pt-2 space-y-2 bg-yellow-400/5 border-t border-yellow-400/20">
            <p className="font-mono text-[9px] text-yellow-300/50">Optional: add rationale or per-field lock notes</p>
            <textarea
              value={lockRationale}
              onChange={e => setLockRationale(e.target.value)}
              placeholder="e.g. Final version after 3 revision cycles. All energy flags confirmed intentional."
              rows={2}
              className="w-full bg-black border border-yellow-400/20 rounded px-3 py-2 text-yellow-300 font-mono text-[10px] focus:border-yellow-400/60 focus:outline-none resize-none placeholder-yellow-400/20"
            />
            <div className="grid grid-cols-2 gap-2">
              {LOCKED_FIELDS.map(f => (
                <div key={f}>
                  <label className="font-mono text-[9px] text-yellow-400/40 uppercase tracking-widest">{f.replace(/_/g, ' ')}</label>
                  <input
                    type="text"
                    value={perFieldNotes[f] || ''}
                    onChange={e => setPerFieldNotes(p => ({ ...p, [f]: e.target.value }))}
                    placeholder="note (optional)"
                    className="w-full bg-black border border-yellow-400/10 rounded px-2 py-1 text-yellow-300 font-mono text-[9px] focus:border-yellow-400/40 focus:outline-none placeholder-yellow-400/15"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Action buttons */}
      <div className="flex gap-3">
        {onBack && (
          <button
            onClick={onBack}
            className="flex-1 py-2.5 border border-[#00ff00]/30 text-[#00ff00]/50 font-mono text-xs rounded hover:border-[#00ff00]/60 hover:text-[#00ff00] transition-colors"
          >
            ← EDIT
          </button>
        )}
        {mode === 'wash' && onSwitchToWizard && (
          <button
            onClick={onSwitchToWizard}
            className="flex-1 py-2.5 border border-cyan-400/30 text-cyan-400/60 font-mono text-xs rounded hover:border-cyan-400/60 hover:text-cyan-400 transition-colors"
          >
            SWITCH TO WIZARD
          </button>
        )}
        <button
          onClick={() => onConfirm(finalIntent)}
          className="flex-1 py-2.5 bg-[#00ff00]/20 border border-[#00ff00]/60 text-[#00ff00] font-mono text-xs font-bold tracking-widest uppercase rounded hover:bg-[#00ff00]/30 transition-all"
        >
          ▸ LOCK INTENT + BEGIN SCAN
        </button>
      </div>
    </motion.div>
  );
}