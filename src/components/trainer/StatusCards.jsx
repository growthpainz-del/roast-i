import React from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import LockMapReliabilityBanner from '@/components/spectral/LockMapReliabilityBanner';

export default function StatusCards({ lockMap, autoSampleDone, collisionCount, sampling, trackName }) {
  return (
    <div className="space-y-2 px-4 py-3">
      {/* Lock map loaded */}
      <div className="bg-[#151921] rounded-lg px-4 py-3">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span className="text-white font-semibold text-sm">Lock map loaded</span>
        </div>
        <p className="text-[#8A95A8] text-xs mt-1 ml-6">
          {lockMap?.length || 0} elements{trackName ? ` · ${trackName}` : ''}
        </p>
      </div>

      {/* Auto-sampling */}
      <div className="bg-[#151921] rounded-lg px-4 py-3">
        {sampling ? (
          <>
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
              <span className="text-white font-semibold text-sm">Auto-sampling…</span>
            </div>
            <p className="text-[#8A95A8] text-xs mt-1 ml-6">
              Running bandpass DSP on {lockMap?.length || 0} elements
            </p>
          </>
        ) : autoSampleDone ? (
          <>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span className="text-white font-semibold text-sm">Auto-sampling complete</span>
            </div>
            <p className="text-[#8A95A8] text-xs mt-1 ml-6">
              Auto-sampled {lockMap?.length || 0} of {lockMap?.length || 0} elements · {collisionCount} collisions
            </p>
          </>
        ) : (
          <>
            <span className="text-white/40 font-semibold text-sm">Auto-sampling pending</span>
            <p className="text-[#8A95A8] text-xs mt-1 ml-6">Waiting for audio + lock map</p>
          </>
        )}
      </div>

      {autoSampleDone && collisionCount > 0 && (
        <LockMapReliabilityBanner lockMap={lockMap} collisionCount={collisionCount} />
      )}
    </div>
  );
}