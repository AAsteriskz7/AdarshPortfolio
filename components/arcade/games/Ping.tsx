'use client';

/* Ping: paddles and a ball, over a terrible connection. Your paddle sticks to your mouse or finger
   (or ↑ ↓); where the ball meets it sets the angle, and moving as you hit adds spin, and a fast
   swing smashes. The bad internet hits the ball, not you: packet loss makes it blink out, lag
   spikes freeze it and then snap it forward, and the longer the rally the worse the ping gets.
   Three servers, each further away: localhost, us-east-1, the Mars relay. First to 7 takes the
   match; lose a match and it's over. Long rallies and big pings score more. */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, getLevels, saveBest, saveLevels, setBarColours, type LevelProgress } from '@/lib/arcade';
import { LevelSelect } from '../LevelSelect';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './Ping.module.css';

const ID = 'ping';
const WIN = 7;
const CW = 1.6; // the court: 1.6 long, 1 wide (drawn upright on a phone)
const CH = 1;
const PAD_H = 0.2;
const PAD_W = 0.022;
const BALL = 0.017;
const PX = 0.05; // paddles' distance from their ends

type Server = { name: string; where: string; cpuSpeed: number; cpuError: number; base: number; loss: number; spikes: number };
const SERVERS: Server[] = [
  { name: 'localhost', where: 'right here', cpuSpeed: 0.95, cpuError: 0.11, base: 8, loss: 0, spikes: 0 },
  { name: 'us-east-1', where: 'Virginia', cpuSpeed: 1.25, cpuError: 0.07, base: 62, loss: 0.25, spikes: 0.2 },
  { name: 'mars-relay', where: '225 million km away', cpuSpeed: 1.6, cpuError: 0.05, base: 240, loss: 0.5, spikes: 0.45 },
];

type Phase = 'intro' | 'play' | 'between' | 'over';
type Resume = { level: number; total: number };
type Spark = { x: number; y: number; vx: number; vy: number; t: number; c: string };
interface Sim {
  t: number;
  bx: number;
  by: number;
  vx: number;
  vy: number;
  spin: number;
  py: number; // your paddle (centre)
  pv: number; // its speed, for spin
  aim: number; // where your hand is
  cy: number;
  cpuAim: number;
  me: number;
  cpu: number;
  rally: number;
  serveIn: number;
  serveDir: number;
  trail: { x: number; y: number; hidden: boolean }[];
  sparks: Spark[];
  shake: number;
  flash: { text: string; t: number; tone: 'me' | 'cpu' | 'net' } | null;
  hidden: number; // seconds the ball stays invisible (packet loss)
  frozen: number; // seconds of lag spike left
  ping: number;
  keys: { up: boolean; down: boolean };
  bestRally: number;
  score: number;
}

const fresh = (): Sim => ({
  t: 0,
  bx: CW / 2,
  by: CH / 2,
  vx: 0,
  vy: 0,
  spin: 0,
  py: CH / 2,
  pv: 0,
  aim: CH / 2,
  cy: CH / 2,
  cpuAim: CH / 2,
  me: 0,
  cpu: 0,
  rally: 0,
  serveIn: 1.1,
  serveDir: 1,
  trail: [],
  sparks: [],
  shake: 0,
  flash: null,
  hidden: 0,
  frozen: 0,
  ping: 0,
  keys: { up: false, down: false },
  bestRally: 0,
  score: 0,
});

const RANKS: [number, string][] = [
  [0, 'Dial-up'],
  [1500, 'Public wifi'],
  [3500, 'Fibre'],
  [6000, 'LAN party'],
  [9000, 'Zero latency'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([m]) => n >= m)![1];

export function Ping() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [level, setLevel] = useState(0);
  const [hud, setHud] = useState({ me: 0, cpu: 0, ping: 0, score: 0, rally: 0 });
  const [won, setWon] = useState(false);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const [prog, setProg] = useState<LevelProgress<Resume> | null>(null);
  const sim = useRef<Sim>(fresh());
  const total = useRef(0);
  const matchStart = useRef(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLElement>(null);
  const view = useRef({ portrait: false, k: 300, ox: 0, oy: 0 });

  useEffect(() => {
     
    setBest(getBest(ID));
    setProg(getLevels<Resume>(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#070a14', ink: '#eaf2ff', soft: 'rgba(234,242,255,0.08)', accent: '#3ce0ff', accentInk: '#021318' });
  }, []);

  const startMatch = (lv: number) => {
    sim.current = fresh();
    sim.current.ping = SERVERS[lv].base;
    matchStart.current = total.current;
    setLevel(lv);
    setHud({ me: 0, cpu: 0, ping: SERVERS[lv].base, score: total.current, rally: 0 });
    setPhase('play');
    sfx('wave');
  };
  const start = (lv = 0, keep = 0) => {
    total.current = keep;
    setRecord(false);
    startMatch(lv);
  };
  const finish = (didWin: boolean) => {
    setWon(didWin);
    // save: a win unlocks the next server; a loss can be retried from the start of that match
    const scores = SERVERS.map((_, k) => (k === level && didWin ? total.current : null));
    const last = level + 1 >= SERVERS.length;
    saveLevels<Resume>(ID, SERVERS.length, scores, didWin ? (last ? null : { level: level + 1, total: total.current }) : { level, total: matchStart.current });
    if (didWin && level + 1 < SERVERS.length) {
      setPhase('between');
      sfx('win');
      return;
    }
    const r = saveBest(ID, total.current);
    setBest(r.best);
    setRecord(r.record);
    setPhase('over');
    sfx(didWin ? 'win' : 'bad');
  };

  /* the game loop */
  useEffect(() => {
    if (phase !== 'play') return;
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    const S = SERVERS[level];
    let raf = 0;
    let last = performance.now();
    let hudAt = 0;
    const burst = (sm: Sim, x: number, y: number, col: string, n: number) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 0.2 + Math.random() * 0.7;
        sm.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.4 + Math.random() * 0.3, c: col });
      }
    };
    const serve = (sm: Sim) => {
      const a = (Math.random() - 0.5) * 0.9;
      const sp = 0.85;
      sm.bx = CW / 2;
      sm.by = 0.3 + Math.random() * 0.4;
      sm.vx = Math.cos(a) * sp * sm.serveDir;
      sm.vy = Math.sin(a) * sp;
      sm.spin = 0;
      sm.rally = 0;
      sm.ping = S.base;
      sfx('click', 1.4);
    };
    const point = (sm: Sim, mine: boolean) => {
      if (mine) {
        sm.me++;
        const pts = Math.round((100 + sm.rally * 25) * (1 + S.base / 120));
        total.current += pts;
        sm.flash = { text: `+${pts}${sm.rally >= 6 ? ` · ${sm.rally}-hit rally` : ''}`, t: 1.2, tone: 'me' };
        sfx('kill');
      } else {
        sm.cpu++;
        sm.flash = { text: sm.hidden > 0 ? 'Lost it in the packet loss' : 'Point to the server', t: 1.2, tone: 'cpu' };
        sfx('bad');
      }
      sm.shake = 0.35;
      burst(sm, sm.bx, sm.by, mine ? '#3ce0ff' : '#ff4fd8', 26);
      sm.bestRally = Math.max(sm.bestRally, sm.rally);
      sm.serveDir = mine ? -1 : 1;
      sm.serveIn = 1.1;
      sm.vx = 0;
      sm.vy = 0;
      sm.hidden = 0;
      sm.frozen = 0;
      sm.trail = [];
      if (sm.me >= WIN || sm.cpu >= WIN) {
        if (sm.me >= WIN) total.current += 1000 * (level + 1);
        setTimeout(() => finish(sm.me >= WIN), 900);
        sm.serveIn = 99;
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const sm = sim.current;
      sm.t += dt;

      // your paddle: glued to your hand, with a touch of smoothing; keys move the hand
      if (sm.keys.up) sm.aim -= dt * 1.5;
      if (sm.keys.down) sm.aim += dt * 1.5;
      sm.aim = Math.max(PAD_H / 2, Math.min(CH - PAD_H / 2, sm.aim));
      const prev = sm.py;
      sm.py += (sm.aim - sm.py) * Math.min(1, dt * 28);
      sm.pv = (sm.py - prev) / Math.max(dt, 0.001);

      // the server's paddle: chases where the ball will arrive, with a bit of error
      if (sm.vx > 0) {
        const tt = (CW - PX - sm.bx) / sm.vx;
        let y = sm.by + sm.vy * tt;
        while (y < 0 || y > CH) y = y < 0 ? -y : 2 * CH - y;
        if (Math.random() < dt * 3) sm.cpuAim = y + (Math.random() - 0.5) * S.cpuError * 2 * (1 + sm.rally * 0.08);
      } else sm.cpuAim += (CH / 2 - sm.cpuAim) * dt;
      const dc = sm.cpuAim - sm.cy;
      sm.cy += Math.sign(dc) * Math.min(Math.abs(dc), S.cpuSpeed * dt);
      sm.cy = Math.max(PAD_H / 2, Math.min(CH - PAD_H / 2, sm.cy));

      // serving
      if (sm.vx === 0 && sm.vy === 0) {
        if ((sm.serveIn -= dt) <= 0) serve(sm);
      } else if (sm.frozen > 0) {
        // a lag spike: the ball hangs, then snaps to where it should be by now
        sm.frozen -= dt;
        if (sm.frozen <= 0) {
          const skip = 0.18;
          sm.bx += sm.vx * skip;
          sm.by += sm.vy * skip;
          sfx('zap');
        }
      } else {
        // the ball, with spin curving it a little
        sm.vy += sm.spin * dt;
        sm.spin *= 1 - dt * 1.5;
        sm.bx += sm.vx * dt;
        sm.by += sm.vy * dt;
        if (sm.by < BALL) {
          sm.by = BALL;
          sm.vy = Math.abs(sm.vy);
          sfx('hit', 0.7);
        } else if (sm.by > CH - BALL) {
          sm.by = CH - BALL;
          sm.vy = -Math.abs(sm.vy);
          sfx('hit', 0.7);
        }
        // the network gets worse mid-rally
        if (sm.rally >= 2 && sm.hidden <= 0 && Math.random() < dt * S.loss * 0.9) {
          sm.hidden = 0.3 + Math.random() * 0.25;
          sm.flash = { text: 'packet loss', t: 0.6, tone: 'net' };
        }
        if (sm.rally >= 2 && Math.random() < dt * S.spikes * 0.6) {
          sm.frozen = 0.18 + Math.random() * 0.12;
          sm.flash = { text: `lag spike · ${Math.round(sm.ping * 3)}ms`, t: 0.6, tone: 'net' };
        }
        if (sm.hidden > 0) sm.hidden -= dt;

        // hits
        const hitPaddle = (px: number, py: number, dir: number) => {
          const off = (sm.by - py) / (PAD_H / 2); // -1 top .. 1 bottom
          const speed = Math.min(2.6, Math.hypot(sm.vx, sm.vy) * 1.045 + 0.02);
          const ang = off * 1.0;
          sm.vx = Math.cos(ang) * speed * dir;
          sm.vy = Math.sin(ang) * speed;
          sm.bx = px + dir * (PAD_W / 2 + BALL);
          sm.rally++;
          sm.ping = Math.round(S.base + sm.rally * (4 + S.base * 0.08));
          burst(sm, sm.bx, sm.by, dir > 0 ? '#3ce0ff' : '#ff4fd8', 8);
        };
        if (sm.vx < 0 && sm.bx - BALL <= PX + PAD_W / 2 && sm.bx > PX - 0.03 && Math.abs(sm.by - sm.py) <= PAD_H / 2 + BALL) {
          hitPaddle(PX, sm.py, 1);
          // moving as you hit adds spin; a fast swing is a smash
          sm.spin = -sm.pv * 1.6;
          const smash = Math.abs(sm.pv) > 2.2;
          if (smash) {
            sm.vx *= 1.25;
            sm.vy *= 1.25;
            sm.flash = { text: 'smash', t: 0.6, tone: 'me' };
            sm.shake = 0.15;
          }
          sfx(smash ? 'kill' : 'shoot', 0.9 + Math.min(0.6, sm.rally * 0.04));
        } else if (sm.vx > 0 && sm.bx + BALL >= CW - PX - PAD_W / 2 && sm.bx < CW - PX + 0.03 && Math.abs(sm.by - sm.cy) <= PAD_H / 2 + BALL) {
          hitPaddle(CW - PX, sm.cy, -1);
          sm.spin = 0;
          sfx('shoot', 0.7);
        }
        if (sm.bx < -0.05) point(sm, false);
        else if (sm.bx > CW + 0.05) point(sm, true);
      }

      sm.trail.push({ x: sm.bx, y: sm.by, hidden: sm.hidden > 0 });
      if (sm.trail.length > 14) sm.trail.shift();
      for (const p of sm.sparks) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.t -= dt;
      }
      sm.sparks = sm.sparks.filter((p) => p.t > 0);
      if (sm.shake > 0) sm.shake -= dt;
      if (sm.flash && (sm.flash.t -= dt) <= 0) sm.flash = null;

      draw(ctx, c, sm, view.current);
      if (now - hudAt > 100) {
        hudAt = now;
        setHud({ me: sm.me, cpu: sm.cpu, ping: sm.ping, score: total.current, rally: sm.rally });
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, level]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  /* keys: ↑ ↓ / W S move; Space or Enter to start */
  useEffect(() => {
    const key = (down: boolean) => (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (phase !== 'play') {
        if (down && (k === ' ' || k === 'enter') && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          if (phase === 'between') startMatch(level + 1);
          else if (phase === 'over' && !won) start(level, matchStart.current);
          else start();
        }
        return;
      }
      if (k === 'arrowup' || k === 'w') sim.current.keys.up = down;
      else if (k === 'arrowdown' || k === 's') sim.current.keys.down = down;
      else return;
      e.preventDefault();
    };
    const dn = key(true);
    const up = key(false);
    window.addEventListener('keydown', dn);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', dn);
      window.removeEventListener('keyup', up);
    };
  });

  /* the pointer is your hand: the paddle follows it */
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const v = view.current;
    const sx = e.clientX - r.left;
    const sy = e.clientY - r.top;
    sim.current.aim = v.portrait ? (sx - v.ox) / v.k : (sy - v.oy) / v.k;
  };

  const S = SERVERS[level];

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Ping</h1>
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

      <main ref={board} className={s.body}>
        {phase === 'intro' && (
          <section className={s.card}>
            <p className={s.kicker}>Paddles, over bad internet</p>
            <h2>Win the rally. Blame the connection.</h2>
            <ol className={s.steps}>
              <li>Your paddle follows your mouse or finger. Arrow keys work too.</li>
              <li>Hit with the paddle&rsquo;s edge to angle it; swing as you hit to add spin. Swing hard to smash.</li>
              <li>Three servers, each further away. Packet loss hides the ball; lag spikes freeze it.</li>
            </ol>
            {prog?.resume ? (
              <>
                <button type="button" className={s.go} onClick={() => start(prog.resume!.level, prog.resume!.total)}>
                  Continue · connect to {SERVERS[prog.resume.level].name}
                </button>
                <button type="button" className={s.again} onClick={() => start()}>
                  Start over on localhost
                </button>
              </>
            ) : (
              <button type="button" className={s.go} onClick={() => start()}>
                Connect to localhost
              </button>
            )}
            <LevelSelect
              title="Servers"
              levels={SERVERS.map((v) => ({ name: v.name, sub: `${v.base}ms · ${v.where}` }))}
              reached={prog?.reached ?? 0}
              marks={(prog?.best ?? []).map((b) => (b === null ? null : `won · ${b.toLocaleString()}`))}
              onPick={(k) => start(k)}
            />
            {best > 0 && <p className={s.small}>Your best: {best.toLocaleString()}</p>}
          </section>
        )}

        {phase !== 'intro' && (
          <section className={s.game}>
            <div className={s.scoreline}>
              <div className={s.side} data-who="me">
                <small>You</small>
                <b>{hud.me}</b>
              </div>
              <div className={s.mid}>
                <span>
                  {S.name} <i>· {S.where}</i>
                </span>
                <strong data-bad={hud.ping > 150 ? '' : undefined}>{hud.ping}ms</strong>
                <em>{hud.rally > 1 ? `${hud.rally}-hit rally` : `match ${level + 1} of ${SERVERS.length} · first to ${WIN}`}</em>
              </div>
              <div className={s.side} data-who="cpu">
                <small>Server</small>
                <b>{hud.cpu}</b>
              </div>
            </div>
            <div className={s.stage}>
              <canvas ref={canvas} className={s.canvas} onPointerMove={onMove} onPointerDown={onMove} aria-label="The court. Move your mouse or finger to move your paddle." />
              {phase === 'between' && (
                <div className={s.overlay}>
                  <p className={s.kicker}>Match won</p>
                  <h2>
                    Next: {SERVERS[level + 1].name} <span>· {SERVERS[level + 1].base}ms</span>
                  </h2>
                  <p className={s.small}>{SERVERS[level + 1].where}. The connection gets worse.</p>
                  <button type="button" className={s.go} onClick={() => startMatch(level + 1)}>
                    Connect <kbd>Space</kbd>
                  </button>
                </div>
              )}
              {phase === 'over' && (
                <div className={s.overlay}>
                  <p className={s.kicker}>{won ? 'All three servers beaten' : `Lost to ${S.name}`}</p>
                  <h2>{rankFor(hud.score)}</h2>
                  <p className={s.big}>
                    {hud.score.toLocaleString()}
                    {record && <em>New best</em>}
                  </p>
                  <button type="button" className={s.go} onClick={() => (won ? start() : start(level, matchStart.current))}>
                    {won ? 'Play again' : `Retry ${S.name}`} <kbd>Space</kbd>
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function draw(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement, sm: Sim, v: { portrait: boolean; k: number; ox: number; oy: number }) {
  const W = c.clientWidth;
  const H = c.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
  }
  // fit the court: lengthways across a wide screen, upright on a tall one
  v.portrait = H > W * 1.1;
  const len = v.portrait ? H : W;
  const wid = v.portrait ? W : H;
  v.k = Math.min(len / CW, wid / CH);
  const cw = CW * v.k;
  const ch = CH * v.k;
  v.ox = v.portrait ? (W - ch) / 2 : (W - cw) / 2;
  v.oy = v.portrait ? (H - cw) / 2 : (H - ch) / 2;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#070a14';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (sm.shake > 0) ctx.translate((Math.random() - 0.5) * sm.shake * 24, (Math.random() - 0.5) * sm.shake * 24);
  // from here on, draw in court units: x along the court, y across it
  if (v.portrait) {
    // you at the bottom: court x runs bottom to top
    // screen x = ox + k·y (across), screen y = oy + length − k·x (you at the bottom)
    ctx.transform(0, -v.k, v.k, 0, v.ox, v.oy + cw);
  } else {
    ctx.translate(v.ox, v.oy);
    ctx.scale(v.k, v.k);
  }
  const px = 1 / v.k;

  // the court
  const g = ctx.createRadialGradient(CW / 2, CH / 2, 0, CW / 2, CH / 2, CW * 0.7);
  g.addColorStop(0, '#0e1530');
  g.addColorStop(1, '#070a14');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CW, CH);
  ctx.strokeStyle = 'rgba(234,242,255,0.12)';
  ctx.lineWidth = 2 * px;
  ctx.strokeRect(0, 0, CW, CH);
  ctx.setLineDash([10 * px, 10 * px]);
  ctx.beginPath();
  ctx.moveTo(CW / 2, 0);
  ctx.lineTo(CW / 2, CH);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(CW / 2, CH / 2, 0.12, 0, Math.PI * 2);
  ctx.stroke();

  // the score, huge and faint on each half
  ctx.save();
  ctx.fillStyle = 'rgba(234,242,255,0.06)';
  ctx.font = `800 0.32px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(sm.me), CW * 0.25, CH / 2);
  ctx.fillText(String(sm.cpu), CW * 0.75, CH / 2);
  ctx.restore();

  // paddles
  const paddle = (x: number, y: number, col: string) => {
    ctx.shadowColor = col;
    ctx.shadowBlur = 18;
    ctx.fillStyle = col;
    const r = PAD_W / 2;
    ctx.beginPath();
    ctx.roundRect(x - PAD_W / 2, y - PAD_H / 2, PAD_W, PAD_H, r);
    ctx.fill();
    ctx.shadowBlur = 0;
  };
  paddle(PX, sm.py, '#3ce0ff');
  paddle(CW - PX, sm.cy, '#ff4fd8');

  // the trail and the ball; during packet loss it blinks, during a lag spike it glitches
  sm.trail.forEach((p, i) => {
    if (p.hidden) return;
    ctx.fillStyle = `rgba(234,242,255,${(i / sm.trail.length) * 0.25})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, BALL * (0.4 + (i / sm.trail.length) * 0.6), 0, Math.PI * 2);
    ctx.fill();
  });
  const blink = sm.hidden > 0 && Math.floor(sm.t * 30) % 5 !== 0;
  if (!blink && (sm.vx || sm.vy || sm.serveIn < 1)) {
    if (sm.frozen > 0) {
      ctx.fillStyle = 'rgba(255,79,216,0.7)';
      ctx.beginPath();
      ctx.arc(sm.bx + 0.01, sm.by, BALL, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(60,224,255,0.7)';
      ctx.beginPath();
      ctx.arc(sm.bx - 0.01, sm.by, BALL, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sm.bx, sm.by, BALL, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  for (const p of sm.sparks) {
    ctx.globalAlpha = Math.min(1, p.t * 2.5);
    ctx.fillStyle = p.c;
    ctx.fillRect(p.x - 2 * px, p.y - 2 * px, 4 * px, 4 * px);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // messages, in screen space so they never rotate
  if (sm.flash) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(Math.min(26, W / 20))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.globalAlpha = Math.min(1, sm.flash.t * 3);
    ctx.fillStyle = sm.flash.tone === 'me' ? '#3ce0ff' : sm.flash.tone === 'cpu' ? '#ff4fd8' : '#ffd166';
    ctx.fillText(sm.flash.text, W / 2, H * 0.18);
    ctx.globalAlpha = 1;
  }
  if (sm.vx === 0 && sm.vy === 0 && sm.serveIn < 2) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(234,242,255,0.55)';
    ctx.font = '600 14px ui-monospace, Menlo, monospace';
    ctx.fillText(sm.serveDir < 0 ? 'your serve…' : 'server serves…', W / 2, H * 0.82);
  }
}
