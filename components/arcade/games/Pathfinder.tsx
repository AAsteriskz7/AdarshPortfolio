'use client';

/* Pathfinder: the maze game turned around. You build the maze; a pathfinding bot solves it, and
   your score is how long a route you force it to take. Six levels, six bots, each with its own
   blind spot: BFS (always shortest), greedy best-first (never looks back), Dijkstra (counts mud),
   A* fetching a key, A* with diagonals, and DFS (takes whatever it stumbles into). While you build,
   the bot's current route is drawn live, so every wall you place shows its effect at once. You
   can't seal the goal off: the bot must always have a way through. */

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, getProgress, saveBest, saveProgress, setBarColours } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import { COLS, ROWS, EMPTY, WALL, ROCK, MUD, MUD_COST, LEVELS, blankGrid, solve, reserved, starsFor, idx, col, row, type Level, type Search } from './pathfinderCore';
import s from './Pathfinder.module.css';

const ID = 'pathfinder';
type Phase = 'intro' | 'build' | 'run' | 'result' | 'over';
type Score = { cost: number; base: number; stars: number; points: number; explored: number };
/** what's saved between visits: where you are, your scores, the maze you're building, how far you've got */
type Saved = { lvl: number; scores: (Score | null)[]; grid: number[] | null; reached: number; best: (Score | null)[] };

const C = {
  bg: '#0e1311',
  cell: '#131a17',
  line: 'rgba(220,255,235,0.05)',
  wall: '#ebe5d3',
  wallEdge: '#bfb8a3',
  rock: '#3c4541',
  mud: '#7a5530',
  mudDot: '#5d3f22',
  start: '#7effbe',
  goal: '#ff6f61',
  key: '#ffd166',
  route: '#ff8a3d',
  seen: '61,219,184',
};

const RANKS: [number, string][] = [
  [0, 'Straight line'],
  [2500, 'Speed bump'],
  [4500, 'Detour sign'],
  [6500, 'Labyrinth architect'],
  [8500, 'Minotaur landlord'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([m]) => n >= m)![1];
const pointsFor = (lv: Level, cost: number) => cost * 10 + starsFor(lv, cost) * 150;

/** where the grid sits on the canvas; on a narrow screen it's drawn turned on its side */
type Layout = { cs: number; portrait: boolean; w: number; h: number };
const toScreen = (L: Layout, i: number): [number, number] => (L.portrait ? [row(i) * L.cs, col(i) * L.cs] : [col(i) * L.cs, row(i) * L.cs]);
const centre = (L: Layout, i: number): [number, number] => {
  const [x, y] = toScreen(L, i);
  return [x + L.cs / 2, y + L.cs / 2];
};

/** the clock, for event handlers (timing a run, flashing a refused wall) */
const now = () => performance.now();

/** keep your place: level, scores and the maze in progress survive a refresh */
function persist(phase: Phase, lvl: number, scores: (Score | undefined)[], grid: Uint8Array) {
  if (phase === 'intro') return;
  const prev = getProgress<Saved>(ID);
  const bestPer = LEVELS.map((_, k) => {
    const a = prev?.best?.[k] ?? null;
    const b = scores[k] ?? null;
    return !a || (b && b.points > a.points) ? b : a;
  });
  const reached = Math.max(prev?.reached ?? 0, phase === 'over' ? LEVELS.length - 1 : lvl);
  const data: Saved =
    phase === 'over'
      ? { lvl: 0, scores: [], grid: null, reached, best: bestPer }
      : { lvl, scores: scores.map((x) => x ?? null), grid: Array.from(grid), reached, best: bestPer };
  saveProgress(ID, data);
}

export function Pathfinder() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [lvl, setLvl] = useState(0);
  const [grid, setGrid] = useState<Uint8Array>(() => blankGrid(LEVELS[0]));
  const [tool, setTool] = useState<typeof WALL | typeof MUD>(WALL);
  const [scores, setScores] = useState<(Score | undefined)[]>([]);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState<Saved | null>(null);
  const [layout, setLayout] = useState<Layout>({ cs: 40, portrait: false, w: COLS * 40, h: ROWS * 40 });

  const lv = LEVELS[lvl];
  const canvas = useRef<HTMLCanvasElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLElement>(null);
  const gridRef = useRef(grid);
  const undo = useRef<Uint8Array[]>([]);
  const stroke = useRef<{ mode: 'paint' | 'erase'; last: number } | null>(null);
  const flash = useRef<{ i: number; at: number } | null>(null);
  const hover = useRef(-1);
  const run = useRef<{ at: number; search: Search; exploreMs: number; walkMs: number; ticks: number; steps: number } | null>(null);
  const redraw = useRef<() => void>(() => {});

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setSaved(getProgress<Saved>(ID));
    setMute(isMuted());
    return setBarColours({ bg: C.bg, ink: '#eef5ef', soft: 'rgba(238,245,239,0.08)', accent: C.route, accentInk: '#1d0e03' });
  }, []);

  // the bot's route on the grid as it stands, recomputed as you build
  const live = useMemo(() => solve(lv, grid), [lv, grid]);
  const base = useMemo(() => solve(lv, blankGrid(lv))!.cost, [lv]);
  const used = useMemo(() => {
    let w = 0;
    let m = 0;
    for (const v of grid) {
      if (v === WALL) w++;
      else if (v === MUD) m++;
    }
    return { w, m };
  }, [grid]);
  const total = scores.reduce((n, x) => n + (x?.points ?? 0), 0);
  const cost = live?.cost ?? 0;
  const stars = starsFor(lv, cost);



  /* sizing: fill the width, but keep the whole board on screen */
  useEffect(() => {
    if (phase === 'intro' || phase === 'over') return;
    const el = holder.current!;
    const fit = () => {
      const portrait = el.clientWidth < 560;
      const cols = portrait ? ROWS : COLS;
      const rows = portrait ? COLS : ROWS;
      const room = Math.max(260, window.innerHeight - (portrait ? 300 : 280));
      const cs = Math.max(16, Math.floor(Math.min(el.clientWidth / cols, room / rows, 62)));
      setLayout((L) => (L.cs === cs && L.portrait === portrait ? L : { cs, portrait, w: cols * cs, h: rows * cs }));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [phase]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase, lvl]);

  /* ---------- building ---------- */
  const commit = (g: Uint8Array) => {
    gridRef.current = g;
    setGrid(g);
  };
  const cellAt = (e: React.PointerEvent): number => {
    const rect = canvas.current!.getBoundingClientRect();
    const sx = Math.floor(((e.clientX - rect.left) / rect.width) * (layout.w / layout.cs));
    const sy = Math.floor(((e.clientY - rect.top) / rect.height) * (layout.h / layout.cs));
    const [c, r] = layout.portrait ? [sy, sx] : [sx, sy];
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return -1;
    return idx(c, r);
  };
  const reject = (i: number, why: string) => {
    flash.current = { i, at: now() };
    setNote(why);
    sfx('bad');
    redraw.current();
    setTimeout(() => redraw.current(), 450);
  };
  const apply = (i: number, mode: 'paint' | 'erase') => {
    const g = gridRef.current;
    if (i < 0 || reserved(lv, i) || g[i] === ROCK) return;
    if (mode === 'erase') {
      if (g[i] === EMPTY) return;
      const h = g.slice();
      h[i] = EMPTY;
      commit(h);
      sfx('click', 0.8);
      return;
    }
    if (g[i] === tool) return;
    const u = usedNow();
    const left = tool === WALL ? lv.walls - u.w : lv.mud - u.m;
    // swapping mud for a wall (or back) refunds the old piece, so only count a brand-new piece
    const fresh = g[i] === EMPTY;
    if (fresh && left <= 0) return reject(i, tool === WALL ? 'Out of walls. Drag over a wall to take it back.' : 'Out of mud.');
    const h = g.slice();
    h[i] = tool;
    if (tool === WALL && !solve(lv, h)) return reject(i, 'That seals the goal off. The bot has to have a way through.');
    commit(h);
    setNote('');
    sfx('hit', tool === MUD ? 0.6 : 1.1);
  };
  const usedNow = () => {
    let w = 0;
    let m = 0;
    for (const v of gridRef.current) {
      if (v === WALL) w++;
      else if (v === MUD) m++;
    }
    return { w, m };
  };
  const onDown = (e: React.PointerEvent) => {
    if (phase !== 'build') return;
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const i = cellAt(e);
    if (i < 0) return;
    undo.current.push(gridRef.current);
    if (undo.current.length > 60) undo.current.shift();
    const mode = e.button === 2 || gridRef.current[i] === tool ? 'erase' : 'paint';
    stroke.current = { mode, last: i };
    apply(i, mode);
  };
  const onMove = (e: React.PointerEvent) => {
    const i = cellAt(e);
    if (hover.current !== i && phase === 'build') {
      hover.current = i;
      if (!stroke.current) redraw.current();
    }
    const st = stroke.current;
    if (!st || i < 0 || i === st.last || phase !== 'build') return;
    // a fast drag jumps several cells between events: fill in every cell on the line between
    const [c0, r0] = [col(st.last), row(st.last)];
    const [c1, r1] = [col(i), row(i)];
    const n = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0));
    st.last = i;
    for (let k = 1; k <= n; k++) {
      const j = idx(Math.round(c0 + ((c1 - c0) * k) / n), Math.round(r0 + ((r1 - r0) * k) / n));
      // the budget check inside apply reads state from the last render, so recount as we go
      const u = usedNow();
      if (st.mode === 'paint' && gridRef.current[j] === EMPTY && (tool === WALL ? u.w >= lv.walls : u.m >= lv.mud)) return;
      apply(j, st.mode);
    }
  };
  const onUp = () => {
    stroke.current = null;
  };

  const doUndo = () => {
    const prev = undo.current.pop();
    if (prev) {
      commit(prev);
      sfx('click', 0.6);
    }
  };
  const clear = () => {
    undo.current.push(gridRef.current);
    commit(blankGrid(lv));
    setNote('');
    sfx('zap');
  };

  /* ---------- levels ---------- */
  const load = (n: number, keep?: Uint8Array) => {
    const g = keep ?? blankGrid(LEVELS[n]);
    setLvl(n);
    commit(g);
    undo.current = [];
    setTool(WALL);
    setNote('');
    run.current = null;
    setPhase('build');
  };
  const start = () => {
    setScores([]);
    setRecord(false);
    load(0);
    sfx('click');
  };
  const resume = (sv: Saved) => {
    setScores(sv.scores.map((x) => x ?? undefined));
    setRecord(false);
    const g = sv.grid && sv.grid.length === blankGrid(LEVELS[sv.lvl]).length ? Uint8Array.from(sv.grid) : undefined;
    load(sv.lvl, g);
    sfx('click');
  };
  const jump = (n: number) => {
    setScores([]);
    setRecord(false);
    load(n);
    sfx('click');
  };
  const go = () => {
    if (phase !== 'build' || !live) return;
    const n = live.order.length;
    run.current = {
      at: now(),
      search: live,
      exploreMs: Math.min(2600, Math.max(900, n * 12)),
      walkMs: Math.min(2400, Math.max(700, live.path.length * 30)),
      ticks: 0,
      steps: 0,
    };
    hover.current = -1;
    setNote('');
    setPhase('run');
    sfx('wave');
  };
  const skip = () => {
    const r = run.current;
    if (phase === 'run' && r) r.at = now() - r.exploreMs - r.walkMs;
  };
  const finish = () => {
    const r = run.current!;
    const st = starsFor(lv, r.search.cost);
    const sc: Score = { cost: r.search.cost, base, stars: st, points: pointsFor(lv, r.search.cost), explored: r.search.order.length };
    setScores((all) => {
      const next = [...all];
      next[lvl] = sc;
      return next;
    });
    setPhase('result');
    sfx(st ? 'win' : 'bad');
  };
  const next = () => {
    if (lvl + 1 < LEVELS.length) load(lvl + 1);
    else {
      const r = saveBest(ID, total);
      setBest(r.best);
      setRecord(r.record);
      setPhase('over');
    }
  };
  const rebuild = () => {
    run.current = null;
    setPhase('build');
  };

  // keep your place between visits
  useEffect(() => {
    persist(phase, lvl, scores, grid);
  }, [phase, lvl, scores, grid]);

  /* drawing: on every change while building, every frame while the bot runs */
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(layout.w * dpr)) {
      c.width = Math.round(layout.w * dpr);
      c.height = Math.round(layout.h * dpr);
    }
    const paint = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(ctx, layout, lv, gridRef.current, phase, live, run.current, flash.current, hover.current);
    };
    redraw.current = paint;
    paint();
    if (phase !== 'run') return;
    let raf = 0;
    const tick = () => {
      const r = run.current!;
      const t = performance.now() - r.at;
      // soft ticks while it searches, footsteps while it walks
      const seen = Math.min(r.search.order.length, Math.floor((t / r.exploreMs) * r.search.order.length));
      if (seen > r.ticks + Math.max(2, r.search.order.length / 40)) {
        r.ticks = seen;
        sfx('click', 0.7 + (seen / r.search.order.length) * 0.8);
      }
      const walked = Math.floor(Math.max(0, (t - r.exploreMs) / r.walkMs) * r.search.path.length);
      if (walked > r.steps) {
        r.steps = walked;
        if (walked % 2 === 0) sfx('shoot', 0.55 + Math.min(1, walked / r.search.path.length) * 0.6);
      }
      paint();
      if (t >= r.exploreMs + r.walkMs + 250) {
        finish();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  });

  /* keys: Enter/Space run, Z undo, C clear, 1/2 tools, Esc skip */
  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
      const k = e.key.toLowerCase();
      if (phase === 'build') {
        if (k === 'enter' || k === ' ') {
          e.preventDefault();
          go();
        } else if (k === 'z' || ((e.metaKey || e.ctrlKey) && k === 'z')) doUndo();
        else if (k === 'c') clear();
        else if (k === '1') setTool(WALL);
        else if (k === '2' && lv.mud) setTool(MUD);
      } else if (phase === 'run' && (k === ' ' || k === 'enter' || k === 'escape')) {
        e.preventDefault();
        skip();
      } else if (phase === 'result') {
        if (k === 'enter' || k === ' ') {
          e.preventDefault();
          next();
        } else if (k === 'r') rebuild();
      } else if ((phase === 'intro' || phase === 'over') && (k === 'enter' || k === ' ')) {
        e.preventDefault();
        start();
      }
    };
    window.addEventListener('keydown', dn);
    return () => window.removeEventListener('keydown', dn);
  });

  const sc = scores[lvl];
  const top = lv.stars[2];

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Pathfinder</h1>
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
            <p className={s.kicker}>The maze game, flipped</p>
            <h2>You build the maze. A bot solves it.</h2>
            <ol className={s.steps}>
              <li>Draw walls to make the bot&rsquo;s route as long as you can</li>
              <li>Its route updates live as you build, so you see every wall pay off</li>
              <li>Six bots, each with a blind spot. Learn how it thinks, then exploit it.</li>
            </ol>
            {saved && (saved.lvl > 0 || saved.scores.some(Boolean) || (saved.grid ?? []).some((v) => v === WALL || v === MUD)) ? (
              <>
                <button type="button" className={s.go} onClick={() => resume(saved)}>
                  Continue · level {saved.lvl + 1}
                </button>
                <button type="button" className={`${s.ghost} ${s.wide}`} onClick={start}>
                  Start over from level 1
                </button>
              </>
            ) : (
              <button type="button" className={s.go} onClick={start}>
                Start building
              </button>
            )}
            <div className={s.levels}>
              <small>Levels</small>
              <div>
                {LEVELS.map((L, k) => {
                  const open = k <= (saved?.reached ?? 0);
                  return (
                    <button key={L.name} type="button" disabled={!open} onClick={() => jump(k)} aria-label={open ? `Play level ${k + 1}, ${L.bot}` : `Level ${k + 1} is locked`}>
                      <b>{k + 1}</b>
                      <span>{open ? L.bot : 'Locked'}</span>
                      <i>{open ? '★'.repeat(saved?.best?.[k]?.stars ?? 0) || '·' : '🔒'}</i>
                    </button>
                  );
                })}
              </div>
            </div>
            {best > 0 && <p className={s.small}>Your best: {best.toLocaleString()}</p>}
          </section>
        )}

        {phase !== 'intro' && phase !== 'over' && (
          <section className={s.game}>
            <div className={s.brief}>
              <div className={s.lvl}>
                <span>
                  Level {lvl + 1}/{LEVELS.length}
                </span>
                <b>{lv.bot}</b>
              </div>
              <p>{lv.how}</p>
            </div>

            <div className={s.hud}>
              <div className={s.route}>
                <small>{lv.algo === 'dijkstra' ? 'Route cost' : 'Route length'}</small>
                <b>{cost}</b>
                <span>open field: {base}</span>
              </div>
              <div className={s.meter} aria-label={`${stars} of 3 stars`}>
                <i>
                  <b style={{ width: `${Math.min(100, (cost / (top * 1.08)) * 100)}%` }} />
                  {lv.stars.map((n, k) => (
                    <em key={n} style={{ left: `${(n / (top * 1.08)) * 100}%` }} data-on={cost >= n ? '' : undefined}>
                      <span>{'★'.repeat(k + 1)}</span>
                      {n}
                    </em>
                  ))}
                </i>
              </div>
              <div className={s.tools}>
                <button type="button" aria-pressed={tool === WALL} onClick={() => setTool(WALL)} disabled={phase !== 'build'}>
                  <i className={s.swWall} /> Wall <small>{lv.walls - used.w} left</small>
                </button>
                {lv.mud > 0 && (
                  <button type="button" aria-pressed={tool === MUD} onClick={() => setTool(MUD)} disabled={phase !== 'build'}>
                    <i className={s.swMud} /> Mud ×{MUD_COST} <small>{lv.mud - used.m} left</small>
                  </button>
                )}
              </div>
            </div>

            <div ref={holder} className={s.stage}>
              <canvas
                ref={canvas}
                className={s.canvas}
                style={{ width: layout.w, height: layout.h }}
                data-build={phase === 'build' ? '' : undefined}
                onPointerDown={phase === 'run' ? skip : onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onPointerLeave={() => {
                  hover.current = -1;
                  redraw.current();
                }}
                onContextMenu={(e) => e.preventDefault()}
                aria-label="The maze. Click or drag to place walls; drag over a wall to remove it."
              />
              {note && <p className={s.note}>{note}</p>}
            </div>

            <div className={s.actions}>
              {phase === 'build' ? (
                <>
                  <button type="button" className={s.ghost} onClick={doUndo}>
                    Undo <kbd>Z</kbd>
                  </button>
                  <button type="button" className={s.ghost} onClick={clear}>
                    Clear <kbd>C</kbd>
                  </button>
                  <button type="button" className={s.run} onClick={go}>
                    Release the bot <kbd>↵</kbd>
                  </button>
                </>
              ) : phase === 'result' && sc ? (
                <div className={s.result}>
                  <p className={s.resStars} aria-label={`${sc.stars} of 3 stars`}>
                    {[0, 1, 2].map((k) => (
                      <span key={k} data-on={k < sc.stars ? '' : undefined} style={{ animationDelay: `${k * 0.18}s` }}>
                        ★
                      </span>
                    ))}
                  </p>
                  <div className={s.resText}>
                    <b>
                      {sc.cost} {lv.algo === 'dijkstra' ? 'cost' : 'steps'} <strong>+{sc.points.toLocaleString()}</strong>
                    </b>
                    <span>
                      {(sc.cost / sc.base).toFixed(1)}× the open-field route · it looked at {sc.explored} cells
                    </span>
                  </div>
                  <div className={s.resBtns}>
                    <button type="button" className={s.ghost} onClick={rebuild}>
                      Rebuild <kbd>R</kbd>
                    </button>
                    <button type="button" className={s.go} onClick={next}>
                      {lvl + 1 < LEVELS.length ? `Level ${lvl + 2}` : 'Final score'} <kbd>↵</kbd>
                    </button>
                  </div>
                </div>
              ) : phase === 'run' ? (
                <p className={s.small}>The bot is searching… tap or press Space to skip ahead.</p>
              ) : null}
            </div>
          </section>
        )}

        {phase === 'over' && (
          <section className={s.card}>
            <p className={s.kicker}>Six bots, outwalked</p>
            <h2>{rankFor(total)}</h2>
            <p className={s.big}>
              {total.toLocaleString()}
              {record && <em>New best</em>}
            </p>
            <table className={s.table}>
              <tbody>
                {LEVELS.map((L, k) => (
                  <tr key={L.name}>
                    <th>{L.bot}</th>
                    <td>{scores[k]?.cost ?? '—'}</td>
                    <td className={s.tStars}>{'★'.repeat(scores[k]?.stars ?? 0) || '·'}</td>
                    <td>{(scores[k]?.points ?? 0).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button type="button" className={s.go} onClick={start}>
              Build again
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
  L: Layout,
  lv: Level,
  g: Uint8Array,
  phase: Phase,
  live: Search | null,
  run: { at: number; search: Search; exploreMs: number; walkMs: number } | null,
  flash: { i: number; at: number } | null,
  hover: number,
) {
  const cs = L.cs;
  const now = performance.now();
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, L.w, L.h);

  // the bot's search, as a heat map of the order it looked
  let seen = 0;
  let walked = 0;
  if (run) {
    const t = now - run.at;
    seen = Math.min(run.search.order.length, Math.floor((t / run.exploreMs) * run.search.order.length));
    walked = Math.max(0, Math.min(1, (t - run.exploreMs) / run.walkMs));
  } else if (phase === 'result' || phase === 'over') seen = Infinity;

  for (let i = 0; i < g.length; i++) {
    const [x, y] = toScreen(L, i);
    ctx.fillStyle = C.cell;
    ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2);
  }
  const shown = run?.search ?? null;
  if (shown && seen) {
    const n = Math.min(seen, shown.order.length);
    for (let k = 0; k < n; k++) {
      const [x, y] = toScreen(L, shown.order[k]);
      const fresh = n - k < 10 && walked === 0;
      ctx.fillStyle = fresh ? `rgba(${C.seen},0.75)` : `rgba(${C.seen},${0.1 + 0.24 * (1 - k / shown.order.length)})`;
      ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2);
    }
  }

  // tiles
  for (let i = 0; i < g.length; i++) {
    const v = g[i];
    if (v === EMPTY) continue;
    const [x, y] = toScreen(L, i);
    if (v === WALL) {
      ctx.fillStyle = C.wallEdge;
      ctx.fillRect(x + 1, y + 2, cs - 2, cs - 2);
      ctx.fillStyle = C.wall;
      ctx.fillRect(x + 1, y + 1, cs - 2, cs - 4);
    } else if (v === ROCK) {
      ctx.fillStyle = C.rock;
      ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let d = -cs; d < cs; d += 7) {
        ctx.moveTo(x + Math.max(0, d), y + Math.max(0, -d));
        ctx.lineTo(x + Math.min(cs, cs + d), y + Math.min(cs, cs - d));
      }
      ctx.stroke();
    } else if (v === MUD) {
      ctx.fillStyle = C.mud;
      ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2);
      ctx.fillStyle = C.mudDot;
      for (let k = 0; k < 4; k++) ctx.fillRect(x + ((k * 7 + 5) % (cs - 6)) + 2, y + ((k * 11 + 3) % (cs - 6)) + 2, 3, 3);
    }
  }

  // the hovered cell, while building
  if (phase === 'build' && hover >= 0 && g[hover] !== ROCK && !reserved(lv, hover)) {
    const [x, y] = toScreen(L, hover);
    ctx.strokeStyle = 'rgba(238,245,239,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, y + 2, cs - 4, cs - 4);
  }
  // a refused cell flashes red
  if (flash && now - flash.at < 450) {
    const [x, y] = toScreen(L, flash.i);
    ctx.fillStyle = `rgba(255,93,80,${0.8 * (1 - (now - flash.at) / 450)})`;
    ctx.fillRect(x + 1, y + 1, cs - 2, cs - 2);
  }

  // the route: dotted and live while building; drawn in by the bot while it walks
  const path = phase === 'build' ? live?.path : shown?.path;
  if (path && (phase === 'build' || walked > 0 || phase === 'result')) {
    const upto = phase === 'build' || phase === 'result' ? path.length : Math.max(1, Math.ceil(walked * path.length));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = phase === 'build' ? 'rgba(255,138,61,0.55)' : C.route;
    ctx.lineWidth = phase === 'build' ? Math.max(2, cs * 0.09) : Math.max(3, cs * 0.16);
    if (phase === 'build') ctx.setLineDash([cs * 0.18, cs * 0.22]);
    ctx.beginPath();
    for (let k = 0; k < upto; k++) {
      const [x, y] = centre(L, path[k]);
      if (k) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (phase !== 'build') {
      const [bx, by] = centre(L, path[Math.min(upto, path.length) - 1]);
      ctx.shadowColor = C.route;
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#ffd2b0';
      ctx.beginPath();
      ctx.arc(bx, by, cs * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // start, key and goal
  const mark = (p: [number, number], fill: string, label: string) => {
    const [x, y] = centre(L, idx(...p));
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, cs * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0e1311';
    ctx.font = `800 ${Math.round(cs * 0.4)}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 1);
  };
  mark(lv.start, C.start, 'S');
  if (lv.key) mark(lv.key, C.key, 'K');
  mark(lv.goal, C.goal, 'G');
}
