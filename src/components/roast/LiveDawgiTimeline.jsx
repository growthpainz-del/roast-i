import React, { useMemo } from 'react';
import DawgiTimeline from '@/components/trainer/DawgiTimeline';
import { detectCollisions } from '@/lib/spectralAnalysis';

// Parse a declared_range that may be an array [low, high] or a string
// like "300–3400Hz" into a clean [low, high] number array.
function parseRange(range) {
  if (Array.isArray(range) && range.length >= 2) return [range[0], range[1]];
  if (typeof range === 'string') {
    const nums = range.match(/\d+(?:\.\d+)?/g);
    if (nums && nums.length >= 2) return [parseFloat(nums[0]), parseFloat(nums[1])];
  }
  return [0, 0];
}

// Bridges roastData.spectral_analysis into the DawgiTimeline component format.
// Converts element declared_range strings to arrays, computes live collisions
// from time_series, and derives duration from the longest time_series.
export default function LiveDawgiTimeline({ spectralAnalysis, currentTime, onSeek }) {
  const { elements, collisions, duration } = useMemo(() => {
    const raw = spectralAnalysis?.elements || [];
    const els = raw.map(e => ({
      element: e.element,
      time_series: e.time_series || [],
      declared_range: parseRange(e.declared_range || e.hz_range),
    }));
    const withData = els.filter(e => e.time_series.length > 0);
    const cols = detectCollisions(withData);
    const maxLen = Math.max(...els.map(e => e.time_series.length), 0);
    const dur = maxLen > 0 ? maxLen * 0.25 : 0;
    return { elements: els, collisions: cols, duration: dur };
  }, [spectralAnalysis]);

  if (!elements.length || duration === 0) return null;

  return (
    <DawgiTimeline
      elements={elements}
      collisions={collisions}
      duration={duration}
      playhead={currentTime}
      onSeek={onSeek}
    />
  );
}