'use client';

/* Morphing dot field for Overdrive: the hero's dot grid is one particle system that
   re-forms as you scroll.
     hero → grid · Act II → a river behind the bands · Now → a warp starfield down the tunnel · More builds → "AS" · after → grid
   In Act II the dots stream sideways behind the three pillar bands in blue / purple / green
   lanes (same directions the bands drift); the picked lane lights up and the others dim.
   Picking a band (a `lenschange` event) also sends a ring of that colour racing out from
   where you clicked. Cursor pushes dots away and tints them purple / blue / green. */

import { useEffect, useRef } from 'react';

const GAP = 26;
const RGB: [number, number, number][] = [
  [178, 107, 255],
  [110, 139, 255],
  [125, 255, 179],
];
const GLOWS = ['178,107,255', '110,139,255', '125,255,179'];
// pillar → colour and → band index (top to bottom: Engineering, AI Safety, Product)
const LENS_RGB: Record<string, [number, number, number]> = {
  swe: [110, 139, 255],
  safety: [178, 107, 255],
  product: [125, 255, 179],
};
const LENS_LANE: Record<string, number> = { swe: 0, safety: 1, product: 2 };
const LANE_RGB: [number, number, number][] = [LENS_RGB.swe, LENS_RGB.safety, LENS_RGB.product];
const LANE_DIR = [-1, 1, -1]; // same directions the bands drift
const WHITE: [number, number, number] = [241, 240, 234];

type P = { x: number; y: number }; // live position
type Shape = Float32Array; // [x0,y0,x1,y1,...] target per particle
type Ripple = { x: number; y: number; born: number; color: [number, number, number] };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => v * v * (3 - 2 * v);
const blend = (a: [number, number, number], b: [number, number, number], k: number): [number, number, number] => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];

function mix3(u: number): [number, number, number] {
  const seg = (((u % 1) + 1) % 1) * 3;
  const a = RGB[Math.floor(seg) % 3];
  const b = RGB[(Math.floor(seg) + 1) % 3];
  return blend(a, b, seg - Math.floor(seg));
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

/** Vertical centre + half-height of each band while Act II is pinned (viewport coords). */
function bandLanes(h: number) {
  const sticky = document.querySelector('#act-2 .sticky');
  const bands = document.querySelectorAll('#act-2 [role=radio]');
  if (!sticky || bands.length < 3) return [0.45, 0.6, 0.75].map((f) => ({ y: h * f, hh: h * 0.08 }));
  const top = sticky.getBoundingClientRect().top;
  return Array.from(bands).map((b) => {
    const r = b.getBoundingClientRect();
    return { y: r.top - top + r.height / 2, hh: r.height / 2 };
  });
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
    let split: Float32Array = new Float32Array(0); // A and S either side of the receipt
    let calm: Float32Array = new Float32Array(0);
    // river: per particle, lane, start x, speed and offset across the lane
    let lane = new Uint8Array(0);
    let rx0 = new Float32Array(0);
    let rSpeed = new Float32Array(0);
    let rOff = new Float32Array(0);
    // warp (inside the Now tunnel): per particle, angle out from the centre, start radius, speed
    let wAng = new Float32Array(0);
    let wR0 = new Float32Array(0);
    let wSpd = new Float32Array(0);
    let tunnelP = 0; // how far down the Now tunnel we are, 0…1
    const warpCol: [number, number, number] = [178, 107, 255]; // eased toward the tunnel's current colour
    const warpTarget: [number, number, number] = [178, 107, 255];
    let lanes: { y: number; hh: number }[] = [];
    const mouse = { x: -9999, y: -9999 };

    let pickId = new URLSearchParams(window.location.search).get('lens') ?? 'all';
    let pick: [number, number, number] | null = LENS_RGB[pickId] ?? null;
    let tint = pick ? 1 : 0; // lingering tint of the picked colour after a ripple
    const ripples: Ripple[] = [];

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

      // 2. the river: three lanes behind the bands (live positions computed per frame)
      lanes = bandLanes(h);
      lane = new Uint8Array(n);
      rx0 = new Float32Array(n);
      rSpeed = new Float32Array(n);
      rOff = new Float32Array(n);
      wAng = new Float32Array(n).map(() => Math.random() * Math.PI * 2);
      wR0 = new Float32Array(n).map(() => Math.random());
      wSpd = new Float32Array(n).map(() => 0.6 + Math.random() * 0.8);
      const river = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        lane[i] = i % 3;
        rx0[i] = Math.random() * (w + 40);
        rSpeed[i] = 25 + Math.random() * 70;
        rOff[i] = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
        river[i * 2] = rx0[i] - 20;
        river[i * 2 + 1] = lanes[lane[i]].y + rOff[i] * lanes[lane[i]].hh * 0.8;
      }

      // 3. the monogram "AS", sampled from type; extra particles double up on the strokes
      const font = getComputedStyle(document.body).getPropertyValue('--font-syne').trim() || 'sans-serif';
      const pts = textPoints('AS', w * 0.68, h * 0.5, Math.min(h * 0.62, w * 0.32), font, Math.max(5, Math.round(Math.min(w, h) / 150)));
      const m = pts.length / 2 || 1;
      const mono = new Float32Array(n * 2);
      order.forEach((p, k) => {
        const q = m > n ? Math.floor((k / n) * m) : k % m;
        mono[p * 2] = (pts[q * 2] ?? w / 2) + (k >= m ? (Math.random() - 0.5) * 3 : 0);
        mono[p * 2 + 1] = (pts[q * 2 + 1] ?? h / 2) + (k >= m ? (Math.random() - 0.5) * 3 : 0);
      });

      // 4. the same letters split apart: an A to the left of the Certifications receipt, an S to the right
      const size = Math.min(h * 0.55, w * 0.22);
      // coarse enough that there are about as many letter points as dots, so both letters stay solid
      let both: number[] = [];
      for (let step = 4; step < 40; step++) {
        both = [...textPoints('A', w * 0.16, h * 0.58, size, font, step), ...textPoints('S', w * 0.84, h * 0.58, size, font, step)];
        if (both.length / 2 <= n) break;
      }
      const mb = both.length / 2 || 1;
      split = new Float32Array(n * 2);
      order.forEach((p, k) => {
        // more letter points than dots: spread the dots evenly over both letters
        const q = mb > n ? Math.floor((k / n) * mb) : k % mb;
        split[p * 2] = (both[q * 2] ?? w / 2) + (k >= mb ? (Math.random() - 0.5) * 3 : 0);
        split[p * 2 + 1] = (both[q * 2 + 1] ?? h / 2) + (k >= mb ? (Math.random() - 0.5) * 3 : 0);
      });
      calm = new Float32Array(grid);

      shapes = [new Float32Array(grid), river, new Float32Array(grid), new Float32Array(grid), calm, mono]; // [2] is a stand-in: the warp is live
    };

    /** Live river target for particle i: streams sideways along its lane, wrapping. */
    const riverPoint = (i: number, t: number): [number, number] => {
      const L = lanes[lane[i]];
      const span = w + 40;
      const x = ((((rx0[i] + t * rSpeed[i] * LANE_DIR[lane[i]]) % span) + span) % span) - 20;
      const y = L.y + rOff[i] * L.hh * 0.8 + Math.sin((x / w) * Math.PI * 2 + t * 0.6 + lane[i] * 2) * L.hh * 0.18;
      return [x, y];
    };

    /** Live warp target: dots stream out from the tunnel's vanishing point, faster the deeper you fly. */
    const warpPoint = (i: number, t: number): [number, number] => {
      const r = (((wR0[i] + tunnelP * 2.4 * wSpd[i] + t * 0.03 * wSpd[i]) % 1) + 1) % 1;
      const rad = r * r * Math.hypot(w, h) * 0.55;
      return [w / 2 + Math.cos(wAng[i]) * rad, h / 2 + Math.sin(wAng[i]) * rad];
    };

    /** 0 = grid, 1 = river (Act II), 2 = warp (Now tunnel), 3 = calm grid (Experience), 4 = calm grid (Certifications), 5 = AS (Contact). */
    const stage = () => {
      const enter = (id: string) => {
        const el = document.getElementById(id);
        if (!el) return 0;
        return clamp01((h * 0.95 - el.getBoundingClientRect().top) / (h * 0.85));
      };
      const now = document.getElementById('act-3');
      if (now) {
        const r = now.getBoundingClientRect();
        tunnelP = clamp01(-r.top / Math.max(1, r.height - h));
      }
      return enter('act-2') + enter('act-3') + enter('act-exp') + enter('act-certs') + enter('act-7');
    };

    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onLeave = () => {
      mouse.x = mouse.y = -9999;
    };
    const onLens = (e: Event) => {
      pickId = (e as CustomEvent<string>).detail;
      pick = LENS_RGB[pickId] ?? null;
      // the wave starts where you clicked (or mid-screen if we don't know)
      if (pick) ripples.push({ x: mouse.x > -9000 ? mouse.x : w / 2, y: mouse.y > -9000 ? mouse.y : h / 2, born: (performance.now() - t0) / 1000, color: pick });
    };

    // other sections can ask for a ripple too (the Now cards do, as each one lands)
    const onRipple = (e: Event) => {
      const d = (e as CustomEvent<{ x: number; y: number; color?: string }>).detail;
      const hex = /^#([0-9a-f]{6})$/i.exec(d.color ?? '');
      const n = hex ? parseInt(hex[1], 16) : 0xb26bff;
      ripples.push({ x: d.x, y: d.y, born: (performance.now() - t0) / 1000, color: [(n >> 16) & 255, (n >> 8) & 255, n & 255] });
    };

    const onTunnelColor = (e: Event) => {
      const hex = /^#([0-9a-f]{6})$/i.exec((e as CustomEvent<string>).detail ?? '');
      if (!hex) return;
      const v = parseInt(hex[1], 16);
      warpTarget[0] = (v >> 16) & 255;
      warpTarget[1] = (v >> 8) & 255;
      warpTarget[2] = v & 255;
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
      // Certifications can ask for the split A · S (its "dots" option), lit as the receipt prints
      const certs = document.getElementById('act-certs');
      const asOn = certs?.dataset.dots === 'as';
      if (shapes.length) shapes[4] = asOn ? split : calm;
      // ...and lets them go again as Skills comes up
      const sk = document.getElementById('act-skills');
      const leave = asOn && sk ? clamp01((h * 0.95 - sk.getBoundingClientRect().top) / (h * 0.85)) : 0;
      const asAmt = asOn ? clamp01(1 - Math.abs(s - 4)) * (1 - leave) : 0;
      const printed = Number(certs?.dataset.print ?? 0);
      const from = Math.min(Math.floor(s), shapes.length - 2);
      const frac = s - from;
      const A = shapes[from];
      const B = shapes[from + 1];
      const river = s <= 1 ? s : Math.max(0, 2 - s); // how much the river is showing
      const monoAmt = s <= 4 ? 0 : Math.min(1, s - 4);
      const warp = s <= 1 ? 0 : s <= 2 ? s - 1 : Math.max(0, 3 - s); // how much the warp is showing
      const live = from <= 2; // shapes 1 (river) and 2 (warp) are computed per frame

      tint += ((pick ? 1 : 0) - tint) * 0.03;
      for (let c = 0; c < 3; c++) warpCol[c] += (warpTarget[c] - warpCol[c]) * 0.05; // glide between stretches
      for (let r = ripples.length - 1; r >= 0; r--) if (t - ripples[r].born > 2.2) ripples.splice(r, 1);
      const pickLane = LENS_LANE[pickId] ?? -1;

      for (let i = 0; i < n; i++) {
        // staggered per particle so they don't all leave at once
        const f = ease(clamp01((frac - seeds[i] * 0.35) / 0.65));
        let ax = A[i * 2];
        let ay = A[i * 2 + 1];
        let bx = B[i * 2];
        let by = B[i * 2 + 1];
        if (live) {
          if (from === 0) [bx, by] = riverPoint(i, t);
          else if (from === 1) {
            [ax, ay] = riverPoint(i, t);
            [bx, by] = warpPoint(i, t);
          } else [ax, ay] = warpPoint(i, t);
        }
        let tx = ax + (bx - ax) * f;
        let ty = ay + (by - ay) * f;
        if (leave > 0 && calm.length) {
          tx += (calm[i * 2] - tx) * leave;
          ty += (calm[i * 2 + 1] - ty) * leave;
        }
        if (monoAmt > 0.01 || asAmt > 0.01) {
          const wob = Math.max(monoAmt, asAmt);
          tx += Math.sin(t * 1.3 + seeds[i] * 12) * 2.2 * wob;
          ty += Math.cos(t * 1.1 + seeds[i] * 9) * 2.2 * wob;
        }
        const p = parts[i];
        // river dots wrap at the edge and warp dots restart at the centre: jump, don't fly back
        if (Math.abs(tx - p.x) > w * 0.5 || Math.abs(ty - p.y) > h * 0.4) {
          p.x = tx;
          p.y = ty;
        }
        p.x += (tx - p.x) * (started ? 0.2 : 1);
        p.y += (ty - p.y) * (started ? 0.2 : 1);

        // cursor push
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const d = Math.hypot(dx, dy);
        const k = Math.max(0, 1 - d / 170);
        let px = p.x + (d ? (dx / d) * k * 12 : 0);
        let py = p.y + (d ? (dy / d) * k * 12 : 0);

        let alpha = 0.12 + monoAmt * 0.38 + k * 0.6;
        let rad = 0.9 + monoAmt * 0.6 + k * 2;
        let col: [number, number, number] = WHITE;

        if (river > 0.01) {
          // lanes in their pillar colours; the picked lane bright, the others dim
          const on = pickLane < 0 || pickLane === lane[i];
          alpha += river * (on ? 0.5 : 0.08);
          rad += river * (on ? 0.7 : 0.1);
          col = blend(WHITE, LANE_RGB[lane[i]], river * (on ? 1 : 0.4));
        } else if (warp > 0.01) {
          // stars: dim and tiny near the vanishing point, bright and bigger as they rush past
          const dr = Math.hypot(px - w / 2, py - h / 2) / (Math.hypot(w, h) * 0.55);
          alpha += warp * (0.05 + dr * 0.75);
          rad += warp * dr * 1.6;
          // the stars take the colour of the stretch of tunnel you are in, with a little variety
          col = blend(WHITE, blend(warpCol, mix3(wAng[i] / (Math.PI * 2)), 0.18), warp * 0.9);
        } else if (monoAmt > 0.01) {
          col = blend(WHITE, mix3(px / w + t * 0.03), monoAmt);
        } else if (asAmt > 0.01) {
          // the letters fill in, dot by dot, as the receipt prints
          const lit = seeds[i] < printed;
          alpha += asAmt * (lit ? 0.55 : 0.12);
          rad += asAmt * (lit ? 0.9 : 0.2);
          if (lit) col = blend(WHITE, mix3(py / h + t * 0.04), asAmt);
        } else if (pick && tint > 0.01) {
          col = blend(WHITE, pick, tint * 0.25); // a faint memory of the last pick
        }

        // ripple waves: a ring of colour racing out from the click
        for (const r of ripples) {
          const age = t - r.born;
          const rdx = p.x - r.x;
          const rdy = p.y - r.y;
          const rd = Math.hypot(rdx, rdy) || 1;
          const g = Math.exp(-(((rd - age * 750) / 80) ** 2)) * Math.max(0, 1 - age / 2.2);
          if (g < 0.01) continue;
          px += (rdx / rd) * g * 18;
          py += (rdy / rd) * g * 18;
          alpha += g * 0.85;
          rad += g * 1.8;
          col = blend(col, r.color, Math.min(1, g * 1.2));
        }

        if (k > 0.01) col = blend(col, mix3(Math.atan2(dy, dx) / (Math.PI * 2) + 0.5 + t * 0.08), Math.min(1, k * 1.5));
        alpha = Math.max(0.04, Math.min(1, alpha));
        // thinner fields: ~45% of the dots fade out in the Now tunnel, ~40% in the river behind the bands
        const thin = seeds[i] > 0.55 ? warp : seeds[i] > 0.6 ? river : 0;
        if (thin > 0.01) {
          alpha *= 1 - thin;
          if (alpha < 0.02) continue;
        }
        ctx.fillStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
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
    window.addEventListener('lenschange', onLens);
    window.addEventListener('dotripple', onRipple);
    window.addEventListener('tunnelcolor', onTunnelColor);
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
      window.removeEventListener('lenschange', onLens);
      window.removeEventListener('dotripple', onRipple);
      window.removeEventListener('tunnelcolor', onTunnelColor);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return <canvas ref={canvas} aria-hidden style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: 1, pointerEvents: 'none' }} />;
}
