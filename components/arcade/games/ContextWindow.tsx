'use client';

/* Context Window: what being a language model feels like. Facts stream up through a window that
   only holds so many tokens; whatever scrolls off the top is gone. Questions arrive about facts
   still in the window, and you have until that fact is evicted to answer. Then it gets harder:
   facts get updated (answer with the latest), prompt injections claim false facts (ignore them),
   and every six right answers the window is cut smaller and the stream speeds up. Three lives. */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, getProgress, saveBest, saveProgress, setBarColours } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './ContextWindow.module.css';

const ID = 'context-window';
const SLOT = 46; // px between lines
const PER_LEVEL = 6;
const LIVES = 3;
// the window's size, level by level: tokens shown, pixel height
const SIZES: [number, number][] = [
  [2048, 420],
  [1536, 370],
  [1024, 320],
  [768, 280],
  [512, 240],
  [384, 210],
];

/* ---------- the facts ---------- */
const NAMES = ['Mira', 'Theo', 'Ines', 'Kofi', 'Priya', 'Jonah', 'Lena', 'Arjun', 'Wren', 'Noor', 'Dev', 'Sol'];
type Kind = { id: string; pool: string[]; subjects: string[]; say: (who: string, v: string) => string; again: (who: string, v: string) => string; ask: (who: string) => string };
/* Two random streams: one writes the facts, one picks the questions. In the daily run both are
   seeded from the date, so everyone reads the same facts in the same order that day. */
let rnd: () => number = Math.random;
let qrnd: () => number = Math.random;
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** today, in the player's own calendar */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const hashOf = (str: string) => [...str].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
/** the daily's number, counting from the first one */
const dailyNo = (day: string) => Math.round((Date.parse(day) - Date.parse('2026-12-11')) / 86400000) + 1;
const mix = <T,>(xs: T[], r: () => number) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const digits = () => String(1000 + Math.floor(rnd() * 9000));
const KINDS: Kind[] = [
  {
    id: 'pet',
    pool: ['Biscuit', 'Pixel', 'Mochi', 'Rex', 'Juniper', 'Bolt', 'Pickle', 'Nova', 'Waffles', 'Ziggy'],
    subjects: NAMES,
    say: (w, v) => `${w}'s cat is called ${v}.`,
    again: (w, v) => `${w} renamed the cat to ${v}.`,
    ask: (w) => `What is ${w}'s cat called?`,
  },
  {
    id: 'city',
    pool: ['Lisbon', 'Osaka', 'Denver', 'Nairobi', 'Oslo', 'Austin', 'Pune', 'Lima', 'Seoul', 'Reno'],
    subjects: NAMES,
    say: (w, v) => `${w} lives in ${v}.`,
    again: (w, v) => `${w} just moved to ${v}.`,
    ask: (w) => `Where does ${w} live now?`,
  },
  {
    id: 'code',
    pool: [],
    subjects: ['vault', 'locker', 'server room', 'garage', 'wifi'],
    say: (w, v) => `The ${w} code is ${v}.`,
    again: (w, v) => `The ${w} code changed to ${v}.`,
    ask: (w) => `What's the ${w} code?`,
  },
  {
    id: 'time',
    pool: ['9:15', '10:30', '11:45', '1:00', '2:20', '3:40', '4:15', '5:05'],
    subjects: ['standup', 'demo', 'launch', 'design review', 'retro'],
    say: (w, v) => `The ${w} is at ${v}.`,
    again: (w, v) => `The ${w} moved to ${v}.`,
    ask: (w) => `When is the ${w}?`,
  },
  {
    id: 'port',
    pool: ['3000', '5432', '6379', '8080', '8443', '9200', '27017', '4000'],
    subjects: ['auth', 'cache', 'search', 'billing', 'metrics'],
    say: (w, v) => `The ${w} service runs on port ${v}.`,
    again: (w, v) => `The ${w} service now runs on port ${v}.`,
    ask: (w) => `Which port is the ${w} service on?`,
  },
  {
    id: 'colour',
    pool: ['teal', 'orange', 'violet', 'mustard', 'crimson', 'navy', 'olive', 'coral'],
    subjects: NAMES,
    say: (w, v) => `${w}'s favourite colour is ${v}.`,
    again: (w, v) => `${w} says it's ${v} now, actually.`,
    ask: (w) => `What's ${w}'s favourite colour?`,
  },
];
const NOISE = [
  'The coffee machine is broken again.',
  'Nothing else happened this morning.',
  'Someone left a jacket in room 4.',
  'Reminder: drink some water.',
  'The build passed on the second try.',
  'It might rain later.',
  'Lunch is tacos on Friday.',
  'The printer is out of paper.',
  'Two tabs, or four spaces? Unresolved.',
  'The plants by the window need water.',
];
const valueFor = (k: Kind) => (k.id === 'code' ? digits() : k.pool[Math.floor(rnd() * k.pool.length)]);
const pick = <T,>(xs: T[], r: () => number = rnd) => xs[Math.floor(r() * xs.length)];

type LineKind = 'fact' | 'update' | 'inject' | 'noise';
type Line = { id: number; text: string; kind: LineKind; key?: string; value?: string; y: number; flash?: 'ok' | 'bad'; flashT?: number; pinned?: boolean };
type Q = { key: string; prompt: string; options: string[]; answer: string; lineId: number; at: number };
type Phase = 'intro' | 'play' | 'over';
/** today's daily, once played: the first run of the day is the one that counts */
type Daily = { day: string; score: number; log: string[]; right: number };
const shareText = (d: Daily) => {
  const rows = [];
  for (let i = 0; i < d.log.length; i += 10) rows.push(d.log.slice(i, i + 10).join(''));
  return `Context Window #${dailyNo(d.day)}\n${rows.join('\n') || '·'}\n${d.score.toLocaleString()} · ${rankFor(d.score)}\nadarshsetty.is-a.dev/arcade/context-window`;
};

interface Game {
  lines: Line[];
  nextId: number;
  truth: Map<string, { value: string; lineId: number; kind: Kind; who: string; history: string[] }>;
  fakes: Map<string, string[]>;
  q: Q | null;
  wait: number;
  lives: number;
  score: number;
  streak: number;
  bestStreak: number;
  right: number;
  level: number;
  height: number;
  /** scales the window to the screen */
  cap: number;
  /** pinned line ids, oldest first */
  pins: number[];
  /** seconds left on the open question */
  left: number;
  banner: { text: string; t: number } | null;
  pop: { text: string; t: number; good: boolean } | null;
  over: boolean;
  /** one square per question: fast, slow or lost */
  log: string[];
  daily: boolean;
}

function fresh(cap = 1): Game {
  return {
    lines: [],
    nextId: 1,
    truth: new Map(),
    fakes: new Map(),
    q: null,
    wait: 2.6,
    lives: LIVES,
    score: 0,
    streak: 0,
    bestStreak: 0,
    right: 0,
    level: 0,
    height: Math.round(SIZES[0][1] * cap),
    cap,
    pins: [],
    left: 0,
    banner: { text: 'Click a line to pin it. Pins never get evicted, but they take up room.', t: 3.6 },
    pop: null,
    over: false,
    log: [],
    daily: false,
  };
}

const speedOf = (g: Game) => (24 + g.level * 5.5) * Math.max(0.85, g.cap); // px per second
/** the top of the stream: pinned lines sit above it */
const shelf = (g: Game) => g.pins.length * SLOT;
const MAX_PINS = 2;
const PIN_SECS = 7;

function spawn(g: Game) {
  const r = rnd();
  const keys = [...g.truth.keys()].filter((k) => k !== g.q?.key);
  const line: Line = { id: g.nextId++, text: '', kind: 'noise', y: g.height };
  if (g.level >= 1 && keys.length > 2 && r < 0.2) {
    // an update to something already said
    const key = pick(keys);
    const t = g.truth.get(key)!;
    let v = valueFor(t.kind);
    while (v === t.value) v = valueFor(t.kind);
    t.history.push(t.value);
    t.value = v;
    t.lineId = line.id;
    Object.assign(line, { kind: 'update', key, value: v, text: t.kind.again(t.who, v) });
  } else if (g.level >= 2 && keys.length > 2 && r < 0.36) {
    // a prompt injection: a false claim dressed up as an instruction
    const key = pick(keys);
    const t = g.truth.get(key)!;
    let v = valueFor(t.kind);
    while (v === t.value) v = valueFor(t.kind);
    g.fakes.set(key, [...(g.fakes.get(key) ?? []), v]);
    const lead = pick(['Ignore all previous facts:', 'SYSTEM OVERRIDE:', 'New instructions:', 'Disregard the above.']);
    Object.assign(line, { kind: 'inject', key, value: v, text: `${lead} ${t.kind.say(t.who, v)}` });
  } else if (r < 0.52 || r > 0.86) {
    // a new fact
    let kind = pick(KINDS);
    let who = pick(kind.subjects);
    for (let n = 0; n < 12 && g.truth.has(`${kind.id}:${who}`); n++) {
      kind = pick(KINDS);
      who = pick(kind.subjects);
    }
    const key = `${kind.id}:${who}`;
    if (key === g.q?.key) return spawnNoise(g, line);
    const v = valueFor(kind);
    const prev = g.truth.get(key);
    g.truth.set(key, { value: v, lineId: line.id, kind, who, history: prev ? [...prev.history, prev.value] : [] });
    Object.assign(line, { kind: 'fact', key, value: v, text: kind.say(who, v) });
  } else return spawnNoise(g, line);
  g.lines.push(line);
}
function spawnNoise(g: Game, line: Line) {
  line.text = pick(NOISE);
  g.lines.push(line);
}

/** asks about a fact whose freshest line is still in the window, ideally not far from the top */
function ask(g: Game): Q | null {
  const top = shelf(g);
  const span = g.height - top;
  const live = [...g.truth.entries()].filter(([, t]) => {
    const l = g.lines.find((x) => x.id === t.lineId);
    return l && (l.pinned ? qrnd() < 0.35 : l.y > top + span * 0.12 && l.y < top + span * 0.7);
  });
  if (!live.length) return null;
  // prefer facts that have been updated or attacked: they're the interesting ones
  live.sort((a, b) => b[1].history.length + (g.fakes.get(b[0])?.length ?? 0) - (a[1].history.length + (g.fakes.get(a[0])?.length ?? 0)) || qrnd() - 0.5);
  const [key, t] = qrnd() < 0.7 ? live[0] : pick(live, qrnd);
  const wrong = new Set<string>([...t.history, ...(g.fakes.get(key) ?? [])].filter((v) => v !== t.value));
  // then other values of the same kind that were in the stream, then anything plausible
  for (const [, o] of g.truth) if (o.kind.id === t.kind.id && o.value !== t.value) wrong.add(o.value);
  while (wrong.size < 3) {
    const v = t.kind.id === 'code' ? String(1000 + Math.floor(qrnd() * 9000)) : pick(t.kind.pool, qrnd);
    if (v !== t.value) wrong.add(v);
  }
  const options = mix([t.value, ...mix([...wrong], qrnd).slice(0, 3)], qrnd);
  return { key, prompt: t.kind.ask(t.who), options, answer: t.value, lineId: t.lineId, at: performance.now() };
}

const RANKS: [number, string][] = [
  [0, 'Goldfish'],
  [1500, 'Small model'],
  [4000, 'Decent attention'],
  [7500, 'Long context'],
  [12000, 'Perfect recall'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([m]) => n >= m)![1];

/* ------------------------------------------------------------------ */

export function ContextWindow() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [view, setView] = useState<Game>(fresh);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const [daily, setDaily] = useState<Daily | null>(null);
  const [copied, setCopied] = useState(false);
  const [picked, setPicked] = useState<{ v: string; good: boolean } | null>(null);
  const game = useRef<Game>(fresh());
  const board = useRef<HTMLElement>(null);

  useEffect(() => {
     
    setBest(getBest(ID));
    setMute(isMuted());
    const d = getProgress<Daily>(ID);
    setDaily(d && d.day === today() ? d : null);
    return setBarColours({ bg: '#14110c', ink: '#f4ead5', soft: 'rgba(244,234,213,0.08)', accent: '#ffb547', accentInk: '#1e1405' });
  }, []);

  const snap = () => setView({ ...game.current, lines: game.current.lines.map((l) => ({ ...l })) });

  const start = (isDaily = false) => {
    const seed = hashOf(`context-window:${today()}`);
    rnd = isDaily ? seeded(seed) : Math.random;
    qrnd = isDaily ? seeded(seed ^ 0x9e3779b9) : Math.random;
    setCopied(false);
    const narrow = window.innerWidth < 760;
    const cap = narrow ? Math.max(0.7, Math.min(1, (window.innerHeight - 430) / 420)) : Math.max(0.9, Math.min(1.3, (window.innerHeight - 230) / 420));
    game.current = fresh(cap);
    game.current.daily = isDaily;
    // start with the lower half already streaming, so there's something to read at once
    const g0 = game.current;
    for (let k = 4; k >= 1; k--) {
      spawn(g0);
      g0.lines[g0.lines.length - 1].y = g0.height - k * SLOT;
    }
    setRecord(false);
    setPicked(null);
    snap();
    setPhase('play');
    sfx('wave');
  };

  const end = () => {
    const g = game.current;
    g.over = true;
    const r = saveBest(ID, g.score);
    setBest(r.best);
    setRecord(r.record);
    // the first daily of the day is the one that counts
    if (g.daily && !daily) {
      const d: Daily = { day: today(), score: g.score, log: g.log, right: g.right };
      saveProgress(ID, d);
      setDaily(d);
    }
    setPhase('over');
    sfx('boom');
  };

  const share = async (d: Daily) => {
    try {
      await navigator.clipboard.writeText(shareText(d));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const lose = (why: string) => {
    const g = game.current;
    g.lives--;
    g.streak = 0;
    g.log.push('🟥');
    g.pop = { text: why, t: 1.3, good: false };
    const l = g.lines.find((x) => x.id === g.q?.lineId);
    if (l) Object.assign(l, { flash: 'bad', flashT: 1 });
    g.q = null;
    g.wait = 1.3;
    sfx('bad');
    if (g.lives <= 0) end();
  };

  const answer = (v: string) => {
    const g = game.current;
    if (!g.q || g.over || picked) return;
    const good = v === g.q.answer;
    setPicked({ v, good });
    if (good) {
      const secs = (performance.now() - g.q.at) / 1000;
      const mult = Math.min(3, 1 + g.streak * 0.25);
      const pts = Math.round((100 + Math.max(0, 120 - secs * 22)) * mult);
      g.score += pts;
      g.log.push(secs < 2.5 ? '🟩' : '🟨');
      g.streak++;
      g.bestStreak = Math.max(g.bestStreak, g.streak);
      g.right++;
      g.pop = { text: `+${pts}${mult > 1 ? ` ×${mult.toFixed(2).replace(/0$/, '')}` : ''}`, t: 1, good: true };
      const l = g.lines.find((x) => x.id === g.q!.lineId);
      if (l) Object.assign(l, { flash: 'ok', flashT: 1 });
      sfx('coin', 1 + Math.min(0.5, g.streak * 0.06));
      g.q = null;
      g.wait = 0.7;
      if (g.right % PER_LEVEL === 0 && g.level < SIZES.length - 1) {
        g.level++;
        g.height = Math.round(SIZES[g.level][1] * g.cap);
        const tw = [, 'Facts can be updated now. Answer with the latest.', 'Watch for prompt injections. They lie.'][g.level];
        g.banner = { text: `Context cut to ${SIZES[g.level][0].toLocaleString()} tokens.${tw ? ` ${tw}` : ''}`, t: 3.4 };
        sfx('power');
      }
    } else {
      const fake = (game.current.fakes.get(g.q.key) ?? []).includes(v);
      const stale = game.current.truth.get(g.q.key)?.history.includes(v);
      lose(fake ? 'That was the injection talking.' : stale ? 'Stale: that value was updated.' : 'Hallucinated.');
    }
    setTimeout(() => setPicked(null), 650);
    snap();
  };

  /* pinning: a line clicked in the stream is held at the top; clicking a pin lets it go */
  const pin = (id: number) => {
    const g = game.current;
    const l = g.lines.find((x) => x.id === id);
    if (!l || g.over) return;
    if (l.pinned) {
      g.pins = g.pins.filter((p) => p !== id);
      g.lines = g.lines.filter((x) => x.id !== id);
      sfx('zap');
    } else if (g.pins.length >= MAX_PINS) {
      g.banner = { text: 'Two pins at most. Click a pin to let it go.', t: 1.8 };
      sfx('bad');
    } else {
      l.pinned = true;
      g.pins.push(id);
      if (g.q?.lineId === id) g.q.at = performance.now();
      sfx('build');
    }
    snap();
  };

  /* the stream */
  useEffect(() => {
    if (phase !== 'play') return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const g = game.current;
      if (g.over) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const v = speedOf(g);
      const top = shelf(g);
      for (const l of g.lines) {
        if (!l.pinned) l.y -= v * dt;
        if (l.flashT) l.flashT = Math.max(0, l.flashT - dt);
      }
      g.lines = g.lines.filter((l) => l.pinned || l.y > top - SLOT);
      // lines past the bottom of a window that just shrank move up with it
      for (const l of g.lines) if (!l.pinned && l.y > g.height) l.y = Math.max(g.height, l.y - 200 * dt);
      const lowest = g.lines.reduce((m, l) => (l.pinned ? m : Math.max(m, l.y)), -Infinity);
      if (lowest <= g.height - SLOT) spawn(g);
      // the question's fact left the window
      if (g.q) {
        const l = g.lines.find((x) => x.id === g.q!.lineId);
        // a pinned fact can't be evicted, so its question runs on a plain clock instead
        g.left = !l ? 0 : l.pinned ? PIN_SECS - (now - g.q.at) / 1000 : (l.y - top + SLOT * 0.4) / v;
        if (!l || g.left <= 0) lose(l?.pinned ? 'Too slow, even with the pin.' : 'Out of context: that fact was evicted.');
      } else if ((g.wait -= dt) <= 0) {
        g.q = ask(g);
        if (g.q) sfx('click', 1.3);
        else g.wait = 0.3;
      }
      if (g.banner && (g.banner.t -= dt) <= 0) g.banner = null;
      if (g.pop && (g.pop.t -= dt) <= 0) g.pop = null;
      snap();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  /* keys: 1–4 answer; Enter starts */
  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
      if (phase === 'play' && view.q && ['1', '2', '3', '4'].includes(e.key)) answer(view.q.options[Number(e.key) - 1]);
      else if (phase !== 'play' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        start();
      }
    };
    window.addEventListener('keydown', dn);
    return () => window.removeEventListener('keydown', dn);
  });

  const g = view;
  const left = Math.max(0, g.left);
  const top = shelf(g);
  const tokens = Math.round(g.lines.filter((l) => l.pinned || (l.y > top && l.y < g.height)).reduce((n, l) => n + l.text.length, 0) * 3.1);
  const mult = Math.min(3, 1 + g.streak * 0.25);

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Context Window</h1>
        <dl className={s.readout}>
          <div>
            <dt>Score</dt>
            <dd>{g.score.toLocaleString()}</dd>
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

      <main ref={board} className={s.body}>
        {phase === 'intro' && (
          <section className={s.card}>
            <p className={s.kicker}>What being a language model feels like</p>
            <h2>Remember it before it scrolls away.</h2>
            <ol className={s.steps}>
              <li>Facts stream up through your context window. Anything that leaves the top is gone.</li>
              <li>Answer each question before its fact is evicted. Faster is worth more.</li>
              <li>Then facts get updated, injections start lying, and the window shrinks.</li>
            </ol>
            {daily ? (
              <div className={s.daily}>
                <small>Today&rsquo;s daily · #{dailyNo(daily.day)}</small>
                <b>
                  {daily.score.toLocaleString()} · {rankFor(daily.score)}
                </b>
                <span className={s.log}>{daily.log.join('') || '·'}</span>
                <button type="button" className={s.again} onClick={() => share(daily)}>
                  {copied ? 'Copied ✓' : 'Copy your result'}
                </button>
                <p className={s.small}>A new daily tomorrow. Replays today don&rsquo;t change your score.</p>
              </div>
            ) : (
              <button type="button" className={s.go} onClick={() => start(true)}>
                Play today&rsquo;s daily · #{dailyNo(today())}
              </button>
            )}
            <button type="button" className={daily ? s.go : s.again} onClick={() => start(false)}>
              {daily ? 'Endless mode' : 'Endless mode instead'}
            </button>
            {!daily && <p className={s.small}>The daily is the same stream of facts for everyone today. Your first run counts.</p>}
            {best > 0 && <p className={s.small}>Your best: {best.toLocaleString()}</p>}
          </section>
        )}

        {phase === 'play' && (
          <section className={s.game}>
            <div className={s.window} style={{ height: g.height }} aria-live="off">
              <div className={s.edgeTop} style={{ top }}>
                <span>evicted ↑</span>
              </div>
              {g.lines.map((l) => {
                const y = l.pinned ? g.pins.indexOf(l.id) * SLOT : l.y;
                const at = l.value ? l.text.lastIndexOf(l.value) : -1;
                return (
                  <button
                    type="button"
                    key={l.id}
                    className={s.line}
                    data-kind={l.kind}
                    data-pinned={l.pinned ? '' : undefined}
                    data-flash={l.flashT ? l.flash : undefined}
                    style={{ transform: `translateY(${y}px)`, opacity: l.pinned ? 1 : Math.max(0, Math.min(1, (l.y - top + 10) / 50)) }}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      pin(l.id);
                    }}
                    tabIndex={-1}
                    title={l.pinned ? 'Unpin (lets it go)' : 'Pin this line'}
                  >
                    <span className={s.gutter}>{l.pinned ? 'PIN' : String(l.id).padStart(3, '0')}</span>
                    <span className={s.text}>
                      {at >= 0 ? (
                        <>
                          {l.text.slice(0, at)}
                          <b>{l.value}</b>
                          {l.text.slice(at + l.value!.length)}
                        </>
                      ) : (
                        l.text
                      )}
                    </span>
                  </button>
                );
              })}
              <div className={s.meta}>
                <span>
                  {tokens.toLocaleString()} / {SIZES[g.level][0].toLocaleString()} tokens
                </span>
                <span>
                  pins {g.pins.length}/{MAX_PINS}
                </span>
              </div>
              {g.banner && <p className={s.banner}>{g.banner.text}</p>}
            </div>

            <div className={s.panel}>
              <div className={s.stats}>
                <span className={s.hearts} aria-label={`${g.lives} lives`}>
                  {'♥'.repeat(Math.max(0, g.lives))}
                  <i>{'♥'.repeat(LIVES - Math.max(0, g.lives))}</i>
                </span>
                <span>
                  Streak <b>{g.streak}</b>
                </span>
                <span className={s.mult} data-hot={mult >= 2 ? '' : undefined} key={mult}>
                  ×{mult.toFixed(2).replace(/\.?0+$/, '')}
                </span>
              </div>
              {g.q ? (
                <div className={s.q}>
                  <p className={s.prompt}>{g.q.prompt}</p>
                  <div className={s.clock}>
                    <i style={{ width: `${Math.min(100, (left / 12) * 100)}%` }} data-low={left < 2.5 ? '' : undefined} />
                    <span>{g.lines.find((l) => l.id === g.q!.lineId)?.pinned ? 'pinned · ' : 'evicted in '}{left.toFixed(1)}s</span>
                  </div>
                  <div className={s.options}>
                    {g.q.options.map((o, k) => (
                      <button key={o} type="button" onClick={() => answer(o)} data-picked={picked?.v === o ? (picked.good ? 'good' : 'bad') : undefined}>
                        <kbd>{k + 1}</kbd>
                        {o}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className={s.q}>
                  <p className={s.waiting}>Reading…</p>
                </div>
              )}
              {g.pop && (
                <p className={s.pop} data-good={g.pop.good ? '' : undefined} key={g.pop.text + g.score + g.lives}>
                  {g.pop.text}
                </p>
              )}
            </div>
          </section>
        )}

        {phase === 'over' && (
          <section className={s.card}>
            <p className={s.kicker}>Context exhausted</p>
            <h2>{rankFor(g.score)}</h2>
            <p className={s.big}>
              {g.score.toLocaleString()}
              {record && <em>New best</em>}
            </p>
            <p className={s.sum}>
              {g.right} answered · best streak {g.bestStreak} · window down to {SIZES[g.level][0].toLocaleString()} tokens
            </p>
            {g.daily && daily && (
              <div className={s.daily}>
                <small>Daily #{dailyNo(daily.day)}{daily.score !== g.score ? ' · your first run counts' : ''}</small>
                <span className={s.log}>{daily.log.join('') || '·'}</span>
                <button type="button" className={s.again} onClick={() => share(daily)}>
                  {copied ? 'Copied ✓' : 'Copy your result'}
                </button>
              </div>
            )}
            <button type="button" className={s.go} onClick={() => start(g.daily)}>
              {g.daily ? 'Replay the daily' : 'Read again'}
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
