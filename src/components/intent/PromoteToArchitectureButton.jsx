import React, { useState } from 'react';
import { Award, Loader2 } from 'lucide-react';
import {
  countCalibratedElements,
  totalLockElements,
  promoteIntentToArchitecture,
} from '@/lib/architectureProjection';
import { toast } from '@/components/ui/use-toast';

// §3 promote-to-architecture button with calibration gate. Disabled (faint)
// when zero lock_map elements are calibrated/locked — the gate surfaces the
// "run a spectral scan first" requirement instead of silently laundering
// guesses into the permanent registry.
export default function PromoteToArchitectureButton({ intent }) {
  const [busy, setBusy] = useState(false);
  const calibrated = countCalibratedElements(intent);
  const total = totalLockElements(intent);
  const qualifies = calibrated > 0 && !intent?.is_draft;

  const handlePromote = async (e) => {
    e.stopPropagation();
    if (!qualifies || busy) return;
    setBusy(true);
    try {
      const res = await promoteIntentToArchitecture(intent);
      if (res.error === 'no_calibrated_elements') {
        toast({
          title: 'Cannot promote',
          description: 'No calibrated lock-map elements. Run a spectral scan to calibrate first.',
          variant: 'destructive',
        });
      } else if (res.error === 'no_arch_id') {
        toast({
          title: 'Cannot promote',
          description: 'Intent has no arch_id — re-lock to mint one.',
          variant: 'destructive',
        });
      } else if (res.error) {
        toast({
          title: 'Promotion failed',
          description: res.detail || res.error,
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Architecture published',
          description: `${res.calibratedCount} calibrated element${res.calibratedCount !== 1 ? 's' : ''} → manifest${res.projectLocked ? ' · project locked' : ''}.`,
        });
      }
    } catch (err) {
      toast({
        title: 'Promotion failed',
        description: String(err?.message || err),
        variant: 'destructive',
      });
    }
    setBusy(false);
  };

  return (
    <button
      onClick={handlePromote}
      disabled={!qualifies || busy}
      title={
        qualifies
          ? `Promote to Architecture template (${calibrated}/${total} elements calibrated)`
          : 'No calibrated lock-map elements — run a spectral scan to calibrate first'
      }
      className={`px-2 py-1 font-mono text-[10px] flex items-center gap-1 transition-colors ${
        qualifies
          ? 'text-amber-400/60 hover:text-amber-300'
          : 'text-white/15 cursor-not-allowed'
      }`}
    >
      {busy ? (
        <Loader2 className="w-3 h-3 animate-spin" />
      ) : (
        <Award className="w-3 h-3" />
      )}
      <span>PROMOTE{!qualifies ? ` 0/${total}` : ''}</span>
    </button>
  );
}