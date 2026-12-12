'use client';

/* Lost Packet: the 404 page's game. You are the request that got lost. Hop across the network,
   jump firewalls and dropped links, duck rate limiters, and survive 200 hops to be delivered
   (200 OK). One button: Space / ↑ / tap to jump (hold for higher, jump again in the air to
   retransmit), ↓ to duck or drop fast. Three ACKs build a shield. */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { saveBest, getBest, getProgress, saveProgress } from '@/lib/arcade';
import { GAMES } from '@/data/games';
import { sfx } from '@/lib/sfx';
import st from './LostPacket.module.css';

const H = 260; // logical height; width follows the container
const GROUND = 206;
const GOAL = 200;
const HOP_PX = 150; // distance per hop
const GRAV = 2700;
const JUMP_V = -790;
const AIR_V = -640;
const PW = 24;
const PH = 17;
const DUCK_H = 9;

const C = {
  bg: '#070b12',
  node: '#1a2638',
  link: '#111a28',
  ground: '#2b3d5a',
  text: '#33496b',
  packet: '#7dffb3',
  fire: '#ff6b5a',
  digits: '#ffd166',
  drone: '#b78bff',
  ack: '#6fd3ff',
  ink: '#e8eef8',
  dim: '#7b8aa3',
};

/* Lost packets: one is recovered at each route banner (hops 40, 80, 120, 160), each a true thing
   about this site. They stay found between visits. Reaching 200 unlocks a hidden arcade game. */
export const PACKETS = [
  'Arcade scores and progress live only in your browser. Nothing about them is sent anywhere.',
  'Every page has a terminal: the >_ button, top right.',
  'This site rebuilds and redeploys itself on every push to main.',
  `The arcade has ${GAMES.filter((g) => g.status === 'live' && !g.hidden).length} games, each built from scratch for this site.`,
];
type Found = { found: number[]; unlocked: boolean };
const KEY = 'lost-packet';

// the route the packet takes, a banner every 40 hops
const ROUTE = ['leaving your browser', 'ATL edge router', 'IAD exchange', 'ORD backbone', 'SFO peering', 'adarshsetty.is-a.dev'];

type Kind = 'wall' | 'tall' | 'double' | 'gap' | 'digits' | 'drone' | 'bob';
type Ob = { kind: Kind; x: number; w: number; h: number; y: number; passed?: boolean; phase?: number };
type Ack = { x: number; y: number; got?: boolean };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; c: string };
type Phase = 'ready' | 'run' | 'dead' | 'won';

type Sim = {
  w: number;
  dist: number;
  speed: number;
  y: number;
  vy: number;
  ground: boolean;
  airJumps: number;
  holding: boolean;
  duck: boolean;
  shield: boolean;
  acks: number;
  obs: Ob[];
  ackList: Ack[];
  sparks: Spark[];
  nextAt: number;
  trail: number[];
  shake: number;
  lag: number; // seconds left in a lag spike
  nextLag: number;
  banner: { text: string; t: number } | null;
  callout: { text: string; t: number; x: number; y: number } | null;
  time: number;
  endless: boolean;
  deadAt: number;
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const now = () => performance.now();
const hopsOf = (s: Sim) => Math.floor(s.dist / HOP_PX);

function fresh(w: number, endless = false): Sim {
  return {
    w,
    dist: 0,
    speed: 330,
    y: GROUND - PH,
    vy: 0,
    ground: true,
    airJumps: 1,
    holding: false,
    duck: false,
    shield: false,
    acks: 0,
    obs: [],
    ackList: [],
    sparks: [],
    nextAt: w + 320, // a beat to settle in before the first firewall
    trail: [],
    shake: 0,
    lag: 0,
    nextLag: 95 * HOP_PX,
    banner: { text: ROUTE[0], t: 2 },
    callout: null,
    time: 0,
    endless,
    deadAt: 0,
  };
}

/** what can spawn at this many hops */
function menu(hops: number): Kind[] {
  const k: Kind[] = ['wall', 'wall'];
  if (hops >= 12) k.push('gap', 'gap');
  if (hops >= 28) k.push('tall', 'digits');
  if (hops >= 48) k.push('drone', 'drone');
  if (hops >= 85) k.push('double', 'gap');
  if (hops >= 130) k.push('bob', 'digits');
  return k;
}

function spawn(s: Sim) {
  const hops = hopsOf(s);
  const kind = pick(menu(hops));
  const x = s.w + 40;
  let ob: Ob;
  switch (kind) {
    case 'wall':
      ob = { kind, x, w: 18, h: rnd(26, 36), y: 0 };
      break;
    case 'tall':
      ob = { kind, x, w: 20, h: rnd(50, 58), y: 0 };
      break;
    case 'double':
      ob = { kind, x, w: 66, h: 30, y: 0 };
      break;
    case 'gap':
      ob = { kind, x, w: Math.min(150, rnd(70, 95) + s.speed * 0.06), h: 0, y: 0 };
      break;
    case 'digits':
      ob = { kind, x, w: 78, h: 34, y: 0 };
      break;
    case 'drone':
      ob = { kind, x, w: 40, h: 12, y: GROUND - 12 - 12 }; // hits a standing packet; duck under or jump over
      break;
    case 'bob':
      ob = { kind, x, w: 40, h: 12, y: GROUND - 40, phase: rnd(0, Math.PI * 2) };
      break;
  }
  s.obs.push(ob);
  // sometimes an ACK floats above the obstacle, worth the risk
  if (Math.random() < 0.38) s.ackList.push({ x: x + ob.w / 2, y: GROUND - rnd(70, 105) });
  // next one: enough room to land and react, tighter as speed rises
  const react = Math.max(0.62, 1.05 - hops * 0.0022);
  s.nextAt = s.w + 40 + ob.w + s.speed * rnd(react, react + 0.55);
}

function burst(s: Sim, x: number, y: number, c: string, n: number, force = 1) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2);
    const v = rnd(60, 260) * force;
    s.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: rnd(0.35, 0.8), c });
  }
}

/** network-map background: a tile of nodes and links, scrolled slower than the ground */
const TILE = 640;
const NODES = Array.from({ length: 16 }, (_, i) => ({ x: (i * 97) % TILE, y: 24 + ((i * 53) % 130) }));
const LINKS = NODES.flatMap((a, i) => NODES.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 150).map((b) => [a, b] as const));

export function LostPacket({ path, secret = false }: { path: string; secret?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const cvs = useRef<HTMLCanvasElement>(null);
  const sim = useRef<Sim | null>(null);
  const startRef = useRef<(endless: boolean) => void>(() => {});
  const phaseRef = useRef<Phase>('ready');
  const [phase, setPhase] = useState<Phase>('ready');
  const [result, setResult] = useState({ hops: 0, best: 0, record: false, secs: 0 });
  const [found, setFound] = useState<Found>({ found: [], unlocked: false });
  const foundRef = useRef(found);
  const [open, setOpen] = useState<number | null>(null);
  const keep = (f: Found) => {
    foundRef.current = f;
    setFound(f);
    saveProgress(KEY, f);
  };
  useEffect(() => {
    const f = getProgress<Found>(KEY);
    if (f) {
      foundRef.current = f;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFound(f);
    }
  }, []);

  const go = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  useEffect(() => {
    const el = cvs.current!;
    const box = wrap.current!;
    const ctx = el.getContext('2d')!;
    // on wide screens the whole scene scales up, so the game is the page, not a strip on it
    const scaleOf = () => Math.max(1, Math.min(1.45, box.clientWidth / 760));
    let w = box.clientWidth / scaleOf();
    const size = () => {
      const k = scaleOf();
      w = box.clientWidth / k;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.round(box.clientWidth * dpr);
      el.height = Math.round(H * k * dpr);
      el.style.height = `${H * k}px`;
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      if (sim.current) sim.current.w = w;
    };
    size();
    sim.current = fresh(w);
    const ro = new ResizeObserver(size);
    ro.observe(box);

    const px = () => Math.max(60, Math.min(110, w * 0.16)); // the packet's x

    const start = (endless = false) => {
      sim.current = fresh(w, endless);
      go('run');
    };
    const die = (s: Sim) => {
      const hops = hopsOf(s);
      burst(s, px() + PW / 2, s.y + PH / 2, C.packet, 34, 1.4);
      burst(s, px() + PW / 2, s.y + PH / 2, C.fire, 16, 1);
      s.shake = 0.45;
      s.deadAt = now();
      sfx('boom');
      const r = saveBest('lost-packet', hops);
      setResult({ hops, best: r.best, record: r.record, secs: Math.round(s.time) });
      go('dead');
    };

    const press = () => {
      const s = sim.current!;
      const p = phaseRef.current;
      if (p === 'ready') return start();
      if (p === 'dead') {
        if (now() - s.deadAt > 450) start();
        return;
      }
      if (p !== 'run') return;
      s.holding = true;
      if (s.ground) {
        s.vy = JUMP_V;
        s.ground = false;
        sfx('click', 1.5);
        burst(s, px() + 4, GROUND, C.ground, 5, 0.4);
      } else if (s.airJumps > 0) {
        s.airJumps--;
        s.vy = AIR_V;
        sfx('click', 1.9);
        burst(s, px() + PW / 2, s.y + PH, C.packet, 8, 0.5);
        s.callout = { text: 'retransmit', t: 0.6, x: px(), y: s.y - 8 };
      }
    };
    const release = () => {
      const s = sim.current!;
      s.holding = false;
      if (s.vy < -260) s.vy *= 0.5; // short hop when released early
    };
    const duck = (on: boolean) => {
      if (sim.current) sim.current.duck = on;
    };

    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    const onDown = (e: KeyboardEvent) => {
      if (typing(e) || e.metaKey || e.ctrlKey) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) press();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        duck(true);
      } else if (e.code === 'Enter' && phaseRef.current !== 'run') {
        press();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') release();
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') duck(false);
    };
    // touch: tap to jump, hold for higher; swipe down to duck
    let touchY = 0;
    const onPointerDown = (e: PointerEvent) => {
      touchY = e.clientY;
      press();
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.buttons && e.clientY - touchY > 28) duck(true);
    };
    const onPointerUp = () => {
      release();
      duck(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    box.addEventListener('pointerdown', onPointerDown);
    box.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    startRef.current = start;

    const path404 = `adarshsetty.is-a.dev${path || '/'}  ·  404  ·  `;

    let last = now();
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const t = now();
      let dt = Math.max(0, Math.min(0.05, (t - last) / 1000));
      last = t;
      const s = sim.current!;
      const p = phaseRef.current;
      const X = px();

      if (p === 'run') {
        s.time += dt;
        // lag spike: a stall, then a burst to catch up
        if (s.lag > 0) {
          s.lag -= dt;
          dt *= s.lag > 0.55 ? 0.4 : 1.45;
        }
        const hops = hopsOf(s);
        s.speed = 330 + Math.min(hops, 220) * 1.55;
        const dx = s.speed * dt;
        s.dist += dx;

        if (!s.endless && s.lag <= 0 && s.dist >= s.nextLag && hops < GOAL - 8) {
          s.lag = 1.1;
          s.nextLag = s.dist + rnd(24, 34) * HOP_PX;
          s.banner = { text: 'LAG SPIKE', t: 1.1 };
          sfx('zap');
        }

        // banners along the route, and a gentle chime each time
        const leg = Math.floor(hops / 40);
        if (hops > 0 && hops % 40 === 0 && Math.floor((s.dist - dx) / HOP_PX) % 40 !== 0 && ROUTE[leg]) {
          const k = leg - 1;
          const fresh = k >= 0 && k < PACKETS.length && !foundRef.current.found.includes(k);
          s.banner = { text: `hop ${hops} · ${ROUTE[leg]}${fresh ? ' · lost packet recovered' : ''}`, t: fresh ? 2.6 : 2 };
          if (fresh) {
            keep({ ...foundRef.current, found: [...foundRef.current.found, k].sort() });
            for (let i = 0; i < 2; i++) burst(s, s.w * 0.3, 80, C.digits, 16, 0.9);
            sfx('coin', 1.3);
          } else sfx('wave');
        }

        // physics
        const g = s.duck && !s.ground ? GRAV * 2.6 : s.holding && s.vy < 0 ? GRAV * 0.82 : GRAV;
        s.vy += g * dt;
        s.y += s.vy * dt;
        const h = s.duck && s.ground ? DUCK_H : PH;
        const overGap = s.obs.some((o) => o.kind === 'gap' && X + 6 > o.x && X + PW - 6 < o.x + o.w);
        if (!overGap && s.y >= GROUND - h && s.vy >= 0 && s.y < GROUND - h + 30) {
          if (!s.ground && s.vy > 500) burst(s, X + PW / 2, GROUND, C.ground, 4, 0.3);
          s.y = GROUND - h;
          s.vy = 0;
          s.ground = true;
          s.airJumps = 1;
        } else if (s.y < GROUND - h - 0.5 || overGap) {
          s.ground = false;
        }
        if (s.y > H + 20) {
          if (s.shield) {
            s.shield = false;
            s.acks = 0;
            s.y = GROUND - PH - 90;
            s.vy = -300;
            s.airJumps = 1;
            sfx('power');
          } else return die(s);
        }

        // world
        for (const o of s.obs) {
          o.x -= dx;
          if (o.kind === 'bob') o.y = GROUND - 44 + Math.sin(s.time * 3.2 + (o.phase ?? 0)) * 20;
        }
        for (const a of s.ackList) a.x -= dx;
        s.nextAt -= dx;
        if (s.nextAt <= s.w + 40) spawn(s);
        s.obs = s.obs.filter((o) => o.x + o.w > -60);
        s.ackList = s.ackList.filter((a) => a.x > -20 && !a.got);

        // collisions
        const top = s.y;
        const box = { l: X + 3, r: X + PW - 3, t: top + 2, b: top + (s.duck && s.ground ? DUCK_H : PH) };
        for (const o of s.obs) {
          if (o.kind === 'gap') continue;
          const ot = o.kind === 'drone' || o.kind === 'bob' ? o.y : GROUND - o.h;
          const ob = o.kind === 'drone' || o.kind === 'bob' ? o.y + o.h : GROUND;
          const hit = box.r > o.x && box.l < o.x + o.w && box.b > ot && box.t < ob;
          if (hit && !o.passed) {
            o.passed = true;
            if (s.shield) {
              s.shield = false;
              s.acks = 0;
              s.shake = 0.2;
              burst(s, o.x + o.w / 2, ot, C.ack, 18, 1);
              sfx('power');
              s.callout = { text: 'shield absorbed it', t: 0.9, x: X, y: s.y - 10 };
            } else return die(s);
          }
          if (!o.passed && o.x + o.w < box.l) {
            o.passed = true;
            // near miss: cleared the top by a hair
            if (o.kind !== 'drone' && o.kind !== 'bob' && box.b > ot - 9) {
              s.callout = { text: 'close!', t: 0.6, x: o.x, y: ot - 14 };
              sfx('coin', 1.6);
            }
          }
        }
        for (const a of s.ackList) {
          if (Math.abs(a.x - (X + PW / 2)) < 16 && Math.abs(a.y - (s.y + PH / 2)) < 18) {
            a.got = true;
            s.acks = Math.min(3, s.acks + 1); // with the shield already up, extras don't stack
            burst(s, a.x, a.y, C.ack, 10, 0.6);
            if (s.acks >= 3 && !s.shield) {
              s.acks = 0;
              s.shield = true;
              sfx('power');
              s.callout = { text: 'shield up', t: 0.9, x: X, y: s.y - 10 };
            } else sfx('coin');
          }
        }

        // delivered
        if (!s.endless && hopsOf(s) >= GOAL) {
          const r = saveBest('lost-packet', GOAL);
          setResult({ hops: GOAL, best: r.best, record: r.record, secs: Math.round(s.time) });
          for (let i = 0; i < 5; i++) burst(s, rnd(0, s.w), rnd(30, 150), pick([C.packet, C.ack, C.digits]), 24, 1.2);
          sfx('win');
          if (!foundRef.current.unlocked) keep({ ...foundRef.current, unlocked: true });
          go('won');
        }

        s.trail.unshift(s.y);
        s.trail.length = Math.min(s.trail.length, 10);
      } else if (p === 'ready') {
        s.time += dt;
        s.y = GROUND - PH - Math.abs(Math.sin(s.time * 3)) * 10;
      }

      // particles and timers run in every phase
      for (const sp of s.sparks) {
        sp.vy += 900 * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
      }
      s.sparks = s.sparks.filter((sp) => sp.life > 0);
      if (s.shake > 0) s.shake -= dt;
      if (s.banner && (s.banner.t -= dt) <= 0) s.banner = null;
      if (s.callout && (s.callout.t -= dt) <= 0) s.callout = null;

      draw(ctx, s, p, X, path404);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      box.removeEventListener('pointerdown', onPointerDown);
      box.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [path]);

  const keepGoing = () => startRef.current(true);

  return (
    <div className={st.lp}>
      <div ref={wrap} className={st.stage} role="application" aria-label="Lost Packet, a one-button game. Space or tap to jump, down arrow to duck.">
        <canvas ref={cvs} className={st.canvas} />
      </div>
      <p className={st.help} data-phase={phase}>
        {phase === 'won' ? (
          <>
            {!secret && (
              <Link href="/arcade/lost-packet" className={st.secret}>
                ★ Secret unlocked: this game is now in the arcade
              </Link>
            )}
            <Link href="/" className={st.home}>
              Enter the site →
            </Link>
            <button type="button" className={st.more} onClick={keepGoing}>
              Keep running (endless)
            </button>
          </>
        ) : phase === 'dead' ? (
          <span>
            Dropped at hop {result.hops}
            {result.record ? ' · new best' : ` · best ${result.best || getBest('lost-packet')}`}. Space or tap to resend.
          </span>
        ) : (
          <>
            <span className={st.keys}>
              <kbd>Space</kbd> jump (hold = higher, again in the air = retransmit) · <kbd>↓</kbd> duck · 3 ACKs = shield
            </span>
            <span className={st.touch}>Tap to jump, tap again in the air to retransmit · swipe down to duck · 3 ACKs = shield</span>
          </>
        )}
      </p>
      <div className={st.packets}>
        <span className={st.packetsHead}>
          Lost packets {found.found.length}/{PACKETS.length + 1}
        </span>
        <div className={st.slots}>
          {PACKETS.map((_, k) => {
            const got = found.found.includes(k);
            return (
              <button
                key={k}
                type="button"
                className={st.slot}
                data-got={got ? '' : undefined}
                disabled={!got}
                aria-expanded={open === k}
                onClick={() => setOpen(open === k ? null : k)}
                aria-label={got ? `Packet ${k + 1}, recovered` : `Packet ${k + 1}, still lost: reach hop ${(k + 1) * 40}`}
              >
                {got ? `#${k + 1}` : `hop ${(k + 1) * 40}`}
              </button>
            );
          })}
          {found.unlocked && !secret ? (
            <Link href="/arcade/lost-packet" className={st.slot} data-got="" data-gold="">
              ★ 200
            </Link>
          ) : (
            <span className={st.slot} data-gold={found.unlocked ? '' : undefined}>
              {found.unlocked ? '★ 200' : 'hop 200 · ?'}
            </span>
          )}
        </div>
        {open !== null && found.found.includes(open) && <p className={st.packetText}>{PACKETS[open]}</p>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function draw(ctx: CanvasRenderingContext2D, s: Sim, p: Phase, X: number, path404: string) {
  const W = s.w;
  ctx.save();
  if (s.shake > 0) ctx.translate(rnd(-1, 1) * s.shake * 14, rnd(-1, 1) * s.shake * 10);
  const lagging = s.lag > 0;

  ctx.fillStyle = C.bg;
  ctx.fillRect(-20, -20, W + 40, H + 40);

  // the network behind, at a fifth of the speed
  const off = (s.dist * 0.2) % TILE;
  ctx.lineWidth = 1;
  for (let k = -1; k <= Math.ceil(W / TILE); k++) {
    const ox = k * TILE - off;
    ctx.strokeStyle = C.link;
    ctx.beginPath();
    for (const [a, b] of LINKS) {
      ctx.moveTo(ox + a.x, a.y);
      ctx.lineTo(ox + b.x, b.y);
    }
    ctx.stroke();
    ctx.fillStyle = C.node;
    for (const n of NODES) {
      ctx.beginPath();
      ctx.arc(ox + n.x, n.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ground: a line with the broken address scrolling along it, cut where links dropped
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'top';
  const tw = ctx.measureText(path404).width || 200;
  const toff = s.dist % tw;
  ctx.fillStyle = C.text;
  for (let x = -toff; x < W; x += tw) ctx.fillText(path404, x, GROUND + 12);
  ctx.fillStyle = C.ground;
  ctx.fillRect(0, GROUND, W, 2);
  for (const o of s.obs) {
    if (o.kind !== 'gap') continue;
    ctx.fillStyle = C.bg;
    ctx.fillRect(o.x, GROUND - 1, o.w, H);
    // frayed cable ends
    ctx.fillStyle = C.fire;
    ctx.fillRect(o.x - 3, GROUND - 1, 3, 4);
    ctx.fillRect(o.x + o.w, GROUND - 1, 3, 4);
  }

  // obstacles
  for (const o of s.obs) {
    if (o.kind === 'wall' || o.kind === 'tall') drawWall(ctx, o.x, GROUND - o.h, o.w, o.h);
    else if (o.kind === 'double') {
      drawWall(ctx, o.x, GROUND - o.h, 18, o.h);
      drawWall(ctx, o.x + o.w - 18, GROUND - o.h, 18, o.h);
    } else if (o.kind === 'digits') {
      ctx.fillStyle = C.digits;
      ctx.font = '800 40px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('404', o.x, GROUND + 1);
      ctx.textBaseline = 'top';
    } else if (o.kind === 'drone' || o.kind === 'bob') {
      ctx.fillStyle = C.drone;
      roundRect(ctx, o.x, o.y, o.w, o.h, 4);
      ctx.fill();
      ctx.fillStyle = C.bg;
      ctx.font = '800 9px ui-monospace, Menlo, monospace';
      ctx.fillText('429', o.x + 11, o.y + 2);
      if (Math.floor(s.time * 6) % 2) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(o.x + 3, o.y + 4, 3, 3);
      }
    }
  }

  // ACKs
  for (const a of s.ackList) {
    ctx.save();
    ctx.translate(a.x, a.y + Math.sin(s.time * 5 + a.x * 0.05) * 3);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = C.ack;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }

  // the packet, with its trail
  if (p !== 'dead') {
    const h = s.duck && s.ground ? DUCK_H : PH;
    s.trail.forEach((ty, i) => {
      ctx.fillStyle = `rgba(125,255,179,${0.16 - i * 0.015})`;
      ctx.fillRect(X - 6 - i * 5, ty + 3, PW - 6, Math.max(3, h - 6));
    });
    ctx.fillStyle = C.packet;
    roundRect(ctx, X, s.y, PW, h, 4);
    ctx.fill();
    // the header stripe and an eye looking ahead
    ctx.fillStyle = '#0d3a26';
    ctx.fillRect(X + 4, s.y + 3, PW - 8, 2);
    ctx.fillRect(X + PW - 8, s.y + (h > 10 ? 8 : 4), 3, 3);
    if (s.shield) {
      ctx.strokeStyle = C.ack;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.6 + Math.sin(s.time * 8) * 0.25;
      ctx.beginPath();
      ctx.ellipse(X + PW / 2, s.y + h / 2, PW * 0.9, h + 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  for (const sp of s.sparks) {
    ctx.globalAlpha = Math.max(0, Math.min(1, sp.life * 2));
    ctx.fillStyle = sp.c;
    ctx.fillRect(sp.x, sp.y, 3, 3);
  }
  ctx.globalAlpha = 1;

  // HUD: hop counter, progress to 200, best, ACKs
  const hops = hopsOf(s);
  ctx.textBaseline = 'top';
  ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = C.ink;
  ctx.fillText(s.endless ? `HOP ${hops}` : `HOP ${Math.min(hops, GOAL)} / ${GOAL}`, 14, 12);
  ctx.fillStyle = C.ack;
  ctx.fillText(s.shield ? 'SHIELD' : '◆'.repeat(s.acks) + '◇'.repeat(Math.max(0, 3 - s.acks)), 14, 30);
  if (!s.endless) {
    ctx.fillStyle = '#1c2840';
    ctx.fillRect(0, 0, W, 3);
    ctx.fillStyle = C.packet;
    ctx.fillRect(0, 0, (W * Math.min(hops, GOAL)) / GOAL, 3);
  }

  if (s.banner) {
    ctx.globalAlpha = Math.min(1, s.banner.t * 2);
    ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = s.banner.text === 'LAG SPIKE' ? C.fire : C.dim;
    const bw = ctx.measureText(s.banner.text).width;
    ctx.fillText(s.banner.text, W - bw - 14, 12);
    ctx.globalAlpha = 1;
  }
  if (s.callout) {
    ctx.globalAlpha = Math.min(1, s.callout.t * 2.5);
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = C.digits;
    ctx.fillText(s.callout.text, s.callout.x, s.callout.y - (0.9 - s.callout.t) * 20);
    ctx.globalAlpha = 1;
  }

  // centre messages
  ctx.textAlign = 'center';
  if (p === 'ready') {
    ctx.font = '700 16px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = C.ink;
    ctx.fillText('Press Space or tap to send the packet', W / 2, 86);
    ctx.font = '500 12px ui-monospace, Menlo, monospace';
    ctx.fillStyle = C.dim;
    ctx.fillText(`survive ${GOAL} hops to be delivered`, W / 2, 110);
  } else if (p === 'dead') {
    ctx.font = '800 30px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = C.fire;
    ctx.fillText('PACKET DROPPED', W / 2, 70);
    ctx.font = '600 13px ui-monospace, Menlo, monospace';
    ctx.fillStyle = C.ink;
    ctx.fillText(`hop ${hops} of ${GOAL}`, W / 2, 108);
  } else if (p === 'won') {
    ctx.font = '800 52px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = C.packet;
    ctx.fillText('200 OK', W / 2, 58);
    ctx.font = '600 13px ui-monospace, Menlo, monospace';
    ctx.fillStyle = C.ink;
    ctx.fillText(`delivered in ${Math.round(s.time)}s`, W / 2, 118);
  }
  ctx.textAlign = 'left';

  // lag spike: a chromatic jitter over everything
  if (lagging) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,60,90,0.06)';
    ctx.fillRect(rnd(-6, 6), 0, W, H);
    ctx.fillStyle = 'rgba(60,160,255,0.06)';
    ctx.fillRect(rnd(-6, 6), 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

function drawWall(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = C.fire;
  ctx.fillRect(x, y, w, h);
  // bricks
  ctx.fillStyle = 'rgba(7,11,18,0.55)';
  for (let r = 0, yy = y + 6; yy < y + h; r++, yy += 7) {
    ctx.fillRect(x, yy, w, 1.5);
    ctx.fillRect(x + (r % 2 ? 5 : 11), yy - 6, 1.5, 6);
  }
  // a flame flicker on top
  ctx.fillStyle = '#ffb36b';
  ctx.fillRect(x + 3, y - 3, w - 6, 3);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
