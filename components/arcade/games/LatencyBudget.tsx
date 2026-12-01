'use client';

/* Latency Budget: you run the network between a trading desk and the exchange. Orders leave the
   desk and travel link by link; each link takes some milliseconds. Junctions send orders down one
   of their links, and you flip them. Every order has to reach the exchange inside a 50ms budget.
   Links get congested (slower) or go down (orders on them are lost), with a short warning flash
   first, so you reroute on the fly. Fast fills score more and build a streak; late fills cost money
   and reliability, lost orders cost more reliability. It speeds up as you fill orders, and the
   session ends when reliability hits zero. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, saveBest, setBarColours } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './LatencyBudget.module.css';

const ID = 'latency-budget';
const BUDGET = 50;
/** real seconds per network millisecond: a 40ms route takes about 2.4 seconds to watch */
const MS = 0.06;
const TEAL = '#5eead4';
const AMBER = '#fbbf24';
const RED = '#f43f5e';
const INK = '#e5edf0';

/* ---------- the network ---------- */
type NodeId = 'S' | 'a1' | 'a2' | 'a3' | 'b1' | 'b2' | 'c1' | 'c2' | 'X';
const NODES: Record<NodeId, { x: number; y: number }> = {
  S: { x: 0.06, y: 0.5 },
  a1: { x: 0.3, y: 0.16 },
  a2: { x: 0.3, y: 0.5 },
  a3: { x: 0.3, y: 0.84 },
  b1: { x: 0.54, y: 0.28 },
  b2: { x: 0.54, y: 0.72 },
  c1: { x: 0.76, y: 0.22 },
  c2: { x: 0.76, y: 0.78 },
  X: { x: 0.94, y: 0.5 },
};
const EDGE_LIST: { from: NodeId; to: NodeId; base: number }[] = [
  { from: 'S', to: 'a1', base: 9 },
  { from: 'S', to: 'a2', base: 7 },
  { from: 'S', to: 'a3', base: 9 },
  { from: 'a1', to: 'b1', base: 8 },
  { from: 'a2', to: 'b1', base: 9 },
  { from: 'a2', to: 'b2', base: 9 },
  { from: 'a3', to: 'b2', base: 8 },
  { from: 'b1', to: 'c1', base: 8 },
  { from: 'b1', to: 'X', base: 19 },
  { from: 'b2', to: 'c2', base: 8 },
  { from: 'b2', to: 'X', base: 19 },
  { from: 'c1', to: 'X', base: 9 },
  { from: 'c2', to: 'X', base: 9 },
];
const outsOf = (n: NodeId) => EDGE_LIST.map((e, i) => ({ ...e, i })).filter((e) => e.from === n);
const JUNCTIONS = (Object.keys(NODES) as NodeId[]).filter((n) => outsOf(n).length > 1);

interface Edge {
  from: NodeId;
  to: NodeId;
  base: number;
  /** a warning flash before trouble, then congestion or an outage */
  warnUntil: number;
  trouble: 'none' | 'slow' | 'down';
  troubleFrom: number;
  troubleUntil: number;
  wobble: number;
}
interface Order {
  id: number;
  edge: number;
  p: number;
  ms: number;
  big: boolean;
}
type Fx = { x: number; y: number; t: number; text: string; colour: string; big?: boolean };
type Ring = { x: number; y: number; t: number; colour: string };
interface Sim {
  edges: Edge[];
  sel: Record<string, number>;
  orders: Order[];
  fx: Fx[];
  rings: Ring[];
  time: number;
  spawnIn: number;
  eventIn: number;
  score: number;
  rel: number;
  streak: number;
  bestStreak: number;
  fills: number;
  late: number;
  lost: number;
  totalMs: number;
  n: number;
  level: number;
}

/** how long a link takes right now */
function latency(e: Edge, t: number) {
  const slow = e.trouble === 'slow' && t >= e.troubleFrom ? 2.8 : 1;
  return e.base * slow * (1 + Math.sin(t * 1.3 + e.wobble) * 0.06);
}
const isDown = (e: Edge, t: number) => e.trouble === 'down' && t >= e.troubleFrom;

function freshSim(): Sim {
  const sel: Record<string, number> = {};
  for (const j of JUNCTIONS) sel[j] = 0;
  sel.S = 1; // start down the middle
  return {
    edges: EDGE_LIST.map((e) => ({ ...e, warnUntil: 0, trouble: 'none', troubleFrom: 0, troubleUntil: 0, wobble: Math.random() * 6 })),
    sel,
    orders: [],
    fx: [],
    rings: [],
    time: 0,
    spawnIn: 0.8,
    eventIn: 5,
    score: 0,
    rel: 100,
    streak: 0,
    bestStreak: 0,
    fills: 0,
    late: 0,
    lost: 0,
    totalMs: 0,
    n: 0,
    level: 1,
  };
}

/** the edge an order leaving a node takes */
const nextEdge = (sm: Sim, node: NodeId) => {
  const outs = outsOf(node);
  return outs[(sm.sel[node] ?? 0) % outs.length].i;
};
/** the route an order leaving the desk right now would take, and how long it would take */
function route(sm: Sim) {
  const path: number[] = [];
  let node: NodeId = 'S';
  let ms = 0;
  let broken = false;
  while (node !== 'X' && path.length < 10) {
    const i = nextEdge(sm, node);
    path.push(i);
    const e = sm.edges[i];
    ms += latency(e, sm.time);
    if (isDown(e, sm.time)) broken = true;
    node = e.to;
  }
  return { path, ms, broken };
}

type Hud = { score: number; rel: number; streak: number; level: number; routeMs: number; broken: boolean; fills: number };
const hudOf = (sm: Sim): Hud => {
  const r = route(sm);
  return { score: sm.score, rel: sm.rel, streak: sm.streak, level: sm.level, routeMs: r.ms, broken: r.broken, fills: sm.fills };
};
type Phase = 'intro' | 'play' | 'over';
type Result = { score: number; fills: number; late: number; lost: number; avg: number; bestStreak: number; level: number };

const RANKS: [number, string][] = [
  [0, 'Dial-up'],
  [3000, 'Junior network engineer'],
  [8000, 'Low-latency engineer'],
  [16000, 'Colocated'],
  [28000, 'Faster than light (almost)'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

export function LatencyBudget() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [hud, setHud] = useState<Hud>(() => hudOf(freshSim()));
  const [result, setResult] = useState<Result | null>(null);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const sim = useRef<Sim>(freshSim());
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#0a1114', ink: INK, soft: 'rgba(94,234,212,0.08)', accent: TEAL, accentInk: '#04201c' });
  }, []);

  const start = () => {
    sim.current = freshSim();
    setHud(hudOf(sim.current));
    setResult(null);
    setRecord(false);
    setPhase('play');
    sfx('wave');
  };

  const end = useCallback(() => {
    const sm = sim.current;
    const r = saveBest(ID, sm.score);
    setBest(r.best);
    setRecord(r.record);
    setResult({ score: sm.score, fills: sm.fills, late: sm.late, lost: sm.lost, avg: sm.fills ? sm.totalMs / sm.fills : 0, bestStreak: sm.bestStreak, level: sm.level });
    setPhase('over');
    sfx('bad');
  }, []);

  const flip = useCallback((node: string) => {
    const sm = sim.current;
    const outs = outsOf(node as NodeId);
    sm.sel[node] = ((sm.sel[node] ?? 0) + 1) % outs.length;
    sfx('click');
    setHud(hudOf(sm));
  }, []);

  /* ---------- the network running ---------- */
  useEffect(() => {
    if (phase !== 'play') return;
    let raf = 0;
    let last = performance.now();
    let hudAt = 0;
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;

    const finish = (sm: Sim, o: Order) => {
      const at = NODES.X;
      const mult = o.big ? 3 : 1;
      if (o.ms <= BUDGET) {
        sm.streak += 1;
        sm.bestStreak = Math.max(sm.bestStreak, sm.streak);
        const pts = Math.round(mult * Math.max(30, 60 + (BUDGET - o.ms) * 6) * (1 + Math.min(sm.streak, 10) * 0.1));
        sm.score += pts;
        sm.fills += 1;
        sm.totalMs += o.ms;
        sm.rel = Math.min(100, sm.rel + 1);
        sm.fx.push({ x: at.x, y: at.y - 0.06, t: 0.9, text: `${Math.round(o.ms)}ms  +${pts}`, colour: TEAL, big: o.big });
        sm.rings.push({ x: at.x, y: at.y, t: 0.4, colour: TEAL });
        sfx('coin', 1 + Math.min(sm.streak, 12) * 0.04);
      } else {
        sm.streak = 0;
        sm.late += 1;
        sm.score = Math.max(0, sm.score - 40 * mult);
        sm.rel -= 4 * mult;
        sm.fx.push({ x: at.x, y: at.y - 0.06, t: 1, text: `Late · ${Math.round(o.ms)}ms`, colour: AMBER, big: true });
        sfx('hit', 0.6);
      }
    };
    const lose = (sm: Sim, o: Order, x: number, y: number) => {
      sm.streak = 0;
      sm.lost += 1;
      sm.rel -= 7 * (o.big ? 2 : 1);
      sm.fx.push({ x, y, t: 1, text: 'Lost', colour: RED, big: true });
      sm.rings.push({ x, y, t: 0.5, colour: RED });
      sfx('bad');
    };

    const step = (sm: Sim, dt: number) => {
      sm.time += dt;
      sm.level = 1 + Math.floor(sm.fills / 15);
      const t = sm.time;

      // new orders
      sm.spawnIn -= dt;
      if (sm.spawnIn <= 0) {
        sm.spawnIn = Math.max(0.32, 1.25 - sm.level * 0.11) * (0.7 + Math.random() * 0.6);
        const e = nextEdge(sm, 'S');
        const big = sm.level >= 2 && Math.random() < 0.12;
        if (isDown(sm.edges[e], t)) lose(sm, { id: 0, edge: e, p: 0, ms: 0, big }, NODES.S.x, NODES.S.y);
        else sm.orders.push({ id: ++sm.n, edge: e, p: 0, ms: 0, big });
      }

      // trouble on the wire: a warning, then congestion or an outage
      sm.eventIn -= dt;
      if (sm.eventIn <= 0) {
        sm.eventIn = Math.max(2.6, 7.5 - sm.level * 0.6) * (0.7 + Math.random() * 0.6);
        const calm = sm.edges.map((e, i) => ({ e, i })).filter(({ e }) => e.trouble === 'none');
        if (calm.length > 4) {
          const { e } = calm[Math.floor(Math.random() * calm.length)];
          const warn = Math.max(1.2, 2.3 - sm.level * 0.12);
          e.trouble = Math.random() < 0.35 + Math.min(0.2, sm.level * 0.03) ? 'down' : 'slow';
          e.warnUntil = t + warn;
          e.troubleFrom = t + warn;
          e.troubleUntil = t + warn + 4.5 + Math.random() * 3;
          sfx('zap');
        }
      }
      for (const e of sm.edges) if (e.trouble !== 'none' && t > e.troubleUntil) e.trouble = 'none';

      // orders move along their links
      const keep: Order[] = [];
      for (const o of sm.orders) {
        o.ms += dt / MS;
        let e = sm.edges[o.edge];
        if (isDown(e, t)) {
          const a = NODES[e.from];
          const b = NODES[e.to];
          lose(sm, o, a.x + (b.x - a.x) * o.p, a.y + (b.y - a.y) * o.p);
          continue;
        }
        o.p += dt / (latency(e, t) * MS);
        let gone = false;
        while (o.p >= 1) {
          o.p -= 1;
          if (e.to === 'X') {
            finish(sm, o);
            gone = true;
            break;
          }
          o.edge = nextEdge(sm, e.to);
          e = sm.edges[o.edge];
          if (isDown(e, t)) {
            lose(sm, o, NODES[e.from].x, NODES[e.from].y);
            gone = true;
            break;
          }
        }
        if (!gone) keep.push(o);
      }
      sm.orders = keep;
      sm.fx = sm.fx.map((f) => ({ ...f, t: f.t - dt })).filter((f) => f.t > 0);
      sm.rings = sm.rings.map((r) => ({ ...r, t: r.t - dt })).filter((r) => r.t > 0);
    };

    const tick = (now: number) => {
      const sm = sim.current;
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
      last = now;
      for (let i = 0; i < 2; i++) step(sm, dt / 2);
      draw(ctx, c, sm);
      if (now - hudAt > 100) {
        hudAt = now;
        setHud(hudOf(sm));
      }
      if (sm.rel <= 0) end();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, end]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  /* keys: 1–4 flip the junctions, Space starts */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return;
      if (phase !== 'play') {
        if ((e.key === ' ' || e.key === 'Enter') && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          start();
        }
        return;
      }
      const n = Number(e.key);
      if (n >= 1 && n <= JUNCTIONS.length && !e.repeat) {
        e.preventDefault();
        flip(JUNCTIONS[n - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /* tap or click near a junction to flip it */
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    let bestJ: string | null = null;
    let bestD = e.pointerType === 'mouse' ? 40 : 56;
    for (const j of JUNCTIONS) {
      const [x, y] = toScreen(NODES[j], r.width, r.height);
      const d = Math.hypot(px - x, py - y);
      if (d < bestD) {
        bestD = d;
        bestJ = j;
      }
    }
    if (bestJ) flip(bestJ);
  };

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Latency Budget</h1>
        <dl className={s.readout}>
          <div>
            <dt>Score</dt>
            <dd>{hud.score.toLocaleString()}</dd>
          </div>
          <div>
            <dt>Best</dt>
            <dd>{best.toLocaleString()}</dd>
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

      <main ref={board} className={s.ops}>
        {phase === 'intro' && (
          <section className={s.intro}>
            <h2>Get every order to the exchange in under 50ms.</h2>
            <ol className={s.steps}>
              <li>Tap a junction to switch its route</li>
              <li>Dodge links that flash: they’re about to slow down or break</li>
              <li>Late or lost orders cost reliability</li>
            </ol>
            <button type="button" className={s.go} onClick={start}>
              Open the market
            </button>
            {best > 0 && <p className={s.small}>Your best: {best.toLocaleString()}</p>}
          </section>
        )}

        {phase === 'play' && (
          <section className={s.desk}>
            <div className={s.bar}>
              <div>
                <small>Current route</small>
                <b data-state={hud.broken ? 'broken' : hud.routeMs > BUDGET ? 'late' : 'ok'}>{hud.broken ? 'Broken!' : `${Math.round(hud.routeMs)}ms`}</b>
              </div>
              <div className={s.rel}>
                <small>Reliability</small>
                <span className={s.track} data-low={hud.rel <= 35 ? '' : undefined}>
                  <b style={{ width: `${Math.max(0, hud.rel)}%` }} />
                </span>
              </div>
              <div>
                <small>Streak</small>
                <b>{hud.streak > 1 ? `×${(1 + Math.min(hud.streak, 10) * 0.1).toFixed(1)}` : '–'}</b>
              </div>
            </div>
            <div className={s.netWrap}>
              <canvas ref={canvas} className={s.net} onPointerDown={onDown} aria-label="The network. Tap a junction to switch which way it sends orders." />
            </div>
            <p className={s.help}>Tap a junction (or press 1–4) to switch its route · budget 50ms</p>
          </section>
        )}

        {phase === 'over' && result && (
          <section className={s.intro}>
            <p className={s.kicker}>Session over · reliability gone</p>
            <h2>{rankFor(result.score)}</h2>
            <p className={s.big}>
              {result.score.toLocaleString()}
              {record && <em>New best</em>}
            </p>
            <dl className={s.stats}>
              <div>
                <dt>Orders filled</dt>
                <dd>{result.fills}</dd>
              </div>
              <div>
                <dt>Average time</dt>
                <dd>{result.fills ? `${result.avg.toFixed(1)}ms` : '–'}</dd>
              </div>
              <div>
                <dt>Late</dt>
                <dd>{result.late}</dd>
              </div>
              <div>
                <dt>Lost</dt>
                <dd>{result.lost}</dd>
              </div>
              <div>
                <dt>Best streak</dt>
                <dd>{result.bestStreak}</dd>
              </div>
              <div>
                <dt>Reached level</dt>
                <dd>{result.level}</dd>
              </div>
            </dl>
            <button type="button" className={s.go} onClick={start}>
              Reboot the network
            </button>
            <p className={s.small}>Best: {best.toLocaleString()}</p>
          </section>
        )}
      </main>
    </div>
  );
}

/* ---------- drawing ---------- */
/** the network flows left to right on a wide screen, and top to bottom on a tall one */
function toScreen(p: { x: number; y: number }, W: number, H: number): [number, number] {
  const tall = H > W;
  const pad = 34;
  const x = tall ? p.y : p.x;
  const y = tall ? p.x : p.y;
  return [pad + x * (W - pad * 2), pad + y * (H - pad * 2)];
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
  ctx.clearRect(0, 0, W, H);
  const t = sm.time;
  const at = (n: NodeId) => toScreen(NODES[n], W, H);
  const active = new Set<number>();
  for (const n of Object.keys(NODES) as NodeId[]) {
    if (n === 'X') continue;
    active.add(nextEdge(sm, n));
  }
  const live = new Set(route(sm).path);

  // links
  sm.edges.forEach((e, i) => {
    const [x1, y1] = at(e.from);
    const [x2, y2] = at(e.to);
    const warning = e.trouble !== 'none' && t < e.troubleFrom;
    const down = isDown(e, t);
    const slow = e.trouble === 'slow' && t >= e.troubleFrom;
    const on = active.has(i);
    let colour = on ? TEAL : 'rgba(94,234,212,0.22)';
    if (slow) colour = AMBER;
    if (down) colour = RED;
    if (warning && Math.floor(t * 8) % 2 === 0) colour = e.trouble === 'down' ? RED : AMBER;
    ctx.strokeStyle = colour;
    ctx.lineWidth = live.has(i) ? 5 : on ? 3 : 2;
    ctx.globalAlpha = on || slow || down || warning ? 1 : 0.8;
    if (down) ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    // chevrons flowing along the route orders will take
    if (live.has(i) && !down) {
      const len = Math.hypot(x2 - x1, y2 - y1);
      const ux = (x2 - x1) / len;
      const uy = (y2 - y1) / len;
      ctx.fillStyle = 'rgba(229,237,240,0.5)';
      for (let d = ((t * 60) % 28) + 20; d < len - 20; d += 28) {
        const cx = x1 + ux * d;
        const cy = y1 + uy * d;
        ctx.beginPath();
        ctx.moveTo(cx + ux * 4, cy + uy * 4);
        ctx.lineTo(cx - ux * 3 - uy * 3.5, cy - uy * 3 + ux * 3.5);
        ctx.lineTo(cx - ux * 3 + uy * 3.5, cy - uy * 3 - ux * 3.5);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // milliseconds on each link
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const ms = Math.round(latency(e, t));
    const label = down ? 'DOWN' : warning ? '!' : `${ms}ms`;
    ctx.font = `700 ${W < 520 ? 11 : 12}px ui-monospace, monospace`;
    const w = ctx.measureText(label).width + 10;
    ctx.fillStyle = '#0a1114';
    ctx.fillRect(mx - w / 2, my - 9, w, 18);
    ctx.fillStyle = down ? RED : slow || warning ? AMBER : on ? INK : 'rgba(229,237,240,0.45)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, mx, my + 1);
  });

  // nodes
  const keys = Object.fromEntries(JUNCTIONS.map((j, i) => [j, String(i + 1)]));
  for (const n of Object.keys(NODES) as NodeId[]) {
    const [x, y] = at(n);
    const end = n === 'S' || n === 'X';
    const j = n in keys;
    const r = end ? 22 : j ? 17 : 11;
    ctx.fillStyle = '#0f1a1e';
    ctx.strokeStyle = j ? INK : 'rgba(229,237,240,0.5)';
    ctx.lineWidth = j ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.roundRect(x - r, y - r, r * 2, r * 2, end ? 8 : 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = `700 ${end ? 10 : 12}px ui-monospace, monospace`;
    ctx.fillText(n === 'S' ? 'DESK' : n === 'X' ? 'EXCH' : j ? keys[n] : '', x, y + 1);
    if (n === 'S' && W >= 600) {
      // the desk is a switch too: show its key
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(229,237,240,0.7)';
      ctx.fillText(`key ${keys.S}`, x, y + r + 20);
    }
    if (j) {
      // a ring that says "tap me"
      ctx.strokeStyle = 'rgba(94,234,212,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 7 + Math.sin(t * 3) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // orders
  for (const o of sm.orders) {
    const e = sm.edges[o.edge];
    const [x1, y1] = at(e.from);
    const [x2, y2] = at(e.to);
    const x = x1 + (x2 - x1) * o.p;
    const y = y1 + (y2 - y1) * o.p;
    const frac = o.ms / BUDGET;
    ctx.fillStyle = frac > 0.85 ? RED : frac > 0.6 ? AMBER : '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, o.big ? 8 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    if (o.big) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // effects
  for (const r of sm.rings) {
    const [x, y] = toScreen(r, W, H);
    ctx.strokeStyle = r.colour;
    ctx.globalAlpha = r.t / 0.5;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 30 - r.t * 30, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const f of sm.fx) {
    const [x, y] = toScreen(f, W, H);
    ctx.globalAlpha = Math.min(1, f.t * 2);
    ctx.fillStyle = f.colour;
    ctx.font = `800 ${f.big ? 16 : 13}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(f.text, Math.max(60, Math.min(W - 60, x)), y - (1 - f.t) * 30);
  }
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'alphabetic';
}
