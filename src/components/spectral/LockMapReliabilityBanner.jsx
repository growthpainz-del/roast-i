import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { assessLockMapReliability } from '@/lib/spectralAnalysis';

// LMC-v1 collision-reliability banner (banner-first deliverable).
// Surfaces when collision counts are derived from estimate-status lock-map ranges
// — those collisions are unreliable until the ranges are calibrated. Legacy entries
// missing range_status are treated as estimate (migration stance, consistent with
// catalyst_check). The full accept/edit/reject calibration UI ships after this;
// for now this is a diagnostic disclaimer, not a workflow.
export default function LockMapReliabilityBanner({ lockMap, collisionCount = 0 }) {
  const reliability = assessLockMapReliability(lockMap);
  // Only surface when there are collisions AND uncalibrated ranges.
  if (collisionCount === 0 || reliability.estimates === 0) return null;

  const allEstimates = reliability.calibrated === 0 && reliability.locked === 0;

  return (
    <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3">
      <div className="flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="flex-1">
          <p className="text-amber-300 font-semibold text-sm">
            Collision count unreliable — {reliability.estimates} of {reliability.total} lock-map ranges are estimates
          </p>
          <p className="text-amber-200/70 text-xs mt-1 leading-relaxed">
            {allEstimates
              ? `All ranges are pre-calibration guesses. The ${collisionCount} collision${collisionCount !== 1 ? 's' : ''} shown reflect estimated bands, not measured peaks.`
              : `${reliability.calibrated} calibrated · ${reliability.locked} locked · ${reliability.estimates} still estimates. Collisions involving estimate ranges may be false.`}
            {' '}Run calibration to trust collision data.
          </p>
        </div>
      </div>
    </div>
  );
}