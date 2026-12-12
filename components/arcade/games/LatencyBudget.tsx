'use client';

/* Latency Budget: you run the network between a trading desk and the exchange. Orders leave the
   desk and travel link by link; each link takes some milliseconds. Junctions send orders down one
   of their links, and you flip them. Every order has to reach the exchange inside a 50ms budget.
   Links get congested (slower) or go down (orders on them are lost), with a short warning flash
   first, so you reroute on the fly. Fast fills score more and build a streak; late fills cost money
   and reliability, lost orders cost more reliability.
   Trading days: six levels, Monday to expiry day. Each has a number of orders to fill, a network
   that grows, and one new problem (slow links, outages, block trades, volatility, a rush, a
   tighter budget). Fill the target before reliability runs out; stars for clean fills.
   Endless mode keeps the old session that speeds up until reliability hits zero. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, getLevels, getProgress, saveBest, saveLevels, saveProgress, setBarColours, type LevelProgress } from '@/lib/arcade';
import { LevelSelect } from '../LevelSelect';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './LatencyBudget.module.css';

const ID = 'latency-budget';
const STARS_ID = 'latency-budget-stars';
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
/** Monday's smaller network: no middle lane out of the desk */
const SMALL = new Set(EDGE_LIST.map((e, i) => (e.from === 'a2' || e.to === 'a2' ? -1 : i)).filter((i) => i >= 0));
const FULL = new Set(EDGE_LIST.map((_, i) => i));
const outsOf = (net: Set<number>, n: NodeId) => EDGE_LIST.map((e, i) => ({ ...e, i })).filter((e) => e.from === n && net.has(e.i));
const junctionsOf = (net: Set<number>) => (Object.keys(NODES) as NodeId[]).filter((n) => outsOf(net, n).length > 1);

/* ---------- trading days ---------- */
type Day = { name: string; sub: string; note: string; target: number; budget: number; spawn: number; events: number; down: number; warn: number; big: number; rush: number; net: Set<number> };
const DAYS: Day[] = [
  { name: 'Monday', sub: 'Slow links', note: 'Links that flash amber are about to slow down. Route around them.', target: 12, budget: 50, spawn: 1.2, events: 6.5, down: 0, warn: 2.3, big: 0, rush: 0, net: SMALL },
  { name: 'Tuesday', sub: 'Outages', note: 'More routes today. A red flash means a link is going down: orders on it are lost.', target: 15, budget: 50, spawn: 1.05, events: 5.5, down: 0.4, warn: 2.1, big: 0, rush: 0, net: FULL },
  { name: 'Wednesday', sub: 'Block trades', note: 'Big ringed orders score triple, and losing one hurts double.', target: 18, budget: 50, spawn: 0.95, events: 5, down: 0.4, warn: 1.9, big: 0.2, rush: 0, net: FULL },
  { name: 'Thursday', sub: 'Volatility', note: 'Trouble comes faster today, with shorter warnings.', target: 20, budget: 50, spawn: 0.88, events: 3.6, down: 0.45, warn: 1.4, big: 0.15, rush: 0, net: FULL },
  { name: 'Friday', sub: 'Earnings rush', note: 'Every so often a burst of orders hits at once. Have a clean route ready.', target: 24, budget: 50, spawn: 0.88, events: 4, down: 0.45, warn: 1.5, big: 0.15, rush: 11, net: FULL },
  { name: 'Expiry day', sub: '45ms budget', note: 'The budget drops to 45ms. Only the quickest routes make it.', target: 28, budget: 45, spawn: 0.78, events: 3.4, down: 0.5, warn: 1.3, big: 0.2, rush: 12, net: FULL },
];
/** stars for a finished day: clean fills earn them */
const starsFor = (late: number, lost: number) => (late + lost === 0 ? 3 : late + lost <= 3 ? 2 : 1);
type Resume = { day: number };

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
  /** the trading day, or -1 for endless */
  day: number;
  net: Set<number>;
  budget: number;
  target: number;
  rushIn: number;
  won: boolean;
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
  /** orders left in the current rush */
  burst: number;
}

/** how long a link takes right now */
function latency(e: Edge, t: number) {
  const slow = e.trouble === 'slow' && t >= e.troubleFrom ? 2.8 : 1;
  return e.base * slow * (1 + Math.sin(t * 1.3 + e.wobble) * 0.06);
}
const isDown = (e: Edge, t: number) => e.trouble === 'down' && t >= e.troubleFrom;

function freshSim(day = -1): Sim {
  const d = DAYS[day];
  const net = d?.net ?? FULL;
  const sel: Record<string, number> = {};
  for (const j of junctionsOf(net)) sel[j] = 0;
  sel.S = 1; // start down the middle
  return {
    day,
    net,
    budget: d?.budget ?? BUDGET,
    target: d?.target ?? 0,
    rushIn: d?.rush ?? 0,
    won: false,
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
    burst: 0,
  };
}

/** the edge an order leaving a node takes */
const nextEdge = (sm: Sim, node: NodeId) => {
  const outs = outsOf(sm.net, node);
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

type Hud = { score: number; rel: number; streak: number; level: number; routeMs: number; broken: boolean; fills: number; target: number; budget: number; day: number; keys: number };
const hudOf = (sm: Sim): Hud => {
  const r = route(sm);
  return { score: sm.score, rel: sm.rel, streak: sm.streak, level: sm.level, routeMs: r.ms, broken: r.broken, fills: sm.fills, target: sm.target, budget: sm.budget, day: sm.day, keys: junctionsOf(sm.net).length };
};
type Phase = 'intro' | 'play' | 'over';
type Result = { score: number; fills: number; late: number; lost: number; avg: number; bestStreak: number; level: number; day: number; won: boolean; stars: number };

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
  const [prog, setProg] = useState<LevelProgress<Resume> | null>(null);
  const [stars, setStars] = useState<number[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const sim = useRef<Sim>(freshSim());
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setProg(getLevels<Resume>(ID));
    setStars(getProgress<number[]>(STARS_ID) ?? []);
    setMute(isMuted());
    return setBarColours({ bg: '#0a1114', ink: INK, soft: 'rgba(94,234,212,0.08)', accent: TEAL, accentInk: '#04201c' });
  }, []);

  const start = (day = -1) => {
    sim.current = freshSim(day);
    setNote(day >= 0 ? `${DAYS[day].name}: ${DAYS[day].note}` : null);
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
    const st = sm.won ? starsFor(sm.late, sm.lost) : 0;
    if (sm.day >= 0 && sm.won) {
      // a cleared day unlocks the next; keep the best score and the most stars per day
      const scores = Array<number | null>(DAYS.length).fill(null);
      scores[sm.day] = sm.score;
      const nextDay = sm.day + 1 < DAYS.length ? { day: sm.day + 1 } : null;
      saveLevels<Resume>(ID, DAYS.length, scores, nextDay);
      const all = getProgress<number[]>(STARS_ID) ?? [];
      all[sm.day] = Math.max(all[sm.day] ?? 0, st);
      saveProgress(STARS_ID, all);
      setStars([...all]);
      setProg(getLevels<Resume>(ID));
    }
    setResult({ score: sm.score, fills: sm.fills, late: sm.late, lost: sm.lost, avg: sm.fills ? sm.totalMs / sm.fills : 0, bestStreak: sm.bestStreak, level: sm.level, day: sm.day, won: sm.won, stars: st });
    setPhase('over');
    sfx(sm.won ? 'win' : 'bad');
  }, []);

  const flip = useCallback((node: string) => {
    const sm = sim.current;
    const outs = outsOf(sm.net, node as NodeId);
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
      if (o.ms <= sm.budget) {
        sm.streak += 1;
        sm.bestStreak = Math.max(sm.bestStreak, sm.streak);
        const pts = Math.round(mult * Math.max(30, 60 + (sm.budget - o.ms) * 6) * (1 + Math.min(sm.streak, 10) * 0.1));
        sm.score += pts;
        sm.fills += 1;
        sm.totalMs += o.ms;
        sm.rel = Math.min(100, sm.rel + 1);
        sm.fx.push({ x: at.x, y: at.y - 0.06, t: 0.9, text: `${Math.round(o.ms)}ms  +${pts}`, colour: TEAL, big: o.big });
        if (sm.day >= 0 && sm.fills >= sm.target) sm.won = true;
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
      const day = DAYS[sm.day];
      sm.level = day ? sm.day + 1 : 1 + Math.floor(sm.fills / 15);
      const t = sm.time;
      const p = day ?? { spawn: Math.max(0.32, 1.25 - sm.level * 0.11), events: Math.max(2.6, 7.5 - sm.level * 0.6), down: 0.35 + Math.min(0.2, sm.level * 0.03), warn: Math.max(1.2, 2.3 - sm.level * 0.12), big: sm.level >= 2 ? 0.12 : 0, rush: 0 };

      // a rush: a burst of orders all at once
      if (p.rush) {
        sm.rushIn -= dt;
        if (sm.rushIn <= 0) {
          sm.rushIn = p.rush * (0.8 + Math.random() * 0.4);
          sm.spawnIn = 0;
          sm.burst = 5;
          sm.fx.push({ x: NODES.S.x + 0.06, y: NODES.S.y - 0.16, t: 1.4, text: 'Rush!', colour: AMBER, big: true });
          sfx('wave');
        }
      }

      // new orders
      sm.spawnIn -= dt;
      if (sm.spawnIn <= 0) {
        if (sm.burst > 0) {
          sm.burst -= 1;
          sm.spawnIn = 0.22;
        } else sm.spawnIn = p.spawn * (0.7 + Math.random() * 0.6);
        const e = nextEdge(sm, 'S');
        const big = Math.random() < p.big;
        if (isDown(sm.edges[e], t)) lose(sm, { id: 0, edge: e, p: 0, ms: 0, big }, NODES.S.x, NODES.S.y);
        else sm.orders.push({ id: ++sm.n, edge: e, p: 0, ms: 0, big });
      }

      // trouble on the wire: a warning, then congestion or an outage
      sm.eventIn -= dt;
      if (sm.eventIn <= 0) {
        sm.eventIn = p.events * (0.7 + Math.random() * 0.6);
        const calm = sm.edges.map((e, i) => ({ e, i })).filter(({ e, i }) => e.trouble === 'none' && sm.net.has(i));
        if (calm.length > 4) {
          const { e } = calm[Math.floor(Math.random() * calm.length)];
          const warn = p.warn;
          e.trouble = Math.random() < p.down ? 'down' : 'slow';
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
      if (sm.rel <= 0 || sm.won) end();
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
          start(phase === 'over' && result ? (result.won && result.day >= 0 && result.day + 1 < DAYS.length ? result.day + 1 : result.day) : (prog?.resume?.day ?? 0));
        }
        return;
      }
      const js = junctionsOf(sim.current.net);
      const n = Number(e.key);
      if (n >= 1 && n <= js.length && !e.repeat) {
        e.preventDefault();
        flip(js[n - 1]);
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
    for (const j of junctionsOf(sim.current.net)) {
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
              <li>Fill the day&rsquo;s orders before reliability runs out</li>
            </ol>
            <button type="button" className={s.go} onClick={() => start(prog?.resume?.day ?? 0)}>
              {prog?.resume ? `Open ${DAYS[prog.resume.day].name}` : 'Open Monday'}
            </button>
            <LevelSelect
              title="Trading days"
              levels={DAYS.map((d) => ({ name: d.name, sub: d.sub }))}
              reached={prog?.reached ?? 0}
              marks={DAYS.map((_, k) => (prog?.best[k] == null ? null : `${'★'.repeat(stars[k] ?? 1)}${'☆'.repeat(3 - (stars[k] ?? 1))} · ${prog.best[k]!.toLocaleString()}`))}
              onPick={(k) => start(k)}
            />
            <button type="button" className={s.again} onClick={() => start(-1)}>
              Endless session
            </button>
            {best > 0 && <p className={s.small}>Your best: {best.toLocaleString()}</p>}
          </section>
        )}

        {phase === 'play' && (
          <section className={s.desk}>
            <div className={s.bar} data-day={hud.target > 0 ? '' : undefined}>
              {hud.target > 0 && (
                <div>
                  <small>{DAYS[hud.day]?.name ?? 'Day'} · filled</small>
                  <b>
                    {Math.min(hud.fills, hud.target)}/{hud.target}
                  </b>
                </div>
              )}
              <div>
                <small>Current route</small>
                <b data-state={hud.broken ? 'broken' : hud.routeMs > hud.budget ? 'late' : 'ok'}>{hud.broken ? 'Broken!' : `${Math.round(hud.routeMs)}ms`}</b>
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
            {note && (
              <p className={s.note}>
                {note}
                <button type="button" onClick={() => setNote(null)} aria-label="Hide">
                  ×
                </button>
              </p>
            )}
            <div className={s.netWrap}>
              <canvas ref={canvas} className={s.net} onPointerDown={onDown} aria-label="The network. Tap a junction to switch which way it sends orders." />
            </div>
            <p className={s.help}>
              Tap a junction (or press 1–{hud.keys}) to switch its route · budget {hud.budget}ms
            </p>
          </section>
        )}

        {phase === 'over' && result && (
          <section className={s.intro}>
            <p className={s.kicker}>{result.day >= 0 ? (result.won ? `${DAYS[result.day].name} closed` : `${DAYS[result.day].name} · reliability gone`) : 'Session over · reliability gone'}</p>
            <h2>{result.day >= 0 ? (result.won ? `${'★'.repeat(result.stars)}${'☆'.repeat(3 - result.stars)}` : 'The market beat you') : rankFor(result.score)}</h2>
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
              {result.day < 0 && (
                <div>
                  <dt>Reached level</dt>
                  <dd>{result.level}</dd>
                </div>
              )}
            </dl>
            {result.day >= 0 && result.won && result.stars < 3 && <p className={s.small}>Three stars: no late or lost orders.</p>}
            {result.day >= 0 && result.won && result.day + 1 < DAYS.length ? (
              <>
                <button type="button" className={s.go} onClick={() => start(result.day + 1)}>
                  Open {DAYS[result.day + 1].name}
                </button>
                <button type="button" className={s.again} onClick={() => start(result.day)}>
                  Replay {DAYS[result.day].name}
                </button>
              </>
            ) : (
              <button type="button" className={s.go} onClick={() => start(result.day)}>
                {result.day >= 0 ? (result.won ? 'Replay expiry day' : `Retry ${DAYS[result.day].name}`) : 'Reboot the network'}
              </button>
            )}
            <button type="button" className={s.again} onClick={() => setPhase('intro')}>
              All trading days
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
    if (n === 'X' || !outsOf(sm.net, n).length) continue;
    active.add(nextEdge(sm, n));
  }
  const live = new Set(route(sm).path);

  // links
  sm.edges.forEach((e, i) => {
    if (!sm.net.has(i)) return;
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
  const keys = Object.fromEntries(junctionsOf(sm.net).map((j, i) => [j, String(i + 1)]));
  for (const n of Object.keys(NODES) as NodeId[]) {
    if (n !== 'X' && !outsOf(sm.net, n).length) continue;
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
    const frac = o.ms / sm.budget;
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
