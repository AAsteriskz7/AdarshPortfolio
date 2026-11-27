'use client';

/* Morphing dot field for Overdrive: the hero's dot grid is one particle system that
   re-forms into a new shape for each section as you scroll.
     hero → grid · Act II → breathing blob · Act III → "AS" monogram · Act IV → back to the grid
   Cursor still pushes dots away and tints them purple / blue / green. Glows bloom behind. */

import { useEffect, useRef } from 'react';

const GAP = 26;
const RGB: [number, number, number][] = [
  [178, 107, 255],
  [110, 139, 255],
  [125, 255, 179],
];
const GLOWS = ['178,107,255', '110,139,255', '125,255,179'];

type P = { x: number; y: number }; // live position
type Shape = Float32Array; // [x0,y0,x1,y1,...] target per particle

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => v * v * (3 - 2 * v);

function mix3(u: number): [number, number, number] {
  const seg = (((u % 1) + 1) % 1) * 3;
  const a = RGB[Math.floor(seg) % 3];
  const b = RGB[(Math.floor(seg) + 1) % 3];
  const f = seg - Math.floor(seg);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/** Sample filled pixels of text drawn on a canvas, centred on (cx, cy). */
function textPoints(text: string, cx: number, cy: number, height: number, font: string, step: number) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  const size = Math.round(height);
  if (size < 4) return []; // window not laid out yet (e.g. loaded in a hidden tab)
  ctx.font = `800 ${size}px ${font}`;
  const tw = Math.ceil(ctx.measureText(text).width);
  c.width = tw + 20;
  c.height = Math.round(size * 1.2);
  ctx.font = `800 ${size}px ${font}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(text, 10, c.height / 2);
  const data = ctx.getImageData(0, 0, c.width, c.height).data;
  const pts: number[] = [];
  for (let y = 0; y < c.height; y += step)
    for (let x = 0; x < c.width; x += step) if (data[(y * c.width + x) * 4 + 3] > 140) pts.push(cx - c.width / 2 + x, cy - c.height / 2 + y);
  return pts;
}

export function MorphDots() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0;
    let h = 0;
    let n = 0;
    let parts: P[] = [];
    let seeds: Float32Array = new Float32Array(0);
    let shapes: Shape[] = [];
    const mouse = { x: -9999, y: -9999 };

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. the grid: one particle per grid point
      const grid: number[] = [];
      for (let y = GAP / 2; y < h; y += GAP) for (let x = GAP / 2; x < w; x += GAP) grid.push(x, y);
      n = grid.length / 2;
      parts = Array.from({ length: n }, (_, i) => ({ x: grid[i * 2], y: grid[i * 2 + 1] }));
      seeds = new Float32Array(n).map(() => Math.random());

      // Random pairing makes the dots cross paths as they travel, which reads as "alive"
      const order = Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);

      // 2. the blob: a filled disc (sunflower spiral), right of centre so text stays readable
      const blob = new Float32Array(n * 2);
      const bx = w * 0.7;
      const by = h * 0.5;
      const R = Math.min(w, h) * 0.3;
      order.forEach((p, k) => {
        const r = R * Math.sqrt((k + 0.5) / n);
        const a = k * 2.399963;
        blob[p * 2] = bx + Math.cos(a) * r;
        blob[p * 2 + 1] = by + Math.sin(a) * r;
      });

      // 3. the monogram "AS", sampled from type; extra particles double up on the strokes
      const font = getComputedStyle(document.body).getPropertyValue('--font-syne').trim() || 'sans-serif';
      const pts = textPoints('AS', w * 0.68, h * 0.5, Math.min(h * 0.62, w * 0.32), font, Math.max(5, Math.round(Math.min(w, h) / 150)));
      const m = pts.length / 2 || 1;
      const mono = new Float32Array(n * 2);
      order.forEach((p, k) => {
        const q = k % m;
        mono[p * 2] = (pts[q * 2] ?? w / 2) + (k >= m ? (Math.random() - 0.5) * 3 : 0);
        mono[p * 2 + 1] = (pts[q * 2 + 1] ?? h / 2) + (k >= m ? (Math.random() - 0.5) * 3 : 0);
      });

      shapes = [new Float32Array(grid), blob, mono, new Float32Array(grid)];
    };

    /** 0 = grid, 1 = blob, 2 = AS, 3 = grid again, driven by where the sections sit. */
    const stage = () => {
      const enter = (id: string) => {
        const el = document.getElementById(id);
        if (!el) return 0;
        return clamp01((h * 0.95 - el.getBoundingClientRect().top) / (h * 0.85));
      };
      return enter('act-2') + enter('act-3') + enter('act-4');
    };

    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onLeave = () => {
      mouse.x = mouse.y = -9999;
    };

    // ambient glows
    type Glow = { x: number; y: number; r: number; color: string; born: number; life: number };
    const glows: Glow[] = [];
    let nextGlow = 0;
    let glowIdx = 0;

    let raf = 0;
    let started = false;
    const t0 = performance.now();

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const t = (performance.now() - t0) / 1000;
      ctx.clearRect(0, 0, w, h);

      // glows
      if (!reduced && t >= nextGlow) {
        glows.push({ x: 0.1 + Math.random() * 0.8, y: 0.1 + Math.random() * 0.8, r: 0.22 + Math.random() * 0.18, color: GLOWS[glowIdx++ % 3], born: t, life: 6 + Math.random() * 3 });
        nextGlow = t + 2.6 + Math.random() * 1.6;
      }
      for (let i = glows.length - 1; i >= 0; i--) {
        const g = glows[i];
        const age = (t - g.born) / g.life;
        if (age >= 1) {
          glows.splice(i, 1);
          continue;
        }
        const a = Math.sin(age * Math.PI) * 0.16;
        const rad = g.r * Math.max(w, h) * (0.9 + age * 0.2);
        const grad = ctx.createRadialGradient(g.x * w, g.y * h, 0, g.x * w, g.y * h, rad);
        grad.addColorStop(0, `rgba(${g.color},${a.toFixed(3)})`);
        grad.addColorStop(1, `rgba(${g.color},0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // which two shapes are we between, and how far
      const s = reduced ? 0 : stage();
      const from = Math.min(Math.floor(s), shapes.length - 2);
      const frac = s - from;
      const A = shapes[from];
      const B = shapes[from + 1];
      // how "shaped" the field is (0 on the grid, 1 inside blob / AS): drives size + brightness
      const shapedness = s <= 1 ? s : s <= 2 ? 1 : Math.max(0, 3 - s);

      for (let i = 0; i < n; i++) {
        // staggered per particle so they don't all leave at once
        const f = ease(clamp01((frac - seeds[i] * 0.35) / 0.65));
        let tx = A[i * 2] + (B[i * 2] - A[i * 2]) * f;
        let ty = A[i * 2 + 1] + (B[i * 2 + 1] - A[i * 2 + 1]) * f;
        // the blob breathes; formed shapes shimmer slightly
        if (shapedness > 0.01) {
          tx += Math.sin(t * 1.3 + seeds[i] * 12) * 2.2 * shapedness;
          ty += Math.cos(t * 1.1 + seeds[i] * 9) * 2.2 * shapedness;
        }
        const p = parts[i];
        // ease toward target (gives the travel a soft follow)
        p.x += (tx - p.x) * (started ? 0.16 : 1);
        p.y += (ty - p.y) * (started ? 0.16 : 1);

        // cursor push
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const d = Math.hypot(dx, dy);
        const k = Math.max(0, 1 - d / 170);
        const px = p.x + (d ? (dx / d) * k * 12 : 0);
        const py = p.y + (d ? (dy / d) * k * 12 : 0);

        // colour: shapes take a purple→blue→green sweep across the screen; cursor tints too
        let alpha = 0.12 + shapedness * 0.38 + k * 0.6;
        let col: [number, number, number] = [241, 240, 234];
        if (k > 0.01) col = mix3(Math.atan2(dy, dx) / (Math.PI * 2) + 0.5 + t * 0.08);
        else if (shapedness > 0.01) {
          const c2 = mix3(px / w + t * 0.03);
          col = [241 + (c2[0] - 241) * shapedness, 240 + (c2[1] - 240) * shapedness, 234 + (c2[2] - 234) * shapedness];
        }
        alpha = Math.min(1, alpha);
        ctx.fillStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${alpha.toFixed(3)})`;
        const r = 0.9 + shapedness * 0.6 + k * 2;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
      started = true;
    };

    let resizeT = 0;
    const onResize = () => {
      clearTimeout(resizeT);
      resizeT = window.setTimeout(() => {
        build();
        started = false;
      }, 150);
    };

    (document.fonts?.ready ?? Promise.resolve()).then(() => {
      build();
      draw();
    });
    window.addEventListener('pointermove', onMove);
    document.addEventListener('mouseleave', onLeave);
    window.addEventListener('resize', onResize);
    const onVis = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else draw();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(resizeT);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return <canvas ref={canvas} aria-hidden style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: 1, pointerEvents: 'none' }} />;
}
