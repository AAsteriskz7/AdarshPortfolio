'use client';

/* Gradient Descent: golf on a loss landscape, with a ball that really rolls. Pull back from the
   ball like a slingshot and let go: how far you pull is your learning rate. Then physics takes
   over: the ball speeds up downhill, slows uphill, and keeps its momentum, so it can roll out of
   a shallow trap or straight past the minimum. Get it to rest under the dashed target line.
   The optimizer changes as you go: plain SGD has heavy friction and stops quickly, Momentum
   glides, and noisy SGD gets random kicks as it rolls. Fly off either edge and the loss goes NaN.
   Nine holes, each with a par. */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, getLevels, saveBest, saveLevels, setBarColours, type LevelProgress } from '@/lib/arcade';
import { LevelSelect } from '../LevelSelect';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './GradientDescent.module.css';

const ID = 'gradient-descent';
const HOLES = 9;
const MAX_STROKES = 10;
const N = 400;
const G = 3.4; // gravity, in landscape units
const MAX_V = 2.4; // the launch speed at a full pull

type Well = { c: number; a: number; w: number };
type Opt = { name: string; friction: number; noise: number; blurb: string };
const OPTS: Opt[] = [
  { name: 'SGD', friction: 2.6, noise: 0, blurb: 'Plain SGD: lots of friction, so it stops close to where it lands.' },
  { name: 'Momentum', friction: 0.85, noise: 0, blurb: 'Momentum: it keeps rolling. Enough speed carries it over a bump.' },
  { name: 'Noisy SGD', friction: 1.2, noise: 1.6, blurb: 'Noisy SGD + momentum: random kicks as it rolls. Sometimes they help.' },
];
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

function makeHole(no: number): Hole {
  const count = no === 1 ? 1 : Math.min(5, 1 + Math.ceil(no / 2));
  const wells: Well[] = Array.from({ length: count }, () => ({ c: 0.12 + Math.random() * 0.76, a: 0.12 + Math.random() * 0.3, w: 0.035 + Math.random() * 0.06 }));
  wells[0].a = 0.65 + Math.random() * 0.2;
  wells[0].w = 0.04 + Math.random() * 0.03;
  const h = { wells, bowl: 1.6 + Math.random() * 0.8 };
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i <= N; i++) {
    const v = rawLoss(h, i / N);
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  const start = Math.abs(wells[0].c - 0.06) > Math.abs(wells[0].c - 0.94) ? 0.06 : 0.94;
  return { no, ...h, start, par: 2 + Math.floor(no / 3), min, max, target: min + (max - min) * 0.08, opt: OPTS[Math.min(2, Math.floor((no - 1) / 3))] };
}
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
function persist(phase: Phase, no: number, cards: Card[]) {
  if (phase === 'intro') return;
  const finished = phase === 'over' || cards.length >= HOLES;
  const at = phase === 'holed' || phase === 'failed' ? no + 1 : no;
  saveLevels<Resume>(ID, HOLES, cards.map((c) => c.points), finished ? null : { hole: at, cards });
}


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
  const [prog, setProg] = useState<LevelProgress<Resume> | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLElement>(null);
  // the ball and the aim live outside React, so the physics can run every frame
  const ball = useRef({ x: 0.06, v: 0, angle: 0, from: 0.06, trail: [] as number[], kick: 0 });
  const aim = useRef<{ dir: number; power: number; px?: number; py?: number; sx?: number; sy?: number } | null>(null);
  const live = useRef({ phase: 'intro' as Phase, hole, strokes: 0 });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setProg(getLevels<Resume>(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#120c22', ink: '#efe9ff', soft: 'rgba(239,233,255,0.08)', accent: '#ff7ab6', accentInk: '#1a0b14' });
  }, []);
  useEffect(() => {
    live.current = { phase, hole, strokes };
  }, [phase, hole, strokes]);
  useEffect(() => {
    persist(phase, hole.no, cards);
  }, [phase, hole.no, cards]);

  const total = cards.reduce((n, c) => n + c.points, 0);

  const loadHole = (no: number) => {
    const h = makeHole(no);
    setHole(h);
    ball.current = { x: h.start, v: 0, angle: 0, from: h.start, trail: [], kick: 0 };
    aim.current = null;
    setStrokes(0);
    setLr(0);
    setLossNow(loss(h, h.start));
    const prev = no > 1 ? makeHole(no - 1).opt.name : '';
    setMsg(no === 1 ? 'Pull back from the ball and let go. Pull further for a bigger learning rate.' : h.opt.name !== prev ? h.opt.blurb : '');
    setPhase('aim');
  };
  const start = (no = 1, keep: Card[] = []) => {
    setCards(keep);
    setRecord(false);
    loadHole(no);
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
    b.v = a.dir * a.power * MAX_V;
    b.trail = [];
    aim.current = null;
    setLr(0);
    setStrokes((n) => n + 1);
    setMsg('');
    setPhase('rolling');
    sfx('shoot', 0.7 + a.power * 0.6);
  };

  const next = () => {
    if (hole.no >= HOLES) {
      const r = saveBest(ID, total);
      setBest(r.best);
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
      if (ph === 'rolling') {
        let moving = true;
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
            setMsg(Math.abs(slope(h, b.x)) < 0.5 ? 'Stuck on flat ground: the gradient is tiny here. Give it a big push.' : '');
            setPhase('aim');
            sfx('hit', 0.8);
          }
        }
      }
      draw(ctx, c, h, b, aim.current, ph, now);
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
            <h2>Roll the loss down to the target.</h2>
            <ol className={s.steps}>
              <li>Pull back from the ball and let go, like a slingshot. Further = bigger learning rate.</li>
              <li>It rolls for real: downhill speeds it up, momentum carries it over bumps.</li>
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
              levels={Array.from({ length: HOLES }, (_, k) => ({ name: `Hole ${k + 1}`, sub: OPTS[Math.min(2, Math.floor(k / 3))].name }))}
              reached={prog?.reached ?? 0}
              marks={(prog?.best ?? []).map((b) => (b === null ? null : `${b} pts`))}
              onPick={(k) => start(k + 1)}
            />
            {best > 0 && <p className={s.small}>Your best: {best.toLocaleString()}</p>}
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
  b: { x: number; v: number; angle: number; trail: number[] },
  a: { dir: number; power: number; px?: number; py?: number; sx?: number; sy?: number } | null,
  phase: Phase,
  now: number,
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
  if (phase === 'aim' && a && a.power > 0) {
    const sim = { x: bx, v: a.dir * a.power * 2.4 };
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 70; i++) {
      for (let j = 0; j < 3; j++) step(h, sim, 1 / 120);
      if (sim.x < 0 || sim.x > 1) break;
      if (i % 3 === 0) {
        const [px, py] = ballAt(sim.x);
        ctx.globalAlpha = 1 - i / 70;
        ctx.beginPath();
        ctx.arc(px, py, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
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
  b.trail.forEach((tx, i) => {
    const [px, py] = ballAt(Math.max(0, Math.min(1, tx)));
    ctx.fillStyle = `rgba(255,122,182,${(i / b.trail.length) * 0.35})`;
    ctx.beginPath();
    ctx.arc(px, py, R * (0.3 + (i / b.trail.length) * 0.5), 0, Math.PI * 2);
    ctx.fill();
  });
  const [cx, cy] = ballAt(bx);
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
