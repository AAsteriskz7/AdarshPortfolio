'use client';

/* Tech Debt Tower: one button. A new feature slides back and forth above your codebase; tap to drop
   it. Whatever hangs over the edge is cut off (that's the tech debt), so the tower gets narrower.
   Land it near perfectly for a clean merge; three clean merges in a row and you refactor, which
   widens the next floor again. Now and then a hotfix comes in fast. Miss completely and production
   goes down. The sky darkens as the tower climbs. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, saveBest, setBarColours } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './TechDebtTower.module.css';

const ID = 'tech-debt-tower';
const FEATURES = ['Auth', 'Payments', 'Search', 'Dark mode', 'Notifications', 'Onboarding', 'Billing', 'Analytics', 'Settings', 'API v2', 'Caching', 'Mobile app', 'Admin panel', 'SSO', 'Exports', 'Webhooks', 'Feature flags', 'Rate limits', 'i18n', 'Audit logs', 'AI chatbot', 'Offline mode', 'Realtime sync', 'Dashboards'];
const MILESTONES: Record<number, string> = { 10: 'v1.0 shipped', 20: 'Series A', 30: 'v2.0 shipped', 45: '1M users', 60: 'IPO' };
const BW = 300; // the starting width, in logical pixels; the field is 400 wide
const FIELD = 400;
const FLOOR_H = 30;
const PERFECT = 5;

type Floor = { x: number; w: number; label: string; hue: number; hotfix: boolean };
type Shard = { x: number; y: number; w: number; vy: number; vx: number; rot: number; hue: number; t: number };
interface Sim {
  floors: Floor[];
  mover: Floor & { dir: number; speed: number; y: number };
  shards: Shard[];
  combo: number;
  cam: number;
  t: number;
  flash: { text: string; t: number; tone: 'good' | 'bad' | 'info' } | null;
  dead: boolean;
  perfects: number;
}

const pick = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];
const newMover = (below: Floor, n: number): Sim['mover'] => {
  const hotfix = n > 6 && Math.random() < 0.14;
  const speed = Math.min(420, 150 + n * 6) * (hotfix ? 1.6 : 1);
  const dir = Math.random() < 0.5 ? 1 : -1;
  return { x: dir > 0 ? -below.w : FIELD, w: below.w, label: hotfix ? 'HOTFIX' : pick(FEATURES), hue: (n * 23) % 360, hotfix, dir, speed, y: 0 };
};
const fresh = (): Sim => {
  const base: Floor = { x: (FIELD - BW) / 2, w: BW, label: 'Legacy code', hue: 210, hotfix: false };
  return { floors: [base], mover: newMover(base, 1), shards: [], combo: 0, cam: 0, t: 0, flash: null, dead: false, perfects: 0 };
};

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
  const [stats, setStats] = useState({ perfects: 0, width: 100 });
  const sim = useRef<Sim>(fresh());
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#1d2340', ink: '#f5f2ff', soft: 'rgba(245,242,255,0.1)', accent: '#ffcf5c', accentInk: '#1d1606' });
  }, []);

  const start = () => {
    sim.current = fresh();
    setHeight(0);
    setRecord(false);
    setPhase('play');
    sfx('click');
  };

  const end = useCallback(() => {
    const sm = sim.current;
    const h = sm.floors.length - 1;
    const r = saveBest(ID, h);
    setBest(r.best);
    setRecord(r.record);
    setStats({ perfects: sm.perfects, width: Math.round((sm.floors[sm.floors.length - 1].w / BW) * 100) });
    setPhase('over');
    sfx('boom');
    sfx('bad');
  }, []);

  /** drop the moving floor onto the one below */
  const drop = useCallback(() => {
    const sm = sim.current;
    if (phase !== 'play' || sm.dead) return;
    const below = sm.floors[sm.floors.length - 1];
    const m = sm.mover;
    const left = Math.max(m.x, below.x);
    const right = Math.min(m.x + m.w, below.x + below.w);
    const overlap = right - left;
    const n = sm.floors.length;
    if (overlap <= 0) {
      // missed entirely: it falls, and so does production
      sm.shards.push({ x: m.x, y: n, w: m.w, vy: 0, vx: m.dir * 60, rot: 0, hue: m.hue, t: 2 });
      sm.dead = true;
      sm.flash = { text: 'Production is down', t: 3, tone: 'bad' };
      setTimeout(end, 900);
      return;
    }
    let floor: Floor;
    if (Math.abs(m.x - below.x) <= PERFECT) {
      // a clean merge
      sm.combo++;
      sm.perfects++;
      let w = below.w;
      let msg = sm.combo >= 2 ? `Clean merge ×${sm.combo}` : 'Clean merge';
      if (sm.combo % 3 === 0) {
        w = Math.min(BW, below.w + 30);
        msg = 'Refactor! Wider again';
        sfx('power');
      } else sfx('coin', 1 + Math.min(sm.combo, 8) * 0.06);
      floor = { x: below.x - (w - below.w) / 2, w, label: m.label, hue: m.hue, hotfix: m.hotfix };
      sm.flash = { text: msg, t: 1, tone: 'good' };
    } else {
      sm.combo = 0;
      floor = { x: left, w: overlap, label: m.label, hue: m.hue, hotfix: m.hotfix };
      // the overhang breaks off: that's your tech debt
      const cutX = m.x < below.x ? m.x : right;
      const cutW = m.w - overlap;
      sm.shards.push({ x: cutX, y: n, w: cutW, vy: 0, vx: (m.x < below.x ? -1 : 1) * 40, rot: 0, hue: m.hue, t: 2 });
      sfx('hit', 0.7 + Math.min(1, overlap / BW) * 0.5);
      if (overlap < 40) sm.flash = { text: 'Debt is piling up', t: 1, tone: 'bad' };
    }
    sm.floors.push(floor);
    const h = sm.floors.length - 1;
    if (MILESTONES[h]) {
      sm.flash = { text: MILESTONES[h], t: 1.6, tone: 'info' };
      sfx('win');
    }
    sm.mover = newMover(floor, h + 1);
    setHeight(h);
  }, [phase, end]);

  /* the loop */
  useEffect(() => {
    if (phase !== 'play') return;
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const sm = sim.current;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      sm.t += dt;
      if (!sm.dead) {
        const m = sm.mover;
        m.x += m.dir * m.speed * dt;
        if (m.x > FIELD - m.w * 0.15 && m.dir > 0) m.dir = -1;
        if (m.x < -m.w * 0.85 && m.dir < 0) m.dir = 1;
      }
      for (const sh of sm.shards) {
        sh.vy += 900 * dt;
        sh.y -= (sh.vy * dt) / FLOOR_H;
        sh.x += sh.vx * dt;
        sh.rot += sh.vx * 0.0006;
        sh.t -= dt;
      }
      sm.shards = sm.shards.filter((sh) => sh.t > 0);
      if (sm.flash) {
        sm.flash.t -= dt;
        if (sm.flash.t <= 0) sm.flash = null;
      }
      const targetCam = Math.max(0, sm.floors.length - 7);
      sm.cam += (targetCam - sm.cam) * Math.min(1, dt * 5);
      draw(ctx, c, sm);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      if (e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if (e.repeat) return;
      if (phase === 'play') drop();
      else start();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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
        {phase === 'intro' && (
          <section className={s.card}>
            <h2>Stack features. Don’t let the debt topple it.</h2>
            <ol className={s.steps}>
              <li>Tap (or Space) to drop the sliding feature</li>
              <li>Anything hanging over the edge gets cut off</li>
              <li>Three perfect drops in a row and you refactor: the tower widens</li>
            </ol>
            <button type="button" className={s.go} onClick={start}>
              Start building
            </button>
            {best > 0 && <p className={s.small}>Your best: {best} floors</p>}
          </section>
        )}
        {phase !== 'intro' && (
          <section className={s.stage}>
            <canvas
              ref={canvas}
              className={s.canvas}
              onPointerDown={(e) => {
                e.preventDefault();
                drop();
              }}
              aria-label="The tower. Tap to drop the next feature."
            />
            {phase === 'over' && (
              <div className={s.over}>
                <p className={s.kicker}>Production is down</p>
                <h2>
                  {height} floors · {rankFor(height)}
                </h2>
                <p className={s.line}>
                  {stats.perfects} clean merges{record ? ' · new best' : ''}
                </p>
                <button type="button" className={s.go} onClick={start}>
                  Rebuild
                </button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function draw(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement, sm: Sim) {
  const W = c.clientWidth;
  const H = c.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const k = Math.min(W / FIELD, 1.6);
  const ox = (W - FIELD * k) / 2;
  const fh = FLOOR_H * k;
  const groundY = H - 50;
  // the sky gets darker as you climb: day, dusk, night
  const h = sm.floors.length;
  const tNight = Math.min(1, h / 45);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, `hsl(${230 - tNight * 10}, ${50 + tNight * 10}%, ${60 - tNight * 48}%)`);
  sky.addColorStop(1, `hsl(${30 + tNight * 200}, ${70 - tNight * 30}%, ${80 - tNight * 55}%)`);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  if (tNight > 0.5) {
    ctx.fillStyle = `rgba(255,255,255,${(tNight - 0.5) * 1.4})`;
    for (let i = 0; i < 40; i++) ctx.fillRect((i * 97.7) % W, (i * 41.3) % (H * 0.6), 2, 2);
  }
  const yOf = (floor: number) => groundY - (floor - sm.cam) * fh;
  // ground
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, yOf(0) + fh, W, H);
  const drawFloor = (f: Floor, floor: number, alpha = 1) => {
    const y = yOf(floor);
    if (y < -fh || y > H) return;
    const x = ox + f.x * k;
    const w = f.w * k;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = f.hotfix ? '#ff5d6c' : `hsl(${f.hue}, 70%, 62%)`;
    ctx.beginPath();
    ctx.roundRect(x, y, w, fh - 2, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, y + fh - 8, w, 6);
    if (w > 44) {
      ctx.fillStyle = 'rgba(20,16,40,0.85)';
      ctx.font = `700 ${Math.round(13 * Math.min(1.2, k))}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.label, x + w / 2, y + fh / 2 - 3, w - 10);
    }
    ctx.globalAlpha = 1;
  };
  sm.floors.forEach((f, i) => drawFloor(f, i));
  if (!sm.dead) drawFloor(sm.mover, sm.floors.length);
  for (const sh of sm.shards) {
    const y = yOf(sh.y);
    ctx.save();
    ctx.translate(ox + (sh.x + sh.w / 2) * k, y + fh / 2);
    ctx.rotate(sh.rot);
    ctx.globalAlpha = Math.min(1, sh.t);
    ctx.fillStyle = `hsl(${sh.hue}, 40%, 45%)`;
    ctx.fillRect((-sh.w * k) / 2, -fh / 2, sh.w * k, fh - 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // score and messages
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `800 ${Math.round(56 * Math.min(1, k))}px ui-monospace, monospace`;
  ctx.fillText(String(sm.floors.length - 1), W / 2, 80);
  if (sm.flash) {
    ctx.globalAlpha = Math.min(1, sm.flash.t * 2);
    ctx.fillStyle = sm.flash.tone === 'good' ? '#fff3a8' : sm.flash.tone === 'bad' ? '#ff8a95' : '#a8f0ff';
    ctx.font = `800 ${Math.round(22 * Math.min(1.2, k))}px ui-monospace, monospace`;
    ctx.fillText(sm.flash.text, W / 2, 118);
    ctx.globalAlpha = 1;
  }
}
