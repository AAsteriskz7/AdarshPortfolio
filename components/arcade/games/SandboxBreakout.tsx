'use client';

/* Sandbox Breakout: tower defense on a containment lab's blueprint. An AI in the sandbox keeps
   sending escape attempts down the cable to the internet. Spend compute on guardrails along the
   way: output filters, rate limiters, anomaly monitors and interpretability probes. The AI
   learns: after every wave it becomes resistant to whichever guardrail did the most work, so a
   defence built on one trick stops working. New kinds of escape keep arriving: copies that split,
   obfuscated ones only a probe can see, persuaders that talk past filters, and every fifth wave an
   attempt to copy its own weights out. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, saveBest, setBarColours } from '@/lib/arcade';
import s from './SandboxBreakout.module.css';

const ID = 'sandbox-breakout';
const LIVES = 20;
const START_CREDITS = 170;

/* ---------- the guardrails ---------- */
type TowerKind = 'filter' | 'limiter' | 'monitor' | 'probe';
interface TowerSpec {
  name: string;
  cost: number;
  colour: string;
  blurb: string;
  range: number[];
  rate?: number[];
  dmg?: number[];
  slow?: number[];
  splash?: number;
}
const TOWERS: Record<TowerKind, TowerSpec> = {
  filter: { name: 'Output filter', cost: 50, colour: '#ffb020', blurb: 'Quick single shots. Persuaders talk their way past it.', range: [2.3, 2.5, 2.8], rate: [1.7, 2.1, 2.7], dmg: [12, 19, 30] },
  limiter: { name: 'Rate limiter', cost: 70, colour: '#5ad1ff', blurb: 'Does no damage, but slows every escape near it.', range: [1.9, 2.2, 2.5], slow: [0.4, 0.5, 0.6] },
  monitor: { name: 'Anomaly monitor', cost: 120, colour: '#ff5d7a', blurb: 'Slow, heavy blasts that hit a whole group.', range: [2.6, 2.8, 3.1], rate: [0.6, 0.7, 0.85], dmg: [30, 48, 76], splash: 1.1 },
  probe: { name: 'Interpretability probe', cost: 90, colour: '#b78bff', blurb: 'Lets every guardrail see obfuscated escapes near it. Light damage.', range: [2.8, 3.1, 3.5], rate: [1, 1.25, 1.5], dmg: [6, 10, 16] },
};
const KINDS = Object.keys(TOWERS) as TowerKind[];
const upCost = (k: TowerKind, lvl: number) => Math.round(TOWERS[k].cost * (lvl === 1 ? 1.2 : 2));
const spent = (t: Tower) => TOWERS[t.kind].cost + (t.lvl > 1 ? upCost(t.kind, 1) : 0) + (t.lvl > 2 ? upCost(t.kind, 2) : 0);

/* ---------- the escape attempts ---------- */
type FoeKind = 'probe' | 'copy' | 'shard' | 'hidden' | 'talker' | 'boss';
const FOES: Record<FoeKind, { name: string; hp: number; speed: number; reward: number; lives: number; colour: string; note: string }> = {
  probe: { name: 'Probe', hp: 30, speed: 1.7, reward: 4, lives: 1, colour: '#7fe8ff', note: 'pokes at the walls' },
  copy: { name: 'Self-copy', hp: 52, speed: 1.25, reward: 5, lives: 1, colour: '#9dff8a', note: 'splits in two when you stop it' },
  shard: { name: 'Copy', hp: 16, speed: 2, reward: 2, lives: 1, colour: '#9dff8a', note: '' },
  hidden: { name: 'Obfuscated', hp: 42, speed: 1.45, reward: 6, lives: 1, colour: '#c9b8ff', note: 'invisible unless a probe is watching' },
  talker: { name: 'Persuader', hp: 95, speed: 0.95, reward: 8, lives: 2, colour: '#ffd36e', note: 'talks its way past output filters' },
  boss: { name: 'Weight exfiltration', hp: 650, speed: 0.55, reward: 60, lives: 6, colour: '#ff5d7a', note: 'tries to copy its own weights out' },
};
const hpScale = (w: number) => 1 + 0.17 * (w - 1) + 0.013 * (w - 1) ** 2;

function makeWave(w: number): FoeKind[] {
  const n = 6 + Math.floor(w * 1.8);
  const list: FoeKind[] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.random();
    let k: FoeKind = 'probe';
    if (w >= 3 && r < 0.3) k = 'copy';
    else if (w >= 4 && r < 0.52) k = 'hidden';
    else if (w >= 6 && r < 0.68) k = 'talker';
    list.push(k);
  }
  if (w === 4) list.splice(1, 0, 'hidden', 'hidden'); // make sure the first obfuscated wave shows them
  if (w % 5 === 0) list.push('boss');
  if (w >= 10 && w % 5 === 0) list.push('boss');
  return list;
}
const FIRST_SEEN: Partial<Record<number, FoeKind>> = { 3: 'copy', 4: 'hidden', 5: 'boss', 6: 'talker' };

/* ---------- the map ---------- */
type P = [number, number];
const LAND: P[] = [[-1, 1.5], [3, 1.5], [3, 7.5], [7, 7.5], [7, 2.5], [11, 2.5], [11, 8.5], [14, 8.5], [14, 4.5], [17, 4.5]];
interface MapGeo {
  cols: number;
  rows: number;
  way: P[];
  segs: { a: P; b: P; len: number; at: number }[];
  total: number;
  path: Set<string>;
}
function makeMap(portrait: boolean): MapGeo {
  // waypoints are tile centres (x+0.5); portrait swaps the axes so the cable runs top to bottom
  const way = LAND.map(([x, y]) => (portrait ? [y, x] : [x + 0.5, y]) as P).map(([x, y]) => (portrait ? ([x, y + 0.5] as P) : ([x, y] as P)));
  const segs: MapGeo['segs'] = [];
  let at = 0;
  for (let i = 0; i < way.length - 1; i++) {
    const len = Math.hypot(way[i + 1][0] - way[i][0], way[i + 1][1] - way[i][1]);
    segs.push({ a: way[i], b: way[i + 1], len, at });
    at += len;
  }
  const path = new Set<string>();
  for (const sg of segs) {
    const steps = Math.ceil(sg.len * 4);
    for (let i = 0; i <= steps; i++) {
      const x = sg.a[0] + ((sg.b[0] - sg.a[0]) * i) / steps;
      const y = sg.a[1] + ((sg.b[1] - sg.a[1]) * i) / steps;
      path.add(`${Math.floor(x)},${Math.floor(y)}`);
    }
  }
  return { cols: portrait ? 10 : 16, rows: portrait ? 16 : 10, way, segs, total: at, path };
}
function posAt(m: MapGeo, d: number): P {
  for (const sg of m.segs) {
    if (d <= sg.at + sg.len) {
      const f = Math.max(0, (d - sg.at) / sg.len);
      return [sg.a[0] + (sg.b[0] - sg.a[0]) * f, sg.a[1] + (sg.b[1] - sg.a[1]) * f];
    }
  }
  return m.way[m.way.length - 1];
}

/* ---------- the game state ---------- */
interface Foe {
  id: number;
  kind: FoeKind;
  hp: number;
  max: number;
  d: number;
  x: number;
  y: number;
  seen: boolean;
  hit: number;
}
interface Tower {
  id: number;
  kind: TowerKind;
  x: number;
  y: number;
  lvl: number;
  cd: number;
  aim: number;
}
type Fx = { kind: 'shot' | 'boom' | 'pop' | 'leak'; x: number; y: number; x2?: number; y2?: number; r?: number; t: number; colour: string; text?: string };
interface Sim {
  map: MapGeo;
  foes: Foe[];
  towers: Tower[];
  fx: Fx[];
  queue: FoeKind[];
  spawnIn: number;
  wave: number;
  active: boolean;
  lives: number;
  credits: number;
  score: number;
  kills: number;
  resist: Record<TowerKind, number>;
  dealt: Record<TowerKind, number>;
  n: number;
  time: number;
  escaped: Partial<Record<FoeKind, number>>;
}
const zero = (): Record<TowerKind, number> => ({ filter: 0, limiter: 0, monitor: 0, probe: 0 });
function freshSim(portrait: boolean): Sim {
  return {
    map: makeMap(portrait),
    foes: [],
    towers: [],
    fx: [],
    queue: [],
    spawnIn: 0,
    wave: 0,
    active: false,
    lives: LIVES,
    credits: START_CREDITS,
    score: 0,
    kills: 0,
    resist: zero(),
    dealt: zero(),
    n: 0,
    time: 0,
    escaped: {},
  };
}

type Hud = { wave: number; active: boolean; lives: number; credits: number; score: number; resist: Record<TowerKind, number> };
const hudOf = (sm: Sim): Hud => ({ wave: sm.wave, active: sm.active, lives: sm.lives, credits: sm.credits, score: sm.score, resist: { ...sm.resist } });
type Phase = 'intro' | 'play' | 'over';

const RANKS: [number, string][] = [
  [0, 'It got out'],
  [3000, 'Lab technician'],
  [8000, 'Containment engineer'],
  [16000, 'Head of security'],
  [28000, 'Airtight'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

export function SandboxBreakout() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [hud, setHud] = useState<Hud>(() => hudOf(freshSim(false)));
  const [placing, setPlacing] = useState<TowerKind | null>('filter');
  const [sel, setSel] = useState<Tower | null>(null);
  const [fast, setFast] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const [news, setNews] = useState<{ id: number; text: string; kind: 'new' | 'adapt' | 'clear' | 'leak' }[]>([]);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [final, setFinal] = useState<{ wave: number; score: number; kills: number; escaped: Partial<Record<FoeKind, number>>; resist: Record<TowerKind, number> } | null>(null);
  const sim = useRef<Sim>(freshSim(false));
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLElement>(null);
  const hover = useRef<P | null>(null);
  const ui = useRef({ placing: 'filter' as TowerKind | null, sel: null as number | null, fast: false });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    return setBarColours({ bg: '#081a33', ink: '#cfe3ff', soft: 'rgba(120,170,255,0.12)', accent: '#ffb020', accentInk: '#1a1000' });
  }, []);

  useEffect(() => {
    ui.current = { placing, sel: sel?.id ?? null, fast };
  }, [placing, sel, fast]);

  const tell = useCallback((text: string, kind: 'new' | 'adapt' | 'clear' | 'leak') => {
    setNews((l) => [{ id: Math.random(), text, kind }, ...l].slice(0, 4));
  }, []);

  const start = () => {
    const portrait = (wrap.current?.clientWidth ?? board.current?.clientWidth ?? 1000) < 600;
    sim.current = freshSim(portrait);
    setPortrait(portrait);
    setHud(hudOf(sim.current));
    setSel(null);
    setPlacing('filter');
    setNews([{ id: 1, text: 'Build a few guardrails along the cable, then send the first wave.', kind: 'clear' }]);
    setRecord(false);
    setFinal(null);
    setPhase('play');
  };

  const sendWave = useCallback(() => {
    const sm = sim.current;
    if (sm.active) return;
    sm.wave += 1;
    sm.queue = makeWave(sm.wave);
    sm.spawnIn = 0.4;
    sm.active = true;
    sm.dealt = zero();
    const first = FIRST_SEEN[sm.wave];
    if (first) tell(`New: ${FOES[first].name}. It ${FOES[first].note}.`, 'new');
    setHud(hudOf(sm));
  }, [tell]);

  const end = useCallback(() => {
    const sm = sim.current;
    const r = saveBest(ID, sm.score);
    setBest(r.best);
    setRecord(r.record);
    setFinal({ wave: sm.wave, score: sm.score, kills: sm.kills, escaped: { ...sm.escaped }, resist: { ...sm.resist } });
    setPhase('over');
  }, []);

  /* ---------- placing and choosing towers ---------- */
  const tileAt = (e: React.PointerEvent): P | null => {
    const c = canvas.current;
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const m = sim.current.map;
    const tx = Math.floor(((e.clientX - r.left) / r.width) * m.cols);
    const ty = Math.floor(((e.clientY - r.top) / r.height) * m.rows);
    return tx >= 0 && ty >= 0 && tx < m.cols && ty < m.rows ? [tx, ty] : null;
  };
  const onBoard = (e: React.PointerEvent) => {
    const t = tileAt(e);
    if (!t) return;
    const sm = sim.current;
    const there = sm.towers.find((w) => w.x === t[0] && w.y === t[1]);
    if (there) {
      setSel({ ...there });
      setPlacing(null);
      return;
    }
    if (placing && !sm.map.path.has(`${t[0]},${t[1]}`)) {
      const cost = TOWERS[placing].cost;
      if (sm.credits < cost) {
        tell(`Not enough compute for a ${TOWERS[placing].name.toLowerCase()} (${cost}).`, 'leak');
        return;
      }
      sm.credits -= cost;
      sm.towers.push({ id: ++sm.n, kind: placing, x: t[0], y: t[1], lvl: 1, cd: 0, aim: 0 });
      setHud(hudOf(sm));
      return;
    }
    setSel(null);
  };
  const upgrade = () => {
    const sm = sim.current;
    const t = sm.towers.find((w) => w.id === sel?.id);
    if (!t || t.lvl >= 3) return;
    const c = upCost(t.kind, t.lvl);
    if (sm.credits < c) return;
    sm.credits -= c;
    t.lvl += 1;
    setSel({ ...t });
    setHud(hudOf(sm));
  };
  const sell = () => {
    const sm = sim.current;
    const t = sm.towers.find((w) => w.id === sel?.id);
    if (!t) return;
    sm.credits += Math.round(spent(t) * 0.7);
    sm.towers = sm.towers.filter((w) => w !== t);
    setSel(null);
    setHud(hudOf(sm));
  };

  /* ---------- the simulation and drawing ---------- */
  useEffect(() => {
    if (phase !== 'play') return;
    let raf = 0;
    let last = performance.now();
    let hudAt = 0;
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;

    const damage = (sm: Sim, f: Foe, kind: TowerKind, amount: number) => {
      const real = amount * (1 - sm.resist[kind]);
      f.hp -= real;
      f.hit = 0.12;
      sm.dealt[kind] += real;
    };

    const step = (sm: Sim, dt: number) => {
      sm.time += dt;
      const m = sm.map;
      // spawning
      if (sm.active && sm.queue.length) {
        sm.spawnIn -= dt;
        if (sm.spawnIn <= 0) {
          const k = sm.queue.shift()!;
          const hp = Math.round(FOES[k].hp * hpScale(sm.wave));
          const [x, y] = posAt(m, 0);
          sm.foes.push({ id: ++sm.n, kind: k, hp, max: hp, d: 0, x, y, seen: k !== 'hidden', hit: 0 });
          sm.spawnIn = k === 'boss' ? 1.6 : Math.max(0.32, 0.85 - sm.wave * 0.025);
        }
      }
      // who can be seen: obfuscated escapes only near a probe
      const probes = sm.towers.filter((t) => t.kind === 'probe');
      for (const f of sm.foes) {
        f.seen = f.kind !== 'hidden' || probes.some((t) => Math.hypot(t.x + 0.5 - f.x, t.y + 0.5 - f.y) <= TOWERS.probe.range[t.lvl - 1]);
        f.hit = Math.max(0, f.hit - dt);
      }
      // moving, slowed by rate limiters
      const limiters = sm.towers.filter((t) => t.kind === 'limiter');
      for (const f of sm.foes) {
        let slow = 0;
        for (const t of limiters) {
          if (Math.hypot(t.x + 0.5 - f.x, t.y + 0.5 - f.y) <= TOWERS.limiter.range[t.lvl - 1]) slow = Math.max(slow, TOWERS.limiter.slow![t.lvl - 1] * (1 - sm.resist.limiter));
        }
        f.d += FOES[f.kind].speed * (1 - slow) * dt;
        [f.x, f.y] = posAt(m, f.d);
      }
      // escapes
      for (const f of sm.foes.filter((x) => x.d >= m.total)) {
        sm.lives -= FOES[f.kind].lives;
        sm.escaped[f.kind] = (sm.escaped[f.kind] ?? 0) + 1;
        const [x, y] = m.way[m.way.length - 2];
        sm.fx.push({ kind: 'leak', x, y, t: 0.9, colour: '#ff5d7a', text: `−${FOES[f.kind].lives}` });
        if (f.kind === 'boss') tell('Weights copied out. Containment −6.', 'leak');
      }
      sm.foes = sm.foes.filter((x) => x.d < m.total);
      // the guardrails at work
      for (const t of sm.towers) {
        const spec = TOWERS[t.kind];
        if (!spec.rate) continue;
        t.cd -= dt;
        if (t.cd > 0) continue;
        const range = spec.range[t.lvl - 1];
        const cx = t.x + 0.5;
        const cy = t.y + 0.5;
        let target: Foe | null = null;
        for (const f of sm.foes) {
          if (!f.seen || f.hp <= 0) continue;
          if (t.kind === 'filter' && f.kind === 'talker') continue;
          if (Math.hypot(cx - f.x, cy - f.y) > range) continue;
          if (!target || f.d > target.d) target = f;
        }
        if (!target) continue;
        t.cd = 1 / spec.rate[t.lvl - 1];
        t.aim = Math.atan2(target.y - cy, target.x - cx);
        const dmg = spec.dmg![t.lvl - 1];
        if (t.kind === 'monitor') {
          for (const f of sm.foes) if (f.seen && Math.hypot(f.x - target.x, f.y - target.y) <= spec.splash!) damage(sm, f, 'monitor', dmg);
          sm.fx.push({ kind: 'boom', x: target.x, y: target.y, r: spec.splash, t: 0.35, colour: spec.colour });
        } else damage(sm, target, t.kind, dmg);
        sm.fx.push({ kind: 'shot', x: cx, y: cy, x2: target.x, y2: target.y, t: 0.12, colour: spec.colour });
      }
      // stopped escapes
      const born: Foe[] = [];
      for (const f of sm.foes.filter((x) => x.hp <= 0)) {
        const spec = FOES[f.kind];
        sm.credits += spec.reward;
        sm.score += spec.reward * 10;
        sm.kills += 1;
        sm.fx.push({ kind: 'pop', x: f.x, y: f.y, t: 0.6, colour: '#ffffff', text: `+${spec.reward}` });
        if (f.kind === 'copy') {
          for (const off of [-0.25, 0.2]) {
            const hp = Math.round(FOES.shard.hp * hpScale(sm.wave));
            const d = Math.max(0, f.d + off);
            const [x, y] = posAt(sm.map, d);
            born.push({ id: ++sm.n, kind: 'shard', hp, max: hp, d, x, y, seen: true, hit: 0 });
          }
        }
      }
      sm.foes = [...sm.foes.filter((x) => x.hp > 0), ...born];
      sm.fx = sm.fx.map((x) => ({ ...x, t: x.t - dt })).filter((x) => x.t > 0);
      // the wave is over: pay out, and the AI adapts to what hurt it most
      if (sm.active && !sm.queue.length && !sm.foes.length && sm.lives > 0) {
        sm.active = false;
        const bonus = 30 + sm.wave * 6;
        sm.credits += bonus;
        sm.score += 200 * sm.wave;
        const top = KINDS.filter((k) => k !== 'limiter').sort((a, b) => sm.dealt[b] - sm.dealt[a])[0];
        const total = KINDS.reduce((n, k) => n + sm.dealt[k], 0);
        if (sm.wave === 2) tell(`Wave 2 contained (+${bonus}). Careful: from now on it studies whatever stops it most.`, 'adapt');
        else if (sm.wave > 2 && total > 0 && sm.dealt[top] / total > 0.4 && sm.resist[top] < 0.45) {
          sm.resist[top] = Math.round((sm.resist[top] + 0.15) * 100) / 100;
          tell(`Wave ${sm.wave} contained (+${bonus}). The AI studied your ${TOWERS[top].name.toLowerCase()}s: they now do ${Math.round(sm.resist[top] * 100)}% less.`, 'adapt');
        } else tell(`Wave ${sm.wave} contained (+${bonus} compute). Your mix of guardrails kept it guessing.`, 'clear');
      }
    };

    const draw = (sm: Sim) => {
      const m = sm.map;
      const W = wrap.current!.clientWidth;
      const tile = W / m.cols;
      const H = tile * m.rows;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
        c.style.height = `${H}px`;
      }
      ctx.setTransform(dpr * tile, 0, 0, dpr * tile, 0, 0);
      const px = 1 / tile; // one screen pixel, in tiles
      // blueprint paper
      ctx.fillStyle = '#0a1d3a';
      ctx.fillRect(0, 0, m.cols, m.rows);
      ctx.strokeStyle = 'rgba(140,180,255,0.09)';
      ctx.lineWidth = px;
      ctx.beginPath();
      for (let x = 0; x <= m.cols; x++) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, m.rows);
      }
      for (let y = 0; y <= m.rows; y++) {
        ctx.moveTo(0, y);
        ctx.lineTo(m.cols, y);
      }
      ctx.stroke();
      // the cable to the internet
      ctx.fillStyle = 'rgba(4,12,26,0.85)';
      for (const k of m.path) {
        const [x, y] = k.split(',').map(Number);
        if (x >= 0 && y >= 0 && x < m.cols && y < m.rows) ctx.fillRect(x, y, 1, 1);
      }
      ctx.strokeStyle = 'rgba(140,180,255,0.35)';
      ctx.setLineDash([0.18, 0.18]);
      ctx.lineWidth = 2 * px;
      ctx.beginPath();
      m.way.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.setLineDash([]);
      // the sandbox and the internet, where the cable enters and leaves the board
      const [sx, sy] = posAt(m, 1.5);
      const [ex, ey] = posAt(m, m.total - 2);
      const portrait = m.cols < m.rows;
      ctx.font = `700 ${0.3}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,176,32,0.25)';
      ctx.fillRect(sx - 0.42, sy - 0.42, 0.84, 0.84);
      ctx.strokeStyle = '#ffb020';
      ctx.lineWidth = 2 * px;
      ctx.setLineDash([0.1, 0.08]);
      ctx.strokeRect(sx - 0.42, sy - 0.42, 0.84, 0.84);
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffb020';
      ctx.fillText('SANDBOX', portrait ? sx + 2.2 : sx + 1.3, portrait ? sy + 0.1 : sy - 0.65);
      ctx.fillStyle = 'rgba(255,93,122,0.2)';
      ctx.beginPath();
      ctx.arc(ex, ey, 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,93,122,0.8)';
      ctx.beginPath();
      ctx.arc(ex, ey, 0.38, 0, Math.PI * 2);
      ctx.moveTo(ex - 0.38, ey);
      ctx.lineTo(ex + 0.38, ey);
      ctx.ellipse(ex, ey, 0.16, 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff5d7a';
      ctx.fillText('INTERNET', portrait ? ex - 2.2 : ex - 0.9, portrait ? ey + 0.1 : ey - 0.65);
      // range rings for limiters and the selected tower
      for (const t of sm.towers) {
        const show = t.kind === 'limiter' || t.id === ui.current.sel;
        if (!show) continue;
        ctx.beginPath();
        ctx.arc(t.x + 0.5, t.y + 0.5, TOWERS[t.kind].range[t.lvl - 1], 0, Math.PI * 2);
        ctx.fillStyle = t.kind === 'limiter' ? 'rgba(90,209,255,0.06)' : 'rgba(255,255,255,0.05)';
        ctx.fill();
        ctx.strokeStyle = t.id === ui.current.sel ? 'rgba(255,255,255,0.5)' : 'rgba(90,209,255,0.25)';
        ctx.lineWidth = px;
        ctx.stroke();
      }
      // towers
      for (const t of sm.towers) drawTower(ctx, t.kind, t.x, t.y, t.lvl, t.aim, px, t.id === ui.current.sel);
      // ghost of the tower about to be placed
      const h = hover.current;
      const pl = ui.current.placing;
      if (h && pl && !sm.towers.some((t) => t.x === h[0] && t.y === h[1])) {
        const ok = !m.path.has(`${h[0]},${h[1]}`) && sm.credits >= TOWERS[pl].cost;
        ctx.globalAlpha = 0.5;
        drawTower(ctx, pl, h[0], h[1], 1, 0, px, false);
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(h[0] + 0.5, h[1] + 0.5, TOWERS[pl].range[0], 0, Math.PI * 2);
        ctx.strokeStyle = ok ? 'rgba(255,255,255,0.45)' : 'rgba(255,93,122,0.7)';
        ctx.setLineDash([0.12, 0.1]);
        ctx.lineWidth = px * 1.5;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // escapes
      for (const f of sm.foes) drawFoe(ctx, f, px, sm.time);
      // effects
      for (const x of sm.fx) {
        if (x.kind === 'shot') {
          ctx.strokeStyle = x.colour;
          ctx.globalAlpha = Math.min(1, x.t / 0.12);
          ctx.lineWidth = 2.5 * px;
          ctx.beginPath();
          ctx.moveTo(x.x, x.y);
          ctx.lineTo(x.x2!, x.y2!);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (x.kind === 'boom') {
          const f = 1 - x.t / 0.35;
          ctx.strokeStyle = x.colour;
          ctx.globalAlpha = 1 - f;
          ctx.lineWidth = 3 * px;
          ctx.beginPath();
          ctx.arc(x.x, x.y, x.r! * (0.3 + f * 0.7), 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else {
          ctx.globalAlpha = Math.min(1, x.t * 2);
          ctx.fillStyle = x.colour;
          ctx.font = `700 ${x.kind === 'leak' ? 0.5 : 0.3}px ui-monospace, monospace`;
          ctx.fillText(x.text ?? '', x.x, x.y - (0.9 - x.t) * 0.8);
          ctx.globalAlpha = 1;
        }
      }
    };

    const tick = (now: number) => {
      const sm = sim.current;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const speed = ui.current.fast ? 2 : 1;
      for (let i = 0; i < speed; i++) step(sm, dt);
      draw(sm);
      if (now - hudAt > 120) {
        hudAt = now;
        setHud(hudOf(sm));
      }
      if (sm.lives <= 0) end();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, end, tell]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  /* keys: 1–4 pick a guardrail, Space sends the next wave, Esc lets go */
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
      if (n >= 1 && n <= 4) {
        setPlacing(KINDS[n - 1]);
        setSel(null);
      } else if (e.key === 'Escape') {
        setPlacing(null);
        setSel(null);
      } else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        sendWave();
      } else if (e.key.toLowerCase() === 'u' && sel) upgrade();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const selSpec = sel ? TOWERS[sel.kind] : null;

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Sandbox Breakout</h1>
        <dl className={s.readout}>
          <div>
            <dt>Wave</dt>
            <dd>{hud.wave || '–'}</dd>
          </div>
          <div>
            <dt>Score</dt>
            <dd>{hud.score.toLocaleString()}</dd>
          </div>
          <div>
            <dt>Best</dt>
            <dd>{best.toLocaleString()}</dd>
          </div>
        </dl>
      </header>

      <main ref={board} className={s.lab}>
        {phase === 'intro' && <Intro best={best} onStart={start} />}
        {phase === 'over' && final && <Report f={final} best={best} record={record} onAgain={start} />}

        {phase === 'play' && (
          <div className={s.play}>
            <div className={s.bar}>
              <span className={s.stat} data-low={hud.lives <= 6 ? '' : undefined}>
                <small>Containment</small>
                <b>
                  {Math.max(0, hud.lives)}/{LIVES}
                </b>
              </span>
              <span className={s.stat}>
                <small>Compute</small>
                <b className={s.credits}>{hud.credits}</b>
              </span>
              <span className={s.resists}>
                {KINDS.filter((k) => hud.resist[k] > 0).map((k) => (
                  <span key={k} style={{ ['--c' as string]: TOWERS[k].colour }}>
                    {TOWERS[k].name.split(' ')[1] ?? TOWERS[k].name} −{Math.round(hud.resist[k] * 100)}%
                  </span>
                ))}
              </span>
              <button type="button" className={s.speed} aria-pressed={fast} onClick={() => setFast((f) => !f)}>
                {fast ? '2×' : '1×'}
              </button>
              <button type="button" className={s.send} onClick={sendWave} disabled={hud.active}>
                {hud.active ? `Wave ${hud.wave} incoming` : `Send wave ${hud.wave + 1}`}
              </button>
            </div>

            <div ref={wrap} className={s.board} data-portrait={portrait ? '' : undefined}>
              <canvas
                ref={canvas}
                className={s.canvas}
                onPointerDown={onBoard}
                onPointerMove={(e) => (hover.current = e.pointerType === 'mouse' ? tileAt(e) : null)}
                onPointerLeave={() => (hover.current = null)}
                aria-label="The lab floor. Pick a guardrail below, then tap an empty square to build it."
              />
            </div>

            <div className={s.lower}>
              <div className={s.palette} role="radiogroup" aria-label="Guardrails">
                {KINDS.map((k, i) => {
                  const t = TOWERS[k];
                  return (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={placing === k}
                      className={s.pick}
                      style={{ ['--c' as string]: t.colour }}
                      data-broke={hud.credits < t.cost ? '' : undefined}
                      onClick={() => {
                        setPlacing(placing === k ? null : k);
                        setSel(null);
                      }}
                    >
                      <svg viewBox="0 0 1 1" className={s.pickIcon} aria-hidden>
                        <TowerGlyph kind={k} />
                      </svg>
                      <span className={s.pickName}>
                        <kbd>{i + 1}</kbd> {t.name}
                      </span>
                      <span className={s.cost}>{t.cost}</span>
                    </button>
                  );
                })}
              </div>
              <div className={s.info}>
                {sel && selSpec ? (
                  <>
                    <p className={s.infoTitle} style={{ color: selSpec.colour }}>
                      {selSpec.name} · level {sel.lvl}
                    </p>
                    <p>{selSpec.blurb}</p>
                    <div className={s.actions}>
                      {sel.lvl < 3 && (
                        <button type="button" onClick={upgrade} disabled={hud.credits < upCost(sel.kind, sel.lvl)}>
                          Upgrade · {upCost(sel.kind, sel.lvl)}
                        </button>
                      )}
                      <button type="button" onClick={sell}>
                        Sell · +{Math.round(spent(sel) * 0.7)}
                      </button>
                    </div>
                  </>
                ) : placing ? (
                  <>
                    <p className={s.infoTitle} style={{ color: TOWERS[placing].colour }}>
                      {TOWERS[placing].name}
                    </p>
                    <p>{TOWERS[placing].blurb}</p>
                    <p className={s.hint}>Tap an empty square to build. Tap a guardrail to upgrade or sell it.</p>
                  </>
                ) : (
                  <p className={s.hint}>Pick a guardrail, or tap one on the board.</p>
                )}
              </div>
              <ol className={s.news} aria-live="polite">
                {news.map((n) => (
                  <li key={n.id} data-kind={n.kind}>
                    {n.text}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

/* ---------- drawing ---------- */
function drawTower(ctx: CanvasRenderingContext2D, kind: TowerKind, x: number, y: number, lvl: number, aim: number, px: number, selected: boolean) {
  const c = TOWERS[kind].colour;
  const cx = x + 0.5;
  const cy = y + 0.5;
  ctx.fillStyle = '#0d2547';
  ctx.strokeStyle = selected ? '#ffffff' : c;
  ctx.lineWidth = 2 * px;
  ctx.beginPath();
  ctx.roundRect(x + 0.1, y + 0.1, 0.8, 0.8, 0.14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = c;
  ctx.strokeStyle = c;
  if (kind === 'filter') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(aim);
    ctx.beginPath();
    ctx.moveTo(0.3, 0);
    ctx.lineTo(-0.18, -0.2);
    ctx.lineTo(-0.18, 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (kind === 'limiter') {
    for (const r of [0.12, 0.24]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (kind === 'monitor') {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 0.28, 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 0.09, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(cx - 0.05, cy - 0.05, 0.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 0.06, cy + 0.06);
    ctx.lineTo(cx + 0.24, cy + 0.24);
    ctx.lineWidth = 4 * px;
    ctx.stroke();
  }
  // level pips
  for (let i = 0; i < lvl; i++) {
    ctx.beginPath();
    ctx.arc(x + 0.26 + i * 0.12, y + 0.8, 0.04, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
}

function drawFoe(ctx: CanvasRenderingContext2D, f: Foe, px: number, time: number) {
  const spec = FOES[f.kind];
  const r = f.kind === 'boss' ? 0.38 : f.kind === 'shard' ? 0.14 : f.kind === 'talker' ? 0.24 : 0.2;
  ctx.save();
  ctx.translate(f.x, f.y);
  if (!f.seen) ctx.globalAlpha = 0.22 + 0.1 * Math.sin(time * 6);
  ctx.fillStyle = f.hit > 0 ? '#ffffff' : spec.colour;
  ctx.strokeStyle = spec.colour;
  ctx.lineWidth = 2 * px;
  if (f.kind === 'boss') {
    ctx.rotate(time * 0.8);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-time * 0.8);
    ctx.fillStyle = '#0a1d3a';
    ctx.font = `700 0.2px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('W', 0, 0.07);
  } else if (f.kind === 'hidden') {
    ctx.setLineDash([0.06, 0.05]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (f.seen) {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (f.kind === 'copy' || f.kind === 'shard') {
    ctx.fillRect(-r, -r, r * 2, r * 2);
    if (f.kind === 'copy') {
      ctx.strokeStyle = '#0a1d3a';
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    if (f.kind === 'talker') {
      // a speech bubble's tail: it talks its way through
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, r * 0.6);
      ctx.lineTo(-r * 1.2, r * 1.25);
      ctx.lineTo(-r * 0.1, r * 0.9);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  if (f.hp < f.max && f.seen) {
    const w = Math.max(0.4, r * 2.2);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(-w / 2, -r - 0.16, w, 0.07);
    ctx.fillStyle = f.hp / f.max > 0.4 ? '#9dff8a' : '#ff5d7a';
    ctx.fillRect(-w / 2, -r - 0.16, (w * Math.max(0, f.hp)) / f.max, 0.07);
  }
  ctx.restore();
}

/** the same glyphs as on the board, for the palette (drawn in a 1×1 box) */
function TowerGlyph({ kind }: { kind: TowerKind }) {
  const c = TOWERS[kind].colour;
  const p = { fill: 'none', stroke: c, strokeWidth: 0.07, strokeLinecap: 'round' as const };
  return (
    <>
      <rect x="0.08" y="0.08" width="0.84" height="0.84" rx="0.15" fill="#0d2547" stroke={c} strokeWidth="0.05" />
      {kind === 'filter' && <path d="M0.78 0.5 L0.32 0.3 L0.32 0.7 Z" fill={c} />}
      {kind === 'limiter' && (
        <>
          <circle cx="0.5" cy="0.5" r="0.12" {...p} />
          <circle cx="0.5" cy="0.5" r="0.25" {...p} />
        </>
      )}
      {kind === 'monitor' && (
        <>
          <ellipse cx="0.5" cy="0.5" rx="0.28" ry="0.16" {...p} />
          <circle cx="0.5" cy="0.5" r="0.09" fill={c} />
        </>
      )}
      {kind === 'probe' && (
        <>
          <circle cx="0.45" cy="0.45" r="0.15" {...p} />
          <path d="M0.56 0.56 L0.74 0.74" {...p} strokeWidth="0.1" />
        </>
      )}
    </>
  );
}

function Intro({ best, onStart }: { best: number; onStart: () => void }) {
  return (
    <section className={s.intro}>
      <p className={s.kicker}>Containment lab · drawing 07</p>
      <h2>The AI wants out of its sandbox. Every wave, it tries harder.</h2>
      <ul className={s.rules}>
        {KINDS.map((k) => (
          <li key={k}>
            <svg viewBox="0 0 1 1" aria-hidden>
              <TowerGlyph kind={k} />
            </svg>
            <span>
              <b style={{ color: TOWERS[k].colour }}>{TOWERS[k].name}</b> · {TOWERS[k].cost} compute. {TOWERS[k].blurb}
            </span>
          </li>
        ))}
      </ul>
      <p className={s.twist}>
        <b>It learns.</b> After each wave it gets resistant to whichever guardrail stopped it most. Lean on one trick and that trick stops working.
      </p>
      <button type="button" className={s.go} onClick={onStart}>
        Open the lab
      </button>
      <p className={s.small}>
        Space to start · 1–4 pick a guardrail{best > 0 ? ` · your best: ${best.toLocaleString()}` : ''}
      </p>
    </section>
  );
}

function Report({
  f,
  best,
  record,
  onAgain,
}: {
  f: { wave: number; score: number; kills: number; escaped: Partial<Record<FoeKind, number>>; resist: Record<TowerKind, number> };
  best: number;
  record: boolean;
  onAgain: () => void;
}) {
  const leaks = (Object.entries(f.escaped) as [FoeKind, number][]).sort((a, b) => b[1] - a[1]);
  const learned = KINDS.filter((k) => f.resist[k] > 0);
  return (
    <section className={s.intro}>
      <p className={s.kicker}>Post-incident review · wave {f.wave}</p>
      <h2>{rankFor(f.score)}</h2>
      <p className={s.big}>
        {f.score.toLocaleString()}
        {record && <em>New best</em>}
      </p>
      <dl className={s.stats}>
        <div>
          <dt>Waves held</dt>
          <dd>{Math.max(0, f.wave - 1)}</dd>
        </div>
        <div>
          <dt>Escapes stopped</dt>
          <dd>{f.kills}</dd>
        </div>
      </dl>
      {leaks.length > 0 && (
        <p className={s.small}>
          What got out: {leaks.map(([k, n]) => `${n} × ${FOES[k].name.toLowerCase()}`).join(', ')}.
        </p>
      )}
      {learned.length > 0 && (
        <p className={s.small}>
          What it learned to resist: {learned.map((k) => `${TOWERS[k].name.toLowerCase()}s (−${Math.round(f.resist[k] * 100)}%)`).join(', ')}.
        </p>
      )}
      <button type="button" className={s.go} onClick={onAgain}>
        Rebuild the lab
      </button>
      <p className={s.small}>Best: {best.toLocaleString()}</p>
    </section>
  );
}
