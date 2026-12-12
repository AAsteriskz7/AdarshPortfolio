'use client';

/* Job Packer: compute jobs drop onto a GPU rack. Fill a whole row and that node is fully used: the
   jobs finish and the row clears. The twist: some jobs are urgent (red, with a countdown). Clear
   every urgent cell before its deadline or you breach your SLA; three breaches and you're fired.
   Classic controls: move, rotate, soft and hard drop, and hold one job for later. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, saveBest, setBarColours } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './JobPacker.module.css';

const ID = 'job-packer';
const COLS = 10;
const ROWS = 18;
const SLA_LIVES = 3;
const URGENT_SECONDS = 26;

type Cell = { kind: number; urgent: number | null } | null;
type Shape = number[][];
const SHAPES: { name: string; cells: Shape; colour: string }[] = [
  { name: 'train-70b', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], colour: '#6fa8ff' },
  { name: 'batch', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], colour: '#ffd166' },
  { name: 'eval', cells: [[0, 0], [1, 0], [2, 0], [1, 1]], colour: '#c49bff' },
  { name: 'finetune', cells: [[0, 0], [0, 1], [0, 2], [1, 2]], colour: '#ff9f6b' },
  { name: 'embed', cells: [[1, 0], [1, 1], [1, 2], [0, 2]], colour: '#5fd3c7' },
  { name: 'infer', cells: [[1, 0], [2, 0], [0, 1], [1, 1]], colour: '#8be07a' },
  { name: 'shard', cells: [[0, 0], [1, 0], [1, 1], [2, 1]], colour: '#f78fb3' },
];
interface Piece {
  kind: number;
  cells: Shape;
  x: number;
  y: number;
  urgent: number | null;
}
interface Sim {
  board: Cell[][];
  piece: Piece | null;
  next: number[];
  hold: number | null;
  held: boolean;
  fall: number;
  lock: number;
  /** moves and turns that have reset the lock timer on this piece (capped, like modern stackers) */
  resets: number;
  /** the lowest row this piece has reached: dropping lower refills its resets */
  low: number;
  lines: number;
  score: number;
  level: number;
  breaches: number;
  urgentDeadlines: Map<number, number>;
  n: number;
  t: number;
  clearing: number[];
  clearT: number;
  over: boolean;
  urgentEvery: number;
  pops: { text: string; t: number; tone: 'good' | 'bad' }[];
}

const emptyBoard = (): Cell[][] => Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(null));
const rotate = (cells: Shape): Shape => {
  const r = cells.map(([x, y]) => [-y, x]);
  const mx = Math.min(...r.map((c) => c[0]));
  const my = Math.min(...r.map((c) => c[1]));
  return r.map(([x, y]) => [x - mx, y - my]);
};
const bag = () => {
  const a = [0, 1, 2, 3, 4, 5, 6];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const fits = (b: Cell[][], cells: Shape, x: number, y: number) =>
  cells.every(([cx, cy]) => {
    const px = x + cx;
    const py = y + cy;
    return px >= 0 && px < COLS && py < ROWS && (py < 0 || !b[py][px]);
  });
const gravityFor = (level: number) => Math.max(0.06, 0.8 * Math.pow(0.85, level - 1));

const RANKS: [number, string][] = [
  [0, 'Idle cluster'],
  [3000, 'Batch scheduler'],
  [9000, 'SRE'],
  [20000, 'Cluster whisperer'],
  [40000, 'Hyperscaler'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

/* handling, tuned like today's online stackers: a short delay before a held key starts sliding, then fast */
const DAS = 0.15;
const ARR = 0.035;
const SOFT_STEP = 0.03;
const MAX_RESETS = 15;

/** a successful move or turn buys the piece more time on the floor, up to MAX_RESETS times */
function touched(sm: Sim) {
  if (sm.resets < MAX_RESETS) {
    sm.lock = 0;
    sm.resets++;
  }
}
function shift(sm: Sim, dx: number) {
  const p = sm.piece;
  if (!p || !fits(sm.board, p.cells, p.x + dx, p.y)) return false;
  p.x += dx;
  touched(sm);
  return true;
}
function turn(sm: Sim, dir: 1 | -1) {
  const p = sm.piece;
  if (!p) return false;
  const r = dir === 1 ? rotate(p.cells) : rotate(rotate(rotate(p.cells)));
  for (const [kx, ky] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]]) {
    if (fits(sm.board, r, p.x + kx, p.y + ky)) {
      p.cells = r;
      p.x += kx;
      p.y += ky;
      touched(sm);
      return true;
    }
  }
  return false;
}
/** slide the piece toward a column, stopping at anything in the way */
function slideTo(sm: Sim, col: number) {
  const p = sm.piece;
  if (!p) return false;
  const xs = p.cells.map(([x]) => x);
  const target = col - Math.floor((Math.min(...xs) + Math.max(...xs)) / 2);
  let moved = false;
  for (let n = 0; n < COLS && p.x !== target; n++) {
    if (!shift(sm, p.x < target ? 1 : -1)) break;
    moved = true;
  }
  return moved;
}

function freshSim(): Sim {
  return { board: emptyBoard(), piece: null, next: [...bag(), ...bag()], hold: null, held: false, fall: 0, lock: 0, resets: 0, low: -9, lines: 0, score: 0, level: 1, breaches: 0, urgentDeadlines: new Map(), n: 0, t: 0, clearing: [], clearT: 0, over: false, urgentEvery: 0, pops: [] };
}

export function JobPacker() {
  const [phase, setPhase] = useState<'intro' | 'play' | 'over'>('intro');
  const [hud, setHud] = useState({ score: 0, lines: 0, level: 1, breaches: 0, next: [] as number[], hold: null as number | null, urgentLeft: null as number | null });
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const [paused, setPaused] = useState(false);
  const sim = useRef<Sim>(freshSim());
  /** keys held down, run on the game's clock */
  const held = useRef({ dir: 0 as -1 | 0 | 1, t: 0, next: DAS, soft: false });
  /** the column under the mouse, while the mouse is steering */
  const aimCol = useRef<number | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<HTMLElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#0c0f14', ink: '#e4e8ef', soft: 'rgba(228,232,239,0.08)', accent: '#6fa8ff', accentInk: '#071022' });
  }, []);

  const spawn = (sm: Sim, kind?: number) => {
    const k = kind ?? sm.next.shift()!;
    if (sm.next.length < 7) sm.next.push(...bag());
    sm.urgentEvery++;
    let urgent: number | null = null;
    if (sm.level >= 2 && sm.urgentEvery >= 7 && kind === undefined) {
      sm.urgentEvery = 0;
      urgent = ++sm.n;
      sm.urgentDeadlines.set(urgent, sm.t + URGENT_SECONDS);
    }
    const cells = SHAPES[k].cells.map((c) => [...c]);
    const piece: Piece = { kind: k, cells, x: 3, y: -1, urgent };
    if (!fits(sm.board, cells, piece.x, piece.y + 1)) {
      sm.over = true;
      return;
    }
    sm.piece = piece;
    sm.lock = 0;
    sm.resets = 0;
    sm.low = piece.y;
  };

  const start = () => {
    const sm = freshSim();
    spawn(sm);
    sim.current = sm;
    held.current = { dir: 0, t: 0, next: DAS, soft: false };
    setRecord(false);
    setPaused(false);
    setPhase('play');
    sfx('click');
  };

  /** lock the piece in, clear full rows, count urgent cells */
  const settle = useCallback((sm: Sim) => {
    const p = sm.piece!;
    for (const [cx, cy] of p.cells) {
      const y = p.y + cy;
      if (y < 0) {
        sm.over = true;
        return;
      }
      sm.board[y][p.x + cx] = { kind: p.kind, urgent: p.urgent };
    }
    sm.piece = null;
    sm.held = false;
    const full = sm.board.map((row, y) => (row.every(Boolean) ? y : -1)).filter((y) => y >= 0);
    if (full.length) {
      let urgentCleared = 0;
      for (const y of full) urgentCleared += sm.board[y].filter((c) => c?.urgent).length;
      const pts = [0, 100, 300, 500, 800][full.length] * sm.level + urgentCleared * 60 * sm.level;
      sm.score += pts;
      sm.lines += full.length;
      sm.clearing = full;
      sm.clearT = 0.22;
      sm.pops.push({ text: `${full.length === 4 ? 'Full rack! ' : ''}+${pts}`, t: 1, tone: 'good' });
      sfx(full.length >= 4 ? 'win' : 'kill', 1 + full.length * 0.1);
    } else sfx('hit', 0.8);
    sm.level = 1 + Math.floor(sm.lines / 10);
  }, []);

  const removeRows = (sm: Sim) => {
    for (const y of [...sm.clearing].sort((a, b) => a - b)) {
      sm.board.splice(y, 1);
      sm.board.unshift(Array<Cell>(COLS).fill(null));
    }
    sm.clearing = [];
    // urgent jobs fully finished no longer have a deadline
    const live = new Set<number>();
    sm.board.forEach((row) => row.forEach((c) => c?.urgent && live.add(c.urgent)));
    for (const id of [...sm.urgentDeadlines.keys()]) if (!live.has(id) && sm.piece?.urgent !== id) sm.urgentDeadlines.delete(id);
  };

  /* input */
  const act = useCallback(
    (a: 'left' | 'right' | 'rotate' | 'ccw' | 'soft' | 'drop' | 'hold') => {
      const sm = sim.current;
      const p = sm.piece;
      if (phase !== 'play' || paused || !p || sm.clearing.length) return;
      if (a === 'left' || a === 'right') {
        if (shift(sm, a === 'left' ? -1 : 1)) sfx('click');
      } else if (a === 'rotate' || a === 'ccw') {
        if (turn(sm, a === 'rotate' ? 1 : -1)) sfx('click', 1.3);
      } else if (a === 'soft') {
        if (fits(sm.board, p.cells, p.x, p.y + 1)) {
          p.y++;
          sm.score += 1;
        }
      } else if (a === 'drop') {
        let d = 0;
        while (fits(sm.board, p.cells, p.x, p.y + 1)) {
          p.y++;
          d++;
        }
        sm.score += d * 2;
        settle(sm);
        if (!sm.clearing.length && !sm.over) spawn(sm);
      } else if (a === 'hold' && !sm.held && !p.urgent) {
        const was = sm.hold;
        sm.hold = p.kind;
        sm.held = true;
        sm.piece = null;
        spawn(sm, was ?? undefined);
        if (was === null && sm.piece) sm.held = true;
        sfx('build');
      }
    },
    [phase, paused, settle],
  );

  /* the loop */
  useEffect(() => {
    if (phase !== 'play' || paused) return;
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    let hudAt = 0;
    const tick = (now: number) => {
      const sm = sim.current;
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      sm.t += dt;
      sm.pops = sm.pops.map((p) => ({ ...p, t: p.t - dt })).filter((p) => p.t > 0);
      if (sm.clearing.length) {
        sm.clearT -= dt;
        if (sm.clearT <= 0) {
          removeRows(sm);
          spawn(sm);
        }
      } else if (sm.piece) {
        const p = sm.piece;
        // a held arrow: one step at once, then a short pause, then a fast slide
        const h = held.current;
        if (h.dir) {
          h.t += dt;
          while (h.t >= h.next) {
            h.next += ARR;
            if (!shift(sm, h.dir)) {
              h.next = h.t + ARR;
              break;
            }
          }
        } else if (aimCol.current !== null) slideTo(sm, aimCol.current); // the mouse keeps steering each new job
        sm.fall += dt;
        if (sm.fall >= (h.soft ? Math.min(SOFT_STEP, gravityFor(sm.level)) : gravityFor(sm.level))) {
          if (h.soft && fits(sm.board, p.cells, p.x, p.y + 1)) sm.score += 1;
          sm.fall = 0;
          if (fits(sm.board, p.cells, p.x, p.y + 1)) p.y++;
        }
        if (p.y > sm.low) {
          sm.low = p.y;
          sm.resets = 0;
        }
        if (!fits(sm.board, p.cells, p.x, p.y + 1)) {
          sm.lock += dt;
          if (sm.lock > 0.5) {
            settle(sm);
            if (!sm.clearing.length && !sm.over) spawn(sm);
          }
        }
      }
      // deadlines
      for (const [id, at] of [...sm.urgentDeadlines]) {
        if (sm.t >= at) {
          sm.urgentDeadlines.delete(id);
          sm.breaches++;
          sm.board.forEach((row) => row.forEach((cell) => cell?.urgent === id && (cell.urgent = null)));
          if (sm.piece?.urgent === id) sm.piece.urgent = null;
          sm.pops.push({ text: 'SLA breached', t: 1.4, tone: 'bad' });
          sfx('bad');
          if (sm.breaches >= SLA_LIVES) sm.over = true;
        }
      }
      draw(ctx, c, sm);
      if (now - hudAt > 100) {
        hudAt = now;
        const deadlines = [...sm.urgentDeadlines.values()];
        setHud({ score: sm.score, lines: sm.lines, level: sm.level, breaches: sm.breaches, next: sm.next.slice(0, 3), hold: sm.hold, urgentLeft: deadlines.length ? Math.max(0, Math.min(...deadlines) - sm.t) : null });
      }
      if (sm.over) {
        const r = saveBest(ID, sm.score);
        setBest(r.best);
        setRecord(r.record);
        setHud((h) => ({ ...h, score: sm.score }));
        setPhase('over');
        sfx('bad');
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, paused, settle]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  /* the mouse: move to aim, click to drop, scroll or right-click to rotate, middle-click to hold */
  const [mouse, setMouse] = useState(false);
  const aim = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== 'mouse') return;
    if (!mouse) setMouse(true);
    const rect = e.currentTarget.getBoundingClientRect();
    const cs = Math.min(rect.width / COLS, rect.height / ROWS);
    const ox = (rect.width - cs * COLS) / 2;
    aimCol.current = Math.max(0, Math.min(COLS - 1, Math.floor((e.clientX - rect.left - ox) / cs)));
    if (phase === 'play' && !paused && !sim.current.clearing.length) slideTo(sim.current, aimCol.current);
  };
  const lastWheel = useRef(0);
  useEffect(() => {
    const c = canvas.current;
    if (!c || phase !== 'play') return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (performance.now() - lastWheel.current < 120) return;
      lastWheel.current = performance.now();
      act(e.deltaY > 0 ? 'rotate' : 'ccw');
    };
    c.addEventListener('wheel', onWheel, { passive: false });
    return () => c.removeEventListener('wheel', onWheel);
  }, [phase, act]);

  /* keys */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (phase !== 'play') {
        if ((k === ' ' || k === 'enter') && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          start();
        }
        return;
      }
      const map: Record<string, Parameters<typeof act>[0]> = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'rotate', w: 'rotate', x: 'rotate', z: 'ccw', control: 'ccw', arrowdown: 'soft', s: 'soft', ' ': 'drop', c: 'hold', shift: 'hold' };
      if (k === 'p' || k === 'escape') {
        setPaused((v) => !v);
        return;
      }
      const a = map[k];
      if (!a) return;
      e.preventDefault();
      if (e.repeat) return; // held keys repeat on the game's own clock, not the keyboard's
      aimCol.current = null; // keys take over from the mouse until it moves again
      if (a === 'left' || a === 'right') {
        held.current.dir = a === 'left' ? -1 : 1;
        held.current.t = 0;
        held.current.next = DAS;
      }
      if (a === 'soft') {
        held.current.soft = true;
        return;
      }
      act(a);
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const h = held.current;
      if ((k === 'arrowleft' || k === 'a') && h.dir === -1) h.dir = 0;
      if ((k === 'arrowright' || k === 'd') && h.dir === 1) h.dir = 0;
      if (k === 'arrowdown' || k === 's') h.soft = false;
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onUp);
    };
  });

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Job Packer</h1>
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
            <h2>Pack compute jobs onto the rack.</h2>
            <ol className={s.steps}>
              <li>Fill a whole row and that node’s jobs finish</li>
              <li>Red jobs are urgent: clear them before the countdown</li>
              <li>Miss three deadlines and you’re fired</li>
            </ol>
            <button type="button" className={s.go} onClick={start}>
              Boot the cluster
            </button>
            <p className={s.small}>Mouse: move to aim, click to drop, scroll to rotate. Keys: ← → · ↑ X Z rotate · ↓ · Space · C hold · P pause</p>
          </section>
        )}

        {phase !== 'intro' && (
          <section className={s.game}>
            <aside className={s.side}>
              <div className={s.stat}>
                <small>Score</small>
                <b>{hud.score.toLocaleString()}</b>
              </div>
              <div className={s.stat}>
                <small>Rows · level</small>
                <b>
                  {hud.lines} · {hud.level}
                </b>
              </div>
              <div className={s.stat}>
                <small>SLA</small>
                <span className={s.lives}>
                  {Array.from({ length: SLA_LIVES }, (_, i) => (
                    <i key={i} data-gone={i < hud.breaches ? '' : undefined} />
                  ))}
                </span>
              </div>
              {hud.urgentLeft !== null && (
                <div className={s.urgent}>
                  <small>Urgent job due</small>
                  <b>{Math.ceil(hud.urgentLeft)}s</b>
                </div>
              )}
              <button type="button" className={`${s.stat} ${s.holdBtn}`} onClick={() => act('hold')} title="Hold this job (C, or middle-click)">
                <small>Hold</small>
                <Mini kind={hud.hold} />
              </button>
            </aside>
            <div className={s.rack}>
              <canvas
                ref={canvas}
                className={s.canvas}
                data-mouse={mouse ? '' : undefined}
                aria-label="The GPU rack. With a mouse: move to aim, click to drop, scroll or right-click to rotate."
                onPointerMove={aim}
                onPointerDown={(e) => {
                  if (e.pointerType !== 'mouse') return;
                  e.preventDefault();
                  setMouse(true);
                  if (e.button === 0) act('drop');
                  else if (e.button === 2) act('rotate');
                  else if (e.button === 1) act('hold');
                }}
                onContextMenu={(e) => e.preventDefault()}
              />
              {paused && phase === 'play' && <div className={s.overlay}>Paused · P to resume</div>}
              {phase === 'over' && (
                <div className={s.overlay}>
                  <div className={s.end}>
                    <p className={s.kicker}>{hud.breaches >= SLA_LIVES ? 'Fired for missed deadlines' : 'The rack is full'}</p>
                    <h2>{rankFor(hud.score)}</h2>
                    <p className={s.big}>
                      {hud.score.toLocaleString()}
                      {record && <em>New best</em>}
                    </p>
                    <button type="button" className={s.go} onClick={start}>
                      Reboot
                    </button>
                  </div>
                </div>
              )}
            </div>
            <aside className={s.side}>
              <div className={s.stat}>
                <small>Next</small>
                {hud.next.map((k, i) => (
                  <Mini key={i} kind={k} />
                ))}
              </div>
            </aside>
            <p className={s.mouseHint}>
              {mouse ? (
                <>
                  <b>Mouse</b> move to aim · click to drop · scroll or right-click to rotate · middle-click or Hold to stash
                </>
              ) : (
                <>
                  <b>Keys</b> ← → move (hold to slide) · ↑/X rotate · Z rotate back · ↓ soft drop · Space drop · C hold · or just use the mouse
                </>
              )}
            </p>
            <div className={s.pad}>
              {(
                [
                  ['left', '◀'],
                  ['rotate', '⟳'],
                  ['right', '▶'],
                  ['soft', '▼'],
                  ['drop', '⤓'],
                  ['hold', 'Hold'],
                ] as const
              ).map(([a, label]) => (
                <button
                  key={a}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    act(a);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function Mini({ kind }: { kind: number | null }) {
  if (kind === null) return <span className={s.mini} />;
  const sh = SHAPES[kind];
  return (
    <span className={s.mini} title={sh.name}>
      <svg viewBox="-0.2 -0.2 4.4 3.4" aria-hidden>
        {sh.cells.map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="0.92" height="0.92" rx="0.15" fill={sh.colour} />
        ))}
      </svg>
      <em>{sh.name}</em>
    </span>
  );
}

function draw(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement, sm: Sim) {
  const W = c.clientWidth;
  const H = c.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cs = Math.min(W / COLS, H / ROWS);
  const ox = (W - cs * COLS) / 2;
  const oy = (H - cs * ROWS) / 2;
  ctx.fillStyle = '#0c0f14';
  ctx.fillRect(0, 0, W, H);
  // empty slots, like a rack of servers
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      ctx.fillStyle = (y + x) % 2 ? '#131821' : '#11161e';
      ctx.fillRect(ox + x * cs, oy + y * cs, cs - 1, cs - 1);
    }
  const block = (x: number, y: number, kind: number, urgent: boolean, alpha = 1) => {
    if (y < 0) return;
    const px = ox + x * cs;
    const py = oy + y * cs;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = urgent ? '#ff4d6a' : SHAPES[kind].colour;
    ctx.beginPath();
    ctx.roundRect(px + 1.5, py + 1.5, cs - 4, cs - 4, 4);
    ctx.fill();
    // a status LED and a vent line, so each block reads as hardware
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(px + 5, py + cs * 0.62, cs - 12, 2);
    ctx.fillStyle = urgent ? (Math.floor(sm.t * 4) % 2 ? '#fff' : '#ffc2cc') : 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(px + cs - 8, py + 8, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  };
  sm.board.forEach((row, y) =>
    row.forEach((cell, x) => {
      if (!cell) return;
      if (sm.clearing.includes(y)) {
        ctx.fillStyle = `rgba(255,255,255,${0.4 + sm.clearT * 2})`;
        ctx.fillRect(ox + x * cs, oy + y * cs, cs - 1, cs - 1);
      } else block(x, y, cell.kind, !!cell.urgent);
    }),
  );
  const p = sm.piece;
  if (p) {
    // where it would land
    let gy = p.y;
    while (fits(sm.board, p.cells, p.x, gy + 1)) gy++;
    for (const [cx, cy] of p.cells) {
      const yy = gy + cy;
      if (yy < 0) continue;
      ctx.fillStyle = p.urgent ? 'rgba(255,77,106,0.14)' : `${SHAPES[p.kind].colour}24`;
      ctx.fillRect(ox + (p.x + cx) * cs + 2, oy + yy * cs + 2, cs - 5, cs - 5);
      ctx.strokeStyle = p.urgent ? 'rgba(255,77,106,0.6)' : `${SHAPES[p.kind].colour}99`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ox + (p.x + cx) * cs + 2, oy + yy * cs + 2, cs - 5, cs - 5);
    }
    for (const [cx, cy] of p.cells) block(p.x + cx, p.y + cy, p.kind, !!p.urgent);
    // the job's name on the falling piece
    const minY = Math.min(...p.cells.map((q) => q[1]));
    const label = p.urgent ? `URGENT ${SHAPES[p.kind].name}` : SHAPES[p.kind].name;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `700 ${Math.max(10, cs * 0.34)}px ui-monospace, monospace`;
    ctx.textAlign = 'left';
    if (p.y + minY > 0) ctx.fillText(label, ox + p.x * cs, oy + (p.y + minY) * cs - 5);
  }
  // pops
  ctx.textAlign = 'center';
  sm.pops.forEach((pop, i) => {
    ctx.globalAlpha = Math.min(1, pop.t * 2);
    ctx.fillStyle = pop.tone === 'good' ? '#8be07a' : '#ff4d6a';
    ctx.font = `800 ${Math.round(cs * 0.75)}px ui-monospace, monospace`;
    ctx.fillText(pop.text, W / 2, oy + cs * (5 + i * 1.2) - (1 - pop.t) * 30);
  });
  ctx.globalAlpha = 1;
}
