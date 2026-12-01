'use client';

/* Type Test: thirty seconds of typing on a sheet of paper, using the one-line summaries of my
   projects as the text. The remix: you race a ghost. Its caret moves at your best speed so far
   (or 40 WPM the first time), so every run is a race against yourself. Mistakes stay in red ink;
   backspace to fix them. At the end: words per minute, accuracy, a speed graph, and which projects
   you just typed about. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { projects } from '@/data/profile';
import { bringIntoView, getBest, saveBest, setBarColours, shuffle } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './TypeTest.module.css';

const ID = 'type-test';
const SECONDS = 30;
const FIRST_GHOST = 40;

/** a run's text: project summaries, in a random order, plain enough to type */
function makeText() {
  const picks = shuffle(projects.filter((p) => p.summary)).slice(0, 8);
  const clean = (t: string) => t.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/~/g, 'about ').replace(/\s+/g, ' ').trim();
  const parts = picks.map((p) => clean(p.summary));
  // where each project's line starts, so the results can name only the ones you reached
  const starts = parts.map((_, k) => parts.slice(0, k).join(' ').length + (k ? 1 : 0));
  return { text: parts.join(' '), sources: picks.map((p, k) => ({ title: p.title, at: starts[k] })) };
}

type Phase = 'intro' | 'play' | 'over';
type Result = { wpm: number; raw: number; acc: number; errors: number; samples: number[]; beatGhost: boolean; ghost: number; sources: string[] };

const RANKS: [number, string][] = [
  [0, 'Hunt and peck'],
  [35, 'Two fingers, fast'],
  [55, 'Touch typist'],
  [75, 'Keyboard warrior'],
  [100, 'Court stenographer'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

export function TypeTest() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [text, setText] = useState('');
  const [sources, setSources] = useState<{ title: string; at: number }[]>([]);
  const [typed, setTyped] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [started, setStarted] = useState(false);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [muted, setMute] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  const lines = useRef<HTMLDivElement>(null);
  const caret = useRef<HTMLSpanElement>(null);
  const board = useRef<HTMLElement>(null);
  const t0 = useRef(0);
  const samples = useRef<number[]>([]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#f4efe4', ink: '#1c1a17', soft: 'rgba(28,26,23,0.06)', accent: '#c0392b', accentInk: '#ffffff' });
  }, []);

  const ghostWpm = best > 0 ? best : FIRST_GHOST;
  const correct = [...typed].filter((ch, k) => ch === text[k]).length;
  const errors = typed.length - correct;
  const minutes = Math.max(elapsed, 3) / 60; // no wild numbers in the first seconds
  const wpm = Math.round(correct / 5 / minutes);
  const ghostAt = Math.min(text.length, Math.floor((elapsed / 60) * ghostWpm * 5));

  const start = () => {
    const t = makeText();
    setText(t.text);
    setSources(t.sources);
    setTyped('');
    setElapsed(0);
    setStarted(false);
    setRecord(false);
    setResult(null);
    samples.current = [];
    setPhase('play');
    sfx('click');
    setTimeout(() => input.current?.focus(), 30);
  };

  const finish = useCallback(() => {
    const secs = Math.max(1, Math.min(SECONDS, (performance.now() - t0.current) / 1000));
    const good = [...typed].filter((ch, k) => ch === text[k]).length;
    const w = Math.round(good / 5 / (secs / 60));
    const raw = Math.round(typed.length / 5 / (secs / 60));
    const acc = typed.length ? Math.round((good / typed.length) * 100) : 0;
    const r = saveBest(ID, w);
    setBest(r.best);
    setRecord(r.record);
    setResult({ wpm: w, raw, acc, errors: typed.length - good, samples: samples.current, beatGhost: w > ghostWpm, ghost: ghostWpm, sources: sources.filter((x) => x.at < typed.length).map((x) => x.title) });
    setPhase('over');
    sfx(r.record ? 'win' : 'coin');
  }, [typed, text, ghostWpm, sources]);

  /* the clock runs from your first keystroke */
  useEffect(() => {
    if (phase !== 'play' || !started) return;
    const id = window.setInterval(() => {
      const e = (performance.now() - t0.current) / 1000;
      setElapsed(e);
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, started]);

  /* a speed sample every second, for the graph */
  useEffect(() => {
    if (phase !== 'play' || !started) return;
    const sec = Math.floor(elapsed);
    if (sec > samples.current.length && sec <= SECONDS) samples.current.push(wpm);
    if (elapsed >= SECONDS) finish();
  }, [elapsed, phase, started, wpm, finish]);

  /* keep the current line in view */
  useEffect(() => {
    const c = caret.current;
    const l = lines.current;
    if (!c || !l) return;
    const lineH = parseFloat(getComputedStyle(l).lineHeight) || 40;
    const row = Math.floor(c.offsetTop / lineH);
    l.style.transform = `translateY(${-Math.max(0, row - 1) * lineH}px)`;
  }, [typed, text]);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  /* Space or Enter starts from the intro and the results */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === 'play') return;
      if ((e.key === ' ' || e.key === 'Enter') && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        start();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onType = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (phase !== 'play') return;
    const v = e.target.value.slice(0, text.length);
    if (!started && v.length) {
      setStarted(true);
      t0.current = performance.now();
    }
    if (v.length > typed.length) {
      const k = v.length - 1;
      sfx(v[k] === text[k] ? 'click' : 'hit', v[k] === text[k] ? 1 + Math.random() * 0.2 : 0.5);
    }
    setTyped(v);
    if (v.length >= text.length) setTimeout(finish, 0);
  };

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Type Test</h1>
        <dl className={s.readout}>
          <div>
            <dt>Best</dt>
            <dd>{best ? `${best} wpm` : '–'}</dd>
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

      <main ref={board} className={s.desk}>
        {phase === 'intro' && (
          <section className={s.card}>
            <h2>Thirty seconds. Race your own ghost.</h2>
            <ol className={s.steps}>
              <li>Type the lines, which are about things I’ve built</li>
              <li>The grey caret is your ghost: your best speed so far</li>
              <li>Mistakes stay red until you backspace</li>
            </ol>
            <button type="button" className={s.go} onClick={start}>
              Feed the paper
            </button>
            <p className={s.small}>{best ? `Your ghost types at ${best} wpm` : `First run: the ghost types at ${FIRST_GHOST} wpm`}</p>
          </section>
        )}

        {phase === 'play' && (
          <section className={s.play}>
            <div className={s.stats}>
              <div>
                <small>Time</small>
                <b>{Math.max(0, Math.ceil(SECONDS - elapsed))}</b>
              </div>
              <div>
                <small>WPM</small>
                <b>{started ? wpm : '–'}</b>
              </div>
              <div>
                <small>Mistakes</small>
                <b data-bad={errors > 0 ? '' : undefined}>{errors}</b>
              </div>
              <div>
                <small>Ghost</small>
                <b data-ahead={started && typed.length >= ghostAt ? '' : undefined}>{!started ? `${ghostWpm} wpm` : typed.length >= ghostAt ? 'Behind you' : 'Ahead'}</b>
              </div>
            </div>
            <div className={s.paper} onClick={() => input.current?.focus()}>
              <div className={s.window}>
                <div ref={lines} className={s.lines}>
                  {[...text].map((ch, k) => {
                    const state = k < typed.length ? (typed[k] === ch ? 'ok' : 'bad') : undefined;
                    return (
                      <span key={k} ref={k === typed.length ? caret : undefined} data-s={state} data-caret={k === typed.length ? '' : undefined} data-ghost={started && k === ghostAt ? '' : undefined}>
                        {state === 'bad' && ch === ' ' ? '·' : ch}
                      </span>
                    );
                  })}
                </div>
              </div>
              {!started && <p className={s.hint}>Start typing. The clock starts with your first key.</p>}
              <input
                ref={input}
                className={s.input}
                value={typed}
                onChange={onType}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                aria-label="Type the text here"
              />
            </div>
            <button type="button" className={s.restart} onClick={start}>
              New text
            </button>
          </section>
        )}

        {phase === 'over' && result && (
          <section className={s.card}>
            <p className={s.kicker}>{result.beatGhost ? 'You beat your ghost' : `Your ghost (${result.ghost} wpm) won this one`}</p>
            <h2>{rankFor(result.wpm)}</h2>
            <p className={s.big}>
              {result.wpm}
              <span>wpm</span>
              {record && <em>New best</em>}
            </p>
            <Graph samples={result.samples} ghost={result.ghost} />
            <dl className={s.results}>
              <div>
                <dt>Accuracy</dt>
                <dd>{result.acc}%</dd>
              </div>
              <div>
                <dt>Raw speed</dt>
                <dd>{result.raw} wpm</dd>
              </div>
              <div>
                <dt>Mistakes</dt>
                <dd>{result.errors}</dd>
              </div>
            </dl>
            {result.sources.length > 0 && <p className={s.sources}>You typed about: {result.sources.join(', ')}.</p>}
            <button type="button" className={s.go} onClick={start}>
              Again
            </button>
          </section>
        )}
      </main>
    </div>
  );
}

/** speed over the run, against the ghost's line */
function Graph({ samples, ghost }: { samples: number[]; ghost: number }) {
  if (samples.length < 2) return null;
  const W = 600;
  const H = 120;
  const max = Math.max(ghost, ...samples) * 1.15;
  const x = (k: number) => (k / (samples.length - 1)) * W;
  const y = (v: number) => H - (v / max) * H;
  const pts = samples.map((v, k) => `${x(k)},${y(v)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H + 4}`} className={s.graph} role="img" aria-label="Your speed over the run">
      <line x1="0" x2={W} y1={y(ghost)} y2={y(ghost)} className={s.ghostLine} />
      <text x={W - 4} y={y(ghost) - 6} textAnchor="end" className={s.ghostLabel}>
        ghost {ghost}
      </text>
      <polyline points={pts} className={s.speedLine} />
    </svg>
  );
}
