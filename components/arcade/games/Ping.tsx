'use client';

/* Ping: a paddle-and-ball duel where your own paddle lags behind your hand. Every rally the network
   gets worse: your input reaches the paddle 30ms late, then 90, then 200+, with jitter, and now and
   then a burst of packet loss freezes it. A faint ghost shows where your hand is; the solid paddle
   is where the server thinks you are. Play ahead of your own lag. First to 7 wins; winning on a bad
   connection scores more. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, saveBest, setBarColours } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './Ping.module.css';

const ID = 'ping';
const WIN = 7;
/** the court in logical units: 1.6 wide, 1 tall; drawn sideways on a tall phone */
const CW = 1.6;
const CH = 1;
const PAD_H = 0.22;
const PAD_W = 0.025;
const BALL = 0.018;

type Phase = 'intro' | 'play' | 'over';
interface Sim {
  t: number;
  bx: number;
  by: number;
  vx: number;
  vy: number;
  py: number;
  cy: number;
  target: number;
  samples: { t: number; y: number }[];
  latency: number;
  jitter: number;
  frozen: number;
  me: number;
  cpu: number;
  rally: number;
  hits: number;
  serveIn: number;
  history: number[];
  trail: { x: number; y: number }[];
  flash: string;
  flashT: number;
  keys: { up: boolean; down: boolean };
  lossAt: number;
  serveStart: number;
  latSum: number;
  latN: number;
}

const fresh = (): Sim => ({
  t: 0,
  bx: CW / 2,
  by: CH / 2,
  vx: 0,
  vy: 0,
  py: CH / 2,
  cy: CH / 2,
  target: CH / 2,
  samples: [],
  latency: 30,
  jitter: 8,
  frozen: 0,
  me: 0,
  cpu: 0,
  rally: 0,
  hits: 0,
  serveIn: 1.2,
  history: [],
  trail: [],
  flash: '',
  flashT: 0,
  keys: { up: false, down: false },
  lossAt: -1,
  serveStart: 0,
  latSum: 0,
  latN: 0,
});

/** the network for a rally: it only gets worse */
const latencyFor = (rally: number) => Math.min(320, 30 + rally * 28 + Math.random() * 20);

const RANKS: [number, string][] = [
  [0, 'Dial-up'],
  [400, 'Spotty Wi-Fi'],
  [900, 'Ethernet'],
  [1500, 'Fiber'],
  [2200, 'Lag doesn’t exist'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

export function Ping() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [hud, setHud] = useState({ me: 0, cpu: 0, latency: 30 });
  const [result, setResult] = useState<{ won: boolean; score: number; me: number; cpu: number; avg: number } | null>(null);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const sim = useRef<Sim>(fresh());
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#0a0f1f', ink: '#e8eefc', soft: 'rgba(232,238,252,0.08)', accent: '#38e1ff', accentInk: '#06121a' });
  }, []);

  const start = () => {
    sim.current = fresh();
    setHud({ me: 0, cpu: 0, latency: 30 });
    setResult(null);
    setRecord(false);
    setPhase('play');
    sfx('click');
  };

  const end = useCallback((sm: Sim) => {
    const won = sm.me >= WIN;
    const avg = sm.latN ? sm.latSum / sm.latN : 0;
    const score = Math.round(sm.me * 100 + (won ? 500 + avg * 3 : 0));
    const r = saveBest(ID, score);
    setBest(r.best);
    setRecord(r.record);
    setResult({ won, score, me: sm.me, cpu: sm.cpu, avg });
    setPhase('over');
    sfx(won ? 'win' : 'bad');
  }, []);

  useEffect(() => {
    if (phase !== 'play') return;
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    let hudAt = 0;

    const serve = (sm: Sim, toward: 1 | -1) => {
      sm.bx = CW / 2;
      sm.by = CH / 2;
      const a = (Math.random() - 0.5) * 0.9;
      const sp = 0.85 + sm.rally * 0.02;
      sm.vx = Math.cos(a) * sp * toward;
      sm.vy = Math.sin(a) * sp;
      sm.hits = 0;
      sm.latency = latencyFor(sm.rally);
      sm.jitter = 6 + sm.rally * 3;
      sm.lossAt = sm.rally >= 3 && Math.random() < 0.7 ? 1 + Math.random() * 3 : -1;
      sm.flash = `Ping ${Math.round(sm.latency)}ms`;
      sm.flashT = 1.1;
    };

    /** where your hand was `latency` ms ago */
    const delayed = (sm: Sim) => {
      const want = sm.t - (sm.latency + (Math.random() - 0.5) * sm.jitter) / 1000;
      let y = sm.samples.length ? sm.samples[0].y : sm.target;
      for (const sample of sm.samples) {
        if (sample.t > want) break;
        y = sample.y;
      }
      return y;
    };

    const step = (sm: Sim, dt: number) => {
      sm.t += dt;
      if (sm.keys.up) sm.target -= dt * 1.4;
      if (sm.keys.down) sm.target += dt * 1.4;
      sm.target = Math.max(PAD_H / 2, Math.min(CH - PAD_H / 2, sm.target));
      sm.samples.push({ t: sm.t, y: sm.target });
      while (sm.samples.length > 2 && sm.samples[1].t < sm.t - 1) sm.samples.shift();
      sm.flashT = Math.max(0, sm.flashT - dt);
      sm.latSum += sm.latency * dt;
      sm.latN += dt;

      // your paddle: late, and sometimes frozen
      if (sm.frozen > 0) sm.frozen -= dt;
      else sm.py = delayed(sm);
      if (sm.lossAt > 0 && sm.t > sm.lossAt + sm.serveStart) {
        sm.frozen = 0.4;
        sm.lossAt = -1;
        sm.flash = 'Packet loss';
        sm.flashT = 0.8;
        sfx('zap');
      }

      // the opponent: no lag, but not perfect
      const aim = sm.vx > 0 ? sm.by + Math.sin(sm.t * 3) * 0.05 : CH / 2;
      const cpuSpeed = 0.7 + Math.min(0.5, sm.rally * 0.03);
      sm.cy += Math.max(-cpuSpeed * dt, Math.min(cpuSpeed * dt, aim - sm.cy));

      if (sm.serveIn > 0) {
        sm.serveIn -= dt;
        if (sm.serveIn <= 0) {
          sm.serveStart = sm.t;
          serve(sm, sm.rally % 2 === 0 ? 1 : -1);
        }
        return;
      }

      sm.bx += sm.vx * dt;
      sm.by += sm.vy * dt;
      if (sm.by < BALL || sm.by > CH - BALL) {
        sm.vy *= -1;
        sm.by = Math.max(BALL, Math.min(CH - BALL, sm.by));
        sfx('hit', 1.4);
      }
      sm.trail.push({ x: sm.bx, y: sm.by });
      if (sm.trail.length > 12) sm.trail.shift();

      const bounce = (paddleY: number, dir: 1 | -1) => {
        const off = (sm.by - paddleY) / (PAD_H / 2);
        const speed = Math.min(2.3, Math.hypot(sm.vx, sm.vy) * 1.05);
        const a = off * 0.85;
        sm.vx = Math.cos(a) * speed * dir;
        sm.vy = Math.sin(a) * speed;
        sm.hits++;
        sfx('hit', dir > 0 ? 1.1 : 0.9);
      };
      // left paddle (you)
      if (sm.vx < 0 && sm.bx - BALL < 0.06 + PAD_W && sm.bx > 0.03 && Math.abs(sm.by - sm.py) < PAD_H / 2 + BALL) {
        sm.bx = 0.06 + PAD_W + BALL;
        bounce(sm.py, 1);
      }
      // right paddle (cpu)
      if (sm.vx > 0 && sm.bx + BALL > CW - 0.06 - PAD_W && sm.bx < CW - 0.03 && Math.abs(sm.by - sm.cy) < PAD_H / 2 + BALL) {
        sm.bx = CW - 0.06 - PAD_W - BALL;
        bounce(sm.cy, -1);
      }
      // a point
      if (sm.bx < -0.05 || sm.bx > CW + 0.05) {
        if (sm.bx < 0) {
          sm.cpu++;
          sfx('bad');
          sm.flash = 'Point to them';
        } else {
          sm.me++;
          sfx('coin');
          sm.flash = 'Point!';
        }
        sm.flashT = 1;
        sm.history.push(sm.latency);
        sm.rally++;
        sm.trail = [];
        sm.serveIn = 1.1;
        sm.vx = sm.vy = 0;
        sm.bx = CW / 2;
        sm.by = CH / 2;
      }
    };

    const draw = (sm: Sim) => {
      const W = c.clientWidth;
      const H = c.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
      }
      const tall = H > W;
      // logical → screen: on a tall screen the court turns sideways (you at the bottom)
      const k = tall ? Math.min(H / CW, W / CH) : Math.min(W / CW, H / CH);
      const ox = tall ? (W - CH * k) / 2 : (W - CW * k) / 2;
      const oy = tall ? (H - CW * k) / 2 : (H - CH * k) / 2;
      const P = (x: number, y: number): [number, number] => (tall ? [ox + y * k, oy + (CW - x) * k] : [ox + x * k, oy + y * k]);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#0a0f1f';
      ctx.fillRect(0, 0, W, H);
      // court
      const [x0, y0] = P(0, 0);
      const [x1, y1] = P(CW, CH);
      ctx.strokeStyle = 'rgba(232,238,252,0.15)';
      ctx.lineWidth = 2;
      ctx.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      ctx.setLineDash([8, 10]);
      ctx.beginPath();
      const [m0x, m0y] = P(CW / 2, 0);
      const [m1x, m1y] = P(CW / 2, CH);
      ctx.moveTo(m0x, m0y);
      ctx.lineTo(m1x, m1y);
      ctx.stroke();
      ctx.setLineDash([]);
      // score
      ctx.fillStyle = 'rgba(232,238,252,0.18)';
      ctx.font = `800 ${Math.round(k * 0.16)}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const [s1x, s1y] = P(CW * 0.3, CH * 0.22);
      const [s2x, s2y] = P(CW * 0.7, CH * 0.22);
      ctx.fillText(String(sm.me), s1x, s1y);
      ctx.fillText(String(sm.cpu), s2x, s2y);
      // paddles: your hand (ghost), your paddle (late), theirs
      const pad = (x: number, y: number, colour: string, dashed = false) => {
        const [ax, ay] = P(x - PAD_W / 2, y - PAD_H / 2);
        const [bx, by] = P(x + PAD_W / 2, y + PAD_H / 2);
        const rx = Math.min(ax, bx);
        const ry = Math.min(ay, by);
        const w = Math.abs(bx - ax);
        const h = Math.abs(by - ay);
        if (dashed) {
          ctx.strokeStyle = colour;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.5;
          ctx.strokeRect(rx, ry, w, h);
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = colour;
          ctx.beginPath();
          ctx.roundRect(rx, ry, w, h, 4);
          ctx.fill();
        }
      };
      pad(0.06, sm.target, 'rgba(56,225,255,0.55)', true);
      pad(0.06, sm.py, sm.frozen > 0 ? '#ff5d7a' : '#38e1ff');
      pad(CW - 0.06, sm.cy, '#e8eefc');
      // a line from your hand to your paddle: the lag, made visible
      if (Math.abs(sm.target - sm.py) > 0.01) {
        const [ax, ay] = P(0.06, sm.target);
        const [bx, by] = P(0.06, sm.py);
        ctx.strokeStyle = 'rgba(56,225,255,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      // ball and trail
      sm.trail.forEach((p, i) => {
        const [tx, ty] = P(p.x, p.y);
        ctx.fillStyle = `rgba(232,238,252,${(i / sm.trail.length) * 0.25})`;
        ctx.beginPath();
        ctx.arc(tx, ty, BALL * k * (i / sm.trail.length), 0, Math.PI * 2);
        ctx.fill();
      });
      if (sm.serveIn <= 0) {
        const [bx, by] = P(sm.bx, sm.by);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#38e1ff';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(bx, by, BALL * k, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      // flash message
      if (sm.flashT > 0) {
        ctx.globalAlpha = Math.min(1, sm.flashT * 2);
        ctx.fillStyle = sm.flash === 'Packet loss' ? '#ff5d7a' : '#38e1ff';
        ctx.font = `800 ${Math.round(k * 0.07)}px ui-monospace, monospace`;
        const [fx, fy] = P(CW / 2, CH * 0.5);
        ctx.fillText(sm.flash, fx, fy);
        ctx.globalAlpha = 1;
      }
    };

    const tick = (now: number) => {
      const sm = sim.current;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      for (let i = 0; i < 2; i++) step(sm, dt / 2);
      draw(sm);
      if (now - hudAt > 100) {
        hudAt = now;
        setHud({ me: sm.me, cpu: sm.cpu, latency: sm.latency });
      }
      if (sm.me >= WIN || sm.cpu >= WIN) end(sm);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, end]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  /* keys: ↑ ↓ / W S move; Space starts */
  useEffect(() => {
    const set = (e: KeyboardEvent, down: boolean) => {
      const k = e.key.toLowerCase();
      if (phase !== 'play') {
        if (down && (k === ' ' || k === 'enter') && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          start();
        }
        return;
      }
      if (k === 'arrowup' || k === 'w' || k === 'arrowleft') sim.current.keys.up = down;
      else if (k === 'arrowdown' || k === 's' || k === 'arrowright') sim.current.keys.down = down;
      else return;
      e.preventDefault();
    };
    const dn = (e: KeyboardEvent) => set(e, true);
    const up = (e: KeyboardEvent) => set(e, false);
    window.addEventListener('keydown', dn);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', dn);
      window.removeEventListener('keyup', up);
    };
  });

  /* the pointer sets where your hand is */
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const tall = r.height > r.width;
    const k = tall ? Math.min(r.height / CW, r.width / CH) : Math.min(r.width / CW, r.height / CH);
    const oy = tall ? (r.width - CH * k) / 2 : (r.height - CH * k) / 2;
    const v = tall ? e.clientX - r.left : e.clientY - r.top;
    sim.current.target = Math.max(PAD_H / 2, Math.min(CH - PAD_H / 2, (v - oy) / k));
  };

  const avgPing = hud.latency;

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Ping</h1>
        <dl className={s.readout}>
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
            <h2>Classic paddles. Terrible internet.</h2>
            <ol className={s.steps}>
              <li>Move the mouse (or drag, or ↑ ↓) to move your paddle</li>
              <li>Your paddle lags behind you, and the lag gets worse every point</li>
              <li>The dashed outline is your hand. Play ahead of it. First to 7.</li>
            </ol>
            <button type="button" className={s.go} onClick={start}>
              Connect
            </button>
            {best > 0 && <p className={s.small}>Your best: {best.toLocaleString()}</p>}
          </section>
        )}
        {phase === 'play' && (
          <section className={s.game}>
            <div className={s.bar}>
              <span>
                You <b>{hud.me}</b>
              </span>
              <span className={s.ping} data-bad={avgPing > 180 ? '' : undefined}>
                ping <b>{Math.round(avgPing)}ms</b>
              </span>
              <span>
                <b>{hud.cpu}</b> Server
              </span>
            </div>
            <canvas ref={canvas} className={s.canvas} onPointerMove={onMove} onPointerDown={onMove} aria-label="The court. Move to control your paddle." />
          </section>
        )}
        {phase === 'over' && result && (
          <section className={s.card}>
            <p className={s.kicker}>{result.won ? 'You won' : 'Connection lost'}</p>
            <h2>
              {result.me}–{result.cpu} · {rankFor(result.score)}
            </h2>
            <p className={s.big}>
              {result.score.toLocaleString()}
              {record && <em>New best</em>}
            </p>
            <p className={s.small}>Average ping {Math.round(result.avg)}ms. Winning on a worse connection scores more.</p>
            <button type="button" className={s.go} onClick={start}>
              Reconnect
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
