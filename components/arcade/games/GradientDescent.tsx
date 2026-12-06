'use client';

/* Gradient Descent: golf on a loss landscape. You're an optimizer standing on a hilly loss curve;
   the goal is to get the loss under the dashed target line. Hold to charge your learning rate,
   release to take one gradient step: the step goes downhill, and its size is learning rate ×
   slope. Too small and you crawl; too big and you overshoot up the far side, or right off the map
   (the loss goes NaN). Flat valleys trap you, because the slope there is nearly zero. From hole 4,
   steps are noisy (stochastic gradients), which can shake you out of a trap; from hole 7 you have
   momentum, which carries speed between steps. Nine holes, each with a par. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, saveBest, setBarColours } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './GradientDescent.module.css';

const ID = 'gradient-descent';
const HOLES = 9;
const MAX_STROKES = 12;
const N = 400;

type Well = { c: number; a: number; w: number };
interface Hole {
  no: number;
  wells: Well[];
  bowl: number;
  start: number;
  noise: number;
  momentum: number;
  par: number;
  min: number;
  max: number;
  target: number;
}
/** the loss at x, before normalising */
const rawLoss = (h: Pick<Hole, 'wells' | 'bowl'>, x: number) => 0.4 + h.bowl * (x - 0.5) ** 2 - h.wells.reduce((n, w) => n + w.a * Math.exp(-((x - w.c) ** 2) / (2 * w.w * w.w)), 0);

function makeHole(no: number): Hole {
  // hole 1 is a single valley; traps (local minima) come in from hole 2
  const count = no === 1 ? 1 : Math.min(5, 1 + Math.ceil(no / 2));
  const wells: Well[] = Array.from({ length: count }, () => ({ c: 0.12 + Math.random() * 0.76, a: 0.15 + Math.random() * 0.35, w: 0.03 + Math.random() * 0.06 }));
  // one well is clearly the deepest: the global minimum
  wells[0].a = 0.65 + Math.random() * 0.2;
  wells[0].w = 0.035 + Math.random() * 0.03;
  const h = { wells, bowl: 1.6 + Math.random() * 0.8 };
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i <= N; i++) {
    const v = rawLoss(h, i / N);
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  const start = Math.abs(wells[0].c - 0.06) > Math.abs(wells[0].c - 0.94) ? 0.06 : 0.94;
  return {
    no,
    ...h,
    start,
    noise: no >= 4 ? 0.05 + (no - 4) * 0.012 : 0.015,
    momentum: no >= 7 ? 0.6 : 0,
    par: 3 + Math.floor(no / 3),
    min,
    max,
    target: min + (max - min) * 0.07,
  };
}
const loss = (h: Hole, x: number) => (rawLoss(h, x) - h.min) / (h.max - h.min);
const slope = (h: Hole, x: number) => (loss(h, x + 0.001) - loss(h, x - 0.001)) / 0.002;
const targetN = (h: Hole) => (h.target - h.min) / (h.max - h.min);
const gauss = () => Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random());

type Phase = 'intro' | 'aim' | 'moving' | 'holed' | 'failed' | 'over';
type Card = { par: number; strokes: number; points: number };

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
  const [x, setX] = useState(0.06);
  const [strokes, setStrokes] = useState(0);
  const [power, setPower] = useState(0);
  const [charging, setCharging] = useState(false);
  const [cards, setCards] = useState<Card[]>([]);
  const [msg, setMsg] = useState('');
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLElement>(null);
  const anim = useRef({ from: 0, to: 0, t: 0, v: 0, charge0: 0 });

  useEffect(() => {
     
    setBest(getBest(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#120c22', ink: '#efe9ff', soft: 'rgba(239,233,255,0.08)', accent: '#ff7ab6', accentInk: '#1a0b14' });
  }, []);

  const total = cards.reduce((n, c) => n + c.points, 0);

  const loadHole = (no: number) => {
    const h = makeHole(no);
    setHole(h);
    setX(h.start);
    setStrokes(0);
    setPower(0);
    anim.current.v = 0;
    setMsg(no === 4 ? 'New: noisy gradients. Your steps wobble now.' : no === 7 ? 'New: momentum. Speed carries over between steps.' : '');
    setPhase('aim');
  };
  const start = () => {
    setCards([]);
    setRecord(false);
    loadHole(1);
    sfx('click');
  };

  /** the step you'd take at this power, before noise */
  const stepFor = useCallback((p: number, at: number) => {
    const lr = p * 0.2;
    return -lr * slope(hole, at) + hole.momentum * anim.current.v;
  }, [hole]);

  const release = () => {
    if (phase !== 'aim' || !charging) return;
    setCharging(false);
    const base = stepFor(power, x);
    const noisy = base + (hole.noise ? gauss() * hole.noise * (0.4 + power) : 0);
    anim.current = { ...anim.current, from: x, to: x + noisy, t: 0, v: noisy };
    setStrokes((n) => n + 1);
    setPhase('moving');
    sfx('shoot', 0.7 + power * 0.6);
  };

  /* charging: the power meter swings up and down while you hold */
  useEffect(() => {
    if (!charging) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = (now - t0) / 1000;
      setPower(Math.abs(Math.sin(t * 1.6)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [charging]);

  /* the step, flying along an arc */
  useEffect(() => {
    if (phase !== 'moving') return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const a = anim.current;
      a.t = Math.min(1, a.t + (now - last) / 1000 / 0.55);
      last = now;
      const cur = a.from + (a.to - a.from) * a.t;
      setX(cur);
      if (a.t < 1) {
        raf = requestAnimationFrame(tick);
        return;
      }
      // landed
      if (a.to < 0 || a.to > 1) {
        setX(a.from);
        anim.current.v = 0;
        setMsg('Diverged: the loss went to NaN. Step back and try a smaller learning rate.');
        sfx('bad');
        setPhase(strokesLeft() ? 'aim' : 'failed');
        return;
      }
      const l = loss(hole, a.to);
      if (l <= targetN(hole)) {
        const st = strokesNow();
        const points = Math.max(100, 700 - (st - hole.par) * 120 + (st < hole.par ? 150 : 0));
        setCards((c) => [...c, { par: hole.par, strokes: st, points }]);
        setMsg(st <= hole.par - 1 ? 'Under par!' : st === hole.par ? 'Par.' : `${st - hole.par} over par.`);
        setPhase('holed');
        sfx('win');
        return;
      }
      sfx('hit', 0.8);
      if (!strokesLeft()) {
        setCards((c) => [...c, { par: hole.par, strokes: MAX_STROKES, points: 0 }]);
        setPhase('failed');
        sfx('bad');
        return;
      }
      setMsg(Math.abs(slope(hole, a.to)) < 0.4 && l > targetN(hole) ? 'Flat ground: the slope is tiny, so steps barely move you.' : '');
      setPhase('aim');
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  // the stroke count, read inside the animation without restarting it
  const strokeRef = useRef(0);
  useEffect(() => {
    strokeRef.current = strokes;
  }, [strokes]);
  const strokesNow = () => strokeRef.current;
  const strokesLeft = () => strokeRef.current < MAX_STROKES;

  const next = () => {
    if (hole.no >= HOLES) {
      const r = saveBest(ID, total);
      setBest(r.best);
      setRecord(r.record);
      setPhase('over');
    } else loadHole(hole.no + 1);
  };

  /* drawing */
  useEffect(() => {
    const c = canvas.current;
    if (!c || phase === 'intro' || phase === 'over') return;
    const ctx = c.getContext('2d')!;
    const W = c.clientWidth;
    const H = c.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pad = { l: 46, r: 16, t: 24, b: 34 };
    const X = (v: number) => pad.l + v * (W - pad.l - pad.r);
    const Y = (v: number) => pad.t + (1 - v) * (H - pad.t - pad.b);
    ctx.clearRect(0, 0, W, H);
    // axes
    ctx.strokeStyle = 'rgba(239,233,255,0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, H - pad.b);
    ctx.lineTo(W - pad.r, H - pad.b);
    ctx.stroke();
    ctx.fillStyle = 'rgba(239,233,255,0.5)';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('loss', 8, pad.t + 4);
    ctx.textAlign = 'right';
    ctx.fillText('parameter →', W - pad.r, H - 10);
    // the landscape
    const g = ctx.createLinearGradient(0, pad.t, 0, H - pad.b);
    g.addColorStop(0, 'rgba(255,122,182,0.35)');
    g.addColorStop(1, 'rgba(124,92,255,0.08)');
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const v = i / N;
      const px = X(v);
      const py = Y(loss(hole, v));
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.lineTo(X(1), H - pad.b);
    ctx.lineTo(X(0), H - pad.b);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const v = i / N;
      if (i) ctx.lineTo(X(v), Y(loss(hole, v)));
      else ctx.moveTo(X(v), Y(loss(hole, v)));
    }
    ctx.strokeStyle = '#ff7ab6';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // the target
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(126,255,190,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(targetN(hole)));
    ctx.lineTo(X(1), Y(targetN(hole)));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(126,255,190,0.9)';
    ctx.textAlign = 'left';
    ctx.fillText('target', X(0) + 6, Y(targetN(hole)) - 6);
    // the ball: on the curve, or arcing through the air mid-step
    const a = anim.current;
    let bx = x;
    let by = loss(hole, Math.max(0, Math.min(1, x)));
    if (phase === 'moving') {
      const fromY = loss(hole, a.from);
      const toY = loss(hole, Math.max(0, Math.min(1, a.to)));
      by = fromY + (toY - fromY) * a.t + Math.sin(Math.PI * a.t) * 0.12 * Math.min(1, Math.abs(a.to - a.from) * 4);
      bx = a.from + (a.to - a.from) * a.t;
    }
    // the slope and the step you're aiming
    if (phase === 'aim') {
      const sl = slope(hole, x);
      ctx.strokeStyle = 'rgba(239,233,255,0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(X(x - 0.06), Y(by - sl * 0.06));
      ctx.lineTo(X(x + 0.06), Y(by + sl * 0.06));
      ctx.stroke();
      if (charging) {
        const dx = stepFor(power, x);
        const tx = x + dx;
        ctx.strokeStyle = tx < 0 || tx > 1 ? '#ff5d7a' : '#ffffff';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(X(x), Y(by) - 10);
        ctx.quadraticCurveTo(X(x + dx / 2), Y(by) - 40 - Math.abs(dx) * 120, X(Math.max(-0.05, Math.min(1.05, tx))), Y(loss(hole, Math.max(0, Math.min(1, tx)))) - 8);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ff7ab6';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(X(bx), Y(by) - 8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  });

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  /* Space: hold to charge, release to step; Enter/Space to move on */
  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (e.repeat) return;
      if (phase === 'aim' && e.key === ' ') setCharging(true);
      else if (phase === 'holed' || phase === 'failed') next();
      else if (phase === 'intro' || phase === 'over') start();
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === ' ' && phase === 'aim') release();
    };
    window.addEventListener('keydown', dn);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', dn);
      window.removeEventListener('keyup', up);
    };
  });

  const lossNow = loss(hole, Math.max(0, Math.min(1, x)));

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
            <h2>Golf, but you’re an optimizer.</h2>
            <ol className={s.steps}>
              <li>Get the loss under the dashed target line</li>
              <li>Hold to charge your learning rate, release to take a step</li>
              <li>Too small and you crawl. Too big and you fly off the map.</li>
            </ol>
            <button type="button" className={s.go} onClick={start}>
              Start training
            </button>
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
                <b>{lossNow.toFixed(3)}</b>
              </div>
              <div className={s.tags}>
                {hole.no >= 4 && <span>noisy</span>}
                {hole.momentum > 0 && <span>momentum</span>}
              </div>
            </div>
            <div className={s.stage}>
              <canvas
                ref={canvas}
                className={s.canvas}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (phase === 'aim') setCharging(true);
                }}
                onPointerUp={release}
                onPointerLeave={release}
                aria-label="The loss landscape. Press and hold to charge a step, release to take it."
              />
              {msg && <p className={s.msg}>{msg}</p>}
              {(phase === 'holed' || phase === 'failed') && (
                <div className={s.result}>
                  <b>{phase === 'holed' ? 'Converged' : 'Out of steps'}</b>
                  <span>{phase === 'holed' ? `${strokes} steps · +${cards[cards.length - 1]?.points ?? 0}` : 'No points this hole'}</span>
                  <button type="button" className={s.go} onClick={next}>
                    {hole.no >= HOLES ? 'See your scorecard' : `Hole ${hole.no + 1}`}
                  </button>
                </div>
              )}
            </div>
            <div className={s.meter}>
              <small>Learning rate</small>
              <i>
                <b style={{ width: `${power * 100}%` }} />
              </i>
              <span>{phase === 'aim' ? (charging ? 'release to step' : 'press and hold') : ''}</span>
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
            <button type="button" className={s.go} onClick={start}>
              Train again
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
