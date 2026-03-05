import React, { useEffect, useRef, useState } from 'react';

const NUM_COLS = 12;
const NUM_ROWS = 16;
const DOT_SIZE = 5;
const DOT_GAP = 3;

// Column colors matching the logo's green→orange→yellow gradient
const COL_COLORS = [
  '#22ff44', '#22ff44', '#44ff22', '#88ff00',
  '#aaff00', '#ccff00', '#ffdd00', '#ffaa00',
  '#ff8800', '#ff6600', '#ff8800', '#ffaa00',
];

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

export default function LEDBarGraph({ width = 160, height = 160 }) {
  const canvasRef = useRef(null);
  const stateRef = useRef(
    Array.from({ length: NUM_COLS }, (_, i) => ({
      current: 4 + Math.floor(Math.random() * 8),
      target: 4 + Math.floor(Math.random() * 8),
      t: Math.random(),
      speed: 0.008 + Math.random() * 0.012,
      phase: (i / NUM_COLS) * Math.PI * 2,
    }))
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf;

    const dotW = DOT_SIZE;
    const dotH = DOT_SIZE;
    const gapX = DOT_GAP;
    const gapY = DOT_GAP;
    const totalW = NUM_COLS * (dotW + gapX) - gapX;
    const totalH = NUM_ROWS * (dotH + gapY) - gapY;
    const offsetX = (width - totalW) / 2;
    const offsetY = (height - totalH) / 2;

    const draw = (time) => {
      ctx.clearRect(0, 0, width, height);

      stateRef.current.forEach((col, ci) => {
        col.t += col.speed;
        if (col.t >= 1) {
          col.t = 0;
          col.current = col.target;
          // New target with gentle variance
          const delta = Math.floor(Math.random() * 6) - 3;
          col.target = Math.max(2, Math.min(NUM_ROWS - 1, col.current + delta));
          col.speed = 0.006 + Math.random() * 0.014;
        }

        const ease = easeInOut(col.t);
        const fillRows = Math.round(col.current + (col.target - col.current) * ease);
        const baseColor = COL_COLORS[ci];

        for (let ri = 0; ri < NUM_ROWS; ri++) {
          const x = offsetX + ci * (dotW + gapX);
          // rows drawn bottom-up
          const y = offsetY + (NUM_ROWS - 1 - ri) * (dotH + gapY);

          const active = ri < fillRows;
          const isTop = ri === fillRows - 1;

          if (active) {
            // Parse hex to RGB
            const r = parseInt(baseColor.slice(1, 3), 16);
            const g = parseInt(baseColor.slice(3, 5), 16);
            const b = parseInt(baseColor.slice(5, 7), 16);

            const brightness = isTop ? 1.0 : 0.3 + (ri / fillRows) * 0.45;
            const alpha = isTop ? 1.0 : 0.25 + (ri / fillRows) * 0.55;

            ctx.beginPath();
            ctx.arc(x + dotW / 2, y + dotH / 2, dotW / 2, 0, Math.PI * 2);

            if (isTop) {
              // Glowing top LED
              const grd = ctx.createRadialGradient(
                x + dotW / 2, y + dotH / 2, 0,
                x + dotW / 2, y + dotH / 2, dotW
              );
              grd.addColorStop(0, `rgba(${r},${g},${b},1)`);
              grd.addColorStop(0.5, `rgba(${r},${g},${b},0.7)`);
              grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
              ctx.fillStyle = grd;
            } else {
              ctx.fillStyle = `rgba(${r},${g},${b},${alpha * brightness})`;
            }
            ctx.fill();
          } else {
            // Dim ghost dot
            ctx.beginPath();
            ctx.arc(x + dotW / 2, y + dotH / 2, dotW / 2 - 0.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.03)';
            ctx.fill();
          }
        }
      });

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        mixBlendMode: 'screen',
        borderRadius: '50%',
      }}
    />
  );
}