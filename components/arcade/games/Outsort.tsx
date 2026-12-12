'use client';

/* Outsort: race a sorting algorithm. You and a bot get the same scrambled bars; you sort yours by
   swapping any two bars (click one, then another, or drag one onto another), while the bot runs
   its algorithm one comparison or swap at a time. Six rounds up the ladder, from bubble sort to
   heapsort, each bot quicker than the last. Lose three races and it's over. You can swap any
   two bars, which no comparison sort gets to do, so a sharp eye beats O(n²). */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, getLevels, saveBest, saveLevels, setBarColours, type LevelProgress } from '@/lib/arcade';
import { LevelSelect } from '../LevelSelect';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import { trace, scramble, type AlgoId, type Op } from './outsortCore';
import s from './Outsort.module.css';

const ID = 'outsort';
const LIVES = 3;
type Round = { algo: AlgoId; name: string; big: string; n: number; rate: number; note: string };
const ROUNDS: Round[] = [
  { algo: 'bubble', name: 'Bubble sort', big: 'O(n²)', n: 8, rate: 3.5, note: 'Compares neighbours and swaps them, pass after pass.' },
  { algo: 'insertion', name: 'Insertion sort', big: 'O(n²)', n: 9, rate: 4, note: 'Slides each bar left until it fits.' },
  { algo: 'selection', name: 'Selection sort', big: 'O(n²)', n: 10, rate: 4.5, note: 'Scans for the smallest, every single time.' },
  { algo: 'merge', name: 'Merge sort', big: 'O(n log n)', n: 11, rate: 4.5, note: 'Splits in half, sorts the halves, zips them back.' },
  { algo: 'quick', name: 'Quicksort', big: 'O(n log n)', n: 12, rate: 4.5, note: 'Picks a pivot and throws everything to its side.' },
  { algo: 'heap', name: 'Heapsort', big: 'O(n log n)', n: 13, rate: 8.5, note: 'Builds a heap, then pulls the biggest off the top. Fast clock.' },
];

type Phase = 'intro' | 'count' | 'race' | 'result' | 'over';
type Resume = { round: number; score: number; lives: number };

/** save after every race: a win unlocks the next bot; the run so far can be picked back up */
function persist(phase: Phase, round: number, result: { won: boolean; points: number } | null, score: number, lives: number) {
  if (phase === 'over') {
    saveLevels<Resume>(ID, ROUNDS.length, [], null);
    return;
  }
  if (phase !== 'result' || !result) return;
  const scores = ROUNDS.map((_, k) => (k === round && result.won ? result.points : null));
  const at = result.won ? round + 1 : round;
  const alive = lives > 0 && at < ROUNDS.length;
  saveLevels<Resume>(ID, ROUNDS.length, scores, alive ? { round: at, score, lives } : null);
}
type Result = { won: boolean; you: number; bot: number; points: number };

const sorted = (a: number[]) => a.every((v, i) => v === i + 1);

const RANKS: [number, string][] = [
  [0, 'Bogosort'],
  [1500, 'Bubble brain'],
  [3500, 'Insertion instinct'],
  [5500, 'Quick hands'],
  [7500, 'O(1) human'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([m]) => n >= m)![1];

export function Outsort() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [round, setRound] = useState(0);
  const [mine, setMine] = useState<number[]>([]);
  const [bot, setBot] = useState<number[]>([]);
  const [hot, setHot] = useState<{ op: Op | null }>({ op: null });
  const [sel, setSel] = useState<number | null>(null);
  const [cursor, setCursor] = useState(0);
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null);
  const [count, setCount] = useState(3);
  const [clock, setClock] = useState({ you: 0, bot: 0 });
  const [stats, setStats] = useState({ swaps: 0, botOps: 0, botCmp: 0, botSwap: 0 });
  const [done, setDone] = useState<{ you: number | null; bot: number | null }>({ you: null, bot: null });
  const [lives, setLives] = useState(LIVES);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const [prog, setProg] = useState<LevelProgress<Resume> | null>(null);
  const board = useRef<HTMLElement>(null);
  const race = useRef({ t0: 0, ops: [] as Op[], k: 0, botArr: [] as number[], youDone: null as number | null, botDone: null as number | null });

  useEffect(() => {
     
    setBest(getBest(ID));
    setProg(getLevels<Resume>(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#160b0e', ink: '#fbe9ec', soft: 'rgba(251,233,236,0.08)', accent: '#ff4d6d', accentInk: '#22050b' });
  }, []);

  const R = ROUNDS[round];

  const setup = (k: number) => {
    const bars = scramble(ROUNDS[k].n);
    setRound(k);
    setMine(bars);
    setBot(bars);
    setSel(null);
    setCursor(0);
    setDrag(null);
    setHot({ op: null });
    setClock({ you: 0, bot: 0 });
    setStats({ swaps: 0, botOps: 0, botCmp: 0, botSwap: 0 });
    setDone({ you: null, bot: null });
    setResult(null);
    race.current = { t0: 0, ops: trace(ROUNDS[k].algo, bars), k: 0, botArr: bars.slice(), youDone: null, botDone: null };
    setCount(3);
    setPhase('count');
  };
  const start = (k = 0, keep?: Resume) => {
    setLives(keep?.lives ?? LIVES);
    setScore(keep?.score ?? 0);
    setRecord(false);
    setup(k);
  };

  /* 3, 2, 1 */
  useEffect(() => {
    if (phase !== 'count') return;
    sfx('click', count ? 1 : 1.5);
    const id = setTimeout(() => {
      if (count > 1) setCount(count - 1);
      else {
        race.current.t0 = performance.now();
        setPhase('race');
        sfx('wave');
      }
    }, 650);
    return () => clearTimeout(id);
  }, [phase, count]);

  const settle = (you: number | null, botT: number | null) => {
    const won = you !== null && (botT === null || you <= botT);
    const r = race.current;
    // if you won, the bot keeps going off-screen in our heads: estimate its finish from its pace
    const botTime = botT ?? r.ops.length / R.rate;
    const youTime = you ?? (performance.now() - r.t0) / 1000;
    const points = won ? 400 + round * 150 + Math.round(Math.max(0, botTime - youTime) * 60) : 0;
    setResult({ won, you: youTime, bot: botTime, points });
    if (won) {
      setScore((n) => n + points);
      sfx('win');
    } else {
      setLives((n) => n - 1);
      sfx('bad');
    }
    setPhase('result');
  };

  /* the bot, replaying its trace at its clock rate */
  useEffect(() => {
    if (phase !== 'race') return;
    let raf = 0;
    const tick = (now: number) => {
      const r = race.current;
      const t = (now - r.t0) / 1000;
      const due = Math.min(r.ops.length, Math.floor(t * R.rate));
      let changed = false;
      let last: Op | null = null;
      while (r.k < due) {
        const op = r.ops[r.k++];
        last = op;
        if (op.t === 'swap') [r.botArr[op.i], r.botArr[op.j]] = [r.botArr[op.j], r.botArr[op.i]];
        else if (op.t === 'set') r.botArr[op.i] = op.v;
        changed = true;
      }
      if (changed && last) {
        setBot(r.botArr.slice());
        setHot({ op: last });
        const done = r.ops.slice(0, r.k);
        setStats((st) => ({ ...st, botOps: r.k, botCmp: done.filter((o) => o.t === 'cmp').length, botSwap: done.length - done.filter((o) => o.t === 'cmp').length }));
        const v = last.t === 'set' ? last.v : r.botArr[last.i];
        sfx('click', 0.6 + (v / R.n) * 0.9);
      }
      setClock({ you: r.youDone ?? t, bot: r.botDone ?? t });
      if (r.k >= r.ops.length && r.botDone === null) {
        r.botDone = t;
        setDone((d) => ({ ...d, bot: t }));
        setHot({ op: null });
        settle(r.youDone, t);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  /* your swaps */
  const swap = (i: number, j: number) => {
    if (phase !== 'race' || i === j) return;
    const next = mine.slice();
    [next[i], next[j]] = [next[j], next[i]];
    setMine(next);
    setSel(null);
    setStats((st) => ({ ...st, swaps: st.swaps + 1 }));
    const fixed = (next[i] === i + 1 ? 1 : 0) + (next[j] === j + 1 ? 1 : 0);
    sfx(fixed ? 'coin' : 'hit', 0.7 + (next[i] / R.n) * 0.6);
    if (sorted(next)) {
      const t = (performance.now() - race.current.t0) / 1000;
      race.current.youDone = t;
      setDone((d) => ({ ...d, you: t }));
      settle(t, null);
    }
  };
  const tap = (i: number) => {
    if (phase !== 'race') return;
    setCursor(i);
    if (sel === null) {
      setSel(i);
      sfx('click', 1.2);
    } else if (sel === i) setSel(null);
    else swap(sel, i);
  };

  const next = () => {
    if (lives <= 0 || round + 1 >= ROUNDS.length) {
      const r = saveBest(ID, score);
      setBest(r.best);
      setRecord(r.record);
      setPhase('over');
    } else if (result?.won) setup(round + 1);
    else setup(round);
  };

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);
  useEffect(() => {
    persist(phase, round, result, score, lives);
  }, [phase, round, result, score, lives]);

  /* keys: ←/→ move, Space/Enter pick and swap */
  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter') && phase !== 'race') return;
      if (phase === 'race') {
        if (e.key === 'ArrowLeft' || e.key === 'a') {
          e.preventDefault();
          setCursor((c) => Math.max(0, c - 1));
        } else if (e.key === 'ArrowRight' || e.key === 'd') {
          e.preventDefault();
          setCursor((c) => Math.min(R.n - 1, c + 1));
        } else if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          tap(cursor);
        } else if (e.key === 'Escape') setSel(null);
      } else if (phase === 'result' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        next();
      } else if ((phase === 'intro' || phase === 'over') && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        start();
      }
    };
    window.addEventListener('keydown', dn);
    return () => window.removeEventListener('keydown', dn);
  });

  const op = hot.op;
  const botHot = (i: number) => (op ? (op.t === 'set' ? (op.i === i ? 'set' : undefined) : op.i === i || op.j === i ? op.t : undefined) : undefined);
  const youLeft = mine.filter((v, i) => v !== i + 1).length;

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Outsort</h1>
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

      <main ref={board} className={s.body}>
        {phase === 'intro' && (
          <section className={s.card}>
            <p className={s.kicker}>Human vs. algorithm</p>
            <h2>Sort the bars before the bot does.</h2>
            <ol className={s.steps}>
              <li>Same scrambled bars, side by side. Shortest on the left, tallest on the right.</li>
              <li>Click anywhere in a bar’s column, then another, to swap them. Or drag one onto another.</li>
              <li>Six bots, bubble sort to heapsort. Lose three races and you&rsquo;re out.</li>
            </ol>
            {prog?.resume ? (
              <>
                <button type="button" className={s.go} onClick={() => start(prog.resume!.round, prog.resume!)}>
                  Continue · race {ROUNDS[prog.resume.round].name.toLowerCase()}
                </button>
                <button type="button" className={s.again} onClick={() => start()}>
                  Start over from bubble sort
                </button>
              </>
            ) : (
              <button type="button" className={s.go} onClick={() => start()}>
                Race bubble sort
              </button>
            )}
            <LevelSelect
              title="Bots"
              levels={ROUNDS.map((r) => ({ name: r.name, sub: r.big }))}
              reached={prog?.reached ?? 0}
              marks={(prog?.best ?? []).map((b) => (b === null ? null : `beat it · ${b} pts`))}
              onPick={(k) => start(k)}
            />
            {best > 0 && <p className={s.small}>Your best: {best.toLocaleString()}</p>}
          </section>
        )}

        {(phase === 'count' || phase === 'race' || phase === 'result') && (
          <section className={s.game}>
            <div className={s.vs}>
              <div>
                <span className={s.dim}>
                  Round {round + 1}/{ROUNDS.length}
                </span>
                <b>{R.name}</b>
                <span className={s.big0}>{R.big}</span>
              </div>
              <p>
                {R.note} <span className={s.dim}>{R.rate} ops/s</span>
              </p>
              <span className={s.lives} aria-label={`${lives} lives`}>
                {'♥'.repeat(Math.max(0, lives))}
                <i>{'♥'.repeat(LIVES - Math.max(0, lives))}</i>
              </span>
            </div>

            <div className={s.lanes}>
              <div className={s.lane} data-who="you">
                <div className={s.laneHead}>
                  <b>You</b>
                  <span>
                    {stats.swaps} swaps · {youLeft} out of place
                  </span>
                  <strong data-done={done.you !== null ? '' : undefined}>{clock.you.toFixed(1)}s</strong>
                </div>
                <div
                  className={s.bars}
                  style={{ ['--n' as string]: R.n }}
                  data-picking={sel !== null || (drag && drag.over !== drag.from) ? '' : undefined}
                  onPointerUp={() => setDrag(null)}
                  onPointerLeave={() => setDrag(null)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setSel(null);
                  }}
                >
                  {mine.map((v, i) => (
                    <button
                      key={v}
                      type="button"
                      className={s.bar}
                      style={{ ['--h' as string]: v / R.n, order: i }}
                      data-home={v === i + 1 ? '' : undefined}
                      data-sel={sel === i ? '' : undefined}
                      data-cursor={cursor === i && phase === 'race' ? '' : undefined}
                      data-over={drag && drag.over === i && drag.from !== i ? '' : undefined}
                      aria-label={`Bar ${v}, position ${i + 1}`}
                      onPointerDown={(e) => {
                        if (phase !== 'race') return;
                        e.preventDefault();
                        (e.currentTarget as Element).releasePointerCapture?.(e.pointerId);
                        setDrag({ from: i, over: i });
                      }}
                      onPointerEnter={() => drag && setDrag({ ...drag, over: i })}
                      onPointerUp={() => {
                        if (drag && drag.from !== i) {
                          swap(drag.from, i);
                          setDrag(null);
                        } else {
                          setDrag(null);
                          tap(i);
                        }
                      }}
                    >
                      <span>{v}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className={s.lane} data-who="bot">
                <div className={s.laneHead}>
                  <b>{R.name}</b>
                  <span>
                    {stats.botCmp} compares · {stats.botSwap} {R.algo === 'merge' ? 'writes' : 'swaps'}
                  </span>
                  <strong data-done={done.bot !== null ? '' : undefined}>{clock.bot.toFixed(1)}s</strong>
                </div>
                <div className={s.bars} style={{ ['--n' as string]: R.n }} aria-hidden>
                  {bot.map((v, i) => (
                    <div key={i} className={s.bar} style={{ ['--h' as string]: v / R.n }} data-home={v === i + 1 && (done.bot !== null || phase === 'result') ? '' : undefined} data-hot={botHot(i)}>
                      <span>{v}</span>
                    </div>
                  ))}
                </div>
                <i className={s.progress}>
                  <b style={{ width: `${(stats.botOps / Math.max(1, race.current.ops.length)) * 100}%` }} />
                </i>
              </div>

              {phase === 'count' && <div className={s.count}>{count}</div>}
            </div>

            {phase === 'result' && result && (
              <div className={s.result} data-won={result.won ? '' : undefined}>
                <b>{result.won ? `You beat ${R.name.toLowerCase()}` : `${R.name} wins`}</b>
                <span>
                  You {result.you.toFixed(1)}s · bot {result.won && done.bot === null ? `~${result.bot.toFixed(1)}s` : `${result.bot.toFixed(1)}s`}
                  {result.won ? ` · +${result.points.toLocaleString()}` : ` · ${Math.max(0, lives)} ${lives === 1 ? 'life' : 'lives'} left`}
                </span>
                <button type="button" className={s.go} onClick={next}>
                  {lives <= 0 ? 'See your score' : result.won ? (round + 1 < ROUNDS.length ? `Next: ${ROUNDS[round + 1].name}` : 'Final score') : 'Rematch'} <kbd>↵</kbd>
                </button>
              </div>
            )}
            {phase === 'race' && <p className={s.small}>Click anywhere in a bar’s column, then another, to swap them (or drag). Right-click to drop the pick. Keys: ← → to move, Space to pick.</p>}
          </section>
        )}

        {phase === 'over' && (
          <section className={s.card}>
            <p className={s.kicker}>{lives > 0 ? 'You outsorted all six' : 'Sorted out'}</p>
            <h2>{rankFor(score)}</h2>
            <p className={s.bigScore}>
              {score.toLocaleString()}
              {record && <em>New best</em>}
            </p>
            <p className={s.sum}>Reached round {round + 1} of {ROUNDS.length}: {ROUNDS[round].name}.</p>
            <button type="button" className={s.go} onClick={() => start()}>
              Race again
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
