import React, { useRef, useEffect, useState } from 'react';

// DAWGI Timeline — canvas-based energy visualization with collision markers + playhead.
// Each element gets a horizontal row; colored bars show 250ms windowed energy.
export default function DawgiTimeline({
  elements,
  collisions,
  duration,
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
    if (!canvas || !elements || elements.length === 0) return;
    const ctx = canvas.getContext('2d');

    const labelWidth = 130;
    const rowHeight = 26;
    const chartWidth = Math.max(width - labelWidth - 16, 50);
    const height = elements.length * rowHeight;

    // High-DPI
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = '#0a0a0c';
    ctx.fillRect(0, 0, width, height);

    const numWindows = Math.min(...elements.map(e => (e.time_series || []).length));
    if (numWindows === 0 || !isFinite(numWindows)) return;
    const windowW = chartWidth / numWindows;

    // Draw element rows
    elements.forEach((el, i) => {
      const y = i * rowHeight;
      const ts = el.time_series || [];
      const peak = Math.max(...ts, 0.001);

      // Row separator
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(0, y, width, rowHeight);

      // Label
      ctx.fillStyle = '#6b7280';
      ctx.font = '9px monospace';
      ctx.textAlign = 'right';
      const label = el.element.length > 18 ? el.element.slice(0, 17) + '…' : el.element;
      ctx.fillText(label, labelWidth - 6, y + rowHeight / 2 + 3);

      // Energy bars
      for (let t = 0; t < ts.length; t++) {
        const energy = ts[t] / peak;
        if (energy < 0.02) continue;
        const barH = energy * (rowHeight - 6);
        const x = labelWidth + t * windowW;

        if (energy > 0.7) ctx.fillStyle = '#2dd4bf';        // teal — high
        else if (energy > 0.4) ctx.fillStyle = '#eab308';     // yellow — medium
        else ctx.fillStyle = '#3b82f6';                        // blue — low

        ctx.fillRect(x, y + rowHeight - barH - 3, Math.max(windowW, 1), barH);
      }
    });

    // Collision markers (red vertical lines + triangles)
    if (collisions && duration > 0) {
      collisions.forEach(c => {
        const x = labelWidth + (c.timestamp / duration) * chartWidth;
        ctx.strokeStyle = 'rgba(239,68,68,0.7)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();

        // Triangle at top
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(x - 3, 0);
        ctx.lineTo(x + 3, 0);
        ctx.lineTo(x, 5);
        ctx.fill();
      });
    }

    // Playhead
    if (playhead != null && duration > 0) {
      const x = labelWidth + (playhead / duration) * chartWidth;
      ctx.strokeStyle = '#818cf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
  }, [elements, collisions, duration, playhead, width]);

  const handleClick = (e) => {
    if (!onSeek || duration <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const labelWidth = 130;
    const chartWidth = Math.max(width - labelWidth - 16, 50);
    const t = ((x - labelWidth) / chartWidth) * duration;
    onSeek(Math.max(0, Math.min(t, duration)));
  };

  return (
    <div className="bg-[#0a0a0c]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
        <span className="text-indigo-400 font-mono text-xs font-bold tracking-wider">DAWGI TIMELINE</span>
        {collisions && collisions.length > 0 && (
          <span className="flex items-center gap-1 px-2 py-0.5 bg-red-500/15 border border-red-500/30 rounded text-red-400 font-mono text-[10px]">
            {collisions.length} collisions
          </span>
        )}
      </div>

      {/* Canvas */}
      <div ref={containerRef} className="w-full overflow-hidden">
        <canvas ref={canvasRef} onClick={handleClick} className="block cursor-crosshair" />
      </div>

      {/* Footer */}
      <div className="flex items-center gap-3 px-4 py-2 border-t border-white/5 text-[10px] font-mono text-[#8A95A8]">
        <span>{elements?.length || 0} elements</span>
        <span>·</span>
        <span>{duration ? duration.toFixed(1) + 's' : '—'}</span>
        <span>·</span>
        <span>250ms windows</span>
        <span>·</span>
        <span className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block" />
          collision
        </span>
        {playhead != null && (
          <>
            <span>·</span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 inline-block" />
              playhead
            </span>
          </>
        )}
      </div>
    </div>
  );
}