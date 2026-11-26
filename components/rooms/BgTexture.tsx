'use client';

/* Background textures for Overdrive, drawn on one full-screen 2D canvas between the
   3D scene and the content. Preview: add ?bg=<id> to the home URL to see the picker. */

import { useEffect, useRef, useState } from 'react';
import { projects } from '@/data/profile';
import { MorphDots } from './MorphDots';

export type BgId = 'none' | 'tape' | 'code' | 'dots' | 'topo' | 'grain' | 'morph';

export const BG_OPTIONS: { id: BgId; label: string; note: string }[] = [
  { id: 'morph', label: '★ Morphing dots (prototype)', note: 'The dot grid re-forms per section: grid → blob → “AS” → grid.' },
  { id: 'none', label: 'None', note: 'Clean black, just the knot.' },
  { id: 'tape', label: '1 · Market tape', note: 'Faint rows of your projects scrolling like a ticker wall.' },
  { id: 'code', label: '2 · Code rain', note: 'Lines of code drifting up; they glow green near the cursor.' },
  { id: 'dots', label: '3 · Reactive dot field', note: 'A fine dot grid that swells and lights up around the cursor, ripples on scroll.' },
  { id: 'topo', label: '4 · Topographic lines', note: 'Slow contour lines like a terrain map, in faint blue.' },
  { id: 'grain', label: '5 · Grain + light leak', note: 'Animated film grain with a soft violet and green glow drifting.' },
];

/** Purple, blue, green: the dot field's cursor colours. */
const DOT_RGB: [number, number, number][] = [
  [178, 107, 255],
  [110, 139, 255],
  [125, 255, 179],
];

const TAPE_WORDS = projects.map((p) => `${p.title.toUpperCase()} ${p.date ? p.date.replace('-', '.') : '----.--'} ${p.status === 'live' ? '▲ LIVE' : '■ ' + p.kind.toUpperCase()}`);

const CODE_LINES = [
  'risk = await core.evaluate_all_gates(order)',
  'if not risk.passed: return halt(reason=risk.gate)',
  'size = quarter_kelly(edge, cvar, cap=0.015)',
  'ledger.settle(t_plus=1)  # Reg-T settled cash',
  'verdict = await council.debate(signal, models=live)',
  'const meal = await gemini.vision(photo, { schema })',
  'queue.defer(payload) // offline-first, sync later',
  'for gate in GATES: assert gate.check(order)',
  'export async function triage(email: Message) {',
  'await asyncio.to_thread(gmail.fetch, inbox)',
  'elo += k * (result - expected(elo, opponent))',
  'sims = np.random.poisson(lam, size=(10_000, 2))',
  'observer.observe(document.body, { childList: true })',
  'if anomaly: breaker.trip(window="market_open")',
];

export function BgTexture({ id }: { id: BgId }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (id === 'none' || id === 'morph') return;
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const mouse = { x: -9999, y: -9999 };
    let scrollV = 0;
    let lastY = window.scrollY;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onScroll = () => {
      scrollV += window.scrollY - lastY;
      lastY = window.scrollY;
    };
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('scroll', onScroll, { passive: true });

    // grain tile for option 5
    const grain = document.createElement('canvas');
    grain.width = grain.height = 160;
    const gctx = grain.getContext('2d')!;
    const gimg = gctx.createImageData(160, 160);

    // code rain columns for option 2
    const codeRows = Array.from({ length: 34 }, (_, i) => ({
      text: CODE_LINES[i % CODE_LINES.length],
      x: ((i * 0.37) % 1) * 1,
      y: (i / 34) * 1.2,
      speed: 0.008 + ((i * 7) % 5) * 0.004,
    }));

    // Ambient glows (dots mode): soft blooms that fade in and out at random spots,
    // taking turns purple → blue → green.
    const GLOW_COLORS = ['178,107,255', '110,139,255', '125,255,179'];
    type Glow = { x: number; y: number; r: number; color: string; born: number; life: number };
    const glows: Glow[] = [];
    let nextGlow = 0;
    let glowColor = 0;
    const spawnGlow = (now: number) => {
      glows.push({
        x: 0.1 + Math.random() * 0.8,
        y: 0.1 + Math.random() * 0.8,
        r: 0.22 + Math.random() * 0.18,
        color: GLOW_COLORS[glowColor++ % GLOW_COLORS.length],
        born: now,
        life: 6 + Math.random() * 3,
      });
    };

    let raf = 0;
    let frame = 0;
    const t0 = performance.now();

    const draw = () => {
      raf = reduced ? 0 : requestAnimationFrame(draw);
      frame++;
      const t = (performance.now() - t0) / 1000;
      scrollV *= 0.9;
      ctx.clearRect(0, 0, w, h);

      if (id === 'tape') {
        ctx.font = '500 13px ui-monospace, var(--font-geist-mono), monospace';
        const rowH = 34;
        const rows = Math.ceil(h / rowH);
        for (let r = 0; r < rows; r++) {
          const dir = r % 2 ? 1 : -1;
          const speed = 18 + (r % 5) * 9;
          const text = TAPE_WORDS.slice(r % TAPE_WORDS.length).concat(TAPE_WORDS).join('     ·     ');
          const tw = ctx.measureText(text).width / 2;
          let x = ((t * speed * dir + scrollV * 2 * dir) % tw) - (dir > 0 ? tw : 0);
          const y = r * rowH + 22;
          const bright = Math.max(0, 1 - Math.abs(y - mouse.y) / 120);
          ctx.fillStyle = `rgba(125,255,179,${0.05 + bright * 0.18})`;
          if (r % 3 === 1) ctx.fillStyle = `rgba(110,139,255,${0.05 + bright * 0.15})`;
          for (; x < w; x += tw) ctx.fillText(text, x, y);
        }
      }

      if (id === 'code') {
        ctx.font = '13px ui-monospace, var(--font-geist-mono), monospace';
        for (const row of codeRows) {
          row.y -= row.speed * 0.016 * (1 + Math.abs(scrollV) * 0.02);
          if (row.y < -0.05) row.y = 1.05;
          const x = row.x * w * 0.8 + 20;
          const y = row.y * h;
          const d = Math.hypot(mouse.x - (x + 140), mouse.y - y);
          const glow = Math.max(0, 1 - d / 220);
          ctx.fillStyle = glow > 0.02 ? `rgba(125,255,179,${0.1 + glow * 0.6})` : 'rgba(241,240,234,0.07)';
          ctx.fillText(row.text, x, y);
        }
      }

      if (id === 'dots') {
        // glows first, so the dots sit on top of them
        if (t >= nextGlow) {
          spawnGlow(t);
          nextGlow = t + 2.6 + Math.random() * 1.6;
        }
        for (let i = glows.length - 1; i >= 0; i--) {
          const g = glows[i];
          const age = (t - g.born) / g.life;
          if (age >= 1) {
            glows.splice(i, 1);
            continue;
          }
          const a = Math.sin(age * Math.PI) * 0.16; // fade in, then out
          const cx = g.x * w;
          const cy = g.y * h;
          const rad = g.r * Math.max(w, h) * (0.9 + age * 0.2);
          const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
          grad.addColorStop(0, `rgba(${g.color},${a.toFixed(3)})`);
          grad.addColorStop(1, `rgba(${g.color},0)`);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        }

        const gap = 26;
        const ripple = Math.min(1, Math.abs(scrollV) / 60);
        for (let y = gap / 2; y < h; y += gap) {
          for (let x = gap / 2; x < w; x += gap) {
            const dx = x - mouse.x;
            const dy = y - mouse.y;
            const d = Math.hypot(dx, dy);
            const k = Math.max(0, 1 - d / 170);
            const wave = ripple * Math.sin(y * 0.05 - t * 8) * 3;
            const px = x + (d ? (dx / d) * k * 10 : 0);
            const py = y + (d ? (dy / d) * k * 10 : 0) + wave;
            const r = 0.9 + k * 2.2;
            if (k > 0.01) {
              // Colour sweeps around the cursor through purple → blue → green, slowly turning
              const u = (((Math.atan2(dy, dx) / (Math.PI * 2) + 0.5 + t * 0.08) % 1) + 1) % 1;
              const seg = u * 3;
              const a = DOT_RGB[Math.floor(seg) % 3];
              const b = DOT_RGB[(Math.floor(seg) + 1) % 3];
              const f = seg - Math.floor(seg);
              const r = Math.round(a[0] + (b[0] - a[0]) * f);
              const g = Math.round(a[1] + (b[1] - a[1]) * f);
              const bl = Math.round(a[2] + (b[2] - a[2]) * f);
              ctx.fillStyle = `rgba(${r},${g},${bl},${0.15 + k * 0.75})`;
            } else ctx.fillStyle = 'rgba(241,240,234,0.12)';
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (id === 'topo') {
        const lines = 26;
        const off = window.scrollY * 0.0015;
        for (let i = 0; i < lines; i++) {
          const base = (i / lines) * h * 1.2 - h * 0.1;
          ctx.beginPath();
          for (let x = 0; x <= w; x += 14) {
            const y =
              base +
              Math.sin(x * 0.006 + t * 0.15 + i * 0.4 + off) * 26 +
              Math.cos(x * 0.011 - t * 0.1 - i * 0.25) * 14 +
              Math.sin((x + i * 40) * 0.0023 + off * 2) * 40;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          const hot = i % 7 === 3;
          ctx.strokeStyle = hot ? 'rgba(125,255,179,0.16)' : 'rgba(110,139,255,0.11)';
          ctx.lineWidth = hot ? 1.3 : 1;
          ctx.stroke();
        }
      }

      if (id === 'grain') {
        // drifting light leaks
        const leaks: [string, number, number, number][] = [
          ['167,139,250', 0.25 + Math.sin(t * 0.13) * 0.2, 0.2 + Math.cos(t * 0.11) * 0.15, 0.5],
          ['125,255,179', 0.8 + Math.cos(t * 0.09) * 0.15, 0.85 + Math.sin(t * 0.12) * 0.1, 0.42],
          ['110,139,255', 0.7 + Math.sin(t * 0.07) * 0.2, 0.15 + Math.sin(t * 0.1) * 0.1, 0.38],
        ];
        for (const [col, fx, fy, rad] of leaks) {
          const g = ctx.createRadialGradient(fx * w, fy * h, 0, fx * w, fy * h, Math.max(w, h) * rad);
          g.addColorStop(0, `rgba(${col},0.16)`);
          g.addColorStop(1, `rgba(${col},0)`);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        }
        // film grain, re-rolled every other frame
        if (frame % 2 === 0 || reduced) {
          for (let i = 0; i < gimg.data.length; i += 4) {
            const v = Math.random() * 255;
            gimg.data[i] = gimg.data[i + 1] = gimg.data[i + 2] = v;
            gimg.data[i + 3] = 26;
          }
          gctx.putImageData(gimg, 0, 0);
        }
        ctx.fillStyle = ctx.createPattern(grain, 'repeat')!;
        ctx.fillRect(0, 0, w, h);
      }
    };
    draw();

    const onVis = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else if (!reduced) draw();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [id]);

  if (id === 'none') return null;
  if (id === 'morph') return <MorphDots />;
  return <canvas ref={canvas} aria-hidden style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', zIndex: 1, pointerEvents: 'none' }} />;
}

/** The chosen background is the dot field. ?bg=… still shows a preview picker for comparison. */
export function useBgPreview(): [BgId, ((id: BgId) => void) | null] {
  const [state, setState] = useState<{ id: BgId; preview: boolean }>({ id: 'morph', preview: false });
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('bg') as BgId | null;
    if (q && BG_OPTIONS.some((o) => o.id === q)) setState({ id: q, preview: true });
  }, []);
  const set = (id: BgId) => {
    const url = new URL(window.location.href);
    url.searchParams.set('bg', id);
    window.history.replaceState(null, '', url);
    setState({ id, preview: true });
  };
  return [state.id, state.preview ? set : null];
}

export function BgPicker({ id, onPick }: { id: BgId; onPick: (id: BgId) => void }) {
  return (
    <nav
      aria-label="Background texture options"
      style={{ position: 'fixed', left: 16, bottom: 16, zIndex: 250, display: 'grid', gap: 4, width: 290, padding: 8, borderRadius: 14, background: 'rgba(14,13,18,.92)', border: '1px solid rgba(255,255,255,.08)', color: '#f1f0ea', font: '500 13px/1.3 var(--font-geist-sans), system-ui' }}
    >
      <span style={{ padding: '4px 8px', opacity: 0.6 }}>Background texture · preview</span>
      {BG_OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onPick(o.id)}
          aria-pressed={id === o.id}
          style={{ all: 'unset', cursor: 'pointer', padding: '8px 10px', borderRadius: 10, background: id === o.id ? 'rgba(125,255,179,.14)' : 'transparent', outline: id === o.id ? '1px solid rgba(125,255,179,.5)' : 'none' }}
        >
          <b style={{ display: 'block', fontWeight: 600 }}>{o.label}</b>
          {id === o.id && <span style={{ display: 'block', marginTop: 2, opacity: 0.7 }}>{o.note}</span>}
        </button>
      ))}
    </nav>
  );
}
