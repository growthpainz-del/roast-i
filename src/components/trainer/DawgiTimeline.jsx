import React, { useRef, useEffect, useState } from 'react';
import { elementColor } from '@/lib/spectralAnalysis';
import { ZoomIn, ZoomOut } from 'lucide-react';

// DAWGI Timeline — canvas-based energy visualization with frequency-register
// color coding, collision markers, and a DOM playhead overlay.
// Each element gets a horizontal row; bars are colored by the element's
// declared frequency range (log-scale HSL hue) with energy-based opacity.

const ROW_HEIGHT = 26;
const HEADER_WIDTH = 130;
const TIMELINE_HEIGHT = 20;
const BASE_PX_PER_SEC = 30;
const WINDOW_SECONDS = 0.250;

// Format seconds as M:SS
function formatTime(sec) {
  if (!sec || !isFinite(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Convert hsl(h, s%, l%) → hsla(h, s%, l%, alpha)
function hslWithAlpha(hsl, alpha) {
  return hsl.replace('hsl(', 'hsla(').replace(')', `, ${alpha})`);
}

export default function DawgiTimeline({
  elements,
  collisions,
  duration,
  playhead,
  onSeek,
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(800);
  const [zoom, setZoom] = useState(1);

  // Track container width
  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) setContainerWidth(containerRef.current.clientWidth);
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const pxPerSec = BASE_PX_PER_SEC * zoom;
  const plotWidth = Math.max(400, Math.ceil((duration || 1) * pxPerSec));
  const totalHeight = (elements?.length || 0) * ROW_HEIGHT + TIMELINE_HEIGHT;

  // Draw the canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !elements || elements.length === 0) return;
    const ctx = canvas.getContext('2d');

    const w = plotWidth;
    const h = totalHeight;

    // High-DPI
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background
    ctx.fillStyle = '#0a0a0c';
    ctx.fillRect(0, 0, w, h);

    // ─── Time axis (top strip) ───────────────────────────────────────
    const tickInterval = zoom >= 2 ? 5 : zoom >= 1 ? 10 : 30;
    ctx.fillStyle = '#0f0f1a';
    ctx.fillRect(0, 0, w, TIMELINE_HEIGHT);
    ctx.fillStyle = '#1a1a28';
    ctx.fillRect(0, TIMELINE_HEIGHT, w, 1);

    for (let t = 0; t <= (duration || 0); t += tickInterval) {
      const x = Math.floor(t * pxPerSec) + 0.5;
      if (x > w) break;
      // Grid line
      ctx.strokeStyle = '#2a2a3e';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, TIMELINE_HEIGHT);
      ctx.lineTo(x, h);
      ctx.stroke();
      // Time label
      ctx.fillStyle = '#64748b';
      ctx.font = '9px JetBrains Mono, ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(formatTime(t), x + 3, TIMELINE_HEIGHT / 2 + 3);
    }

    // ─── Element rows ────────────────────────────────────────────────
    elements.forEach((el, rowIdx) => {
      const yBase = TIMELINE_HEIGHT + rowIdx * ROW_HEIGHT;

      // Row separator
      ctx.strokeStyle = '#1a1a28';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, yBase + ROW_HEIGHT);
      ctx.lineTo(w, yBase + ROW_HEIGHT);
      ctx.stroke();

      // Row label background (left column)
      ctx.fillStyle = '#0f0f1a';
      ctx.fillRect(0, yBase, HEADER_WIDTH, ROW_HEIGHT);

      // Row label text
      const label = el.element.length > 18 ? el.element.slice(0, 17) + '…' : el.element;
      ctx.fillStyle = '#94a3b8';
      ctx.font = '9px JetBrains Mono, ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(label, HEADER_WIDTH - 6, yBase + ROW_HEIGHT / 2 + 3);

      // Frequency range label (small, below element name)
      const range = el.declared_range || el.hz_range || [0, 0];
      if (Array.isArray(range) && range[1] > 0) {
        const rangeStr = range[1] >= 1000
          ? `${(range[0] / 1000).toFixed(1)}k–${(range[1] / 1000).toFixed(1)}k`
          : `${range[0]}–${range[1]}`;
        ctx.fillStyle = '#4a4a5e';
        ctx.font = '7px JetBrains Mono, ui-monospace, monospace';
        ctx.fillText(rangeStr, HEADER_WIDTH - 6, yBase + ROW_HEIGHT - 2);
      }

      // Energy bars
      const ts = el.time_series || [];
      if (ts.length === 0) return;

      const peak = Math.max(...ts, 0.001);
      const color = elementColor(range); // hsl(hue, 70%, 55%)
      const barY = yBase + 3;
      const barMaxH = ROW_HEIGHT - 6;
      const barW = Math.max(2, pxPerSec * 0.2);

      for (let t = 0; t < ts.length; t++) {
        const energy = ts[t] / peak;
        if (energy < 0.02) continue;
        const barH = barMaxH * Math.min(1, energy);
        const x = HEADER_WIDTH + t * WINDOW_SECONDS * pxPerSec;
        if (x > w) break;

        const alpha = 0.2 + 0.8 * Math.min(1, energy);
        ctx.fillStyle = hslWithAlpha(color, alpha);
        ctx.fillRect(x, barY + (barMaxH - barH), barW, barH);
      }
    });

    // ─── Collision bands (translucent red rectangles spanning full height) ──
    if (collisions && (duration || 0) > 0) {
      // Build a collision lookup: window_index → Set of element names
      const collisionElementsByWindow = {};
      collisions.forEach(c => {
        const ts = c.timestamp != null ? c.timestamp : c;
        const winIdx = c.window_index != null
          ? c.window_index
          : Math.round(ts / WINDOW_SECONDS);
        if (!collisionElementsByWindow[winIdx]) {
          collisionElementsByWindow[winIdx] = new Set(c.elements || []);
        } else {
          (c.elements || []).forEach(e => collisionElementsByWindow[winIdx].add(e));
        }
      });

      // Draw each collision as a translucent red band
      const bandW = Math.max(4, WINDOW_SECONDS * pxPerSec);
      collisions.forEach(c => {
        const ts = c.timestamp != null ? c.timestamp : c;
        const x = Math.floor(ts * pxPerSec) + 0.5;
        if (x + bandW < HEADER_WIDTH || x > w) return;

        // Translucent red band across all rows
        ctx.fillStyle = 'rgba(239,68,68,0.12)';
        ctx.fillRect(x, TIMELINE_HEIGHT, bandW, h - TIMELINE_HEIGHT);

        // Left + right border lines
        ctx.strokeStyle = 'rgba(239,68,68,0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, TIMELINE_HEIGHT);
        ctx.lineTo(x, h);
        ctx.moveTo(x + bandW, TIMELINE_HEIGHT);
        ctx.lineTo(x + bandW, h);
        ctx.stroke();

        // Triangle pin at top (pointing down)
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(x + bandW / 2 - 4, TIMELINE_HEIGHT);
        ctx.lineTo(x + bandW / 2 + 4, TIMELINE_HEIGHT);
        ctx.lineTo(x + bandW / 2, TIMELINE_HEIGHT + 6);
        ctx.closePath();
        ctx.fill();
      });

      // Highlight colliding element bars with a red edge glow
      elements.forEach((el, rowIdx) => {
        const yBase = TIMELINE_HEIGHT + rowIdx * ROW_HEIGHT;
        const ts = el.time_series || [];
        if (ts.length === 0) return;

        for (const [winIdx, collidingSet] of Object.entries(collisionElementsByWindow)) {
          if (!collidingSet.has(el.element)) continue;
          const t = parseInt(winIdx);
          if (t >= ts.length) continue;
          const x = HEADER_WIDTH + t * WINDOW_SECONDS * pxPerSec;
          if (x > w) continue;
          // Red highlight rectangle around the colliding bar's cell
          ctx.strokeStyle = 'rgba(239,68,68,0.8)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x - 0.5, yBase + 0.5, bandW + 1, ROW_HEIGHT - 1);
        }
      });
    }
  }, [elements, collisions, duration, zoom, plotWidth, totalHeight]);

  // Playhead position in canvas pixels
  const scrubX = playhead != null && (duration || 0) > 0
    ? playhead * pxPerSec + HEADER_WIDTH
    : -1;

  const handleClick = (e) => {
    if (!onSeek || (duration || 0) <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const t = ((x - HEADER_WIDTH) / pxPerSec);
    onSeek(Math.max(0, Math.min(t, duration)));
  };

  const collisionCount = collisions?.length || 0;

  return (
    <div className="bg-[#0a0a0c] border-t border-white/5">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
        <span className="text-indigo-400 font-mono text-xs font-bold tracking-wider">DAWGI TIMELINE</span>
        {collisionCount > 0 && (
          <span className="flex items-center gap-1 px-2 py-0.5 bg-red-500/15 border border-red-500/30 rounded text-red-400 font-mono text-[10px]">
            {collisionCount} collisions
          </span>
        )}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setZoom(z => Math.max(0.5, z - 0.5))}
            className="p-1 rounded bg-[#1e1e2e] text-[#94a3b8] hover:text-white transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[10px] text-[#94a3b8] w-8 text-center">
            {zoom.toFixed(1)}x
          </span>
          <button
            onClick={() => setZoom(z => Math.min(8, z + 0.5))}
            className="p-1 rounded bg-[#1e1e2e] text-[#94a3b8] hover:text-white transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Canvas + DOM playhead overlay */}
      <div ref={containerRef} className="w-full overflow-x-auto overflow-y-hidden">
        <div className="relative" style={{ width: plotWidth, height: totalHeight }}>
          <canvas
            ref={canvasRef}
            onClick={handleClick}
            className="block cursor-crosshair"
          />
          {/* Playhead — DOM overlay for smooth CSS transitions */}
          {scrubX >= HEADER_WIDTH && (
            <div
              className="absolute top-0 bottom-0 pointer-events-none transition-[left] duration-100"
              style={{
                left: scrubX,
                width: '2px',
                background: '#818cf8',
                boxShadow: '0 0 6px #818cf8',
              }}
            >
              <div
                className="absolute -top-0 -translate-x-1/2 w-2.5 h-2.5 rounded-full"
                style={{ background: '#818cf8' }}
              />
            </div>
          )}
        </div>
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

      {/* Frequency-register color legend */}
      <div className="flex items-center gap-2 px-4 py-2 border-t border-white/5">
        <span className="text-[10px] font-mono text-[#64748b] tracking-wider">FREQ</span>
        <div className="flex items-center gap-0.5 flex-1">
          {[
            { label: 'Sub', range: [30, 80] },
            { label: 'Bass', range: [80, 250] },
            { label: 'L-Mid', range: [250, 800] },
            { label: 'Mid', range: [800, 2000] },
            { label: 'H-Mid', range: [2000, 5000] },
            { label: 'Pres', range: [5000, 10000] },
            { label: 'Air', range: [10000, 16000] },
          ].map(zone => (
            <div key={zone.label} className="flex flex-col items-center flex-1">
              <div
                className="w-full h-2 rounded-sm"
                style={{ background: elementColor(zone.range) }}
              />
              <span className="text-[8px] font-mono text-[#4a4a5e] mt-0.5">{zone.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}