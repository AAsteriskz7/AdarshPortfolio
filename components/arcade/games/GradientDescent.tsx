'use client';

/* Gradient Descent: golf on a loss landscape, in two modes.
   Steps (SGD): pull back from the ball like a slingshot and let go. The ball hops in an arc and
   stays where it lands, like a golf shot. How far it goes is your pull (the learning rate) times
   how steep the ground is (the gradient): on a steep wall a small pull flies, on flat ground a
   big pull barely moves you. From hole 4 the gradients are noisy, so the landing wobbles.
   Momentum: the ball rolls for real and keeps its speed, through valleys full of decoy minima.
   You only see which way you're pushing and how hard, not where it ends up.
   Get the ball to rest under the dashed target line. Fly off either edge and the loss goes NaN. */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, getLevels, saveBest, saveLevels, setBarColours, type LevelProgress } from '@/lib/arcade';
import { LevelSelect } from '../LevelSelect';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './GradientDescent.module.css';

const ID = 'gradient-descent';
type Mode = 'step' | 'roll';
/** each mode keeps its own holes and best */
const MODE_ID: Record<Mode, string> = { step: ID, roll: 'gradient-descent-momentum' };
const HOLES = 9;
const MAX_STROKES = 10;
const N = 400;
const G = 3.4; // gravity, in landscape units
const MAX_V = 2.4; // the launch speed at a full pull

type Well = { c: number; a: number; w: number };
type Opt = { name: string; friction: number; noise: number; blurb: string };
const optFor = (mode: Mode, no: number): Opt =>
  mode === 'step'
    ? no < 4
      ? { name: 'SGD', friction: 0, noise: 0, blurb: 'Each step is learning rate × slope: steep ground sends you far, flat ground barely moves you.' }
      : { name: 'Noisy SGD', friction: 0, noise: 0.018 + (no - 4) * 0.006, blurb: 'Noisy gradients: where you land wobbles a little now.' }
    : no < 4
      ? { name: 'Momentum', friction: 1.1, noise: 0, blurb: 'Momentum: it keeps rolling. Leave it resting in the deepest valley, not a decoy.' }
      : no < 7
        ? { name: 'High momentum', friction: 0.65, noise: 0, blurb: 'Less friction: it glides much further before it settles.' }
        : { name: 'Noisy momentum', friction: 0.75, noise: 1.4, blurb: 'Noisy momentum: random kicks as it rolls.' };
interface Hole {
  no: number;
  wells: Well[];
  bowl: number;
  start: number;
  par: number;
  min: number;
  max: number;
  target: number;
  opt: Opt;
}
const rawLoss = (h: Pick<Hole, 'wells' | 'bowl'>, x: number) => 0.4 + h.bowl * (x - 0.5) ** 2 - h.wells.reduce((n, w) => n + w.a * Math.exp(-((x - w.c) ** 2) / (2 * w.w * w.w)), 0);

function makeHole(no: number, mode: Mode = 'step'): Hole {
  let wells: Well[];
  let flip = false;
  if (mode === 'step') {
    const count = no === 1 ? 1 : Math.min(5, 1 + Math.ceil(no / 2));
    wells = Array.from({ length: count }, () => ({ c: 0.12 + Math.random() * 0.76, a: 0.15 + Math.random() * 0.35, w: 0.03 + Math.random() * 0.06 }));
    wells[0].a = 0.65 + Math.random() * 0.2;
    wells[0].w = 0.035 + Math.random() * 0.03;
  } else {
    // the real minimum is narrow and far from the tee, with deep decoys on the way
    const count = Math.min(6, 2 + Math.ceil(no / 2));
    wells = Array.from({ length: count }, () => ({ c: 0.15 + Math.random() * 0.6, a: 0.35 + Math.random() * 0.2, w: 0.03 + Math.random() * 0.03 }));
    wells[0] = { c: 0.62 + Math.random() * 0.26, a: 0.72 + Math.random() * 0.12, w: 0.024 + Math.random() * 0.012 };
    flip = Math.random() < 0.5;
    if (flip) wells = wells.map((w) => ({ ...w, c: 1 - w.c }));
  }
  const h = { wells, bowl: 1.6 + Math.random() * 0.8 };
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i <= N; i++) {
    const v = rawLoss(h, i / N);
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  const start = mode === 'roll' ? (flip ? 0.94 : 0.06) : Math.abs(wells[0].c - 0.06) > Math.abs(wells[0].c - 0.94) ? 0.06 : 0.94;
  const par = mode === 'step' ? 2 + Math.floor(no / 3) : 2 + Math.floor(no / 4);
  return { no, ...h, start, par, min, max, target: min + (max - min) * (mode === 'step' ? 0.08 : 0.06), opt: optFor(mode, no) };
}
type Fly = { from: number; to: number; t: number; dur: number };
const gauss = () => Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random());
const loss = (h: Hole, x: number) => (rawLoss(h, x) - h.min) / (h.max - h.min);
const slope = (h: Hole, x: number) => (loss(h, x + 0.0005) - loss(h, x - 0.0005)) / 0.001;
const targetN = (h: Hole) => (h.target - h.min) / (h.max - h.min);

/** one physics step for a ball on the curve; returns false once it has come to rest */
function step(h: Hole, b: { x: number; v: number }, dt: number, kick = 0) {
  const sl = slope(h, b.x);
  const pull = (-G * sl) / (1 + sl * sl); // gravity along the curve
  b.v += (pull - h.opt.friction * b.v + kick) * dt;
  b.x += b.v * dt;
  // static friction: slow enough on gentle enough ground, and it stops (judged by the pull along
  // the slope itself, so it never sticks to a steep wall)
  const along = (G * Math.abs(sl)) / Math.hypot(1, sl);
  return !(Math.abs(b.v) < 0.012 && along < 0.35 + h.opt.friction * 0.12);
}

type Phase = 'intro' | 'aim' | 'rolling' | 'holed' | 'failed' | 'over';
type Card = { par: number; strokes: number; points: number };
type Resume = { hole: number; cards: Card[] };

/** save after every hole: unlock the next, keep your best, and remember the round so far */
function persist(phase: Phase, mode: Mode, no: number, cards: Card[]) {
  if (phase === 'intro') return;
  const finished = phase === 'over' || cards.length >= HOLES;
  const at = phase === 'holed' || phase === 'failed' ? no + 1 : no;
  saveLevels<Resume>(MODE_ID[mode], HOLES, cards.map((c) => c.points), finished ? null : { hole: at, cards });
}

/** an SGD step: the pull is the learning rate, the ground's steepness the gradient */
const hopFor = (h: Hole, x: number, dir: number, power: number) => dir * power * 0.3 * (0.2 + Math.min(4, Math.abs(slope(h, x))) * 0.35);



const RANKS: [number, string][] = [
  [0, 'Exploding gradients'],
  [1500, 'Stuck in a local minimum'],
  [3000, 'Converging'],
  [4200, 'Well-tuned'],
  [5000, 'Adam would be proud'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

export function GradientDescent() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [hole, setHole] = useState<Hole>(() => makeHole(1));
  const [strokes, setStrokes] = useState(0);
  const [lr, setLr] = useState(0);
  const [cards, setCards] = useState<Card[]>([]);
  const [msg, setMsg] = useState('');
  const [lossNow, setLossNow] = useState(1);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const [mode, setMode] = useState<Mode>('step');
  const [progs, setProgs] = useState<Record<Mode, LevelProgress<Resume>> | null>(null);
  const [bests, setBests] = useState<Record<Mode, number>>({ step: 0, roll: 0 });
  const prog = progs?.[mode] ?? null;
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLElement>(null);
  // the ball and the aim live outside React, so the physics can run every frame
  const ball = useRef({ x: 0.06, v: 0, angle: 0, from: 0.06, trail: [] as number[], kick: 0, fly: null as Fly | null });
  const aim = useRef<{ dir: number; power: number; px?: number; py?: number; sx?: number; sy?: number } | null>(null);
  const live = useRef({ phase: 'intro' as Phase, hole, strokes: 0, mode: 'step' as Mode });

  useEffect(() => {
    const b = { step: getBest(MODE_ID.step), roll: getBest(MODE_ID.roll) };
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBests(b);
    setBest(b.step);
    setProgs({ step: getLevels<Resume>(MODE_ID.step), roll: getLevels<Resume>(MODE_ID.roll) });
    setMute(isMuted());
    return setBarColours({ bg: '#120c22', ink: '#efe9ff', soft: 'rgba(239,233,255,0.08)', accent: '#ff7ab6', accentInk: '#1a0b14' });
  }, []);
  useEffect(() => {
    live.current = { phase, hole, strokes, mode };
  }, [phase, hole, strokes, mode]);
  useEffect(() => {
    persist(phase, mode, hole.no, cards);
  }, [phase, mode, hole.no, cards]);

  const total = cards.reduce((n, c) => n + c.points, 0);

  const loadHole = (no: number, m: Mode = mode) => {
    const h = makeHole(no, m);
    setHole(h);
    ball.current = { x: h.start, v: 0, angle: 0, from: h.start, trail: [], kick: 0, fly: null };
    aim.current = null;
    setStrokes(0);
    setLr(0);
    setLossNow(loss(h, h.start));
    const prev = no > 1 ? optFor(m, no - 1).name : '';
    setMsg(no === 1 ? `Pull back from the ball and let go. ${h.opt.blurb}` : h.opt.name !== prev ? h.opt.blurb : '');
    setPhase('aim');
  };
  const start = (no = 1, keep: Card[] = [], m: Mode = mode) => {
    setMode(m);
    setBest(bests[m]);
    setCards(keep);
    setRecord(false);
    loadHole(no, m);
    sfx('click');
  };

  const launch = () => {
    const a = aim.current;
    if (live.current.phase !== 'aim' || !a || a.power < 0.03) {
      aim.current = null;
      setLr(0);
      return;
    }
    const b = ball.current;
    b.from = b.x;
    b.trail = [];
    if (live.current.mode === 'step') {
      const h = live.current.hole;
      const noise = h.opt.noise ? gauss() * h.opt.noise * (0.5 + a.power) : 0;
      const to = b.x + hopFor(h, b.x, a.dir, a.power) + noise;
      b.fly = { from: b.x, to, t: 0, dur: 0.45 + Math.min(0.4, Math.abs(to - b.x) * 0.8) };
    } else b.v = a.dir * a.power * MAX_V;
    aim.current = null;
    setLr(0);
    setStrokes((n) => n + 1);
    setMsg('');
    setPhase('rolling');
    sfx('shoot', 0.7 + a.power * 0.6);
  };

  const next = () => {
    if (hole.no >= HOLES) {
      const r = saveBest(MODE_ID[mode], total);
      setBest(r.best);
      setBests((bs) => ({ ...bs, [mode]: r.best }));
      setRecord(r.record);
      setPhase('over');
    } else loadHole(hole.no + 1);
  };

  /* the loop: physics while rolling, drawing always */
  useEffect(() => {
    if (phase === 'intro' || phase === 'over') return;
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    let lastLossPost = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const { phase: ph, hole: h } = live.current;
      const b = ball.current;
      if (ph === 'rolling' && b.fly) {
        // a step: one hop along an arc, and it stays where it lands
        const f = b.fly;
        f.t = Math.min(1, f.t + dt / f.dur);
        b.x = f.from + (f.to - f.from) * f.t;
        b.angle += Math.sign(f.to - f.from) * dt * 14;
        if (f.t >= 1) {
          b.fly = null;
          b.x = f.to;
          b.v = 0;
          if (b.x < 0 || b.x > 1) b.x = -1; // let the shared landing code call it NaN
          else sfx('hit', 0.9);
        }
        if (now - lastLossPost > 80 && b.x >= 0) {
          lastLossPost = now;
          setLossNow(loss(h, Math.max(0, Math.min(1, b.x))));
        }
      }
      if (ph === 'rolling' && !b.fly) {
        let moving = live.current.mode === 'roll';
        const sub = 8;
        for (let i = 0; i < sub && moving; i++) {
          if (h.opt.noise && Math.random() < 0.04) b.kick = (Math.random() - 0.5) * 2 * h.opt.noise * 6;
          b.kick *= 0.8;
          const px = b.x;
          moving = step(h, b, dt / sub, b.kick);
          // the ball turns as it rolls: arc length over its radius
          const dy = loss(h, b.x) - loss(h, px);
          b.angle += Math.sign(b.x - px) * Math.hypot(b.x - px, dy) * 60;
          if (b.x < 0 || b.x > 1) break;
        }
        b.trail.push(b.x);
        if (b.trail.length > 40) b.trail.shift();
        if (now - lastLossPost > 80) {
          lastLossPost = now;
          setLossNow(loss(h, Math.max(0, Math.min(1, b.x))));
        }
        if (b.x < 0 || b.x > 1) {
          // off the map: the loss goes NaN, and the ball goes back where it was
          b.x = b.from;
          b.v = 0;
          b.trail = [];
          setLossNow(loss(h, b.x));
          setMsg('Diverged: the loss went to NaN. Try a smaller learning rate.');
          sfx('bad');
          setPhase(live.current.strokes >= MAX_STROKES ? 'failed' : 'aim');
          if (live.current.strokes >= MAX_STROKES) setCards((cs) => [...cs, { par: h.par, strokes: MAX_STROKES, points: 0 }]);
        } else if (!moving) {
          b.v = 0;
          const l = loss(h, b.x);
          setLossNow(l);
          const st = live.current.strokes;
          if (l <= targetN(h)) {
            const points = Math.max(100, 700 - (st - h.par) * 120 + (st < h.par ? 150 : 0));
            setCards((cs) => [...cs, { par: h.par, strokes: st, points }]);
            setMsg(st === 1 ? 'Hole in one!' : st < h.par ? 'Under par!' : st === h.par ? 'Par.' : `${st - h.par} over par.`);
            setPhase('holed');
            sfx('win');
          } else if (st >= MAX_STROKES) {
            setCards((cs) => [...cs, { par: h.par, strokes: MAX_STROKES, points: 0 }]);
            setPhase('failed');
            sfx('bad');
          } else {
            setMsg(Math.abs(slope(h, b.x)) < 0.5 ? 'Flat ground: the gradient is tiny here, so steps barely move you. Pull hard.' : '');
            setPhase('aim');
            sfx('hit', 0.8);
          }
        }
      }
      draw(ctx, c, h, b, aim.current, ph, now, live.current.mode);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  /* aiming with a pointer: pull back from the ball, like a slingshot */
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'aim') return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    aim.current = { dir: 1, power: 0, sx: e.clientX - r.left, sy: e.clientY - r.top, px: e.clientX - r.left, py: e.clientY - r.top };
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const a = aim.current;
    if (!a || a.sx === undefined || phase !== 'aim') return;
    const r = e.currentTarget.getBoundingClientRect();
    a.px = e.clientX - r.left;
    a.py = e.clientY - r.top;
    const pull = a.sx - a.px; // pulling left launches right
    a.dir = pull >= 0 ? 1 : -1;
    a.power = Math.min(1, Math.abs(pull) / Math.max(160, r.width * 0.32));
    setLr(a.power);
  };

  /* keys: ← → set direction and power, Space shoots, Enter moves on */
  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
      if (phase === 'aim' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        const dir = e.key === 'ArrowLeft' ? -1 : 1;
        const a = aim.current && aim.current.sx === undefined ? aim.current : { dir, power: 0 };
        if (a.dir !== dir) a.power = Math.max(0, a.power - 0.08);
        else a.power = Math.min(1, a.power + 0.06);
        if (a.power === 0) a.dir = dir;
        aim.current = a;
        setLr(a.power);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (e.repeat) return;
        if (phase === 'aim') launch();
        else if (phase === 'holed' || phase === 'failed') next();
        else if (phase === 'intro' || phase === 'over') start();
      }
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
        <h1 className={s.title}>Gradient Descent</h1>
        <dl className={s.readout}>
          <div>
            <dt>Score</dt>
            <dd>{total.toLocaleString()}</dd>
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
            <p className={s.kicker}>Golf on a loss landscape</p>
            <h2>Get the loss under the target.</h2>
            <div className={s.modes} role="radiogroup" aria-label="Mode">
              {(
                [
                  ['step', 'Steps', 'SGD. Each shot hops and sticks. Steep ground flies, flat ground crawls.'],
                  ['roll', 'Momentum', 'It rolls and keeps rolling. Decoy valleys, no landing preview.'],
                ] as const
              ).map(([m, name, note]) => (
                <button key={m} type="button" role="radio" aria-checked={mode === m} className={s.modePick} onClick={() => setMode(m)}>
                  <b>{name}</b>
                  <span>{note}</span>
                  {bests[m] > 0 && <small>Best {bests[m].toLocaleString()}</small>}
                </button>
              ))}
            </div>
            <ol className={s.steps}>
              <li>Pull back from the ball and let go, like a slingshot. Further = bigger learning rate.</li>
              <li>{mode === 'step' ? 'The ball hops in an arc and stays where it lands.' : 'Downhill speeds it up, uphill slows it, friction stops it.'}</li>
              <li>Make it stop under the dashed line. Too hard and it flies off the map.</li>
            </ol>
            {prog?.resume ? (
              <>
                <button type="button" className={s.go} onClick={() => start(prog.resume!.hole, prog.resume!.cards)}>
                  Continue · hole {prog.resume.hole}
                </button>
                <button type="button" className={s.again} onClick={() => start()}>
                  Start a new round
                </button>
              </>
            ) : (
              <button type="button" className={s.go} onClick={() => start()}>
                Start training
              </button>
            )}
            <LevelSelect
              title="Holes"
              levels={Array.from({ length: HOLES }, (_, k) => ({ name: `Hole ${k + 1}`, sub: optFor(mode, k + 1).name }))}
              reached={prog?.reached ?? 0}
              marks={(prog?.best ?? []).map((b) => (b === null ? null : `${b} pts`))}
              onPick={(k) => start(k + 1)}
            />
          </section>
        )}

        {phase !== 'intro' && phase !== 'over' && (
          <section className={s.game}>
            <div className={s.bar}>
              <div>
                <small>Hole</small>
                <b>
                  {hole.no}
                  <span>/{HOLES}</span>
                </b>
              </div>
              <div>
                <small>Steps · par {hole.par}</small>
                <b data-over={strokes > hole.par ? '' : undefined}>{strokes}</b>
              </div>
              <div>
                <small>Loss</small>
                <b data-good={lossNow <= targetN(hole) ? '' : undefined}>{lossNow.toFixed(3)}</b>
              </div>
              <div className={s.tags}>
                <span title={hole.opt.blurb}>{hole.opt.name}</span>
              </div>
            </div>
            <div className={s.stage}>
              <canvas
                ref={canvas}
                className={s.canvas}
                data-aim={phase === 'aim' ? '' : undefined}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={launch}
                onPointerCancel={() => {
                  aim.current = null;
                  setLr(0);
                }}
                aria-label="The loss landscape. Drag back from the ball and release to roll it; arrow keys and Space work too."
              />
              {msg && <p className={s.msg}>{msg}</p>}
              {(phase === 'holed' || phase === 'failed') && (
                <div className={s.result}>
                  <b>{phase === 'holed' ? 'Converged' : 'Out of steps'}</b>
                  <span>{phase === 'holed' ? `${strokes} ${strokes === 1 ? 'step' : 'steps'} · +${cards[cards.length - 1]?.points ?? 0}` : 'No points this hole'}</span>
                  <button type="button" className={s.go} onClick={next}>
                    {hole.no >= HOLES ? 'See your scorecard' : `Hole ${hole.no + 1}`}
                  </button>
                </div>
              )}
            </div>
            <div className={s.meter}>
              <small>Learning rate</small>
              <i>
                <b style={{ width: `${lr * 100}%` }} />
              </i>
              <span>{phase === 'aim' ? (lr > 0 ? `${(lr * 0.1).toFixed(3)} · let go to step` : 'drag back from the ball, or ← → then Space') : phase === 'rolling' ? 'rolling…' : ''}</span>
            </div>
          </section>
        )}

        {phase === 'over' && (
          <section className={s.card}>
            <p className={s.kicker}>Training complete</p>
            <h2>{rankFor(total)}</h2>
            <p className={s.big}>
              {total.toLocaleString()}
              {record && <em>New best</em>}
            </p>
            <table className={s.scorecard}>
              <tbody>
                <tr>
                  <th>Hole</th>
                  {cards.map((_, i) => (
                    <td key={i}>{i + 1}</td>
                  ))}
                </tr>
                <tr>
                  <th>Par</th>
                  {cards.map((c, i) => (
                    <td key={i}>{c.par}</td>
                  ))}
                </tr>
                <tr>
                  <th>Steps</th>
                  {cards.map((c, i) => (
                    <td key={i} data-tone={c.points === 0 ? 'bad' : c.strokes <= c.par ? 'good' : undefined}>
                      {c.points === 0 ? '×' : c.strokes}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
            <button type="button" className={s.go} onClick={() => start()}>
              Train again
            </button>
            <button
              type="button"
              className={s.again}
              onClick={() => {
                setProgs({ step: getLevels<Resume>(MODE_ID.step), roll: getLevels<Resume>(MODE_ID.roll) });
                setMode(mode === 'step' ? 'roll' : 'step');
                setPhase('intro');
              }}
            >
              {mode === 'step' ? 'Try Momentum mode' : 'Try Steps mode'}
            </button>
          </section>
        )}
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function draw(
  ctx: CanvasRenderingContext2D,
  c: HTMLCanvasElement,
  h: Hole,
  b: { x: number; v: number; angle: number; trail: number[]; fly: Fly | null },
  a: { dir: number; power: number; px?: number; py?: number; sx?: number; sy?: number } | null,
  phase: Phase,
  now: number,
  mode: Mode,
) {
  const W = c.clientWidth;
  const H = c.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pad = { l: 20, r: 20, t: 40, b: 30 };
  const X = (v: number) => pad.l + v * (W - pad.l - pad.r);
  const Y = (v: number) => pad.t + (1 - v) * (H - pad.t - pad.b);
  const R = Math.max(8, Math.min(13, W / 70));
  ctx.clearRect(0, 0, W, H);

  // faint contour lines behind the landscape
  ctx.strokeStyle = 'rgba(239,233,255,0.05)';
  ctx.lineWidth = 1;
  for (let k = 1; k < 10; k++) {
    ctx.beginPath();
    ctx.moveTo(0, Y(k / 10));
    ctx.lineTo(W, Y(k / 10));
    ctx.stroke();
  }

  // the target zone: everything below the line glows
  const tY = Y(targetN(h));
  const zone = ctx.createLinearGradient(0, tY, 0, H);
  zone.addColorStop(0, 'rgba(126,255,190,0.16)');
  zone.addColorStop(1, 'rgba(126,255,190,0)');
  ctx.fillStyle = zone;
  ctx.fillRect(0, tY, W, H - tY);

  // the landscape
  const g = ctx.createLinearGradient(0, pad.t, 0, H);
  g.addColorStop(0, 'rgba(255,122,182,0.32)');
  g.addColorStop(1, 'rgba(124,92,255,0.06)');
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const v = i / N;
    if (i) ctx.lineTo(X(v), Y(loss(h, v)));
    else ctx.moveTo(X(v), Y(loss(h, v)));
  }
  ctx.lineTo(X(1), H);
  ctx.lineTo(X(0), H);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const v = i / N;
    if (i) ctx.lineTo(X(v), Y(loss(h, v)));
    else ctx.moveTo(X(v), Y(loss(h, v)));
  }
  ctx.strokeStyle = '#ff7ab6';
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(255,122,182,0.6)';
  ctx.shadowBlur = 12;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // the target line, and a flag at the true minimum
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = 'rgba(126,255,190,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, tY);
  ctx.lineTo(W, tY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(126,255,190,0.9)';
  ctx.font = '700 12px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('target', 10, tY - 7);
  let mx = 0;
  for (let i = 0; i <= N; i++) if (loss(h, i / N) < loss(h, mx)) mx = i / N;
  const fx = X(mx);
  const fy = Y(loss(h, mx));
  ctx.strokeStyle = '#efe9ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx, fy - 46);
  ctx.stroke();
  const wave = Math.sin(now / 260) * 3;
  ctx.fillStyle = '#7effbe';
  ctx.beginPath();
  ctx.moveTo(fx, fy - 46);
  ctx.lineTo(fx + 22, fy - 40 + wave);
  ctx.lineTo(fx, fy - 32);
  ctx.closePath();
  ctx.fill();

  // where the ball would head: the first part of the roll, simulated (noise left out)
  const bx = Math.max(0, Math.min(1, b.x));
  const ballAt = (x: number): [number, number] => {
    const sl = slope(h, x);
    // sit on top of the curve, along its normal in screen space
    const sx = X(x);
    const sy = Y(loss(h, x));
    const k = (H - pad.t - pad.b) / (W - pad.l - pad.r);
    const nx = (sl * k) / Math.hypot(1, sl * k);
    const ny = -1 / Math.hypot(1, sl * k);
    return [sx + nx * R, sy + ny * R];
  };
  /** a point on a hop's arc, in screen space */
  const arcAt = (from: number, to: number, t: number): [number, number] => {
    const [x0, y0] = ballAt(Math.max(0, Math.min(1, from)));
    const [, y1] = ballAt(Math.max(0, Math.min(1, to)));
    const ex = X(to);
    const lift = 26 + Math.abs(ex - x0) * 0.45;
    return [x0 + (ex - x0) * t, y0 + (y1 - y0) * t - Math.sin(Math.PI * t) * lift];
  };
  if (phase === 'aim' && a && a.power > 0) {
    if (mode === 'step') {
      // a golf aim guide: the start of the arc, fading out well before it lands
      const to = bx + hopFor(h, bx, a.dir, a.power);
      ctx.fillStyle = to < 0 || to > 1 ? '#ff5d7a' : 'rgba(255,255,255,0.85)';
      for (let i = 1; i <= 9; i++) {
        const [px, py] = arcAt(bx, to, i * 0.045);
        ctx.globalAlpha = 1 - i / 10;
        ctx.beginPath();
        ctx.arc(px, py, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // momentum: only which way and how hard, not where it ends up
      const [cx0, cy0] = ballAt(bx);
      const len = 24 + a.power * 90;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx0 + a.dir * (R + 4), cy0);
      ctx.lineTo(cx0 + a.dir * (R + len), cy0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx0 + a.dir * (R + len + 10), cy0);
      ctx.lineTo(cx0 + a.dir * (R + len), cy0 - 7);
      ctx.lineTo(cx0 + a.dir * (R + len), cy0 + 7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // the slingshot band
    if (a.sx !== undefined && a.px !== undefined && a.py !== undefined) {
      const [cx, cy] = ballAt(bx);
      ctx.strokeStyle = 'rgba(255,122,182,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(a.px, a.py);
      ctx.stroke();
      ctx.fillStyle = '#ff7ab6';
      ctx.beginPath();
      ctx.arc(a.px, a.py, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // the trail and the ball, turning as it rolls
  if (mode === 'roll') b.trail.forEach((tx, i) => {
    const [px, py] = ballAt(Math.max(0, Math.min(1, tx)));
    ctx.fillStyle = `rgba(255,122,182,${(i / b.trail.length) * 0.35})`;
    ctx.beginPath();
    ctx.arc(px, py, R * (0.3 + (i / b.trail.length) * 0.5), 0, Math.PI * 2);
    ctx.fill();
  });
  const [cx, cy] = b.fly ? arcAt(b.fly.from, b.fly.to, b.fly.t) : ballAt(bx);
  if (b.fly) {
    // the hop's dotted path behind the ball
    ctx.fillStyle = 'rgba(255,122,182,0.5)';
    for (let t = 0; t < b.fly.t; t += 0.06) {
      const [px, py] = arcAt(b.fly.from, b.fly.to, t);
      ctx.beginPath();
      ctx.arc(px, py, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.shadowColor = '#ff7ab6';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.rotate(b.angle);
  ctx.strokeStyle = '#ff7ab6';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-R * 0.65, 0);
  ctx.lineTo(R * 0.65, 0);
  ctx.stroke();
  ctx.restore();
  if (phase === 'aim' && !a) {
    // a gentle pulse invites the first drag
    const pulse = (now / 900) % 1;
    ctx.strokeStyle = `rgba(255,122,182,${1 - pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, R + pulse * 22, 0, Math.PI * 2);
    ctx.stroke();
  }
}
