'use client';

/* Market Minute: sixty seconds, $10,000 of pretend money and one made-up company's stock. The price
   wanders on its own (calm stretches, trends, choppy patches), and headlines land a moment before the
   price reacts, so reading fast pays. Some headlines are rumours, and some rumours are false and snap
   back. Go long, go short or sit out; flip on 3× leverage if you're brave, but lose half your money and
   the margin call closes you out. At the bell you see your P&L, how you did against simply buying and
   holding, and the chart with every trade marked. Every company and headline here is invented. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, saveBest, setBarColours } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './MarketMinute.module.css';

const ID = 'market-minute';
const ROUND = 60;
const START_CASH = 10_000;
const FEE = 0.001;

/* ---------- the made-up companies ---------- */
interface Company {
  ticker: string;
  name: string;
  about: string;
  price: number;
  /** how jumpy it is, per √second */
  vol: number;
  good: string[];
  bad: string[];
}
const COMPANIES: Company[] = [
  {
    ticker: 'CRAM',
    name: 'Cram',
    about: 'A study app for students. Yes, the one from Sprint Planner.',
    price: 24,
    vol: 0.01,
    good: [
      'Cram hits a million students during finals',
      'Cram signs a deal with {n} universities',
      'Cram’s new flashcard AI goes viral on campus',
      'Teachers vote Cram the best study tool of the year',
      'Cram launches in {city} and tops the app charts',
      'Cram study streaks feature doubles daily users',
      'A school district rolls Cram out to every student',
    ],
    bad: [
      'Cram app crashes the night before exams',
      'Students find a free Cram clone',
      'Cram accidentally emails every user’s grades to everyone',
      'Summer break: Cram usage drops {pct}',
      'A university bans Cram during exams',
      'Cram’s AI tutor gives confidently wrong answers',
      'Cram loses its biggest school contract to {rival}',
    ],
  },
  {
    ticker: 'GPUX',
    name: 'GPU Exchange',
    about: 'Rents out graphics cards to AI labs. Very hyped.',
    price: 138,
    vol: 0.017,
    good: [
      'An AI lab pre-orders every GPUX chip for a year',
      'GPUX unveils a chip twice as fast as the last one',
      'GPUX opens a giant new data centre in {city}',
      'Every big AI model this year trained on GPUX',
      'GPUX demand outstrips supply for the {nth} quarter running',
      'GPUX wins a ${n} billion cloud contract',
    ],
    bad: [
      'GPUX data centre floods',
      'A rival chip beats GPUX in benchmarks',
      'GPUX chips found to overheat under load',
      'AI labs say they need {pct} fewer GPUs than planned',
      'Export rules block GPUX sales to {n} countries',
      'GPUX’s biggest customer starts making its own chips',
    ],
  },
  {
    ticker: 'BEAN',
    name: 'Bean There Coffee',
    about: 'A coffee chain. Usually calm. Usually.',
    price: 42,
    vol: 0.006,
    good: [
      'Bean There’s new cold brew sells out nationwide',
      'Bean There opens {n} new cafés',
      'Bean There’s pumpkin latte returns early',
      'Bean There loyalty app passes 10 million members',
      'Bean There lands a deal to serve coffee on {partner}',
      'A celebrity is photographed holding a Bean There cup',
    ],
    bad: [
      'Coffee bean prices double overnight',
      'Bean There baristas go on strike',
      'Health inspectors close {n} Bean There cafés',
      'Bean There’s new oat milk recipe is a flop',
      'A viral video shows a Bean There latte made with tap water',
      '{rival} opens a café next to every Bean There',
    ],
  },
  {
    ticker: 'MOON',
    name: 'Moonshot Rockets',
    about: 'Space start-up. Either the moon or the ground.',
    price: 9,
    vol: 0.022,
    good: [
      'Moonshot lands its rocket on the first try',
      'Moonshot wins a giant space agency contract',
      'Moonshot sells {n} seats on its first tourist flight',
      'Moonshot rocket reaches orbit in record time',
      'Moonshot’s satellite internet goes live in {city}',
      'Moonshot reuses the same rocket for the {nth} time',
    ],
    bad: [
      'Moonshot rocket explodes on the launch pad',
      'Moonshot delays launch “indefinitely”',
      'Moonshot loses contact with its satellite',
      'Space agency grounds Moonshot after an engine fault',
      'Moonshot founder tweets something regrettable',
      '{rival} undercuts Moonshot’s launch price by {pct}',
    ],
  },
  {
    ticker: 'TOFU',
    name: 'Tofu Robotics',
    about: 'Makes kitchen robots that cook dinner.',
    price: 67,
    vol: 0.012,
    good: [
      'Tofu robot wins a cooking competition',
      'Tofu Robotics partners with a big grocery chain',
      'Tofu robot learns {n} new recipes overnight',
      'Restaurants in {city} replace line cooks with Tofu robots',
      'Tofu Robotics cuts its robot price by half and orders soar',
    ],
    bad: [
      'Tofu robot sets a test kitchen on fire',
      'Tofu Robotics recalls {n} units',
      'Tofu robot serves spaghetti to a man who ordered soup',
      'Tofu robots fail a food safety test',
      'A chefs’ union campaigns against Tofu Robotics',
    ],
  },
  {
    ticker: 'QBTL',
    name: 'Qubit Labs',
    about: 'Builds quantum computers. Nobody is sure what for.',
    price: 31,
    vol: 0.019,
    good: [
      'Qubit Labs runs the first useful quantum program',
      'Qubit Labs doubles its qubit count',
      'A bank pays Qubit Labs to model {n} million trades',
      'Qubit Labs keeps qubits stable for a record {n} seconds',
    ],
    bad: [
      'Qubit Labs’ big result could not be reproduced',
      'A normal laptop beats Qubit Labs’ quantum computer',
      'Qubit Labs fridge breaks; quantum computer warms up',
      'Qubit Labs pushes its roadmap back {n} years',
    ],
  },
  {
    ticker: 'PAWZ',
    name: 'Pawz',
    about: 'Smart collars that tell you what your dog is thinking.',
    price: 18,
    vol: 0.013,
    good: [
      'Pawz collar translates a dog’s bark on live TV',
      'Pawz sells out before the holidays',
      'Vets in {city} start recommending Pawz',
      'Pawz launches a cat version; preorders crash the site',
    ],
    bad: [
      'Pawz collar tells an owner their dog “hates Mondays”, sparks lawsuits',
      'Pawz battery recall hits {n} collars',
      'Study finds Pawz translations are mostly guesses',
      'Dogs everywhere chew through Pawz collars',
    ],
  },
  {
    ticker: 'VOLT',
    name: 'Voltwheel',
    about: 'Electric scooters you rent with your phone.',
    price: 12,
    vol: 0.015,
    good: [
      'Voltwheel wins the scooter contract for {city}',
      'Voltwheel finally turns a profit',
      'Voltwheel’s new scooter goes {pct} further on a charge',
      'Commuters in {n} cities switch to Voltwheel',
    ],
    bad: [
      '{city} bans rental scooters from its streets',
      'Hundreds of Voltwheel scooters found in a river',
      'Voltwheel app outage strands riders across {city}',
      'Voltwheel’s battery supplier raises prices {pct}',
    ],
  },
];

/* headlines any company can get; {placeholders} are filled with something new each time */
const GOOD = [
  '{name} beats earnings by {pct}',
  '{name} revenue jumps {pct} this quarter',
  'Analysts at {bank} upgrade {ticker} to Buy',
  '{name} announces a ${n} billion share buyback',
  '{name} raises its forecast for the year',
  '{name} signs a deal with {partner}',
  '{name} expands into {city}',
  '{name} wins its lawsuit against {rival}',
  'Star investor {investor} buys a big stake in {ticker}',
  '{rival} shuts down and its customers flock to {name}',
  '{name} poaches a top executive from {rival}',
  'Short sellers give up on {ticker}',
  '{ticker} added to a major stock index',
];
const BAD = [
  '{name} misses earnings by {pct}',
  '{name} revenue falls {pct}',
  'Analysts at {bank} downgrade {ticker} to Sell',
  '{name} CEO resigns with immediate effect',
  'Regulators open a probe into {name}',
  '{name} cuts its forecast for the year',
  '{name} loses its biggest customer to {rival}',
  '{name} hit by a data breach',
  '{name} delays its next product by {n} months',
  '{rival} launches a cheaper copy of {name}',
  'Star investor {investor} dumps all of {ticker}',
  '{name} CFO quits after {n} weeks',
  'Short seller {investor} publishes a report on {ticker}',
];
const RUMOURS_UP = [
  'Rumour: {name} is about to be acquired',
  'Rumour: {partner} wants to buy {ticker}',
  'Rumour: {name} will beat earnings by a mile',
  'Rumour: {investor} is quietly buying {ticker}',
  'Rumour: {name} has a secret new product',
];
const RUMOURS_DOWN = [
  'Rumour: {name} is running out of cash',
  'Rumour: {name} cooked its books',
  'Rumour: {name} CEO about to quit',
  'Rumour: regulators are about to fine {name}',
  'Rumour: {name} is losing its biggest customer',
];
const DENIALS = [
  'Update: {name} denies it. The rumour was false.',
  'Update: the source retracts the {ticker} story',
  'Update: {name} calls the report “completely made up”',
  'Update: false alarm on {ticker}',
];
const BANKS = ['Goldfinch & Co', 'Hedgehog Capital', 'Bramble Securities', 'Northpoint Research', 'Lantern Partners', 'Quill Brothers'];
const INVESTORS = ['Margo Vance', 'Dex Ormond', 'Priya Calder', 'Hugo Brandt', 'Sela Okafor', 'Rita Quon'];
const PARTNERS = ['a major airline', 'three hospital chains', 'the national rail service', 'a giant retailer', 'a top university', 'a big tech company', 'a car maker'];
const CITIES = ['Tokyo', 'Berlin', 'São Paulo', 'Toronto', 'Lagos', 'Seoul', 'Mumbai', 'Mexico City', 'Sydney', 'Nairobi', 'Paris'];
const RIVALS = ['Acme Labs', 'Brightside', 'Kettle & Co', 'Northwind', 'Pinecone', 'Skylark'];
const NTH = ['third', 'fourth', 'fifth', 'sixth'];

const pickOne = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
/** fills a template with this company and fresh random details */
const fill = (tpl: string, co: Company) =>
  tpl
    .replaceAll('{name}', co.name)
    .replaceAll('{ticker}', co.ticker)
    .replaceAll('{pct}', `${8 + Math.floor(Math.random() * 35)}%`)
    .replaceAll('{n}', String([2, 3, 4, 5, 6, 8, 12, 20, 40, 50, 120, 300][Math.floor(Math.random() * 12)]))
    .replaceAll('{bank}', pickOne(BANKS))
    .replaceAll('{investor}', pickOne(INVESTORS))
    .replaceAll('{partner}', pickOne(PARTNERS))
    .replaceAll('{city}', pickOne(CITIES))
    .replaceAll('{rival}', pickOne(RIVALS))
    .replaceAll('{nth}', pickOne(NTH));

type Side = 'flat' | 'long' | 'short';
type Candle = { o: number; h: number; l: number; c: number };
type Mark = { t: number; price: number; kind: 'long' | 'short' | 'close' | 'margin' };
type Trade = { side: 'long' | 'short'; entry: number; exit: number; pnl: number };
type Headline = { id: number; text: string; tone: 'good' | 'bad' | 'rumour' | 'denied'; at: number };
type Move = { at: number; until: number; mu: number; jump: number; done: boolean };
type Regime = { name: string; mu: number; volMul: number; until: number };

interface Sim {
  co: Company;
  t: number;
  price: number;
  start: number;
  candles: Candle[];
  cur: Candle;
  side: Side;
  lev: number;
  shares: number;
  cash: number;
  entryEquity: number;
  entryPrice: number;
  fees: number;
  trades: Trade[];
  marks: Mark[];
  regime: Regime;
  moves: Move[];
  news: Headline[];
  nextNews: number;
  fakes: { at: number; text: string; mu: number }[];
  /** headline templates already used this round */
  used: Set<string>;
  n: number;
  lo: number;
  hi: number;
  lastSec: number;
  toast: { text: string; tone: 'up' | 'down' | 'info'; at: number } | null;
}
const equity = (sm: Sim) => sm.cash + sm.shares * sm.price;
const pick = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
const gauss = () => {
  let u = 0;
  while (u === 0) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
};

function newRegime(t: number): Regime {
  const r = Math.random();
  const len = 8 + Math.random() * 9;
  if (r < 0.28) return { name: 'calm', mu: 0, volMul: 0.6, until: t + len };
  if (r < 0.5) return { name: 'uptrend', mu: 0.003, volMul: 0.9, until: t + len };
  if (r < 0.72) return { name: 'downtrend', mu: -0.003, volMul: 0.9, until: t + len };
  if (r < 0.92) return { name: 'choppy', mu: 0, volMul: 1.4, until: t + len };
  return { name: Math.random() < 0.5 ? 'squeeze' : 'selloff', mu: Math.random() < 0.5 ? 0.009 : -0.009, volMul: 1.3, until: t + 4 + Math.random() * 3 };
}

function freshSim(co: Company): Sim {
  const price = co.price * (0.9 + Math.random() * 0.2);
  return {
    co,
    t: 0,
    price,
    start: price,
    candles: [],
    cur: { o: price, h: price, l: price, c: price },
    side: 'flat',
    lev: 1,
    shares: 0,
    cash: START_CASH,
    entryEquity: START_CASH,
    entryPrice: price,
    fees: 0,
    trades: [],
    marks: [],
    regime: newRegime(0),
    moves: [],
    news: [],
    nextNews: 3 + Math.random() * 2,
    fakes: [],
    used: new Set(),
    n: 0,
    lo: price * 0.97,
    hi: price * 1.03,
    lastSec: 0,
    toast: null,
  };
}

type Hud = { t: number; price: number; change: number; equity: number; side: Side; lev: number; entry: number; news: Headline[]; marginCall: boolean; toast: Sim['toast'] };
const hudOf = (sm: Sim, marginCall = false): Hud => ({
  t: sm.t,
  price: sm.price,
  change: sm.price / sm.start - 1,
  equity: equity(sm),
  side: sm.side,
  lev: sm.lev,
  entry: sm.entryPrice,
  news: sm.news.slice(0, 3),
  marginCall,
  toast: sm.toast && sm.t - sm.toast.at < 1.8 ? sm.toast : null,
});
type Phase = 'intro' | 'play' | 'over';
type Result = { co: Company; pnl: number; hold: number; trades: Trade[]; fees: number; candles: Candle[]; marks: Mark[]; start: number; margin: boolean };

const RANKS: [number, string][] = [
  [-Infinity, 'Bagholder'],
  [0, 'Paper hands'],
  [250, 'Day trader'],
  [900, 'Prop desk'],
  [2200, 'Market wizard'],
  [4500, 'Suspiciously good'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];
const money = (n: number, sign = false) => `${sign && n > 0 ? '+' : n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString()}`;
const pct = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n * 100).toFixed(1)}%`;

export function MarketMinute() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [co, setCo] = useState<Company>(COMPANIES[0]);
  const [hud, setHud] = useState<Hud>(() => hudOf(freshSim(COMPANIES[0])));
  const [lev, setLev] = useState(1);
  const [result, setResult] = useState<Result | null>(null);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const sim = useRef<Sim>(freshSim(COMPANIES[0]));
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLElement>(null);
  const marginFlash = useRef(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setMute(isMuted());
    setCo(pick(COMPANIES));
    return setBarColours({ bg: '#07090c', ink: '#e6e9ef', soft: 'rgba(230,233,239,0.08)', accent: '#f5b301', accentInk: '#111111' });
  }, []);

  const start = () => {
    sim.current = freshSim(co);
    sim.current.lev = lev;
    setHud(hudOf(sim.current));
    setResult(null);
    setRecord(false);
    setPhase('play');
    sfx('wave');
  };

  /* ---------- trading ---------- */
  const close = useCallback((sm: Sim, kind: Mark['kind'] = 'close') => {
    if (sm.side === 'flat') return;
    const value = sm.shares * sm.price;
    const fee = Math.abs(value) * FEE;
    sm.cash += value - fee;
    sm.fees += fee;
    sm.shares = 0;
    const pnl = sm.cash - sm.entryEquity;
    sm.trades.push({ side: sm.side, entry: sm.entryPrice, exit: sm.price, pnl });
    sm.marks.push({ t: sm.t, price: sm.price, kind });
    sm.toast = { text: `${kind === 'margin' ? 'Margin call! Closed' : 'Closed'} ${pnl >= 0 ? '+' : '−'}$${Math.abs(Math.round(pnl)).toLocaleString()}`, tone: pnl >= 0 ? 'up' : 'down', at: sm.t };
    sm.side = 'flat';
    if (kind !== 'margin') sfx(pnl >= 0 ? 'coin' : 'bad', pnl >= 0 ? 1.1 : 1);
  }, []);

  const go = useCallback(
    (side: Side) => {
      const sm = sim.current;
      if (phase !== 'play') return;
      if (sm.side === side) {
        sm.toast = { text: side === 'flat' ? 'Nothing to close' : `Already ${side}. Close or flip.`, tone: 'info', at: sm.t };
        setHud(hudOf(sm));
        return;
      }
      close(sm);
      if (side === 'flat') {
        setHud(hudOf(sm));
        return;
      }
      const eq = equity(sm);
      const value = eq * sm.lev;
      const fee = value * FEE;
      sm.fees += fee;
      sm.shares = ((side === 'long' ? 1 : -1) * value) / sm.price;
      sm.cash = eq - fee - sm.shares * sm.price;
      sm.side = side;
      sm.entryEquity = eq;
      sm.entryPrice = sm.price;
      sm.marks.push({ t: sm.t, price: sm.price, kind: side });
      sm.toast = { text: `${side === 'long' ? 'Bought' : 'Shorted'}${sm.lev > 1 ? ` ${sm.lev}×` : ''} at $${sm.price.toFixed(2)}`, tone: side === 'long' ? 'up' : 'down', at: sm.t };
      sfx('click');
      sfx('shoot', side === 'long' ? 1.2 : 0.8);
      setHud(hudOf(sm));
    },
    [phase, close],
  );

  const end = useCallback(() => {
    const sm = sim.current;
    close(sm);
    const pnl = equity(sm) - START_CASH;
    const r = saveBest(ID, Math.round(pnl));
    setBest(r.best);
    setRecord(r.record);
    setResult({
      co: sm.co,
      pnl,
      hold: START_CASH * (sm.price / sm.start) - START_CASH,
      trades: sm.trades,
      fees: sm.fees,
      candles: [...sm.candles, sm.cur],
      marks: sm.marks,
      start: sm.start,
      margin: sm.marks.some((m) => m.kind === 'margin'),
    });
    setPhase('over');
    sfx(pnl > 0 ? 'win' : 'bad');
  }, [close]);

  /* ---------- the market ---------- */
  useEffect(() => {
    if (phase !== 'play') return;
    let raf = 0;
    let last = performance.now();
    let hudAt = 0;
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;

    const step = (sm: Sim, dt: number) => {
      sm.t += dt;
      const co2 = sm.co;
      if (sm.t > sm.regime.until) sm.regime = newRegime(sm.t);

      // headlines: they land a beat before the price moves
      if (sm.t > sm.nextNews && sm.t < ROUND - 4) {
        sm.nextNews = sm.t + 5.5 + Math.random() * 3.5;
        const r = Math.random();
        const dir = Math.random() < 0.5 ? 1 : -1;
        let text: string;
        let tone: Headline['tone'];
        const breaking = r >= 0.3 && Math.random() < 0.15;
        const size = (0.016 + Math.random() * 0.016) * (breaking ? 1.8 : 1);
        /** a template nobody has seen yet this round */
        const fresh = (pool: string[]) => {
          const left = pool.filter((x) => !sm.used.has(x));
          const tpl = pick(left.length ? left : pool);
          sm.used.add(tpl);
          return fill(tpl, co2);
        };
        if (r < 0.3) {
          text = fresh(dir > 0 ? RUMOURS_UP : RUMOURS_DOWN);
          tone = 'rumour';
          const fake = Math.random() < 0.5;
          sm.moves.push({ at: sm.t + 0.7, until: sm.t + 2.6, mu: dir * size * 0.9, jump: dir * size * 0.6, done: false });
          if (fake) sm.fakes.push({ at: sm.t + 3.2 + Math.random(), text: fresh(DENIALS), mu: -dir * size * 1.1 });
        } else {
          // the company's own stories first, then the general ones
          const own = dir > 0 ? co2.good : co2.bad;
          const general = dir > 0 ? GOOD : BAD;
          const ownLeft = own.filter((x) => !sm.used.has(x)).length;
          text = (breaking ? 'BREAKING: ' : '') + fresh(ownLeft && Math.random() < 0.6 ? own : general);
          tone = dir > 0 ? 'good' : 'bad';
          sm.moves.push({ at: sm.t + 0.7, until: sm.t + 3.4, mu: dir * size, jump: dir * size * 0.8, done: false });
        }
        sm.news = [{ id: ++sm.n, text, tone, at: sm.t }, ...sm.news].slice(0, 6);
        sfx('power');
      }
      for (const f of sm.fakes.filter((x) => sm.t > x.at)) {
        sm.news = [{ id: ++sm.n, text: f.text, tone: 'denied', at: sm.t } as Headline, ...sm.news].slice(0, 6);
        sm.moves.push({ at: sm.t + 0.4, until: sm.t + 2.2, mu: f.mu, jump: f.mu * 0.7, done: false });
        sfx('zap');
      }
      sm.fakes = sm.fakes.filter((x) => sm.t <= x.at);

      // the price takes a step: drift from the regime and the news, plus noise
      let mu = sm.regime.mu;
      for (const m of sm.moves) {
        if (sm.t < m.at || sm.t > m.until) continue;
        if (!m.done) {
          m.done = true;
          sm.price *= Math.exp(m.jump);
        }
        mu += m.mu / (m.until - m.at);
      }
      sm.moves = sm.moves.filter((m) => sm.t <= m.until);
      const sigma = co2.vol * sm.regime.volMul;
      sm.price *= Math.exp(mu * dt + sigma * Math.sqrt(dt) * gauss());

      // candles, one a second
      const sec = Math.floor(sm.t);
      if (sec > sm.lastSec) {
        sm.candles.push(sm.cur);
        sm.cur = { o: sm.price, h: sm.price, l: sm.price, c: sm.price };
        sm.lastSec = sec;
        if (sec >= ROUND - 10 && sec < ROUND) sfx('click');
      }
      sm.cur.h = Math.max(sm.cur.h, sm.price);
      sm.cur.l = Math.min(sm.cur.l, sm.price);
      sm.cur.c = sm.price;

      // margin call: lose half your money on a leveraged bet and the broker closes it
      if (sm.side !== 'flat' && equity(sm) < sm.entryEquity * 0.5) {
        close(sm, 'margin');
        marginFlash.current = 1.6;
        sfx('bad');
        sfx('boom');
      }
    };

    const tick = (now: number) => {
      const sm = sim.current;
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
      last = now;
      // small steps keep the price path smooth whatever the frame rate
      for (let i = 0; i < 4; i++) step(sm, dt / 4);
      marginFlash.current = Math.max(0, marginFlash.current - dt);
      drawChart(ctx, c, [...sm.candles, sm.cur], sm.marks, sm, true);
      if (now - hudAt > 60) {
        hudAt = now;
        setHud(hudOf(sm, marginFlash.current > 0));
      }
      if (sm.t >= ROUND) end();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, end, close]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  /* keys: ↑ buy, ↓ short, Space close */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return;
      const k = e.key.toLowerCase();
      if (phase !== 'play') {
        if ((k === ' ' || k === 'enter') && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          if (phase === 'over') {
            setCo(pick(COMPANIES.filter((x) => x !== co)));
            setPhase('intro');
          } else start();
        }
        return;
      }
      if (e.repeat) {
        e.preventDefault();
        return;
      }
      if (k === 'arrowup' || k === 'w') go('long');
      else if (k === 'arrowdown' || k === 's') go('short');
      else if (k === ' ' || k === 'arrowleft' || k === 'arrowright' || k === 'c') go('flat');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const pnl = hud.equity - START_CASH;
  const left = Math.max(0, ROUND - hud.t);
  const open = hud.side !== 'flat' ? (hud.side === 'long' ? 1 : -1) * (hud.price / hud.entry - 1) * hud.lev : 0;

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Market Minute</h1>
        <dl className={s.readout}>
          <div>
            <dt>Best</dt>
            <dd>{best > 0 ? money(best, true) : '–'}</dd>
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

      <main ref={board} className={s.floor}>
        {phase === 'intro' && (
          <section className={s.intro}>
            <h2>Sixty seconds. $10,000. One market.</h2>
            <div className={s.coCard}>
              <span className={s.tick}>{co.ticker}</span>
              <div>
                <b>{co.name}</b>
                <p>{co.about}</p>
              </div>
            </div>
            <ol className={s.steps}>
              <li>
                <b>Buy</b> if you think it goes up, <b>Short</b> if down
              </li>
              <li>Headlines hit a moment before the price moves</li>
              <li>Some rumours are fake</li>
            </ol>
            <Leverage lev={lev} setLev={setLev} />
            <button type="button" className={s.go} onClick={start}>
              Ring the bell
            </button>
            <button type="button" className={s.other} onClick={() => setCo(pick(COMPANIES.filter((x) => x !== co)))}>
              Different company
            </button>
          </section>
        )}

        {phase === 'play' && (
          <section className={s.desk}>
            <div className={s.quote}>
              <div>
                <span className={s.tick}>{co.ticker}</span>
                <b className={s.price}>${hud.price.toFixed(2)}</b>
                <span className={s.chg} data-up={hud.change >= 0 ? '' : undefined}>
                  {pct(hud.change)}
                </span>
              </div>
              <div className={s.clock} data-late={left <= 10 ? '' : undefined}>
                {Math.ceil(left) >= 60 ? '1:00' : `0:${String(Math.ceil(left)).padStart(2, '0')}`}
              </div>
            </div>
            <div className={s.chartWrap} data-margin={hud.marginCall ? '' : undefined}>
              <canvas ref={canvas} className={s.chart} aria-label={`${co.ticker} price chart`} />
              {hud.marginCall && <div className={s.margin}>Margin call · position closed</div>}
              {hud.toast && !hud.marginCall && (
                <div key={hud.toast.at} className={s.toast} data-tone={hud.toast.tone}>
                  {hud.toast.text}
                </div>
              )}
              <ol className={s.news} aria-live="polite">
                {hud.news.map((n, i) => (
                  <li key={n.id} data-tone={n.tone} data-new={i === 0 && hud.t - n.at < 2.5 ? '' : undefined}>
                    {n.text}
                  </li>
                ))}
              </ol>
            </div>
            <div className={s.book}>
              <div>
                <small>Your money</small>
                <b>{money(hud.equity)}</b>
              </div>
              <div>
                <small>Profit</small>
                <b data-up={pnl >= 0 ? '' : undefined} className={s.pnl}>
                  {money(pnl, true)}
                </b>
              </div>
              <div>
                <small>Position</small>
                <b className={s.pos} data-side={hud.side}>
                  {hud.side === 'flat' ? 'None' : `${hud.side === 'long' ? 'Long' : 'Short'}${hud.lev > 1 ? ` ${hud.lev}×` : ''}`}
                  {hud.side !== 'flat' && <em data-up={open >= 0 ? '' : undefined}>{pct(open)}</em>}
                </b>
              </div>
            </div>
            <div className={s.controls}>
              <TradeButton cls={s.short} pressed={hud.side === 'short'} onGo={() => go('short')} label={hud.side === 'short' ? 'Short ✓' : hud.side === 'long' ? 'Flip short' : 'Short'} k="↓" />
              <TradeButton cls={s.flat} pressed={false} dim={hud.side === 'flat'} onGo={() => go('flat')} label={hud.side === 'flat' ? 'No position' : 'Close'} k="Space" />
              <TradeButton cls={s.long} pressed={hud.side === 'long'} onGo={() => go('long')} label={hud.side === 'long' ? 'Long ✓' : hud.side === 'short' ? 'Flip long' : 'Buy'} k="↑" />
            </div>
          </section>
        )}

        {phase === 'over' && result && (
          <Report
            r={result}
            best={best}
            record={record}
            onAgain={() => {
              setCo(pick(COMPANIES.filter((x) => x !== result.co)));
              setPhase('intro');
            }}
          />
        )}
      </main>
    </div>
  );
}

/** a trade button: fires on press, keeps focus off itself so Space and Enter can't fire it again */
function TradeButton({ cls, pressed, dim, onGo, label, k }: { cls: string; pressed: boolean; dim?: boolean; onGo: () => void; label: string; k: string }) {
  return (
    <button
      type="button"
      className={cls}
      aria-pressed={pressed}
      data-dim={dim ? '' : undefined}
      onPointerDown={(e) => {
        e.preventDefault();
        onGo();
      }}
      onClick={(e) => {
        if (e.detail === 0) onGo(); // keyboard activation only; pointer presses were handled above
      }}
    >
      {label} <kbd>{k}</kbd>
    </button>
  );
}

function Leverage({ lev, setLev }: { lev: number; setLev: (n: number) => void }) {
  return (
    <div className={s.lev} role="radiogroup" aria-label="Leverage">
      <span>Leverage</span>
      {[1, 3].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={lev === n} onClick={() => setLev(n)}>
          {n}× {n === 3 && <small>risky</small>}
        </button>
      ))}
    </div>
  );
}

function Report({ r, best, record, onAgain }: { r: Result; best: number; record: boolean; onAgain: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    drawChart(c.getContext('2d')!, c, r.candles, r.marks, null, false);
  }, [r]);
  const wins = r.trades.filter((t) => t.pnl > 0).length;
  const bestTrade = r.trades.reduce<Trade | null>((b, t) => (!b || t.pnl > b.pnl ? t : b), null);
  const vsHold = r.pnl - r.hold;
  return (
    <section className={s.report}>
      <p className={s.kicker}>Closing bell · {r.co.ticker}</p>
      <h2>{rankFor(r.pnl)}</h2>
      <p className={s.big} data-up={r.pnl >= 0 ? '' : undefined}>
        {money(r.pnl, true)}
        {record && <em>New best</em>}
      </p>
      <p className={s.versus}>
        Buying at the bell and holding would have made {money(r.hold, true)}. You {vsHold >= 0 ? 'beat it by' : 'trailed it by'} {money(Math.abs(vsHold))}.
        {r.margin && ' One margin call.'}
      </p>
      <canvas ref={ref} className={s.replay} aria-label="The minute's chart with your trades" />
      <dl className={s.stats}>
        <div>
          <dt>Trades</dt>
          <dd>{r.trades.length}</dd>
        </div>
        <div>
          <dt>Winners</dt>
          <dd>
            {wins}/{r.trades.length}
          </dd>
        </div>
        <div>
          <dt>Best trade</dt>
          <dd>{bestTrade ? money(bestTrade.pnl, true) : '–'}</dd>
        </div>
        <div>
          <dt>Fees paid</dt>
          <dd>{money(r.fees)}</dd>
        </div>
      </dl>
      <button type="button" className={s.go} onClick={onAgain}>
        Another market
      </button>
      <p className={s.small}>Best: {best > 0 ? money(best, true) : '–'} · pretend money, made-up companies</p>
    </section>
  );
}

/* ---------- the chart: one candle a second, zooming out to the whole minute ---------- */
function drawChart(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement, candles: Candle[], marks: Mark[], sm: Sim | null, live: boolean) {
  const W = c.clientWidth;
  const H = c.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const axis = 58;
  const plotW = W - axis;
  const top = 14;
  const bottom = H - 22;
  let lo = Math.min(...candles.map((k) => k.l));
  let hi = Math.max(...candles.map((k) => k.h));
  const pad = (hi - lo) * 0.18 + hi * 0.004;
  lo -= pad;
  hi += pad;
  if (sm && live) {
    // the scale grows at once when the price breaks out, and shrinks back slowly, so it never jitters
    sm.lo = Math.min(sm.lo + (lo - sm.lo) * 0.05, lo);
    sm.hi = Math.max(sm.hi + (hi - sm.hi) * 0.05, hi);
    lo = sm.lo;
    hi = sm.hi;
  }
  const y = (p: number) => bottom - ((p - lo) / (hi - lo)) * (bottom - top);
  // while live, the time axis starts zoomed in on the first 20 seconds and widens to the whole
  // minute as candles arrive, so the chart is never one tick in an empty box
  const span = live ? Math.min(ROUND, Math.max(20, candles.length + 4)) : ROUND;
  const slot = plotW / span;

  // grid and price labels
  ctx.strokeStyle = 'rgba(230,233,239,0.06)';
  ctx.fillStyle = 'rgba(230,233,239,0.45)';
  ctx.font = '11px ui-monospace, monospace';
  ctx.textAlign = 'left';
  for (let i = 0; i <= 4; i++) {
    const p = lo + ((hi - lo) * i) / 4;
    const yy = y(p);
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(plotW, yy);
    ctx.stroke();
    ctx.fillText(p.toFixed(2), plotW + 8, yy + 4);
  }
  for (let sec = 0; sec <= span; sec += span > 30 ? 10 : 5) {
    ctx.fillText(`${sec}s`, Math.min(plotW - 20, sec * slot), H - 6);
  }

  // where you got in
  if (sm && sm.side !== 'flat') {
    ctx.strokeStyle = sm.side === 'long' ? 'rgba(34,197,94,0.7)' : 'rgba(239,68,68,0.7)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(0, y(sm.entryPrice));
    ctx.lineTo(plotW, y(sm.entryPrice));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // candles
  candles.forEach((k, i) => {
    const x = i * slot + slot / 2;
    const up = k.c >= k.o;
    ctx.strokeStyle = ctx.fillStyle = up ? '#22c55e' : '#ef4444';
    ctx.beginPath();
    ctx.moveTo(x, y(k.h));
    ctx.lineTo(x, y(k.l));
    ctx.stroke();
    const bw = Math.max(2, slot * 0.62);
    const y1 = y(Math.max(k.o, k.c));
    const y2 = y(Math.min(k.o, k.c));
    ctx.fillRect(x - bw / 2, y1, bw, Math.max(1.5, y2 - y1));
  });

  // the live price
  const lastC = candles[candles.length - 1];
  if (lastC) {
    const yy = y(lastC.c);
    ctx.strokeStyle = 'rgba(245,179,1,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(plotW, yy);
    ctx.stroke();
    ctx.fillStyle = '#f5b301';
    ctx.fillRect(plotW + 2, yy - 9, axis - 4, 18);
    ctx.fillStyle = '#111';
    ctx.font = '700 11px ui-monospace, monospace';
    ctx.fillText(lastC.c.toFixed(2), plotW + 7, yy + 4);
  }

  // your trades
  for (const m of marks) {
    const x = (m.t / ROUND) * plotW;
    const yy = y(m.price);
    ctx.fillStyle = m.kind === 'long' ? '#22c55e' : m.kind === 'short' ? '#ef4444' : m.kind === 'margin' ? '#f5b301' : '#e6e9ef';
    ctx.strokeStyle = '#07090c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (m.kind === 'long') {
      ctx.moveTo(x, yy + 4);
      ctx.lineTo(x - 7, yy + 16);
      ctx.lineTo(x + 7, yy + 16);
    } else if (m.kind === 'short') {
      ctx.moveTo(x, yy - 4);
      ctx.lineTo(x - 7, yy - 16);
      ctx.lineTo(x + 7, yy - 16);
    } else {
      ctx.arc(x, yy, 5, 0, Math.PI * 2);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.lineWidth = 1;
  }
}
