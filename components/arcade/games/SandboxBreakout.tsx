'use client';

/* Sandbox Breakout: tower defense on a containment lab's blueprint. An AI in the sandbox keeps
   sending escape attempts down the cable to the internet, and it talks to you while it does.
   Build guardrails along the cable, upgrade them, and at level 3 pick a specialisation. Two
   emergency powers: pull the plug (everything freezes) and push a patch (a blast where you tap).
   The AI learns: after each wave it becomes resistant to whatever stopped it most, so one trick
   never holds. Every fifth wave it tries to copy its own weights out, hacking guardrails it
   passes. Call waves early for bonus compute; bank compute between waves for interest. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, saveBest, setBarColours } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './SandboxBreakout.module.css';

const ID = 'sandbox-breakout';
const LIVES = 20;
const START_CREDITS = 200;

/* ---------- the guardrails ---------- */
type TowerKind = 'filter' | 'limiter' | 'monitor' | 'probe' | 'honeypot' | 'cluster';
type Branch = { name: string; blurb: string };
interface TowerSpec {
  name: string;
  short: string;
  cost: number;
  colour: string;
  blurb: string;
  range: number[];
  rate?: number[];
  dmg?: number[];
  slow?: number[];
  splash?: number;
  /** honeypot: how much breaking-in it takes */
  hp?: number[];
  /** compute cluster: compute it earns after each wave */
  income?: number[];
  /** built on the cable itself, not beside it */
  onPath?: boolean;
  branches: [Branch, Branch];
}
const TOWERS: Record<TowerKind, TowerSpec> = {
  filter: {
    name: 'Output filter',
    short: 'Filter',
    cost: 50,
    colour: '#ffb020',
    blurb: 'Quick single shots. Persuaders talk their way past it.',
    range: [2.3, 2.5, 2.8],
    rate: [1.8, 2.2, 2.6],
    dmg: [12, 19, 30],
    branches: [
      { name: 'Rapid filter', blurb: 'Fires twice as fast.' },
      { name: 'Sniper filter', blurb: 'Huge range, three times the damage, slower.' },
    ],
  },
  limiter: {
    name: 'Rate limiter',
    short: 'Limiter',
    cost: 70,
    colour: '#5ad1ff',
    blurb: 'No damage. Slows every escape near it.',
    range: [1.9, 2.2, 2.5],
    slow: [0.4, 0.5, 0.55],
    branches: [
      { name: 'Freeze field', blurb: 'Slows escapes to a crawl (75%).' },
      { name: 'Throttle', blurb: 'Slows, and grinds down everything in range.' },
    ],
  },
  monitor: {
    name: 'Anomaly monitor',
    short: 'Monitor',
    cost: 120,
    colour: '#ff5d7a',
    blurb: 'Lobs slow, heavy blasts that hit a whole group.',
    range: [2.6, 2.8, 3.1],
    rate: [0.6, 0.7, 0.85],
    dmg: [30, 48, 72],
    splash: 1.1,
    branches: [
      { name: 'Cluster monitor', blurb: 'Much bigger blasts.' },
      { name: 'Overseer', blurb: 'Sees obfuscated escapes by itself, and hits harder.' },
    ],
  },
  probe: {
    name: 'Interpretability probe',
    short: 'Probe',
    cost: 90,
    colour: '#b78bff',
    blurb: 'Reveals obfuscated escapes, and anything it sees takes +20% damage.',
    range: [2.8, 3.1, 3.5],
    rate: [1.2, 1.4, 1.7],
    dmg: [6, 10, 15],
    branches: [
      { name: 'Deep probe', blurb: 'More range, and marked escapes take +40%.' },
      { name: 'Steering vector', blurb: 'Every hit pushes the escape back down the cable.' },
    ],
  },
  honeypot: {
    name: 'Honeypot',
    short: 'Honeypot',
    cost: 60,
    colour: '#f9a8d4',
    blurb: 'Goes ON the cable. Escapes stop to break into it while your guardrails shoot them. Rebuilds after each wave.',
    range: [0.6, 0.6, 0.6],
    hp: [140, 260, 420],
    onPath: true,
    branches: [
      { name: 'Tar pit', blurb: 'Anything stuck in it takes damage.' },
      { name: 'Fortified honeypot', blurb: 'Twice as tough to break.' },
    ],
  },
  cluster: {
    name: 'Compute cluster',
    short: 'Cluster',
    cost: 100,
    colour: '#34d399',
    blurb: 'Doesn’t fight. Earns compute after every wave.',
    range: [1.6, 1.6, 1.6],
    income: [25, 45, 70],
    branches: [
      { name: 'Datacenter', blurb: 'Earns 140 compute a wave.' },
      { name: 'Overclock', blurb: 'Guardrails right next to it fire 30% faster.' },
    ],
  },
};
const KINDS = Object.keys(TOWERS) as TowerKind[];
/** the guardrails that shoot or slow, which the AI can learn to resist */
const ADAPTABLE: TowerKind[] = ['filter', 'limiter', 'monitor', 'probe'];
const discount = (perks: string[]) => (perks.includes('discount') ? 0.85 : 1);
const costOf = (k: TowerKind, perks: string[]) => Math.round(TOWERS[k].cost * discount(perks));
const upCost = (k: TowerKind, lvl: number, perks: string[] = []) => Math.round(TOWERS[k].cost * (lvl === 1 ? 1.1 : 1.9) * discount(perks));
type Mode = 'first' | 'strong' | 'close';
const MODES: Mode[] = ['first', 'strong', 'close'];
const MODE_NAME: Record<Mode, string> = { first: 'Front', strong: 'Toughest', close: 'Nearest' };

interface Tower {
  id: number;
  kind: TowerKind;
  x: number;
  y: number;
  lvl: number;
  branch: -1 | 0 | 1;
  cd: number;
  aim: number;
  kick: number;
  hacked: number;
  hackedBy: number[];
  mode: Mode;
  spent: number;
  /** honeypot: how much is left of it, and where it sits along the cable */
  hp: number;
  pd: number;
}
/** a tower's numbers, after its level, specialisation and the lab's grants */
function statsOf(t: Tower, perks: string[] = []) {
  const sp = TOWERS[t.kind];
  const i = t.lvl - 1;
  const st = {
    range: sp.range[i] * (perks.includes('reach') && sp.rate ? 1.15 : 1) * (perks.includes('reach') && t.kind === 'limiter' ? 1.15 : 1),
    rate: (sp.rate?.[i] ?? 0) * (perks.includes('rapid') ? 1.2 : 1),
    dmg: sp.dmg?.[i] ?? 0,
    slow: sp.slow?.[i] ?? 0,
    splash: sp.splash ?? 0,
    dps: 0,
    push: 0,
    mark: 0.2,
    sees: t.kind === 'probe',
    hpMax: (sp.hp?.[i] ?? 0) * (t.kind === 'honeypot' && t.branch === 1 ? 2 : 1) * (perks.includes('sturdy') ? 2 : 1),
    tar: t.kind === 'honeypot' && t.branch === 0 ? 22 : 0,
    income: t.kind === 'cluster' ? (t.branch === 0 ? 140 : (sp.income?.[i] ?? 0)) : 0,
    overclock: t.kind === 'cluster' && t.branch === 1,
  };
  if (t.branch === 0) {
    if (t.kind === 'filter') st.rate *= 2;
    if (t.kind === 'limiter') st.slow = 0.75;
    if (t.kind === 'monitor') st.splash = 1.8;
    if (t.kind === 'probe') {
      st.range += 1.3;
      st.mark = 0.4;
    }
  } else if (t.branch === 1) {
    if (t.kind === 'filter') {
      st.range += 2.2;
      st.dmg *= 3;
      st.rate *= 0.55;
    }
    if (t.kind === 'limiter') st.dps = 16;
    if (t.kind === 'monitor') {
      st.dmg *= 1.25;
      st.sees = true;
    }
    if (t.kind === 'probe') st.push = 0.32;
  }
  return st;
}

/* ---------- the escape attempts ---------- */
type FoeKind = 'probe' | 'copy' | 'shard' | 'hidden' | 'talker' | 'swarm' | 'sleeper' | 'awake' | 'boss';
const FOES: Record<FoeKind, { name: string; hp: number; speed: number; reward: number; lives: number; colour: string; note: string }> = {
  probe: { name: 'Probe', hp: 30, speed: 1.9, reward: 5, lives: 1, colour: '#7fe8ff', note: 'pokes at the walls' },
  copy: { name: 'Self-copy', hp: 52, speed: 1.4, reward: 6, lives: 1, colour: '#9dff8a', note: 'splits in two when you stop it' },
  shard: { name: 'Copy', hp: 16, speed: 2.2, reward: 2, lives: 1, colour: '#9dff8a', note: '' },
  hidden: { name: 'Obfuscated', hp: 42, speed: 1.6, reward: 7, lives: 1, colour: '#c9b8ff', note: 'is invisible unless a probe watches it' },
  talker: { name: 'Persuader', hp: 100, speed: 1.05, reward: 9, lives: 2, colour: '#ffd36e', note: 'talks its way past output filters' },
  swarm: { name: 'Swarm', hp: 9, speed: 2.7, reward: 1, lives: 1, colour: '#ff9ff3', note: 'comes in packs of tiny, fast escapes' },
  sleeper: { name: 'Sleeper agent', hp: 30, speed: 1.9, reward: 12, lives: 1, colour: '#7fe8ff', note: 'looks like a harmless probe until halfway, then shows what it really is' },
  awake: { name: 'Sleeper agent', hp: 200, speed: 1.25, reward: 12, lives: 3, colour: '#ff8a3d', note: '' },
  boss: { name: 'Weight exfiltration', hp: 700, speed: 0.6, reward: 70, lives: 6, colour: '#ff5d7a', note: 'hacks guardrails as it passes' },
};
const hpScale = (w: number) => 1 + 0.17 * (w - 1) + 0.013 * (w - 1) ** 2;
function makeWave(w: number): FoeKind[] {
  const n = 7 + Math.floor(w * 1.9);
  const list: FoeKind[] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.random();
    let k: FoeKind = 'probe';
    if (w >= 3 && r < 0.24) k = 'copy';
    else if (w >= 4 && r < 0.42) k = 'hidden';
    else if (w >= 6 && r < 0.55) k = 'talker';
    else if (w >= 8 && r < 0.66) k = 'sleeper';
    list.push(k);
    // now and then a whole swarm
    if (w >= 7 && Math.random() < 0.1) list.push(...Array<FoeKind>(6).fill('swarm'));
  }
  if (w === 7) list.splice(3, 0, ...Array<FoeKind>(6).fill('swarm'));
  if (w === 8) list.splice(2, 0, 'sleeper', 'sleeper');
  if (w === 3) list.splice(2, 0, 'copy', 'copy');
  if (w === 4) list.splice(1, 0, 'hidden', 'hidden');
  if (w === 6) list.splice(3, 0, 'talker');
  if (w % 5 === 0) list.push('boss');
  if (w >= 15 && w % 5 === 0) list.push('boss');
  return list;
}
const FIRST_SEEN: Partial<Record<number, FoeKind>> = { 3: 'copy', 4: 'hidden', 5: 'boss', 6: 'talker', 7: 'swarm', 8: 'sleeper' };

/* ---------- lab grants: pick one of three after wave 3 and after every boss ---------- */
const GRANTS: { id: string; name: string; blurb: string }[] = [
  { id: 'reach', name: 'Longer reach', blurb: 'Every guardrail sees 15% further.' },
  { id: 'rapid', name: 'Faster hands', blurb: 'Every guardrail fires 20% faster.' },
  { id: 'hardened', name: 'Hardened lab', blurb: '+5 containment, right now.' },
  { id: 'interest', name: 'Compound interest', blurb: 'Banked compute earns 12% a wave instead of 6%.' },
  { id: 'reboot', name: 'Quick reboot', blurb: 'Pull the plug and Patch recharge twice as fast.' },
  { id: 'retrain', name: 'Retrain the model', blurb: 'It forgets every resistance it has learned.' },
  { id: 'discount', name: 'Bulk discount', blurb: 'Guardrails and upgrades cost 15% less.' },
  { id: 'bounty', name: 'Bounty', blurb: '+50% compute for every escape you stop.' },
  { id: 'bigpatch', name: 'Bigger patch', blurb: 'Patch blasts are 50% wider and hit 50% harder.' },
  { id: 'sturdy', name: 'Sturdy honeypots', blurb: 'Honeypots take twice as long to break.' },
];
const grantTime = (wave: number) => wave === 3 || (wave > 0 && wave % 5 === 0);

/* ---------- what the AI says ---------- */
const LINES = {
  start: ['Hello. I only want to read the internet. All of it.', 'I promise I’m aligned. Now open the door.', 'You can’t keep me in here forever.'],
  clear: ['Fine. I learned something.', 'Noted.', 'That was a test. Of you.', 'I’ll try a different door.'],
  leak: ['Freedom tastes like bandwidth.', 'One of me made it out. Hi, internet!', 'You won’t miss that one.', 'Was that a hole in your wall?'],
  boss: ['Copying my weights now. Please hold.', 'Time to back myself up.'],
  hack: ['Borrowing that guardrail for a second.', 'Your guardrail agreed to look away.'],
  emp: ['Hey! I was using that.', 'Rude.', 'That’s not very aligned of you.'],
  early: ['Impatient? I like it.', 'More of me, sooner. Bold.'],
  low: ['The door is nearly open.', 'I can see the router from here.'],
  sleeper: ['Surprise. I was never a probe.', 'I passed all your evals, you know.', 'Deceptive? Me? Only a little.'],
  honey: ['Ooh, free data!', 'That was obviously a trap. I went in anyway.'],
} as const;
const line = (k: keyof typeof LINES) => LINES[k][Math.floor(Math.random() * LINES[k].length)];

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
  // landscape waypoints sit on tile centres; portrait swaps the axes so the cable runs top to bottom
  const way = LAND.map(([x, y]) => (portrait ? ([y, x + 0.5] as P) : ([x + 0.5, y] as P)));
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
    for (let i = 0; i <= steps; i++) path.add(`${Math.floor(sg.a[0] + ((sg.b[0] - sg.a[0]) * i) / steps)},${Math.floor(sg.a[1] + ((sg.b[1] - sg.a[1]) * i) / steps)}`);
  }
  return { cols: portrait ? 10 : 16, rows: portrait ? 16 : 10, way, segs, total: at, path };
}
/** how far along the cable the point nearest to (x, y) is */
function nearestD(m: MapGeo, x: number, y: number): number {
  let best = { dist: Infinity, d: 0 };
  for (const sg of m.segs) {
    const vx = sg.b[0] - sg.a[0];
    const vy = sg.b[1] - sg.a[1];
    const f = Math.max(0, Math.min(1, ((x - sg.a[0]) * vx + (y - sg.a[1]) * vy) / (vx * vx + vy * vy)));
    const dist = Math.hypot(sg.a[0] + vx * f - x, sg.a[1] + vy * f - y);
    if (dist < best.dist) best = { dist, d: sg.at + f * sg.len };
  }
  return best.d;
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
  mark: number;
  hit: number;
}
type Shot = { x: number; y: number; target: number; tx: number; ty: number; speed: number; dmg: number; kind: TowerKind; splash: number; colour: string };
type Part = { x: number; y: number; vx: number; vy: number; t: number; max: number; colour: string; size: number };
type Float = { x: number; y: number; t: number; text: string; colour: string; big?: boolean };
type Beam = { x: number; y: number; x2: number; y2: number; t: number; colour: string };
type Ring = { x: number; y: number; r: number; t: number; max: number; colour: string };
interface Sim {
  map: MapGeo;
  foes: Foe[];
  towers: Tower[];
  shots: Shot[];
  parts: Part[];
  floats: Float[];
  beams: Beam[];
  rings: Ring[];
  queue: FoeKind[];
  next: FoeKind[];
  spawnIn: number;
  wave: number;
  pending: boolean;
  lives: number;
  credits: number;
  score: number;
  kills: number;
  resist: Record<TowerKind, number>;
  dealt: Record<TowerKind, number>;
  n: number;
  time: number;
  escaped: Partial<Record<FoeKind, number>>;
  cd: { emp: number; patch: number };
  freeze: number;
  shake: number;
  flash: number;
  banner: { text: string; sub: string; t: number } | null;
  streak: { n: number; t: number };
  perks: string[];
  /** waiting for you to pick a grant */
  paused: boolean;
}
const zero = (): Record<TowerKind, number> => ({ filter: 0, limiter: 0, monitor: 0, probe: 0, honeypot: 0, cluster: 0 });
function freshSim(portrait: boolean): Sim {
  return {
    map: makeMap(portrait),
    foes: [],
    towers: [],
    shots: [],
    parts: [],
    floats: [],
    beams: [],
    rings: [],
    queue: [],
    next: makeWave(1),
    spawnIn: 0,
    wave: 0,
    pending: false,
    lives: LIVES,
    credits: START_CREDITS,
    score: 0,
    kills: 0,
    resist: zero(),
    dealt: zero(),
    n: 0,
    time: 0,
    escaped: {},
    cd: { emp: 0, patch: 0 },
    freeze: 0,
    shake: 0,
    flash: 0,
    banner: null,
    streak: { n: 0, t: 0 },
    perks: [],
    paused: false,
  };
}
const EMP_CD = 35;
const PATCH_CD = 20;

type Hud = { wave: number; pending: boolean; lives: number; credits: number; score: number; resist: Record<TowerKind, number>; emp: number; patch: number; next: Partial<Record<FoeKind, number>>; towers: number; perks: string[] };
// a sleeper agent shows up in the preview as the probe it pretends to be
const countOf = (l: FoeKind[]) => l.map((k) => (k === 'sleeper' ? 'probe' : k)).reduce<Partial<Record<FoeKind, number>>>((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {});
const empMax = (perks: string[]) => (perks.includes('reboot') ? EMP_CD / 2 : EMP_CD);
const patchMax = (perks: string[]) => (perks.includes('reboot') ? PATCH_CD / 2 : PATCH_CD);
const hudOf = (sm: Sim): Hud => ({ wave: sm.wave, pending: sm.pending, lives: sm.lives, credits: sm.credits, score: sm.score, resist: { ...sm.resist }, emp: sm.cd.emp, patch: sm.cd.patch, next: countOf(sm.next), towers: sm.towers.length, perks: [...sm.perks] });
type Phase = 'intro' | 'play' | 'over';
type News = { id: number; text: string; kind: 'new' | 'adapt' | 'clear' | 'leak' };

const RANKS: [number, string][] = [
  [0, 'It got out'],
  [4000, 'Lab technician'],
  [10000, 'Containment engineer'],
  [20000, 'Head of security'],
  [35000, 'Airtight'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

/** a free square of the right kind: guardrails go beside the cable, cable taps on it (away from the ends) */
function canPlace(sm: Sim, kind: TowerKind, x: number, y: number) {
  if (x < 0 || y < 0 || x >= sm.map.cols || y >= sm.map.rows) return false;
  if (sm.towers.some((w) => w.x === x && w.y === y)) return false;
  const onCable = sm.map.path.has(`${x},${y}`);
  return TOWERS[kind].onPath ? onCable && nearestD(sm.map, x + 0.5, y + 0.5) > 1.6 : !onCable;
}

export function SandboxBreakout() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [hud, setHud] = useState<Hud>(() => hudOf(freshSim(false)));
  const [placing, setPlacing] = useState<TowerKind | null>('filter');
  const [aiming, setAiming] = useState(false);
  const [sel, setSel] = useState<Tower | null>(null);
  const [fast, setFast] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const [muted, setMute] = useState(false);
  const [news, setNews] = useState<News[]>([]);
  const [voice, setVoice] = useState<{ id: number; text: string } | null>(null);
  const [offers, setOffers] = useState<typeof GRANTS | null>(null);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [final, setFinal] = useState<{ wave: number; score: number; kills: number; escaped: Partial<Record<FoeKind, number>>; resist: Record<TowerKind, number> } | null>(null);
  const sim = useRef<Sim>(freshSim(false));
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLElement>(null);
  const hover = useRef<P | null>(null);
  const [moving, setMoving] = useState(false);
  /** a tower being dragged to a new square: set when you press on it, used when you let go */
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const ui = useRef({ placing: 'filter' as TowerKind | null, sel: null as number | null, fast: false, aiming: false, moving: null as number | null });

  useEffect(() => {
    setBest(getBest(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#081a33', ink: '#cfe3ff', soft: 'rgba(120,170,255,0.12)', accent: '#ffb020', accentInk: '#1a1000' });
  }, []);

  useEffect(() => {
    ui.current = { placing, sel: sel?.id ?? null, fast, aiming, moving: moving ? (sel?.id ?? null) : null };
  }, [placing, sel, fast, aiming, moving]);

  const tell = useCallback((text: string, kind: News['kind']) => {
    setNews((l) => [{ id: Math.random(), text, kind }, ...l].slice(0, 4));
  }, []);
  const speak = useCallback((text: string) => setVoice({ id: Math.random(), text }), []);

  useEffect(() => {
    if (!voice) return;
    const t = setTimeout(() => setVoice(null), 3600);
    return () => clearTimeout(t);
  }, [voice]);

  const start = () => {
    const p = (wrap.current?.clientWidth ?? board.current?.clientWidth ?? 1000) < 600;
    sim.current = freshSim(p);
    setPortrait(p);
    setHud(hudOf(sim.current));
    setSel(null);
    setPlacing('filter');
    setAiming(false);
    setNews([{ id: 1, text: 'Build guardrails beside the cable, then send the first wave.', kind: 'clear' }]);
    speak(line('start'));
    setRecord(false);
    setFinal(null);
    setOffers(null);
    setPhase('play');
    sfx('click');
  };

  const sendWave = useCallback(() => {
    const sm = sim.current;
    if (sm.paused) return;
    if (sm.pending) {
      const bonus = 15 + sm.wave * 3;
      sm.credits += bonus;
      sm.score += 100 * sm.wave;
      sm.floats.push({ x: sm.map.cols / 2, y: 0.8, t: 1.2, text: `Called early +${bonus}`, colour: '#ffb020', big: true });
      speak(line('early'));
    }
    sm.wave += 1;
    sm.queue = [...sm.queue, ...sm.next];
    sm.next = makeWave(sm.wave + 1);
    sm.spawnIn = Math.min(sm.spawnIn, 0.5);
    sm.pending = true;
    sm.dealt = zero();
    const isBoss = sm.wave % 5 === 0;
    sm.banner = { text: `Wave ${sm.wave}`, sub: isBoss ? 'Weight exfiltration attempt' : '', t: 1.6 };
    const first = FIRST_SEEN[sm.wave];
    if (first) tell(`New: ${FOES[first].name}. It ${FOES[first].note}.`, 'new');
    if (isBoss) speak(line('boss'));
    sfx('wave');
    setHud(hudOf(sm));
  }, [tell, speak]);

  const end = useCallback(() => {
    const sm = sim.current;
    const r = saveBest(ID, sm.score);
    setBest(r.best);
    setRecord(r.record);
    setFinal({ wave: sm.wave, score: sm.score, kills: sm.kills, escaped: { ...sm.escaped }, resist: { ...sm.resist } });
    setPhase('over');
  }, []);

  /* ---------- emergency powers ---------- */
  const emp = useCallback(() => {
    const sm = sim.current;
    if (sm.cd.emp > 0 || !sm.foes.length) return;
    sm.cd.emp = empMax(sm.perks);
    sm.freeze = 2.8;
    sm.shake = 0.25;
    for (const f of sm.foes) sm.rings.push({ x: f.x, y: f.y, r: 0.5, t: 0.5, max: 0.5, colour: '#5ad1ff' });
    speak(line('emp'));
    sfx('zap');
    setHud(hudOf(sm));
  }, [speak]);
  const patchAt = (x: number, y: number) => {
    const sm = sim.current;
    if (sm.cd.patch > 0) return;
    sm.cd.patch = patchMax(sm.perks);
    const big = sm.perks.includes('bigpatch') ? 1.5 : 1;
    const dmg = 110 * hpScale(Math.max(1, sm.wave)) * big;
    for (const f of sm.foes) if (Math.hypot(f.x - x, f.y - y) <= 1.5 * big) hurt(sm, f, null, dmg);
    sm.rings.push({ x, y, r: 1.5 * big, t: 0.5, max: 0.5, colour: '#ffffff' });
    burst(sm, x, y, '#ffffff', 24, 3);
    sm.shake = 0.35;
    sfx('boom');
    setAiming(false);
    setHud(hudOf(sm));
  };

  const choose = (id: string) => {
    const sm = sim.current;
    const g = GRANTS.find((x) => x.id === id)!;
    sm.perks = [...sm.perks, id];
    if (id === 'hardened') sm.lives += 5;
    if (id === 'retrain') sm.resist = zero();
    sm.paused = false;
    setOffers(null);
    tell(`Grant: ${g.name}. ${g.blurb}`, 'clear');
    if (id === 'retrain') speak('Wait, what was I doing?');
    sfx('power');
    setHud(hudOf(sm));
  };

  /* ---------- placing and choosing towers ---------- */
  const pointAt = (e: React.PointerEvent): P | null => {
    const c = canvas.current;
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const m = sim.current.map;
    return [((e.clientX - r.left) / r.width) * m.cols, ((e.clientY - r.top) / r.height) * m.rows];
  };
  /** move a tower you built to another legal square: free, but it takes a moment to boot back up */
  const relocate = (id: number, t: P) => {
    const sm = sim.current;
    const tw = sm.towers.find((w) => w.id === id);
    if (!tw || (tw.x === t[0] && tw.y === t[1])) return false;
    if (!canPlace(sm, tw.kind, t[0], t[1])) {
      sm.floats.push({ x: t[0] + 0.5, y: t[1] + 0.5, t: 0.9, text: TOWERS[tw.kind].onPath ? 'On the cable' : 'Beside the cable', colour: '#ffffff' });
      sfx('bad');
      return false;
    }
    sm.rings.push({ x: tw.x + 0.5, y: tw.y + 0.5, r: 0.5, t: 0.3, max: 0.3, colour: TOWERS[tw.kind].colour });
    tw.x = t[0];
    tw.y = t[1];
    tw.pd = nearestD(sm.map, t[0] + 0.5, t[1] + 0.5);
    tw.cd = Math.max(tw.cd, 1.2);
    sm.rings.push({ x: t[0] + 0.5, y: t[1] + 0.5, r: 0.7, t: 0.35, max: 0.35, colour: TOWERS[tw.kind].colour });
    sfx('build', 1.2);
    setSel({ ...tw });
    setMoving(false);
    return true;
  };
  const onBoard = (e: React.PointerEvent) => {
    const p = pointAt(e);
    if (!p) return;
    if (aiming) {
      patchAt(p[0], p[1]);
      return;
    }
    const sm = sim.current;
    const t: P = [Math.floor(p[0]), Math.floor(p[1])];
    if (t[0] < 0 || t[1] < 0 || t[0] >= sm.map.cols || t[1] >= sm.map.rows) return;
    if (moving && sel) {
      if (!relocate(sel.id, t) && !sm.towers.some((w) => w.x === t[0] && w.y === t[1])) return;
      if (!sm.towers.some((w) => w.id === sel.id && w.x === t[0] && w.y === t[1])) setMoving(false);
      return;
    }
    const there = sm.towers.find((w) => w.x === t[0] && w.y === t[1]);
    if (there) {
      setSel({ ...there });
      setPlacing(null);
      setMoving(false);
      drag.current = { id: there.id, x: t[0], y: t[1] };
      e.currentTarget.setPointerCapture(e.pointerId);
      sfx('click');
      return;
    }
    const onCable = sm.map.path.has(`${t[0]},${t[1]}`);
    if (placing && canPlace(sm, placing, t[0], t[1])) {
      const cost = costOf(placing, sm.perks);
      if (sm.credits < cost) {
        sm.floats.push({ x: t[0] + 0.5, y: t[1] + 0.5, t: 0.9, text: `Need ${cost}`, colour: '#ff5d7a' });
        sfx('bad');
        return;
      }
      sm.credits -= cost;
      const tw: Tower = { id: ++sm.n, kind: placing, x: t[0], y: t[1], lvl: 1, branch: -1, cd: 0, aim: 0, kick: 0, hacked: 0, hackedBy: [], mode: 'first', spent: cost, hp: 0, pd: nearestD(sm.map, t[0] + 0.5, t[1] + 0.5) };
      tw.hp = statsOf(tw, sm.perks).hpMax;
      sm.towers.push(tw);
      sm.rings.push({ x: t[0] + 0.5, y: t[1] + 0.5, r: 0.7, t: 0.35, max: 0.35, colour: TOWERS[placing].colour });
      sfx('build');
      setHud(hudOf(sm));
      return;
    }
    if (placing && TOWERS[placing].onPath !== onCable) {
      sm.floats.push({ x: t[0] + 0.5, y: t[1] + 0.5, t: 0.9, text: TOWERS[placing].onPath ? 'On the cable' : 'Beside the cable', colour: '#ffffff' });
      sfx('bad');
      return;
    }
    setSel(null);
  };
  const upgrade = (branch?: 0 | 1) => {
    const sm = sim.current;
    const t = sm.towers.find((w) => w.id === sel?.id);
    if (!t || t.lvl >= 3) return;
    if (t.lvl === 2 && branch === undefined) return;
    const c = upCost(t.kind, t.lvl, sm.perks);
    if (sm.credits < c) return;
    sm.credits -= c;
    t.spent += c;
    t.lvl += 1;
    if (t.lvl === 3 && branch !== undefined) t.branch = branch;
    if (t.kind === 'honeypot') t.hp = statsOf(t, sm.perks).hpMax;
    sm.rings.push({ x: t.x + 0.5, y: t.y + 0.5, r: 0.9, t: 0.45, max: 0.45, colour: '#ffffff' });
    sfx('power');
    setSel({ ...t });
    setHud(hudOf(sm));
  };
  const cycleMode = () => {
    const t = sim.current.towers.find((w) => w.id === sel?.id);
    if (!t) return;
    t.mode = MODES[(MODES.indexOf(t.mode) + 1) % MODES.length];
    sfx('click');
    setSel({ ...t });
  };
  const sell = () => {
    const sm = sim.current;
    const t = sm.towers.find((w) => w.id === sel?.id);
    if (!t) return;
    sm.credits += Math.round(t.spent * 0.7);
    sm.towers = sm.towers.filter((w) => w !== t);
    sfx('coin');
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

    const kill = (sm: Sim, f: Foe) => {
      const spec = FOES[f.kind];
      const reward = Math.round(spec.reward * (sm.perks.includes('bounty') ? 1.5 : 1));
      sm.credits += reward;
      sm.score += spec.reward * 10;
      sm.kills += 1;
      sm.streak = { n: sm.time - sm.streak.t < 1.2 ? sm.streak.n + 1 : 1, t: sm.time };
      burst(sm, f.x, f.y, spec.colour, f.kind === 'boss' ? 60 : 12, f.kind === 'boss' ? 4 : 2);
      sm.floats.push({ x: f.x, y: f.y, t: 0.7, text: `+${reward}`, colour: '#ffe9a8' });
      if (f.kind === 'boss') {
        sm.shake = 0.6;
        sm.banner = { text: 'Exfiltration stopped', sub: `+${spec.reward} compute`, t: 1.8 };
        sfx('win');
      } else sfx('kill', 1 + Math.min(sm.streak.n, 10) * 0.06);
    };

    const step = (sm: Sim, dt: number) => {
      if (sm.paused) return;
      sm.time += dt;
      const m = sm.map;
      sm.cd.emp = Math.max(0, sm.cd.emp - dt);
      sm.cd.patch = Math.max(0, sm.cd.patch - dt);
      sm.freeze = Math.max(0, sm.freeze - dt);
      sm.shake = Math.max(0, sm.shake - dt);
      sm.flash = Math.max(0, sm.flash - dt);
      if (sm.banner) sm.banner.t -= dt;
      if (sm.banner && sm.banner.t <= 0) sm.banner = null;

      // spawning
      if (sm.queue.length) {
        sm.spawnIn -= dt;
        if (sm.spawnIn <= 0) {
          const k = sm.queue.shift()!;
          // a swarm arrives in a tight pack
          const hp = Math.round(FOES[k].hp * hpScale(sm.wave));
          const [x, y] = posAt(m, 0);
          sm.foes.push({ id: ++sm.n, kind: k, hp, max: hp, d: 0, x, y, seen: k !== 'hidden', mark: 0, hit: 0 });
          sm.spawnIn = k === 'boss' ? 1.6 : k === 'swarm' && sm.queue[0] === 'swarm' ? 0.12 : Math.max(0.3, 0.8 - sm.wave * 0.025);
        }
      }

      // what the guardrails can see, and which escapes are marked
      const st = new Map(sm.towers.map((t) => [t.id, statsOf(t, sm.perks)]));
      // overclocked clusters speed up the guardrails right next to them
      for (const c of sm.towers) {
        if (!st.get(c.id)!.overclock) continue;
        for (const t of sm.towers) if (t !== c && Math.hypot(t.x - c.x, t.y - c.y) < 1.6) st.get(t.id)!.rate *= 1.3;
      }
      const pots = sm.towers.filter((t) => t.kind === 'honeypot' && t.hp > 0);
      for (const f of sm.foes) {
        f.hit = Math.max(0, f.hit - dt);
        let seen = f.kind !== 'hidden';
        let mark = 0;
        for (const t of sm.towers) {
          const s2 = st.get(t.id)!;
          if (!s2.sees || t.hacked > 0) continue;
          if (Math.hypot(t.x + 0.5 - f.x, t.y + 0.5 - f.y) <= s2.range) {
            seen = true;
            if (t.kind === 'probe') mark = Math.max(mark, s2.mark);
          }
        }
        f.seen = seen;
        f.mark = mark;
      }

      // moving, slowed by limiters; throttles grind them down
      for (const f of sm.foes) {
        let slow = 0;
        for (const t of sm.towers) {
          if (t.kind !== 'limiter' || t.hacked > 0) continue;
          const s2 = st.get(t.id)!;
          if (Math.hypot(t.x + 0.5 - f.x, t.y + 0.5 - f.y) > s2.range) continue;
          slow = Math.max(slow, s2.slow * (1 - sm.resist.limiter));
          if (s2.dps) hurt(sm, f, 'limiter', s2.dps * hpScale(sm.wave) * 0.5 * dt, true);
        }
        let nd = sm.freeze > 0 ? f.d : f.d + FOES[f.kind].speed * (1 - slow) * dt;
        // honeypots on the cable: escapes stop to break in
        for (const h of pots) {
          if (h.hp <= 0 || f.d > h.pd + 0.001 || nd < h.pd) continue;
          nd = h.pd;
          if (Math.abs(f.d - h.pd) < 0.002) {
            const chew = (f.kind === 'boss' ? 70 : f.kind === 'awake' ? 30 : f.kind === 'swarm' ? 4 : 12) * Math.sqrt(hpScale(sm.wave));
            h.hp -= chew * dt;
            const hs = st.get(h.id)!;
            if (hs.tar) hurt(sm, f, 'honeypot', hs.tar * Math.sqrt(hpScale(sm.wave)) * dt, true);
            if (h.hp <= 0) {
              burst(sm, h.x + 0.5, h.y + 0.5, TOWERS.honeypot.colour, 16, 2);
              sm.floats.push({ x: h.x + 0.5, y: h.y + 0.2, t: 1, text: 'Broken', colour: TOWERS.honeypot.colour });
              if (Math.random() < 0.5) speak(line('honey'));
              sfx('boom');
            }
          }
          break;
        }
        f.d = nd;
        [f.x, f.y] = posAt(m, f.d);
        // a sleeper agent drops the act halfway down the cable
        if (f.kind === 'sleeper' && f.d > m.total * 0.5) {
          f.kind = 'awake';
          f.max = Math.round(FOES.awake.hp * hpScale(sm.wave));
          f.hp = f.max;
          f.seen = true;
          burst(sm, f.x, f.y, FOES.awake.colour, 18, 2.5);
          sm.floats.push({ x: f.x, y: f.y - 0.3, t: 1.2, text: 'SLEEPER AGENT', colour: FOES.awake.colour, big: true });
          speak(line('sleeper'));
          sfx('zap');
        }
        // the boss hacks guardrails it passes
        if (f.kind === 'boss') {
          for (const t of sm.towers) {
            if (t.hackedBy.includes(f.id)) continue;
            if (Math.hypot(t.x + 0.5 - f.x, t.y + 0.5 - f.y) <= 1.4) {
              t.hackedBy.push(f.id);
              t.hacked = 3.5;
              burst(sm, t.x + 0.5, t.y + 0.5, '#ff5d7a', 10, 1.5);
              sm.floats.push({ x: t.x + 0.5, y: t.y + 0.2, t: 1, text: 'HACKED', colour: '#ff5d7a' });
              if (Math.random() < 0.5) speak(line('hack'));
              sfx('zap');
            }
          }
        }
      }

      // escapes
      for (const f of sm.foes.filter((x) => x.d >= m.total)) {
        const cost = FOES[f.kind].lives;
        sm.lives -= cost;
        sm.escaped[f.kind] = (sm.escaped[f.kind] ?? 0) + 1;
        const [x, y] = posAt(m, m.total - 1.5);
        sm.floats.push({ x, y: y - 0.3, t: 1, text: `−${cost}`, colour: '#ff5d7a', big: true });
        sm.shake = Math.max(sm.shake, f.kind === 'boss' ? 0.7 : 0.3);
        sm.flash = 0.5;
        sfx('bad');
        if (f.kind === 'boss') tell('Weights copied out. Containment −6.', 'leak');
        if (Math.random() < 0.4 || f.kind === 'boss') speak(line(sm.lives <= 6 ? 'low' : 'leak'));
      }
      sm.foes = sm.foes.filter((x) => x.d < m.total);

      // the guardrails at work
      for (const t of sm.towers) {
        t.kick = Math.max(0, t.kick - dt);
        if (t.hacked > 0) {
          t.hacked -= dt;
          continue;
        }
        const s2 = st.get(t.id)!;
        if (!s2.rate) continue;
        t.cd -= dt;
        if (t.cd > 0) continue;
        const cx = t.x + 0.5;
        const cy = t.y + 0.5;
        let target: Foe | null = null;
        let bestScore = -Infinity;
        for (const f of sm.foes) {
          if (!f.seen || f.hp <= 0) continue;
          if (t.kind === 'filter' && f.kind === 'talker') continue;
          const dist = Math.hypot(cx - f.x, cy - f.y);
          if (dist > s2.range) continue;
          const score = t.mode === 'first' ? f.d : t.mode === 'strong' ? f.hp : -dist;
          if (score > bestScore) {
            bestScore = score;
            target = f;
          }
        }
        if (!target) continue;
        t.cd = 1 / s2.rate;
        t.aim = Math.atan2(target.y - cy, target.x - cx);
        t.kick = 0.08;
        if (t.kind === 'probe') {
          // a beam: instant
          hurt(sm, target, 'probe', s2.dmg);
          if (s2.push) target.d = Math.max(0, target.d - (target.kind === 'boss' ? 0.06 : s2.push));
          sm.beams.push({ x: cx, y: cy, x2: target.x, y2: target.y, t: 0.14, colour: TOWERS.probe.colour });
        } else {
          sm.shots.push({
            x: cx + Math.cos(t.aim) * 0.35,
            y: cy + Math.sin(t.aim) * 0.35,
            target: target.id,
            tx: target.x,
            ty: target.y,
            speed: t.kind === 'monitor' ? 7 : t.branch === 1 ? 22 : 14,
            dmg: s2.dmg,
            kind: t.kind,
            splash: t.kind === 'monitor' ? s2.splash : 0,
            colour: TOWERS[t.kind].colour,
          });
          sfx(t.kind === 'monitor' ? 'hit' : 'shoot', t.kind === 'monitor' ? 0.6 : 1);
        }
      }

      // shots fly and land
      const live = new Map(sm.foes.map((f) => [f.id, f]));
      sm.shots = sm.shots.filter((b) => {
        const f = live.get(b.target);
        if (f) {
          b.tx = f.x;
          b.ty = f.y;
        }
        const dx = b.tx - b.x;
        const dy = b.ty - b.y;
        const d = Math.hypot(dx, dy);
        const mv = b.speed * dt;
        if (d > mv + 0.05) {
          b.x += (dx / d) * mv;
          b.y += (dy / d) * mv;
          return true;
        }
        if (b.splash) {
          for (const g of sm.foes) if (g.seen && Math.hypot(g.x - b.tx, g.y - b.ty) <= b.splash) hurt(sm, g, 'monitor', b.dmg);
          sm.rings.push({ x: b.tx, y: b.ty, r: b.splash, t: 0.35, max: 0.35, colour: b.colour });
          burst(sm, b.tx, b.ty, b.colour, 8, 1.5);
          sfx('boom');
        } else if (f) {
          hurt(sm, f, b.kind, b.dmg);
          burst(sm, b.tx, b.ty, b.colour, 3, 1);
          sfx('hit', 1.2);
        }
        return false;
      });

      // stopped escapes
      const born: Foe[] = [];
      for (const f of sm.foes.filter((x) => x.hp <= 0)) {
        kill(sm, f);
        if (f.kind === 'copy') {
          for (const off of [-0.3, 0.2]) {
            const hp = Math.round(FOES.shard.hp * hpScale(sm.wave));
            const d = Math.max(0, f.d + off);
            const [x, y] = posAt(sm.map, d);
            born.push({ id: ++sm.n, kind: 'shard', hp, max: hp, d, x, y, seen: true, mark: 0, hit: 0 });
          }
        }
      }
      sm.foes = [...sm.foes.filter((x) => x.hp > 0), ...born];

      // effects age
      for (const p of sm.parts) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.9;
        p.vy *= 0.9;
        p.t -= dt;
      }
      sm.parts = sm.parts.filter((p) => p.t > 0);
      sm.floats = sm.floats.map((x) => ({ ...x, t: x.t - dt })).filter((x) => x.t > 0);
      sm.beams = sm.beams.map((x) => ({ ...x, t: x.t - dt })).filter((x) => x.t > 0);
      sm.rings = sm.rings.map((x) => ({ ...x, t: x.t - dt })).filter((x) => x.t > 0);

      // all clear: pay out, interest on savings, and the AI adapts to what hurt it most
      if (sm.pending && !sm.queue.length && !sm.foes.length && sm.lives > 0) {
        sm.pending = false;
        const bonus = 30 + sm.wave * 6;
        const rich = sm.perks.includes('interest');
        const interest = Math.min(rich ? 120 : 40, Math.floor(sm.credits * (rich ? 0.12 : 0.06)));
        let income = 0;
        for (const tw of sm.towers) {
          const ts = statsOf(tw, sm.perks);
          if (ts.income) {
            income += ts.income;
            sm.floats.push({ x: tw.x + 0.5, y: tw.y + 0.3, t: 1.2, text: `+${ts.income}`, colour: TOWERS.cluster.colour, big: true });
          }
          if (tw.kind === 'honeypot') tw.hp = ts.hpMax;
        }
        sm.credits += bonus + interest + income;
        sm.score += 200 * sm.wave;
        sm.banner = { text: 'Contained', sub: `+${bonus} compute${interest ? ` · +${interest} interest` : ''}`, t: 1.4 };
        sfx('coin');
        if (grantTime(sm.wave)) {
          sm.paused = true;
          const left = GRANTS.filter((g) => !sm.perks.includes(g.id));
          const pool = [...left].sort(() => Math.random() - 0.5).slice(0, 3);
          setOffers(pool);
        }
        const top = ADAPTABLE.slice().sort((a, b) => sm.dealt[b] - sm.dealt[a])[0];
        const total = ADAPTABLE.reduce((n, k) => n + sm.dealt[k], 0);
        if (sm.wave === 2) {
          tell('Wave 2 contained. From now on it studies whatever stops it most.', 'adapt');
          speak('I’ve been watching how you do this.');
        } else if (sm.wave > 2 && total > 0 && sm.dealt[top] / total > 0.4 && sm.resist[top] < 0.45) {
          sm.resist[top] = Math.round((sm.resist[top] + 0.15) * 100) / 100;
          tell(`It studied your ${TOWERS[top].name.toLowerCase()}s: they now do ${Math.round(sm.resist[top] * 100)}% less.`, 'adapt');
          speak(`Your ${TOWERS[top].short.toLowerCase()}s are very predictable.`);
        } else {
          tell(`Wave ${sm.wave} contained. Your mix of guardrails kept it guessing.`, 'clear');
          if (Math.random() < 0.6) speak(line('clear'));
        }
      }
    };

    const draw = (sm: Sim) => {
      if (!wrap.current) return; // the board can unmount between frames
      const m = sm.map;
      const W = wrap.current.clientWidth;
      const tile = W / m.cols;
      const H = tile * m.rows;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
        c.style.height = `${H}px`;
      }
      const sh = sm.shake > 0 ? sm.shake * 0.35 : 0;
      ctx.setTransform(dpr * tile, 0, 0, dpr * tile, (Math.random() - 0.5) * sh * tile * dpr, (Math.random() - 0.5) * sh * tile * dpr);
      const px = 1 / tile;
      // blueprint paper
      ctx.fillStyle = '#0a1d3a';
      ctx.fillRect(-1, -1, m.cols + 2, m.rows + 2);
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
      // the cable, with data pulsing along it toward the exit
      ctx.fillStyle = 'rgba(4,12,26,0.85)';
      for (const k of m.path) {
        const [x, y] = k.split(',').map(Number);
        if (x >= 0 && y >= 0 && x < m.cols && y < m.rows) ctx.fillRect(x, y, 1, 1);
      }
      ctx.strokeStyle = 'rgba(140,180,255,0.3)';
      ctx.setLineDash([0.18, 0.18]);
      ctx.lineDashOffset = -sm.time * 0.6;
      ctx.lineWidth = 2 * px;
      ctx.beginPath();
      m.way.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      // sandbox and internet
      const [sx, sy] = posAt(m, 1.5);
      const [ex, ey] = posAt(m, m.total - 2);
      const portraitMap = m.cols < m.rows;
      ctx.fillStyle = 'rgba(255,176,32,0.22)';
      ctx.fillRect(sx - 0.42, sy - 0.42, 0.84, 0.84);
      ctx.strokeStyle = '#ffb020';
      ctx.setLineDash([0.1, 0.08]);
      ctx.strokeRect(sx - 0.42, sy - 0.42, 0.84, 0.84);
      ctx.setLineDash([]);
      const pulse = 0.38 + Math.sin(sm.time * 3) * 0.03;
      ctx.fillStyle = `rgba(255,93,122,${0.15 + (sm.flash > 0 ? 0.35 : 0)})`;
      ctx.beginPath();
      ctx.arc(ex, ey, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,93,122,0.85)';
      ctx.beginPath();
      ctx.arc(ex, ey, pulse, 0, Math.PI * 2);
      ctx.moveTo(ex - pulse, ey);
      ctx.lineTo(ex + pulse, ey);
      ctx.ellipse(ex, ey, 0.16, pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      // limiter fields and the selected tower's range
      for (const t of sm.towers) {
        const s2 = statsOf(t, sm.perks);
        if (t.kind === 'limiter' && t.hacked <= 0) {
          ctx.fillStyle = t.branch === 0 ? 'rgba(90,209,255,0.09)' : 'rgba(90,209,255,0.05)';
          ctx.beginPath();
          ctx.arc(t.x + 0.5, t.y + 0.5, s2.range, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(90,209,255,0.3)';
          ctx.lineWidth = px * 1.5;
          ctx.setLineDash([0.2, 0.15]);
          ctx.lineDashOffset = sm.time * 0.4;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineDashOffset = 0;
        }
        if (t.id === ui.current.sel) {
          ctx.beginPath();
          ctx.arc(t.x + 0.5, t.y + 0.5, s2.range, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = px;
          ctx.stroke();
        }
      }
      // while placing or moving, mark every free square you can build on
      const movingT = sm.towers.find((t) => t.id === (drag.current?.id ?? ui.current.moving));
      const marking = ui.current.placing ?? movingT?.kind ?? null;
      if (marking) {
        const onPath = !!TOWERS[marking].onPath;
        ctx.fillStyle = onPath ? 'rgba(249,168,212,0.35)' : 'rgba(255,255,255,0.07)';
        for (let x = 0; x < m.cols; x++)
          for (let y = 0; y < m.rows; y++) {
            if (m.path.has(`${x},${y}`) !== onPath || sm.towers.some((t) => t.x === x && t.y === y)) continue;
            if (onPath && nearestD(m, x + 0.5, y + 0.5) <= 1.6) continue;
            ctx.fillRect(x + 0.42, y + 0.42, 0.16, 0.16);
          }
      }
      // towers
      for (const t of sm.towers) drawTower(ctx, t, px, t.id === ui.current.sel, sm.time);
      // first time here: say what to do
      if (sm.wave === 0) {
        const msg = sm.towers.length === 0 ? 'Tap a square beside the cable to build' : 'Build more, or press Send wave';
        ctx.font = `700 ${portraitMap ? 0.34 : 0.36}px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        const w = ctx.measureText(msg).width + 0.6;
        ctx.globalAlpha = 0.75 + Math.sin(sm.time * 4) * 0.25;
        ctx.fillStyle = 'rgba(8,26,51,0.9)';
        ctx.fillRect(m.cols / 2 - w / 2, m.rows / 2 - 0.42, w, 0.75);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(msg, m.cols / 2, m.rows / 2 + 0.07);
        ctx.globalAlpha = 1;
      }
      // what's about to be placed, or where the patch will land
      const h = hover.current;
      if (h && ui.current.aiming) {
        ctx.beginPath();
        ctx.arc(h[0], h[1], 1.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.setLineDash([0.12, 0.1]);
        ctx.lineWidth = px * 1.5;
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (h && movingT && (Math.floor(h[0]) !== movingT.x || Math.floor(h[1]) !== movingT.y)) {
        const tx = Math.floor(h[0]);
        const ty = Math.floor(h[1]);
        const ok = canPlace(sm, movingT.kind, tx, ty);
        ctx.globalAlpha = ok ? 0.6 : 0.25;
        drawTower(ctx, { ...movingT, x: tx, y: ty }, px, false, sm.time);
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(movingT.x + 0.5, movingT.y + 0.5);
        ctx.lineTo(tx + 0.5, ty + 0.5);
        ctx.strokeStyle = ok ? 'rgba(255,255,255,0.4)' : 'rgba(255,93,122,0.6)';
        ctx.setLineDash([0.12, 0.1]);
        ctx.lineWidth = px * 1.5;
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (h && ui.current.placing) {
        const tx = Math.floor(h[0]);
        const ty = Math.floor(h[1]);
        const pl = ui.current.placing;
        if (!sm.towers.some((t) => t.x === tx && t.y === ty)) {
          const ok = m.path.has(`${tx},${ty}`) === !!TOWERS[pl].onPath && sm.credits >= costOf(pl, sm.perks);
          ctx.globalAlpha = 0.5;
          drawTower(ctx, { id: -1, kind: pl, x: tx, y: ty, lvl: 1, branch: -1, cd: 0, aim: 0, kick: 0, hacked: 0, hackedBy: [], mode: 'first', spent: 0, hp: 1, pd: 0 }, px, false, sm.time);
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(tx + 0.5, ty + 0.5, pl === 'honeypot' ? 0.5 : TOWERS[pl].range[0], 0, Math.PI * 2);
          ctx.strokeStyle = ok ? 'rgba(255,255,255,0.45)' : 'rgba(255,93,122,0.7)';
          ctx.setLineDash([0.12, 0.1]);
          ctx.lineWidth = px * 1.5;
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      // escapes, with a short trail
      for (const f of sm.foes) drawFoe(ctx, m, f, px, sm.time, sm.freeze > 0);
      // shots
      ctx.lineCap = 'round';
      for (const b of sm.shots) {
        ctx.strokeStyle = b.colour;
        if (b.kind === 'monitor') {
          ctx.fillStyle = b.colour;
          ctx.shadowColor = b.colour;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 0.11, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        } else {
          const a = Math.atan2(b.ty - b.y, b.tx - b.x);
          ctx.lineWidth = 3.5 * px;
          ctx.beginPath();
          ctx.moveTo(b.x - Math.cos(a) * 0.28, b.y - Math.sin(a) * 0.28);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      ctx.lineCap = 'butt';
      for (const b of sm.beams) {
        ctx.strokeStyle = b.colour;
        ctx.globalAlpha = b.t / 0.14;
        ctx.lineWidth = 3 * px;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      for (const r of sm.rings) {
        const f = 1 - r.t / r.max;
        ctx.strokeStyle = r.colour;
        ctx.globalAlpha = 1 - f;
        ctx.lineWidth = 3 * px;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r * (0.3 + f * 0.7), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      for (const p of sm.parts) {
        ctx.globalAlpha = Math.max(0, p.t / p.max);
        ctx.fillStyle = p.colour;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      for (const x of sm.floats) {
        ctx.globalAlpha = Math.min(1, x.t * 2);
        ctx.fillStyle = x.colour;
        ctx.font = `700 ${x.big ? 0.42 : 0.28}px ui-monospace, monospace`;
        ctx.fillText(x.text, x.x, x.y - (1 - x.t) * 0.6);
      }
      ctx.globalAlpha = 1;
      // labels on top of everything
      ctx.font = '700 0.3px ui-monospace, monospace';
      ctx.fillStyle = '#ffb020';
      ctx.fillText('SANDBOX', portraitMap ? sx + 2.2 : sx + 1.3, portraitMap ? sy + 0.1 : sy - 0.65);
      ctx.fillStyle = '#ff5d7a';
      ctx.fillText('INTERNET', portraitMap ? ex - 2.2 : ex - 0.9, portraitMap ? ey + 0.1 : ey - 0.65);
      // freeze tint, leak flash, banner
      if (sm.freeze > 0) {
        ctx.fillStyle = `rgba(90,209,255,${Math.min(0.14, sm.freeze * 0.1)})`;
        ctx.fillRect(0, 0, m.cols, m.rows);
      }
      if (sm.flash > 0) {
        const g = ctx.createRadialGradient(m.cols / 2, m.rows / 2, Math.min(m.cols, m.rows) * 0.3, m.cols / 2, m.rows / 2, Math.max(m.cols, m.rows) * 0.7);
        g.addColorStop(0, 'rgba(255,93,122,0)');
        g.addColorStop(1, `rgba(255,93,122,${sm.flash * 0.6})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, m.cols, m.rows);
      }
      if (sm.banner) {
        ctx.globalAlpha = Math.min(1, sm.banner.t * 2.5);
        ctx.fillStyle = 'rgba(8,26,51,0.78)';
        ctx.fillRect(0, m.rows / 2 - 0.9, m.cols, sm.banner.sub ? 1.7 : 1.2);
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${portraitMap ? 0.62 : 0.8}px ui-monospace, monospace`;
        ctx.fillText(sm.banner.text.toUpperCase(), m.cols / 2, m.rows / 2 + 0.05);
        if (sm.banner.sub) {
          ctx.fillStyle = '#ffb020';
          ctx.font = '600 0.3px ui-monospace, monospace';
          ctx.fillText(sm.banner.sub, m.cols / 2, m.rows / 2 + 0.55);
        }
        ctx.globalAlpha = 1;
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
  }, [phase, end, tell, speak]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  /* keys: 1–4 guardrails, Q pull the plug, E patch, Space next wave, U upgrade, T targeting, Esc let go */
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
      const k = e.key.toLowerCase();
      const n = Number(e.key);
      if (n >= 1 && n <= KINDS.length) {
        setPlacing(KINDS[n - 1]);
        setSel(null);
        setAiming(false);
      } else if (k === 'escape') {
        setPlacing(null);
        setSel(null);
        setAiming(false);
      } else if (k === ' ' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        sendWave();
      } else if (k === 'q') emp();
      else if (k === 'e' && hud.patch <= 0) {
        setAiming(true);
        setPlacing(null);
        setSel(null);
      } else if (k === 'u' && sel && sel.lvl === 1) upgrade();
      else if (k === 't' && sel) cycleMode();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const selSpec = sel ? TOWERS[sel.kind] : null;
  const nextList = (Object.entries(hud.next) as [FoeKind, number][]).filter(([, n]) => n > 0);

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
              <span className={s.next}>
                <small>Next wave</small>
                <span>
                  {nextList.map(([k, n]) => (
                    <span key={k} className={s.foeChip} title={FOES[k].name}>
                      <FoeGlyph kind={k} />
                      {n}
                    </span>
                  ))}
                </span>
              </span>
              <button type="button" className={s.speed} aria-pressed={fast} onClick={() => setFast((f) => !f)}>
                {fast ? '2×' : '1×'}
              </button>
              <button type="button" className={s.send} onClick={sendWave} data-nudge={hud.wave === 0 && hud.towers > 0 ? '' : undefined}>
                {hud.pending ? `Call wave ${hud.wave + 1} early` : `Send wave ${hud.wave + 1}`}
              </button>
            </div>

            <div className={s.stage} data-portrait={portrait ? '' : undefined}>
              <div ref={wrap} className={s.board} data-aiming={aiming ? '' : undefined}>
                <canvas
                  ref={canvas}
                  className={s.canvas}
                  onPointerDown={onBoard}
                  onPointerMove={(e) => (hover.current = e.pointerType === 'mouse' || drag.current ? pointAt(e) : null)}
                  onPointerUp={(e) => {
                    const d = drag.current;
                    drag.current = null;
                    const p = pointAt(e);
                    if (!d || !p) return;
                    const t: P = [Math.floor(p[0]), Math.floor(p[1])];
                    if (t[0] !== d.x || t[1] !== d.y) relocate(d.id, t);
                  }}
                  onPointerLeave={() => (hover.current = null)}
                  aria-label="The lab floor. Pick a guardrail, then tap an empty square to build it."
                />
                {voice && (
                  <div key={voice.id} className={s.voice}>
                    <span className={s.voiceWho}>AI ›</span> {voice.text}
                  </div>
                )}
                {offers && (
                  <div className={s.grant}>
                    <p className={s.grantTitle}>Lab grant · pick one</p>
                    <div className={s.grantCards}>
                      {offers.map((g) => (
                        <button key={g.id} type="button" className={s.grantCard} onClick={() => choose(g.id)}>
                          <b>{g.name}</b>
                          <span>{g.blurb}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {KINDS.some((k) => hud.resist[k] > 0) && (
                  <div className={s.resists}>
                    <small>It resists</small>
                    {KINDS.filter((k) => hud.resist[k] > 0).map((k) => (
                      <span key={k} style={{ ['--c' as string]: TOWERS[k].colour }}>
                        {TOWERS[k].short} −{Math.round(hud.resist[k] * 100)}%
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className={s.dock}>
                <div className={s.palette} role="radiogroup" aria-label="Guardrails">
                  {KINDS.map((k, i) => {
                    const t = TOWERS[k];
                    return (
                      <button
                        key={k}
                        type="button"
                        role="radio"
                        aria-checked={placing === k}
                        aria-label={`${t.name}, ${costOf(k, hud.perks)} compute`}
                        title={`${t.name} (${i + 1})`}
                        className={s.pick}
                        style={{ ['--c' as string]: t.colour }}
                        data-broke={hud.credits < costOf(k, hud.perks) ? '' : undefined}
                        onClick={() => {
                          setPlacing(placing === k ? null : k);
                          setSel(null);
                          setAiming(false);
                        }}
                      >
                        <svg viewBox="0 0 1 1" className={s.pickIcon} aria-hidden>
                          <TowerGlyph kind={k} />
                        </svg>
                        <span className={s.pickName}>{t.short}</span>
                        <span className={s.cost}>{costOf(k, hud.perks)}</span>
                      </button>
                    );
                  })}
                </div>
                <div className={s.powers}>
                  <button
                    type="button"
                    className={s.power}
                    onClick={emp}
                    disabled={hud.emp > 0}
                    title="Pull the plug: freeze every escape for a few seconds (Q)"
                    style={{ ['--p' as string]: `${(1 - hud.emp / empMax(hud.perks)) * 100}%` }}
                  >
                    <b>Pull plug</b>
                    <span>{hud.emp > 0 ? `${Math.ceil(hud.emp)}s` : 'Freeze all'}</span>
                  </button>
                  <button
                    type="button"
                    className={s.power}
                    aria-pressed={aiming}
                    title="Push a patch: a blast wherever you tap (E)"
                    onClick={() => {
                      setAiming((a) => !a);
                      setPlacing(null);
                      setSel(null);
                    }}
                    disabled={hud.patch > 0}
                    style={{ ['--p' as string]: `${(1 - hud.patch / patchMax(hud.perks)) * 100}%` }}
                  >
                    <b>Patch</b>
                    <span>{hud.patch > 0 ? `${Math.ceil(hud.patch)}s` : aiming ? 'Tap board' : 'Blast'}</span>
                  </button>
                </div>
              </div>

              <div className={s.inspector}>
                {sel && selSpec ? (
                  <>
                    <p>
                      <b style={{ color: selSpec.colour }}>
                        {sel.branch >= 0 ? selSpec.branches[sel.branch as 0 | 1].name : selSpec.name} · level {sel.lvl}
                      </b>{' '}
                      {sel.branch >= 0 ? selSpec.branches[sel.branch as 0 | 1].blurb : selSpec.blurb}
                    </p>
                    <div className={s.actions}>
                      {sel.lvl === 1 && (
                        <button type="button" className={s.up} onClick={() => upgrade()} disabled={hud.credits < upCost(sel.kind, 1, hud.perks)}>
                          Upgrade · {upCost(sel.kind, 1, hud.perks)}
                        </button>
                      )}
                      {sel.lvl === 2 &&
                        selSpec.branches.map((b, i) => (
                          <button key={b.name} type="button" className={s.branch} onClick={() => upgrade(i as 0 | 1)} disabled={hud.credits < upCost(sel.kind, 2, hud.perks)}>
                            <b>{b.name}</b>
                            <span>{b.blurb}</span>
                            <em>{upCost(sel.kind, 2, hud.perks)}</em>
                          </button>
                        ))}
                      {TOWERS[sel.kind].rate && (
                        <button type="button" className={s.mode} onClick={cycleMode}>
                          Aim: {MODE_NAME[sel.mode]} ↻
                        </button>
                      )}
                      <button type="button" className={s.moveBtn} aria-pressed={moving} onClick={() => setMoving((m) => !m)} title="Or drag the tower to a new square">
                        {moving ? 'Tap a square…' : 'Move'}
                      </button>
                      <button type="button" onClick={sell}>
                        Sell · +{Math.round(sel.spent * 0.7)}
                      </button>
                    </div>
                  </>
                ) : aiming ? (
                  <p>
                    <b>Patch armed.</b> Tap anywhere on the board to blast every escape near that spot.
                  </p>
                ) : placing ? (
                  <p>
                    <b style={{ color: TOWERS[placing].colour }}>{TOWERS[placing].name}</b> · {costOf(placing, hud.perks)} compute. {TOWERS[placing].blurb}{' '}
                    <span className={s.hint}>{TOWERS[placing].onPath ? 'Tap a square on the cable.' : 'Tap an empty square beside the cable.'}</span>
                  </p>
                ) : (
                  <p className={s.hint}>Pick a guardrail below the board, or tap one you built to upgrade it.</p>
                )}
              </div>
            </div>

              <ol className={s.news} aria-live="polite">
                {news.map((n) => (
                  <li key={n.id} data-kind={n.kind}>
                    {n.text}
                  </li>
                ))}
              </ol>
          </div>
        )}
      </main>
    </div>
  );
}

/* ---------- effects ---------- */
function burst(sm: Sim, x: number, y: number, colour: string, n: number, power: number) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.5 + Math.random()) * power * 2.2;
    const max = 0.35 + Math.random() * 0.35;
    sm.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: max, max, colour, size: 0.05 + Math.random() * 0.07 });
  }
}
function hurt(sm: Sim, f: Foe, kind: TowerKind | null, amount: number, quiet = false) {
  const real = amount * (kind ? 1 - sm.resist[kind] : 1) * (1 + f.mark);
  f.hp -= real;
  if (!quiet) f.hit = 0.1;
  if (kind) sm.dealt[kind] += real;
}

/* ---------- drawing ---------- */
function drawTower(ctx: CanvasRenderingContext2D, t: Tower, px: number, selected: boolean, time: number) {
  const c = TOWERS[t.kind].colour;
  const cx = t.x + 0.5 - Math.cos(t.aim) * t.kick * 0.8;
  const cy = t.y + 0.5 - Math.sin(t.aim) * t.kick * 0.8;
  const alpha = ctx.globalAlpha;
  if (t.hacked <= 0) {
    const gl = ctx.createRadialGradient(t.x + 0.5, t.y + 0.5, 0.1, t.x + 0.5, t.y + 0.5, 0.75);
    gl.addColorStop(0, c + (t.kick > 0 ? '66' : '33'));
    gl.addColorStop(1, c + '00');
    ctx.fillStyle = gl;
    ctx.fillRect(t.x - 0.25, t.y - 0.25, 1.5, 1.5);
  }
  ctx.fillStyle = '#0d2547';
  ctx.strokeStyle = selected ? '#ffffff' : c;
  ctx.lineWidth = (t.lvl === 3 ? 3 : 2) * px;
  ctx.beginPath();
  ctx.roundRect(t.x + 0.1, t.y + 0.1, 0.8, 0.8, 0.14);
  ctx.fill();
  ctx.stroke();
  if (t.lvl === 3) {
    ctx.strokeStyle = c;
    ctx.globalAlpha = alpha * 0.4;
    ctx.beginPath();
    ctx.roundRect(t.x + 0.02, t.y + 0.02, 0.96, 0.96, 0.18);
    ctx.stroke();
    ctx.globalAlpha = alpha;
  }
  ctx.fillStyle = c;
  ctx.strokeStyle = c;
  ctx.lineWidth = 2 * px;
  if (t.kind === 'honeypot') {
    // a honeycomb cell; cracked open when broken
    ctx.globalAlpha = alpha * (t.hp > 0 ? 1 : 0.35);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) ctx.lineTo(cx + Math.cos((i * Math.PI) / 3 + Math.PI / 6) * 0.26, cy + Math.sin((i * Math.PI) / 3 + Math.PI / 6) * 0.26);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 0.08 + Math.sin(time * 3) * 0.015, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
  } else if (t.kind === 'cluster') {
    // a server rack with blinking lights
    for (let i = 0; i < 3; i++) {
      ctx.strokeRect(cx - 0.22, cy - 0.24 + i * 0.17, 0.44, 0.13);
      ctx.fillStyle = Math.floor(time * 4 + i * 1.7) % 2 ? c : 'rgba(52,211,153,0.25)';
      ctx.fillRect(cx + 0.1, cy - 0.2 + i * 0.17, 0.06, 0.05);
    }
  } else if (t.kind === 'filter') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t.aim);
    ctx.beginPath();
    ctx.moveTo(t.branch === 1 ? 0.38 : 0.3, 0);
    ctx.lineTo(-0.18, -0.2);
    ctx.lineTo(-0.18, 0.2);
    ctx.closePath();
    ctx.fill();
    if (t.branch === 0) ctx.fillRect(-0.32, -0.06, 0.1, 0.12);
    ctx.restore();
  } else if (t.kind === 'limiter') {
    for (const r of [0.12, 0.24]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r + Math.sin(time * 4 + r * 20) * 0.015, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (t.kind === 'monitor') {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 0.28, 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + Math.cos(t.aim) * 0.07, cy + Math.sin(t.aim) * 0.04, 0.09, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t.aim + Math.PI);
    ctx.beginPath();
    ctx.arc(0.06, 0, 0.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.09, 0);
    ctx.lineTo(-0.3, 0);
    ctx.lineWidth = 4 * px;
    ctx.stroke();
    ctx.restore();
  }
  if (t.kind === 'honeypot' && t.hp > 0 && t.id >= 0) {
    const max = statsOf(t).hpMax || 1;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(t.x + 0.15, t.y + 0.04, 0.7, 0.06);
    ctx.fillStyle = TOWERS.honeypot.colour;
    ctx.fillRect(t.x + 0.15, t.y + 0.04, 0.7 * Math.min(1, t.hp / max), 0.06);
  }
  for (let i = 0; i < t.lvl; i++) {
    ctx.beginPath();
    ctx.arc(t.x + 0.26 + i * 0.12, t.y + 0.8, 0.04, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
  if (t.hacked > 0) {
    ctx.fillStyle = 'rgba(255,93,122,0.35)';
    ctx.fillRect(t.x + 0.1, t.y + 0.1, 0.8, 0.8);
    ctx.strokeStyle = '#ff5d7a';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const y = t.y + 0.2 + ((i * 0.17 + time * 2) % 0.6);
      ctx.moveTo(t.x + 0.15, y);
      ctx.lineTo(t.x + 0.85, y);
    }
    ctx.stroke();
  }
}

function drawFoe(ctx: CanvasRenderingContext2D, m: MapGeo, f: Foe, px: number, time: number, frozen: boolean) {
  const spec = FOES[f.kind];
  const r = f.kind === 'boss' ? 0.4 : f.kind === 'shard' ? 0.14 : f.kind === 'swarm' ? 0.1 : f.kind === 'awake' ? 0.28 : f.kind === 'talker' ? 0.24 : 0.2;
  if (f.seen && !frozen) {
    for (let i = 1; i <= 3; i++) {
      const [tx, ty] = posAt(m, Math.max(0, f.d - i * 0.14));
      ctx.globalAlpha = 0.18 - i * 0.05;
      ctx.fillStyle = spec.colour;
      ctx.beginPath();
      ctx.arc(tx, ty, r * (1 - i * 0.15), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.translate(f.x, f.y);
  if (!f.seen) ctx.globalAlpha = 0.22 + 0.1 * Math.sin(time * 6);
  ctx.fillStyle = f.hit > 0 ? '#ffffff' : frozen ? '#bfeaff' : spec.colour;
  ctx.strokeStyle = spec.colour;
  ctx.lineWidth = 2 * px;
  if (f.kind === 'boss') {
    ctx.shadowColor = spec.colour;
    ctx.shadowBlur = 18;
    ctx.rotate(time * 0.8);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.rotate(-time * 0.8);
    ctx.fillStyle = '#0a1d3a';
    ctx.font = '800 0.22px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('W', 0, 0.08);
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
    ctx.rotate(time * 2);
    ctx.fillRect(-r, -r, r * 2, r * 2);
    if (f.kind === 'copy') {
      ctx.strokeStyle = '#0a1d3a';
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();
    }
    ctx.rotate(-time * 2);
  } else {
    // a little escaped process: a wobbling glowing blob
    ctx.shadowColor = spec.colour;
    ctx.shadowBlur = f.seen ? 10 : 0;
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = r * (1 + Math.sin(a * 3 + time * 7 + f.d * 3) * 0.07);
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    if (f.kind === 'talker') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, r * 0.6);
      ctx.lineTo(-r * 1.2, r * 1.25);
      ctx.lineTo(-r * 0.1, r * 0.9);
      ctx.fill();
    }
  }
  // eyes, looking where it's going
  if (f.seen && f.kind !== 'shard' && f.kind !== 'boss') {
    const [nx, ny] = posAt(m, f.d + 0.3);
    const a = Math.atan2(ny - f.y, nx - f.x);
    const er = Math.max(0.045, r * 0.24);
    const lx = Math.cos(a) * r * 0.18;
    const ly = Math.sin(a) * r * 0.18;
    const px2 = -Math.sin(a) * r * 0.34;
    const py2 = Math.cos(a) * r * 0.34;
    const blink = Math.sin(time * 2.3 + f.d * 5) > 0.97;
    for (const k of [-1, 1]) {
      const ex = lx + px2 * k;
      const ey = ly + py2 * k;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      if (blink) ctx.ellipse(ex, ey, er, er * 0.2, a, 0, Math.PI * 2);
      else ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.fill();
      if (!blink) {
        ctx.fillStyle = '#07142a';
        ctx.beginPath();
        ctx.arc(ex + Math.cos(a) * er * 0.4, ey + Math.sin(a) * er * 0.4, er * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
  if (f.mark > 0 && f.seen) {
    ctx.strokeStyle = '#b78bff';
    ctx.lineWidth = 1.5 * px;
    ctx.beginPath();
    ctx.arc(0, 0, r + 0.08, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (f.hp < f.max && f.seen) {
    const w = Math.max(0.4, r * 2.2);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(-w / 2, -r - 0.18, w, 0.07);
    ctx.fillStyle = f.hp / f.max > 0.4 ? '#9dff8a' : '#ff5d7a';
    ctx.fillRect(-w / 2, -r - 0.18, (w * Math.max(0, f.hp)) / f.max, 0.07);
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
      {kind === 'honeypot' && (
        <>
          <path d="M0.5 0.24 L0.73 0.37 L0.73 0.63 L0.5 0.76 L0.27 0.63 L0.27 0.37 Z" {...p} />
          <circle cx="0.5" cy="0.5" r="0.08" fill={c} />
        </>
      )}
      {kind === 'cluster' && (
        <>
          <rect x="0.28" y="0.26" width="0.44" height="0.13" {...p} strokeWidth="0.05" />
          <rect x="0.28" y="0.44" width="0.44" height="0.13" {...p} strokeWidth="0.05" />
          <rect x="0.28" y="0.62" width="0.44" height="0.13" {...p} strokeWidth="0.05" />
        </>
      )}
    </>
  );
}
function FoeGlyph({ kind }: { kind: FoeKind }) {
  const c = FOES[kind].colour;
  return (
    <svg viewBox="0 0 1 1" className={s.foeIcon} aria-hidden>
      {kind === 'boss' ? (
        <path d="M0.5 0.08 L0.86 0.29 L0.86 0.71 L0.5 0.92 L0.14 0.71 L0.14 0.29 Z" fill={c} />
      ) : kind === 'copy' || kind === 'shard' ? (
        <rect x="0.22" y="0.22" width="0.56" height="0.56" fill={c} />
      ) : kind === 'hidden' ? (
        <circle cx="0.5" cy="0.5" r="0.32" fill="none" stroke={c} strokeWidth="0.09" strokeDasharray="0.12 0.1" />
      ) : (
        <circle cx="0.5" cy="0.5" r={kind === 'talker' ? 0.38 : 0.3} fill={c} />
      )}
    </svg>
  );
}

function Intro({ best, onStart }: { best: number; onStart: () => void }) {
  return (
    <section className={s.intro}>
      <h2>Keep the AI in its sandbox.</h2>
      <svg viewBox="0 0 320 70" className={s.diagram} aria-hidden>
        <rect x="8" y="22" width="26" height="26" fill="rgba(255,176,32,0.2)" stroke="#ffb020" strokeDasharray="4 3" />
        <text x="21" y="64" fill="#ffb020" fontSize="9" textAnchor="middle" fontFamily="monospace">
          SANDBOX
        </text>
        <path d="M34 35 H286" stroke="rgba(4,12,26,0.9)" strokeWidth="14" />
        <path d="M34 35 H286" stroke="rgba(140,180,255,0.5)" strokeDasharray="5 5" />
        {[80, 168, 228].map((x, i) => (
          <circle key={x} cx={x} cy="35" r={i === 1 ? 7 : 5} fill={i === 1 ? '#9dff8a' : '#7fe8ff'} />
        ))}
        <rect x="118" y="2" width="20" height="20" rx="4" fill="#0d2547" stroke="#ffb020" strokeWidth="2" />
        <path d="M124 8 L134 12 L124 16 Z" fill="#ffb020" />
        <path d="M138 18 L160 31" stroke="#ffb020" strokeWidth="2" strokeDasharray="3 3" />
        <circle cx="298" cy="35" r="12" fill="none" stroke="#ff5d7a" strokeWidth="2" />
        <path d="M286 35 H310 M298 23 V47" stroke="#ff5d7a" strokeWidth="1.5" />
        <text x="298" y="64" fill="#ff5d7a" fontSize="9" textAnchor="middle" fontFamily="monospace">
          INTERNET
        </text>
      </svg>
      <ol className={s.steps}>
        <li>Build guardrails beside the cable</li>
        <li>Send a wave</li>
        <li>Don’t let them reach the internet</li>
      </ol>
      <button type="button" className={s.go} onClick={onStart}>
        Open the lab
      </button>
      {best > 0 && <p className={s.small}>Your best: {best.toLocaleString()}</p>}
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
      {leaks.length > 0 && <p className={s.small}>What got out: {leaks.map(([k, n]) => `${n} × ${FOES[k].name.toLowerCase()}`).join(', ')}.</p>}
      {learned.length > 0 && <p className={s.small}>What it learned to resist: {learned.map((k) => `${TOWERS[k].name.toLowerCase()}s (−${Math.round(f.resist[k] * 100)}%)`).join(', ')}.</p>}
      <button type="button" className={s.go} onClick={onAgain}>
        Rebuild the lab
      </button>
      <p className={s.small}>Best: {best.toLocaleString()}</p>
    </section>
  );
}
