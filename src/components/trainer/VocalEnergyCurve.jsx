import React, { useRef, useEffect, useState } from 'react';

// Canvas-based vocal energy curve with phrase boundary markers + playhead.
// Single vocal element's 250ms windowed energy over the full track duration.
export default function VocalEnergyCurve({
  timeSeries,
  duration,
  phrases,
  playhead,
  onSeek,
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [width, setWidth] = useState(800);

  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) setWidth(containerRef.current.clientWidth);
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !timeSeries || timeSeries.length === 0) return;
    const ctx = canvas.getContext('2d');

    const padLeft = 40;
    const padRight = 8;
    const padTop = 8;
    const padBottom = 20;
    const chartW = Math.max(width - padLeft - padRight, 50);
    const chartH = 100;
    const height = chartH + padTop + padBottom;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = '#0a0a0c';
    ctx.fillRect(0, 0, width, height);

    const peak = Math.max(...timeSeries, 0.001);
    const numWindows = timeSeries.length;
    const windowW = chartW / numWindows;

    // Energy area fill
    ctx.beginPath();
    ctx.moveTo(padLeft, padTop + chartH);
    for (let t = 0; t < numWindows; t++) {
      const energy = timeSeries[t] / peak;
      const x = padLeft + t * windowW;
      const y = padTop + chartH - energy * chartH;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(padLeft + chartW, padTop + chartH);
    ctx.closePath();
    ctx.fillStyle = 'rgba(99, 102, 241, 0.15)';
    ctx.fill();

    // Energy line
    ctx.beginPath();
    for (let t = 0; t < numWindows; t++) {
      const energy = timeSeries[t] / peak;
      const x = padLeft + t * windowW;
      const y = padTop + chartH - energy * chartH;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Phrase boundaries (start = solid colored, end = faint dashed)
    (phrases || []).forEach((p, i) => {
      if (p.startSec != null) {
        const x = padLeft + (p.startSec / duration) * chartW;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(34, 197, 94, 0.5)' : 'rgba(234, 179, 8, 0.5)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + chartH);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font = '8px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`P${i + 1}`, x + 2, padTop + 8);
      }
      if (p.endSec != null) {
        const x = padLeft + (p.endSec / duration) * chartW;
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + chartH);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });

    // Playhead
    if (playhead != null && duration > 0) {
      const x = padLeft + (playhead / duration) * chartW;
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + chartH);
      ctx.stroke();
    }

    // Y-axis label
    ctx.fillStyle = '#6b7280';
    ctx.font = '8px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('energy', padLeft - 4, padTop + 8);

    // X-axis time labels
    ctx.textAlign = 'center';
    const ticks = 5;
    for (let i = 0; i <= ticks; i++) {
      const t = (duration / ticks) * i;
      const x = padLeft + (i / ticks) * chartW;
      ctx.fillText(t.toFixed(0) + 's', x, height - 6);
    }
  }, [timeSeries, phrases, duration, playhead, width]);

  const handleClick = (e) => {
    if (!onSeek || !duration || duration <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const padLeft = 40;
    const padRight = 8;
    const chartW = Math.max(width - padLeft - padRight, 50);
    const t = ((x - padLeft) / chartW) * duration;
    onSeek(Math.max(0, Math.min(t, duration)));
  };

  return (
    <div ref={containerRef} className="w-full overflow-hidden">
      <canvas ref={canvasRef} onClick={handleClick} className="block cursor-crosshair" />
    </div>
  );
}