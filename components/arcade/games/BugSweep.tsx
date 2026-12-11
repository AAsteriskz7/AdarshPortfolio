'use client';

/* Bug Sweep: a logic puzzle in a code editor. The grid is a codebase; some files hide a bug. Open a
   file and it shows how many of its neighbours are buggy (an empty file opens up the clean area
   around it). Mark the files you're sure are buggy. Open a buggy file and you've shipped the bug:
   that level's over. Three releases, each a bigger codebase. Two tools help: "Run tests" tells you
   how many bugs hide in a 3×3 block, "Linter" opens one random clean file. The first file you open
   is always clean. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, getLevels, saveBest, saveLevels, setBarColours, type LevelProgress } from '@/lib/arcade';
import { LevelSelect } from '../LevelSelect';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './BugSweep.module.css';

const ID = 'bug-sweep';
const LEVELS = [
  { name: 'v1.0', cols: 8, rows: 8, bugs: 9 },
  { name: 'v2.0', cols: 11, rows: 10, bugs: 18 },
  { name: 'v3.0', cols: 14, rows: 11, bugs: 30 },
];
/** the clock and dice, kept outside the component */
const now = () => performance.now();
const roll = (n: number) => Math.floor(Math.random() * n);
const EXT = ['ts', 'py', 'js', 'go', 'rs', 'css', 'sql', 'md'];

type Cell = { bug: boolean; n: number; open: boolean; flag: boolean; ext: string; probed: number | null };
type Phase = 'intro' | 'play' | 'won' | 'lost' | 'done';
type Resume = { level: number; score: number };

function makeBoard(cols: number, rows: number, bugs: number, safe: number): Cell[] {
  const cells: Cell[] = Array.from({ length: cols * rows }, () => ({ bug: false, n: 0, open: false, flag: false, ext: EXT[Math.floor(Math.random() * EXT.length)], probed: null }));
  const sx = safe % cols;
  const sy = Math.floor(safe / cols);
  let placed = 0;
  while (placed < bugs) {
    const i = Math.floor(Math.random() * cells.length);
    const x = i % cols;
    const y = Math.floor(i / cols);
    if (cells[i].bug || (Math.abs(x - sx) <= 1 && Math.abs(y - sy) <= 1)) continue; // the first click opens a clean patch
    cells[i].bug = true;
    placed++;
  }
  cells.forEach((c, i) => {
    c.n = around(i, cols, rows).filter((j) => cells[j].bug).length;
  });
  return cells;
}
function around(i: number, cols: number, rows: number) {
  const x = i % cols;
  const y = Math.floor(i / cols);
  const out: number[] = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) out.push(ny * cols + nx);
    }
  return out;
}

/** save after every release: shipping one unlocks the next; a failed one waits for a retry */
function persist(phase: 'won' | 'lost' | 'done', level: number, points: number, score: number) {
  const scores = LEVELS.map((_, k) => (k === level && phase !== 'lost' ? points : null));
  const resume = phase === 'done' ? null : { level: phase === 'won' ? level + 1 : level, score };
  saveLevels<Resume>(ID, LEVELS.length, scores, resume);
}

const RANKS: [number, string][] = [
  [0, 'Shipped to prod on a Friday'],
  [1500, 'Code reviewer'],
  [3500, 'QA lead'],
  [5500, 'Zero-bug release'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

export function BugSweep() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [level, setLevel] = useState(0);
  const [cells, setCells] = useState<Cell[]>([]);
  const [started, setStarted] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [tool, setTool] = useState<'none' | 'tests'>('none');
  const [tests, setTests] = useState(2);
  const [lints, setLints] = useState(2);
  const [time, setTime] = useState(0);
  const [score, setScore] = useState(0);
  const [lastLevel, setLastLevel] = useState<{ points: number; secs: number } | null>(null);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const [prog, setProg] = useState<LevelProgress<Resume> | null>(null);
  const [boom, setBoom] = useState<number | null>(null);
  /** the last file you clicked: opened areas ripple out from it */
  const [origin, setOrigin] = useState(0);
  const t0 = useRef(0);
  const board = useRef<HTMLElement>(null);
  const press = useRef<{ i: number; timer: number; long: boolean } | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setProg(getLevels<Resume>(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#16181d', ink: '#d7dae0', soft: 'rgba(215,218,224,0.08)', accent: '#7aa2f7', accentInk: '#0d1117' });
  }, []);

  const L = LEVELS[level];
  const flags = cells.filter((c) => c.flag).length;

  const load = (lv: number) => {
    const g = LEVELS[lv];
    setLevel(lv);
    setCells(Array.from({ length: g.cols * g.rows }, () => ({ bug: false, n: 0, open: false, flag: false, ext: EXT[Math.floor(Math.random() * EXT.length)], probed: null })));
    setStarted(false);
    setTime(0);
    setTests(2);
    setLints(2);
    setTool('none');
    setBoom(null);
    setFlagMode(false);
    setPhase('play');
  };
  const start = (lv = 0, keep = 0) => {
    setScore(keep);
    setRecord(false);
    load(lv);
    sfx('click');
  };

  /* the clock, from the first file opened */
  useEffect(() => {
    if (phase !== 'play' || !started) return;
    const id = window.setInterval(() => setTime((performance.now() - t0.current) / 1000), 250);
    return () => window.clearInterval(id);
  }, [phase, started]);

  const finishLevel = useCallback(
    (won: boolean, board2: Cell[]) => {
      const secs = (performance.now() - t0.current) / 1000;
      if (won) {
        const g = LEVELS[level];
        const points = Math.round(g.bugs * 60 + Math.max(0, g.bugs * 8 - secs) * 10 + (tests + lints) * 100);
        setScore((x) => x + points);
        persist(level + 1 >= LEVELS.length ? 'done' : 'won', level, points, score + points);
        setLastLevel({ points, secs });
        setCells(board2.map((c) => ({ ...c, flag: c.bug || c.flag })));
        setPhase(level + 1 >= LEVELS.length ? 'done' : 'won');
        sfx(level + 1 >= LEVELS.length ? 'win' : 'power');
      } else {
        setCells(board2.map((c) => ({ ...c, open: c.open || c.bug })));
        setLastLevel({ points: 0, secs });
        persist('lost', level, 0, score);
        setPhase('lost');
        sfx('bad');
        sfx('boom');
      }
    },
    [level, tests, lints, score],
  );

  useEffect(() => {
    if (phase === 'done' || phase === 'lost') {
      const r = saveBest(ID, score);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBest(r.best);
      setRecord(r.record);
    }
  }, [phase, score]);

  /** opens a file, and spreads through clean empty ones */
  const open = (i: number) => {
    if (phase !== 'play') return;
    let b = cells;
    if (!started) {
      b = makeBoard(L.cols, L.rows, L.bugs, i).map((c, k) => ({ ...c, ext: cells[k].ext }));
      setStarted(true);
      t0.current = now();
    }
    const c = b[i];
    if (c.open || c.flag) return;
    if (c.bug) {
      setBoom(i);
      finishLevel(false, b);
      return;
    }
    const next = b.map((x) => ({ ...x }));
    const stack = [i];
    while (stack.length) {
      const k = stack.pop()!;
      if (next[k].open || next[k].flag) continue;
      next[k].open = true;
      if (next[k].n === 0) for (const j of around(k, L.cols, L.rows)) if (!next[j].open && !next[j].bug) stack.push(j);
    }
    sfx('click');
    if (next.every((x) => x.open || x.bug)) finishLevel(true, next);
    else setCells(next);
  };
  const toggleFlag = (i: number) => {
    if (phase !== 'play' || cells[i].open || !started) return;
    setCells(cells.map((c, k) => (k === i ? { ...c, flag: !c.flag } : c)));
    sfx('hit', 1.2);
  };
  /** opening a number whose bugs are all marked opens its neighbours */
  const chord = (i: number) => {
    const c = cells[i];
    if (!c.open || !c.n) return;
    const near = around(i, L.cols, L.rows);
    if (near.filter((j) => cells[j].flag).length !== c.n) return;
    const hidden = near.filter((j) => !cells[j].open && !cells[j].flag);
    const bug = hidden.find((j) => cells[j].bug);
    if (bug !== undefined) {
      setBoom(bug);
      finishLevel(false, cells);
      return;
    }
    let next = cells.map((x) => ({ ...x }));
    for (const h of hidden) {
      const stack = [h];
      while (stack.length) {
        const k = stack.pop()!;
        if (next[k].open || next[k].flag) continue;
        next[k].open = true;
        if (next[k].n === 0) for (const j of around(k, L.cols, L.rows)) if (!next[j].open && !next[j].bug) stack.push(j);
      }
    }
    next = next.map((x) => x);
    sfx('click');
    if (next.every((x) => x.open || x.bug)) finishLevel(true, next);
    else setCells(next);
  };
  const runTests = (i: number) => {
    if (tests <= 0 || !started) return;
    const n = [i, ...around(i, L.cols, L.rows)].filter((j) => cells[j].bug).length;
    setCells(cells.map((c, k) => (k === i ? { ...c, probed: n } : c)));
    setTests(tests - 1);
    setTool('none');
    sfx('zap');
  };
  const lint = () => {
    if (lints <= 0 || !started || phase !== 'play') return;
    const safe = cells.map((c, k) => ({ c, k })).filter(({ c }) => !c.open && !c.bug && !c.flag);
    if (!safe.length) return;
    setLints(lints - 1);
    open(safe[roll(safe.length)].k);
  };

  const onCell = (i: number, e: React.MouseEvent) => {
    if (press.current?.long) return;
    setOrigin(i);
    if (tool === 'tests') {
      runTests(i);
      return;
    }
    if (cells[i].open) chord(i);
    else if (flagMode || e.shiftKey) toggleFlag(i);
    else open(i);
  };
  /* long-press on a phone marks a bug */
  const onDown = (i: number, e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    press.current = {
      i,
      long: false,
      timer: window.setTimeout(() => {
        if (press.current) press.current.long = true;
        toggleFlag(i);
      }, 380),
    };
  };
  const onUp = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    setTimeout(() => (press.current = null), 0);
  };

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  /* keys: F flag mode, T tests, L lint, Space/Enter to continue */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
      const k = e.key.toLowerCase();
      if (phase === 'play') {
        if (k === 'f') setFlagMode((f) => !f);
        else if (k === 't' && tests > 0 && started) setTool((x) => (x === 'tests' ? 'none' : 'tests'));
        else if (k === 'l') lint();
        return;
      }
      if (k === ' ' || k === 'enter') {
        e.preventDefault();
        if (phase === 'won') load(level + 1);
        else start();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>
          <span>~/</span>bug-sweep
        </h1>
        <dl className={s.readout}>
          <div>
            <dt>Score</dt>
            <dd>{score.toLocaleString()}</dd>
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

      <main ref={board} className={s.ide}>
        {phase === 'intro' && (
          <section className={s.card}>
            <h2>Find every bug before you ship.</h2>
            <ol className={s.steps}>
              <li>Open a file: its number is how many bugs sit next to it</li>
              <li>Mark the files you’re sure are buggy (right-click, Shift-click, or long-press)</li>
              <li>Open a buggy file and the release is over</li>
            </ol>
            {prog?.resume ? (
              <>
                <button type="button" className={s.go} onClick={() => start(prog.resume!.level, prog.resume!.score)}>
                  git checkout {LEVELS[prog.resume.level].name} <span className={s.dim}>· continue</span>
                </button>
                <button type="button" className={s.again} onClick={() => start()}>
                  Start over from v1.0
                </button>
              </>
            ) : (
              <button type="button" className={s.go} onClick={() => start()}>
                git checkout v1.0
              </button>
            )}
            <LevelSelect
              title="Releases"
              levels={LEVELS.map((g) => ({ name: g.name, sub: `${g.cols}×${g.rows} · ${g.bugs} bugs` }))}
              reached={prog?.reached ?? 0}
              marks={(prog?.best ?? []).map((b) => (b === null ? null : `shipped · ${b} pts`))}
              onPick={(k) => start(k)}
            />
            <p className={s.small}>Three releases, each bigger. Your first click is always safe.</p>
          </section>
        )}

        {phase !== 'intro' && cells.length > 0 && (
          <section className={s.editor} data-state={phase}>
            <div className={s.titlebar}>
              <span className={s.dots} aria-hidden>
                <i />
                <i />
                <i />
              </span>
              <span>bug-sweep — release-{L.name}</span>
            </div>
            <div className={s.body}>
              <aside className={s.side}>
                <p className={s.sideHead}>Explorer</p>
                <ul className={s.releases}>
                  {LEVELS.map((g, k) => {
                    const done = k < level || (k === level && (phase === 'won' || phase === 'done'));
                    const failed = k === level && phase === 'lost';
                    return (
                      <li key={g.name} data-on={k === level ? '' : undefined}>
                        <span className={s.relIcon} data-state={done ? 'done' : failed ? 'failed' : k === level ? 'on' : 'todo'}>
                          {done ? '✓' : failed ? '✗' : k === level ? '›' : '·'}
                        </span>
                        release-{g.name}
                        <em>
                          {g.cols}×{g.rows}
                        </em>
                      </li>
                    );
                  })}
                </ul>
                <p className={s.sideHead}>Problems</p>
                <div className={s.problems}>
                  <b>{Math.max(0, L.bugs - flags)}</b>
                  <span>bugs left to find</span>
                </div>
                <p className={s.sideHead}>Tools</p>
                <div className={s.tools}>
                  <button type="button" aria-pressed={flagMode} onClick={() => setFlagMode((f) => !f)} disabled={phase !== 'play'}>
                    <b>
                      <Bug /> Mark bugs
                    </b>
                    <span>{flagMode ? 'On: taps mark' : 'Right-click, or F'}</span>
                  </button>
                  <button type="button" aria-pressed={tool === 'tests'} disabled={!tests || !started || phase !== 'play'} onClick={() => setTool((x) => (x === 'tests' ? 'none' : 'tests'))}>
                    <b>▶ Run tests</b>
                    <span>{tool === 'tests' ? 'Pick a file' : `Bugs in a 3×3 · ${tests} left`}</span>
                  </button>
                  <button type="button" disabled={!lints || !started || phase !== 'play'} onClick={lint}>
                    <b>✦ Linter</b>
                    <span>Opens a clean file · {lints} left</span>
                  </button>
                </div>
              </aside>

              <div className={s.main}>
                <div className={s.tabs}>
                  <span data-on="">
                    <i className={s.tabDot} /> codebase.{L.name}
                  </span>
                </div>
                <div className={s.gridArea}>
                  <div className={s.gutter} style={{ gridTemplateRows: `repeat(${L.rows}, minmax(0, 1fr))` }} aria-hidden>
                    {Array.from({ length: L.rows }, (_, r) => (
                      <span key={r}>{r + 1}</span>
                    ))}
                  </div>
                  <div
                    className={s.grid}
                    style={{ gridTemplateColumns: `repeat(${L.cols}, minmax(0, 1fr))`, ['--cols' as string]: L.cols, ['--rows' as string]: L.rows }}
                    data-tool={tool !== 'none' ? '' : undefined}
                    data-flagmode={flagMode ? '' : undefined}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    {cells.map((c, i) => (
                      <button
                        key={i}
                        type="button"
                        className={s.cell}
                        data-open={c.open ? '' : undefined}
                        data-flag={c.flag ? '' : undefined}
                        data-bug={c.open && c.bug ? '' : undefined}
                        data-boom={boom === i ? '' : undefined}
                        data-n={c.open && !c.bug ? c.n : undefined}
                        data-ext={c.ext}
                        style={{ ['--d' as string]: Math.max(Math.abs((i % L.cols) - ((boom ?? origin) % L.cols)), Math.abs(Math.floor(i / L.cols) - Math.floor((boom ?? origin) / L.cols))) }}
                        onClick={(e) => onCell(i, e)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          if (!press.current) toggleFlag(i);
                        }}
                        onPointerDown={(e) => onDown(i, e)}
                        onPointerUp={onUp}
                        onPointerLeave={onUp}
                        aria-label={c.open ? (c.bug ? 'bug' : `${c.n} bugs nearby`) : c.flag ? 'marked as buggy' : `unopened .${c.ext} file`}
                      >
                        {c.open ? (
                          c.bug ? (
                            <Bug />
                          ) : (
                            c.n || ''
                          )
                        ) : c.flag ? (
                          <Bug />
                        ) : c.probed !== null ? (
                          <i className={s.probe}>{c.probed}</i>
                        ) : (
                          <span className={s.ext}>{c.ext}</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {phase !== 'play' && (
                  <div className={s.terminal} data-kind={phase}>
                    <p className={s.termHead}>Terminal</p>
                    <p className={s.cmd}>$ npm test -- release-{L.name}</p>
                    {phase === 'lost' && (
                      <>
                        <p className={s.fail}>✗ 1 failing: a bug shipped to production</p>
                        <p className={s.out}>
                          Final score {score.toLocaleString()} · {rankFor(score)}
                        </p>
                      </>
                    )}
                    {phase === 'won' && lastLevel && (
                      <>
                        <p className={s.pass}>
                          ✓ all checks passed · {L.bugs} bugs found in {Math.round(lastLevel.secs)}s
                        </p>
                        <p className={s.out}>+{lastLevel.points.toLocaleString()} points (unused tools count too)</p>
                      </>
                    )}
                    {phase === 'done' && (
                      <>
                        <p className={s.pass}>✓ every release shipped clean</p>
                        <p className={s.out}>
                          {rankFor(score)} · {score.toLocaleString()} points{record ? ' · new best' : ''}
                        </p>
                      </>
                    )}
                    <button type="button" className={s.go} onClick={() => (phase === 'won' ? load(level + 1) : phase === 'lost' ? start(level, score) : start())}>
                      {phase === 'won' ? `git checkout ${LEVELS[level + 1].name}` : phase === 'lost' ? `Retry release-${L.name}` : 'Start over from v1.0'}
                    </button>
                  </div>
                )}
              </div>
            </div>
            <footer className={s.statusbar}>
              <span>⎇ release-{L.name}</span>
              <span>
                {phase === 'lost' ? '✗ build failed' : phase === 'play' ? `● ${Math.max(0, L.bugs - flags)} bugs` : '✓ passing'}
              </span>
              <span className={s.grow} />
              <span>{flagMode ? 'MARK' : 'OPEN'}</span>
              <span>{started ? `${Math.floor(time)}s` : 'first click is safe'}</span>
              <span>score {score.toLocaleString()}</span>
            </footer>
          </section>
        )}
      </main>
    </div>
  );
}

function Bug() {
  return (
    <svg viewBox="0 0 16 16" className={s.bugIcon} aria-hidden>
      <ellipse cx="8" cy="9" rx="4" ry="5" fill="currentColor" />
      <circle cx="8" cy="4" r="2.2" fill="currentColor" />
      <path d="M3 6l2 1.5M13 6l-2 1.5M2.5 10h2.5M13.5 10H11M3.5 14l2-2M12.5 14l-2-2M6.5 2.5L5.5 1M9.5 2.5l1-1.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M8 5v9" stroke="#16181d" strokeWidth="0.8" />
    </svg>
  );
}
