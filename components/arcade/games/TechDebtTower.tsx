'use client';

/* Tech Debt Tower, in 3D. A new feature slab slides in over your codebase, from the left on one
   floor and from the right on the next. Tap to drop it: whatever hangs over the edge is sliced off
   and falls away (that's the tech debt), so the tower gets thinner. Land it dead on for a clean
   merge; three clean merges in a row and you refactor, which widens the stack again. Hotfixes come
   in fast. Miss completely and production goes down, and the camera pulls back to show the whole
   tower you built. Drawn in isometric 3D on a canvas, no libraries. */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, saveBest, setBarColours } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './TechDebtTower.module.css';

const ID = 'tech-debt-tower';
const FEATURES = ['Auth', 'Payments', 'Search', 'Dark mode', 'Notifications', 'Onboarding', 'Billing', 'Analytics', 'Settings', 'API v2', 'Caching', 'Mobile app', 'Admin panel', 'SSO', 'Exports', 'Webhooks', 'Feature flags', 'Rate limits', 'i18n', 'Audit logs', 'AI chatbot', 'Offline mode', 'Realtime sync', 'Dashboards'];
const MILESTONES: Record<number, string> = { 10: 'v1.0 shipped', 20: 'Series A', 30: 'v2.0 shipped', 45: '1M users', 60: 'IPO' };
const BASE = 100; // the first slab, in world units
const FH = 22; // floor height
const RANGE = 150; // how far a slab slides either side of the stack
const PERFECT = 3.5; // within this, it snaps: a clean merge
const COS = Math.cos(Math.PI / 6);

type Axis = 'x' | 'z';
type Slab = { x: number; z: number; w: number; d: number; hue: number; label: string; hotfix: boolean };
type Shard = Slab & { y: number; vy: number; vx: number; vz: number; t: number };
type Ripple = { slab: Slab; y: number; t: number };
interface Sim {
  floors: Slab[];
  mover: Slab & { axis: Axis; o: number; dir: number; speed: number };
  shards: Shard[];
  ripples: Ripple[];
  combo: number;
  perfects: number;
  camY: number;
  zoom: number;
  t: number;
  flash: { text: string; t: number; tone: 'good' | 'bad' | 'info' } | null;
  dead: boolean;
  deadAt: number;
}

const pick = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];
const hueFor = (n: number) => (200 + n * 11) % 360;

function newMover(top: Slab, n: number): Sim['mover'] {
  const hotfix = n > 6 && Math.random() < 0.13;
  const speed = Math.min(300, 120 + n * 4.5) * (hotfix ? 1.55 : 1);
  const axis: Axis = n % 2 ? 'x' : 'z';
  return { x: top.x, z: top.z, w: top.w, d: top.d, hue: hueFor(n), label: hotfix ? 'HOTFIX' : pick(FEATURES), hotfix, axis, o: -RANGE, dir: 1, speed };
}
function fresh(): Sim {
  const base: Slab = { x: -BASE / 2, z: -BASE / 2, w: BASE, d: BASE, hue: hueFor(0), label: 'Legacy code', hotfix: false };
  return { floors: [base], mover: newMover(base, 1), shards: [], ripples: [], combo: 0, perfects: 0, camY: 0, zoom: 1, t: 0, flash: null, dead: false, deadAt: 0 };
}

const RANKS: [number, string][] = [
  [0, 'Spaghetti code'],
  [10, 'Shipping MVP'],
  [20, 'Scaling up'],
  [35, 'Staff engineer'],
  [50, 'Clean architecture'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

export function TechDebtTower() {
  const [phase, setPhase] = useState<'intro' | 'play' | 'over'>('intro');
  const [height, setHeight] = useState(0);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const [perfects, setPerfects] = useState(0);
  const sim = useRef<Sim>(fresh());
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#121833', ink: '#f5f2ff', soft: 'rgba(245,242,255,0.1)', accent: '#ffcf5c', accentInk: '#1d1606' });
  }, []);

  const start = () => {
    sim.current = fresh();
    setHeight(0);
    setPerfects(0);
    setRecord(false);
    setPhase('play');
    sfx('click');
  };

  const end = () => {
    const n = sim.current.floors.length - 1;
    const r = saveBest(ID, n);
    setBest(r.best);
    setRecord(r.record);
    setPhase('over');
  };

  /** drop the sliding slab */
  const drop = () => {
    const g = sim.current;
    if (g.dead) return;
    const top = g.floors[g.floors.length - 1];
    const m = g.mover;
    const n = g.floors.length;
    const ax = m.axis;
    const pos = ax === 'x' ? m.x : m.z;
    const tpos = ax === 'x' ? top.x : top.z;
    const size = ax === 'x' ? m.w : m.d;
    const a0 = Math.max(pos, tpos);
    const a1 = Math.min(pos + size, tpos + size);
    const overlap = a1 - a0;
    const y = n * FH;
    if (overlap <= 0) {
      // missed it entirely: the whole slab falls
      g.shards.push({ ...m, y, vy: 0, vx: ax === 'x' ? m.dir * 60 : 0, vz: ax === 'z' ? m.dir * 60 : 0, t: 0 });
      g.dead = true;
      g.deadAt = g.t;
      g.flash = { text: 'Production is down', t: 99, tone: 'bad' };
      sfx('boom');
      setTimeout(end, 1400);
      return;
    }
    let slab: Slab;
    if (Math.abs(pos - tpos) <= PERFECT) {
      // a clean merge: it snaps into place, and three in a row widens the tower again
      slab = { ...m, x: top.x, z: top.z, w: top.w, d: top.d };
      g.combo++;
      g.perfects++;
      if (g.combo >= 3) {
        const grow = Math.min(8, BASE - (ax === 'x' ? slab.w : slab.d));
        if (grow > 0) {
          if (ax === 'x') {
            slab.x -= grow / 2;
            slab.w += grow;
          } else {
            slab.z -= grow / 2;
            slab.d += grow;
          }
          g.flash = { text: 'Refactor! The tower widens', t: 1.4, tone: 'good' };
          sfx('power');
        } else g.flash = { text: `Clean merge ×${g.combo}`, t: 1, tone: 'good' };
      } else g.flash = { text: g.combo > 1 ? `Clean merge ×${g.combo}` : 'Clean merge', t: 1, tone: 'good' };
      g.ripples.push({ slab, y: y + FH, t: 0 });
      sfx('coin', 1 + Math.min(0.6, g.combo * 0.1));
    } else {
      // sliced: the overhang breaks off and falls
      g.combo = 0;
      const cutLo = pos < tpos;
      slab = ax === 'x' ? { ...m, x: a0, w: overlap } : { ...m, z: a0, d: overlap };
      const rest = size - overlap;
      const shard: Shard = ax === 'x' ? { ...m, x: cutLo ? pos : a1, w: rest, y, vy: 0, vx: (cutLo ? -1 : 1) * 40, vz: 0, t: 0 } : { ...m, z: cutLo ? pos : a1, d: rest, y, vy: 0, vx: 0, vz: (cutLo ? -1 : 1) * 40, t: 0 };
      g.shards.push(shard);
      sfx('hit', 0.8 + Math.min(0.6, n * 0.015));
    }
    g.floors.push(slab);
    const h = g.floors.length - 1;
    if (MILESTONES[h]) {
      g.flash = { text: MILESTONES[h], t: 1.8, tone: 'info' };
      sfx('win');
    }
    g.mover = newMover(slab, h + 1);
    setHeight(h);
    setPerfects(g.perfects);
  };

  /* the loop */
  useEffect(() => {
    if (phase === 'intro') return;
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    let W = 0;
    let H = 0;
    const size = () => {
      W = c.clientWidth;
      H = c.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(c);
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const g = sim.current;
      g.t += dt;
      const n = g.floors.length;
      if (!g.dead) {
        const m = g.mover;
        m.o += m.dir * m.speed * dt;
        if (m.o > RANGE) {
          m.o = RANGE;
          m.dir = -1;
        } else if (m.o < -RANGE) {
          m.o = -RANGE;
          m.dir = 1;
        }
        const top = g.floors[n - 1];
        if (m.axis === 'x') m.x = top.x + m.o;
        else m.z = top.z + m.o;
      }
      for (const sh of g.shards) {
        sh.t += dt;
        sh.vy -= 1100 * dt;
        sh.y += sh.vy * dt;
        sh.x += sh.vx * dt;
        sh.z += sh.vz * dt;
      }
      g.shards = g.shards.filter((sh) => sh.t < 2.5);
      for (const r of g.ripples) r.t += dt;
      g.ripples = g.ripples.filter((r) => r.t < 0.6);
      if (g.flash && !g.dead && (g.flash.t -= dt) <= 0) g.flash = null;

      // the camera follows the top; after a crash it pulls back to show the whole tower
      const k0 = Math.min(W / 390, H / 430);
      const towerH = n * FH;
      const targetY = g.dead ? towerH / 2 : towerH;
      const targetZoom = g.dead ? Math.min(1, (H * 0.62) / ((towerH + 140) * k0)) : 1;
      const ease = g.dead ? 2.2 : 6;
      g.camY += (targetY - g.camY) * Math.min(1, dt * ease);
      g.zoom += (targetZoom - g.zoom) * Math.min(1, dt * 2.2);
      draw(ctx, W, H, g, k0 * g.zoom);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  /* Space or tap: drop; Enter on the end screen to rebuild */
  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (e.repeat) return;
      if (phase === 'play') drop();
      else start();
    };
    window.addEventListener('keydown', dn);
    return () => window.removeEventListener('keydown', dn);
  });

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Tech Debt Tower</h1>
        <dl className={s.readout}>
          <div>
            <dt>Floors</dt>
            <dd>{height}</dd>
          </div>
          <div>
            <dt>Best</dt>
            <dd>{best}</dd>
          </div>
        </dl>
        <button
          type="button"
          className={s.mute}
          aria-pressed={muted}
          onClick={() => {
            setMuted(!muted);
            setMute(!muted);
          }}
        >
          {muted ? 'Sound off' : 'Sound on'}
        </button>
      </header>

      <main ref={board} className={s.body}>
        {phase === 'intro' ? (
          <section className={s.card}>
            <p className={s.kicker}>One button</p>
            <h2>Ship features. Don&rsquo;t topple the codebase.</h2>
            <ol className={s.steps}>
              <li>Tap, click or press Space to drop the sliding slab</li>
              <li>Whatever hangs over the edge is sliced off. That&rsquo;s tech debt.</li>
              <li>Three clean merges in a row and you refactor: the tower widens again</li>
            </ol>
            <button type="button" className={s.go} onClick={start}>
              Start building
            </button>
            {best > 0 && <p className={s.small}>Your best: {best} floors</p>}
          </section>
        ) : (
          <div className={s.stage}>
            <canvas
              ref={canvas}
              className={s.canvas}
              onPointerDown={(e) => {
                e.preventDefault();
                if (phase === 'play') drop();
              }}
              aria-label="The tower. Tap or press Space to drop the sliding slab."
            />
            {phase === 'over' && (
              <div className={s.over}>
                <p className={s.kicker}>Production is down</p>
                <h2>
                  {height} {height === 1 ? 'floor' : 'floors'} · {rankFor(height)}
                </h2>
                <p className={s.small}>
                  {perfects} clean {perfects === 1 ? 'merge' : 'merges'}
                  {record ? ' · new best' : ` · best ${best}`}
                </p>
                <button type="button" className={s.go} onClick={start}>
                  Rebuild <kbd>Space</kbd>
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function draw(ctx: CanvasRenderingContext2D, W: number, H: number, g: Sim, k: number) {
  const n = g.floors.length;
  // the sky darkens as the tower climbs; stars come out past floor 15
  const p = Math.min(1, (n - 1) / 45);
  const mix = (a: number[], b: number[]) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * p)).join(',')})`;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, mix([58, 72, 140], [8, 10, 28]));
  sky.addColorStop(1, mix([236, 186, 150], [40, 22, 70]));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  if (n > 15) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.8, (n - 15) / 20)})`;
    for (let i = 0; i < 60; i++) {
      const sx = (i * 97.3) % W;
      const sy = ((i * 53.7 + g.camY * 0.15) % (H * 0.7)) + 4;
      ctx.fillRect(sx, sy, i % 7 ? 1.5 : 2.5, i % 7 ? 1.5 : 2.5);
    }
  }

  const cx = W / 2;
  const cy = H * 0.6;
  const P = (x: number, y: number, z: number): [number, number] => [cx + (x - z) * COS * k, cy + ((x + z) * 0.5 - (y - g.camY)) * k];
  const poly = (pts: [number, number][], fill: string) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const box = (b: Slab, y0: number, y1: number, alpha = 1, glow = 0) => {
    const { x, z, w, d, hue } = b;
    const sat = b.hotfix ? 80 : 52;
    const h = b.hotfix ? 8 : hue;
    ctx.globalAlpha = alpha;
    // the two faces toward us, then the top
    poly([P(x, y1, z + d), P(x + w, y1, z + d), P(x + w, y0, z + d), P(x, y0, z + d)], `hsl(${h} ${sat}% ${44 + glow}%)`);
    poly([P(x + w, y1, z), P(x + w, y1, z + d), P(x + w, y0, z + d), P(x + w, y0, z)], `hsl(${h} ${sat}% ${34 + glow}%)`);
    poly([P(x, y1, z), P(x + w, y1, z), P(x + w, y1, z + d), P(x, y1, z + d)], `hsl(${h} ${sat}% ${64 + glow}%)`);
    // a light edge where the top meets the two front faces gives each slab a crisp outline
    const [ax, ay] = P(x, y1, z + d);
    const [bx, by] = P(x + w, y1, z + d);
    const [ex, ey] = P(x + w, y1, z);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    if (b.hotfix) {
      // warning stripes along the front face
      ctx.strokeStyle = 'rgba(20,10,5,0.35)';
      ctx.lineWidth = 3 * k * 0.3;
      ctx.beginPath();
      for (let t = 8; t < w; t += 14) {
        const [ax, ay] = P(x + t, y1, z + d);
        const [bx, by] = P(x + t - 8, y0, z + d);
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  /** a label painted flat on a slab's top face */
  const label = (b: Slab, y: number, text: string, alpha: number) => {
    const [ox, oy] = P(b.x + b.w / 2, y, b.z + b.d / 2);
    ctx.save();
    ctx.translate(ox, oy);
    // the top face's own axes: x runs right-down, z runs left-down
    ctx.transform(COS, 0.5, -COS, 0.5, 0, 0);
    ctx.globalAlpha = alpha;
    const fs = Math.max(7, Math.min(13, Math.min(b.w, b.d) / 6.5)) * k;
    ctx.font = `800 ${fs}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = b.hotfix ? 'rgba(40,8,4,0.7)' : 'rgba(10,14,40,0.45)';
    ctx.fillText(text, 0, 0, Math.min(b.w, b.d) * k * 0.92);
    ctx.restore();
  };

  // the base pillar, then each floor from the bottom up
  const top = g.floors[n - 1];
  const behind = g.shards.filter((sh) => sh.x + sh.z + (sh.w + sh.d) / 2 < top.x + top.z + (top.w + top.d) / 2);
  const front = g.shards.filter((sh) => !behind.includes(sh));
  for (const sh of behind) box(sh, sh.y, sh.y + FH, Math.max(0, 1 - sh.t / 2.5));
  const first = Math.max(0, n - Math.ceil((H / k + 200) / FH) - 2);
  box(g.floors[0], -600, FH);
  for (let i = Math.max(1, first); i < n; i++) box(g.floors[i], i * FH, (i + 1) * FH);
  label(top, n * FH, top.label, 0.9);
  for (const r of g.ripples) {
    // a clean merge sends a ring out from the top face
    const grow = r.t * 40;
    const a = 1 - r.t / 0.6;
    const b = r.slab;
    ctx.strokeStyle = `rgba(255,255,255,${a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const pts = [P(b.x - grow, r.y, b.z - grow), P(b.x + b.w + grow, r.y, b.z - grow), P(b.x + b.w + grow, r.y, b.z + b.d + grow), P(b.x - grow, r.y, b.z + b.d + grow)];
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const q of pts.slice(1)) ctx.lineTo(q[0], q[1]);
    ctx.closePath();
    ctx.stroke();
  }
  if (!g.dead) {
    const m = g.mover;
    box(m, n * FH, (n + 1) * FH, 1, 4);
    label(m, (n + 1) * FH, m.label, 0.85);
  }
  for (const sh of front) box(sh, sh.y, sh.y + FH, Math.max(0, 1 - sh.t / 2.5));

  // the floor count and the latest message
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = `800 ${Math.round(Math.min(72, W / 7))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(String(n - 1), W / 2, 22);
  if (g.flash) {
    ctx.font = `700 ${Math.round(Math.min(20, W / 24))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = g.flash.tone === 'good' ? '#9dffcb' : g.flash.tone === 'bad' ? '#ff8f8f' : '#ffcf5c';
    ctx.globalAlpha = Math.min(1, g.flash.t * 3);
    ctx.fillText(g.flash.text, W / 2, 22 + Math.min(72, W / 7) + 8);
    ctx.globalAlpha = 1;
  }
  if (g.combo >= 2 && !g.dead) {
    ctx.font = '700 13px ui-monospace, Menlo, monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(g.combo >= 3 ? 'refactor ready' : `${g.combo} clean in a row · one more to refactor`, W / 2, H - 30);
  }
}
