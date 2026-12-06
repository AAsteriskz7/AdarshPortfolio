'use client';

/* Type Test: a typing test on a sheet of paper, using the one-line summaries of my projects (or a
   shuffle of the words in them). Type word by word: Space moves on, so a slip stays inside its word;
   extra letters show in red, and Backspace can step back into a word you got wrong. Pick a mode: a
   15, 30 or 60 second sprint, or 25 or 50 words. Tab restarts at any moment. A grey ghost caret
   races you at your best speed so far. At the end: speed, accuracy, raw speed, consistency, a
   breakdown of every letter, and a graph of the run. */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { projects } from '@/data/profile';
import { bringIntoView, getBest, saveBest, setBarColours, shuffle } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './TypeTest.module.css';

const ID = 'type-test';
const FIRST_GHOST = 40;

type Mode = { kind: 'time'; n: 15 | 30 | 60 } | { kind: 'words'; n: 25 | 50 };
const MODES: Mode[] = [
  { kind: 'time', n: 15 },
  { kind: 'time', n: 30 },
  { kind: 'time', n: 60 },
  { kind: 'words', n: 25 },
  { kind: 'words', n: 50 },
];
type Source = 'sentences' | 'words' | 'code';
type Extras = { punct: boolean; nums: boolean };
/** short, generic lines of code to type: brackets, operators and all */
const CODE = [
  'const total = items.reduce((sum, x) => sum + x.price, 0);',
  'if (user && user.isActive) { return render(user.name); }',
  'for (let i = 0; i < rows.length; i++) { grid[i] = rows[i].split(","); }',
  'def mean(xs): return sum(xs) / len(xs) if xs else 0.0',
  'await fetch(`/api/items?page=${page}`).then((r) => r.json());',
  'SELECT name, COUNT(*) FROM orders GROUP BY name ORDER BY 2 DESC;',
  'export function clamp(v: number, lo = 0, hi = 1) { return Math.min(hi, Math.max(lo, v)); }',
  'git commit -m "fix: handle empty input" && git push origin main',
  'const [state, setState] = useState<string | null>(null);',
  'with open("data.csv") as f: rows = [line.strip() for line in f]',
  'docker run -p 8080:80 --name web -d nginx:latest',
  'try { await save(doc); } catch (err) { console.error(err.message); }',
];
const HISTORY_KEY = 'type-test-history';
type Run = { wpm: number; acc: number; mode: string; at: number };
function readHistory(): Run[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as Run[];
  } catch {
    return [];
  }
}
function pushHistory(run: Run) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify([...readHistory(), run].slice(-20)));
  } catch {}
}

const clean = (t: string) =>
  t
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/~/g, 'about ')
    .replace(/\s+/g, ' ')
    .trim();
const SUMMARIES = projects.filter((p) => p.summary).map((p) => ({ title: p.title, text: clean(p.summary) }));
const WORD_BANK = [...new Set(SUMMARIES.flatMap((x) => x.text.toLowerCase().replace(/[^a-z0-9' -]/g, ' ').split(/\s+/)).filter((w) => w.length > 1 && w.length < 12))];

/** the words for a run, and which projects they came from */
function makeWords(source: Source, need: number, extras: Extras = { punct: false, nums: false }) {
  if (source === 'code') {
    const out: string[] = [];
    for (const line of shuffle(CODE)) {
      out.push(...line.split(' '));
      if (out.length >= need) break;
    }
    while (out.length < need) for (const line of shuffle(CODE)) out.push(...line.split(' '));
    return { words: out.slice(0, need), from: [] as { title: string; at: number }[] };
  }
  if (source === 'words') {
    const out: string[] = [];
    while (out.length < need) out.push(...shuffle(WORD_BANK));
    let words = out.slice(0, need);
    if (extras.nums) words = words.map((w) => (Math.random() < 0.15 ? String(Math.floor(Math.random() * (Math.random() < 0.5 ? 100 : 10000))) : w));
    if (extras.punct) {
      let cap = true;
      words = words.map((w) => {
        let x = cap ? w[0].toUpperCase() + w.slice(1) : w;
        cap = false;
        const r = Math.random();
        if (r < 0.08) {
          x += '.';
          cap = true;
        } else if (r < 0.16) x += ',';
        else if (r < 0.19) x += '?';
        else if (r < 0.22) x = `"${x}"`;
        else if (r < 0.24) x += ';';
        return x;
      });
    }
    return { words, from: [] as { title: string; at: number }[] };
  }
  const words: string[] = [];
  const from: { title: string; at: number }[] = [];
  for (const p of shuffle(SUMMARIES)) {
    from.push({ title: p.title, at: words.length });
    words.push(...p.text.split(' '));
    if (words.length >= need) break;
  }
  return { words: words.slice(0, Math.max(need, 1)), from };
}

type Counts = { correct: number; incorrect: number; extra: number; missed: number };
type Sample = { wpm: number; raw: number; errs: number };
type Result = { wpm: number; raw: number; acc: number; consistency: number; counts: Counts; samples: Sample[]; secs: number; mode: Mode; source: Source; ghost: number; beat: boolean; about: string[]; misses: Record<string, number>; slow: string[]; history: Run[] };

const RANKS: [number, string][] = [
  [0, 'Hunt and peck'],
  [35, 'Two fingers, fast'],
  [55, 'Touch typist'],
  [75, 'Keyboard warrior'],
  [100, 'Court stenographer'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];
const modeName = (m: Mode) => (m.kind === 'time' ? `${m.n}s` : `${m.n} words`);

/** letters you got right, plus the spaces after fully correct finished words (the usual way to count WPM) */
function score(words: string[], typed: string[]) {
  let good = 0;
  let all = 0;
  typed.forEach((t, k) => {
    const w = words[k] ?? '';
    const done = k < typed.length - 1;
    for (let i = 0; i < t.length; i++) if (t[i] === w[i]) good++;
    all += t.length + (done ? 1 : 0);
    if (done && t === w) good++;
  });
  return { good, all };
}

export function TypeTest() {
  const [phase, setPhase] = useState<'ready' | 'typing' | 'over'>('ready');
  const [mode, setMode] = useState<Mode>({ kind: 'time', n: 30 });
  const [source, setSource] = useState<Source>('sentences');
  const [extras, setExtras] = useState<Extras>({ punct: false, nums: false });
  const [words, setWords] = useState<string[]>([]);
  const [from, setFrom] = useState<{ title: string; at: number }[]>([]);
  const [typed, setTyped] = useState<string[]>(['']);
  const typedRef = useRef<string[]>(['']);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const [caretPos, setCaretPos] = useState({ x: 0, y: 0, h: 0 });
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);
  const [offset, setOffset] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLElement>(null);
  const t0 = useRef(0);
  const keys = useRef({ total: 0, wrong: 0 });
  const samples = useRef<Sample[]>([]);
  const errsThisSec = useRef(0);
  /** which keys you got wrong, and how long each word took */
  const misses = useRef<Record<string, number>>({});
  const wordStart = useRef(0);
  const wordTimes = useRef<{ word: string; cps: number }[]>([]);

  const ghostWpm = best > 0 ? best : FIRST_GHOST;

  /** a fresh text for a mode */
  const reset = useCallback((m: Mode, src: Source, ex: Extras = { punct: false, nums: false }) => {
    const need = m.kind === 'words' ? m.n : Math.ceil((m.n / 60) * 140) + 10;
    const r = makeWords(src, need, ex);
    misses.current = {};
    wordTimes.current = [];
    setWords(r.words);
    setFrom(r.from);
    typedRef.current = [''];
    setTyped(['']);
    setElapsed(0);
    setResult(null);
    setRecord(false);
    setOffset(0);
    keys.current = { total: 0, wrong: 0 };
    samples.current = [];
    errsThisSec.current = 0;
    setPhase('ready');
    setTimeout(() => input.current?.focus(), 20);
  }, []);
  const restart = () => reset(mode, source, extras);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setBest(getBest(ID));
    setMute(isMuted());
    reset({ kind: 'time', n: 30 }, 'sentences');
    /* eslint-enable react-hooks/set-state-in-effect */
    return setBarColours({ bg: '#f4efe4', ink: '#1c1a17', soft: 'rgba(28,26,23,0.06)', accent: '#c0392b', accentInk: '#ffffff' });
  }, [reset]);

  const finish = useCallback(() => {
    const typed = typedRef.current;
    const secs = Math.max(1, (performance.now() - t0.current) / 1000);
    const { good, all } = score(words, typed);
    const wpm = Math.round(good / 5 / (secs / 60));
    const raw = Math.round(all / 5 / (secs / 60));
    const acc = keys.current.total ? Math.round(((keys.current.total - keys.current.wrong) / keys.current.total) * 100) : 0;
    const rs = samples.current.map((x) => x.raw);
    const mean = rs.reduce((a, b) => a + b, 0) / Math.max(1, rs.length);
    const sd = Math.sqrt(rs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, rs.length));
    const consistency = mean ? Math.max(0, Math.round(100 - (sd / mean) * 100)) : 0;
    // every letter sorted into right, wrong, extra and missed
    const counts: Counts = { correct: 0, incorrect: 0, extra: 0, missed: 0 };
    typed.forEach((t, k) => {
      const w = words[k] ?? '';
      const done = k < typed.length - 1;
      const len = done ? Math.max(t.length, w.length) : t.length;
      for (let i = 0; i < len; i++) {
        if (i >= w.length) counts.extra++;
        else if (i >= t.length) counts.missed++;
        else if (t[i] === w[i]) counts.correct++;
        else counts.incorrect++;
      }
    });
    const r = saveBest(ID, wpm);
    setBest(r.best);
    setRecord(r.record);
    const slow = [...wordTimes.current].filter((w) => w.word.length > 2).sort((a, b) => a.cps - b.cps).slice(0, 3).map((w) => w.word);
    pushHistory({ wpm, acc, mode: modeName(mode), at: Date.now() });
    setResult({ wpm, raw, acc, consistency, counts, samples: samples.current, secs, mode, source, ghost: ghostWpm, beat: wpm > ghostWpm, about: from.filter((f) => f.at < typed.length).map((f) => f.title), misses: { ...misses.current }, slow, history: readHistory().slice(-10) });
    setPhase('over');
    if (r.record) sfx('win');
  }, [words, mode, source, ghostWpm, from]);
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  /* the clock, from the first key */
  useEffect(() => {
    if (phase !== 'typing') return;
    const id = window.setInterval(() => setElapsed((performance.now() - t0.current) / 1000), 100);
    return () => window.clearInterval(id);
  }, [phase]);

  /* once a second: a sample for the graph; and the time limit */
  useEffect(() => {
    if (phase !== 'typing') return;
    const sec = Math.floor(elapsed);
    if (sec > samples.current.length) {
      const { good, all } = score(words, typed);
      const m = Math.max(elapsed, 1) / 60;
      samples.current.push({ wpm: Math.round(good / 5 / m), raw: Math.round(all / 5 / m), errs: errsThisSec.current });
      errsThisSec.current = 0;
    }
    if (mode.kind === 'time' && elapsed >= mode.n) finish();
  }, [elapsed, phase, mode, words, typed, finish]);

  /** one letter */
  /** the typed words, updated on every key (state alone lags a render behind fast typing) */
  const commit = (next: string[]) => {
    typedRef.current = next;
    setTyped(next);
  };
  const type1 = (ch: string) => {
    if (phase === 'over' || !words.length) return;
    if (phase === 'ready') {
      setPhase('typing');
      t0.current = performance.now();
      wordStart.current = t0.current;
    }
    const k = typedRef.current.length - 1;
    const cur = typedRef.current[k];
    const w = words[k] ?? '';
    if (!cur.length && k > 0) wordStart.current = performance.now();
    keys.current.total++;
    if (ch !== w[cur.length]) {
      keys.current.wrong++;
      errsThisSec.current++;
      const want = (w[cur.length] ?? '').toLowerCase();
      if (want) misses.current[want] = (misses.current[want] ?? 0) + 1;
    }
    if (cur.length >= w.length + 10) return;
    commit([...typedRef.current.slice(0, -1), cur + ch]);
    // the last word ends the run the moment it's right
    if (k === words.length - 1 && cur + ch === w) setTimeout(() => finishRef.current(), 0);
  };
  /** space: on to the next word */
  const space = () => {
    if (phase === 'over') return;
    const cur = typedRef.current[typedRef.current.length - 1];
    if (!cur) return; // no empty words
    keys.current.total++;
    if (cur !== words[typedRef.current.length - 1]) {
      keys.current.wrong++;
      errsThisSec.current++;
    }
    const took = (performance.now() - wordStart.current) / 1000;
    if (took > 0.05) wordTimes.current.push({ word: words[typedRef.current.length - 1], cps: cur.length / took });
    if (typedRef.current.length >= words.length) {
      finish();
      return;
    }
    commit([...typedRef.current, '']);
  };
  const back = (whole: boolean) => {
    const cur = typedRef.current[typedRef.current.length - 1];
    if (cur.length) commit([...typedRef.current.slice(0, -1), whole ? '' : cur.slice(0, -1)]);
    else if (typedRef.current.length > 1 && typedRef.current[typedRef.current.length - 2] !== words[typedRef.current.length - 2]) commit(typedRef.current.slice(0, -1)); // step back into a wrong word
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      restart();
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      space();
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      back(e.ctrlKey || e.altKey || e.metaKey);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      type1(e.key);
    }
  };
  /* phones: soft keyboards don't always send key events, so read what lands in the input */
  const onInput = (e: React.FormEvent<HTMLInputElement>) => {
    const v = e.currentTarget.value;
    e.currentTarget.value = '';
    for (const ch of v) {
      if (ch === ' ') space();
      else type1(ch);
    }
  };

  /* where the caret is, and keeping its line in view */
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const k = typed.length - 1;
    const wordEl = el.querySelector<HTMLElement>(`[data-w="${k}"]`);
    if (!wordEl) return;
    const letters = wordEl.querySelectorAll<HTMLElement>('[data-l]');
    const n = typed[k].length;
    const at = letters[n];
    const lastL = letters[letters.length - 1];
    const x = wordEl.offsetLeft + (at ? at.offsetLeft : lastL ? lastL.offsetLeft + lastL.offsetWidth : 0);
    const h = wordEl.offsetHeight;
     
    setCaretPos({ x, y: wordEl.offsetTop, h });
    setOffset(Math.max(0, wordEl.offsetTop - h));
     
  }, [typed, words]);

  /* the ghost walks the text at its speed, a word at a time */
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || phase !== 'typing') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGhostPos(null);
      return;
    }
    let chars = (elapsed / 60) * ghostWpm * 5;
    let k = 0;
    while (k < words.length - 1 && chars > words[k].length + 1) {
      chars -= words[k].length + 1;
      k++;
    }
    const wordEl = el.querySelector<HTMLElement>(`[data-w="${k}"]`);
    if (wordEl) setGhostPos({ x: wordEl.offsetLeft, y: wordEl.offsetTop });
  }, [elapsed, phase, ghostWpm, words]);

  useEffect(() => {
    if (phase === 'over') bringIntoView(board.current);
  }, [phase]);

  /* Tab or Enter on the results screen: next test */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'over' || e.target instanceof HTMLButtonElement) return;
      if (e.key === 'Tab' || e.key === 'Enter') {
        e.preventDefault();
        reset(mode, source, extras);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, mode, source, extras, reset]);

  const live = score(words, typed);
  const liveWpm = elapsed > 1 ? Math.round(live.good / 5 / (elapsed / 60)) : 0;
  const counter = mode.kind === 'time' ? Math.max(0, Math.ceil(mode.n - elapsed)) : `${typed.length - 1}/${mode.n}`;
  const typing = phase === 'typing';

  return (
    <div className={s.room} data-focus={typing ? '' : undefined}>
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
        {phase !== 'over' && (
          <>
            <div className={s.settings}>
              <div className={s.group} role="radiogroup" aria-label="Text">
                {(['sentences', 'words', 'code'] as Source[]).map((src) => (
                  <button
                    key={src}
                    type="button"
                    role="radio"
                    aria-checked={source === src}
                    onClick={() => {
                      setSource(src);
                      reset(mode, src, extras);
                    }}
                  >
                    {src === 'sentences' ? 'My projects' : src === 'words' ? 'Word mix' : 'Code'}
                  </button>
                ))}
              </div>
              {source === 'words' && (
                <div className={s.group} aria-label="Extras">
                  {(['punct', 'nums'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={extras[k]}
                      onClick={() => {
                        const ex = { ...extras, [k]: !extras[k] };
                        setExtras(ex);
                        reset(mode, source, ex);
                      }}
                    >
                      {k === 'punct' ? '@ punctuation' : '# numbers'}
                    </button>
                  ))}
                </div>
              )}
              <div className={s.group} role="radiogroup" aria-label="Length">
                {MODES.map((m) => (
                  <button
                    key={modeName(m)}
                    type="button"
                    role="radio"
                    aria-checked={mode.kind === m.kind && mode.n === m.n}
                    onClick={() => {
                      setMode(m);
                      reset(m, source, extras);
                    }}
                  >
                    {modeName(m)}
                  </button>
                ))}
              </div>
            </div>

            <div className={s.live}>
              <b>{counter}</b>
              <span>{typing ? `${liveWpm} wpm` : `ghost: ${ghostWpm} wpm`}</span>
            </div>

            <div className={s.paper} onClick={() => input.current?.focus()}>
              <div className={s.window}>
                <div ref={box} className={s.words} style={{ transform: `translateY(${-offset}px)` }}>
                  {words.map((w, k) => {
                    const t = typed[k];
                    const wrong = t !== undefined && k < typed.length - 1 && t !== w;
                    return (
                      <span key={k} className={s.word} data-w={k} data-wrong={wrong ? '' : undefined}>
                        {[...w].map((ch, i) => (
                          <span key={i} data-l data-s={t === undefined || i >= t.length ? undefined : t[i] === ch ? 'ok' : 'bad'}>
                            {ch}
                          </span>
                        ))}
                        {t !== undefined &&
                          t.length > w.length &&
                          [...t.slice(w.length)].map((ch, i) => (
                            <span key={`x${i}`} data-l data-s="extra">
                              {ch}
                            </span>
                          ))}
                      </span>
                    );
                  })}
                  <span className={s.caret} data-moving={typing ? '' : undefined} style={{ transform: `translate(${caretPos.x}px, ${caretPos.y}px)`, height: caretPos.h }} />
                  {ghostPos && <span className={s.ghost} style={{ transform: `translate(${ghostPos.x}px, ${ghostPos.y}px)`, height: caretPos.h }} />}
                </div>
              </div>
              <input
                ref={input}
                className={s.input}
                onKeyDown={onKeyDown}
                onInput={onInput}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                aria-label="Type the text here"
              />
            </div>
            <p className={s.hint}>
              {phase === 'ready' ? 'Start typing to begin. ' : ''}
              <kbd>Tab</kbd> restarts · <kbd>Space</kbd> moves to the next word
            </p>
          </>
        )}

        {phase === 'over' && result && <Results r={result} record={record} onAgain={restart} />}
      </main>
    </div>
  );
}

function Results({ r, record, onAgain }: { r: Result; record: boolean; onAgain: () => void }) {
  return (
    <section className={s.results}>
      <div className={s.headline}>
        <div>
          <p className={s.kicker}>{r.beat ? 'You beat your ghost' : `Your ghost (${r.ghost} wpm) won this one`}</p>
          <h2>{rankFor(r.wpm)}</h2>
        </div>
        <div className={s.bigs}>
          <div>
            <small>wpm</small>
            <b>{r.wpm}</b>
          </div>
          <div>
            <small>acc</small>
            <b>{r.acc}%</b>
          </div>
        </div>
      </div>
      {record && <p className={s.record}>New best</p>}
      <Graph samples={r.samples} ghost={r.ghost} />
      <dl className={s.grid}>
        <div>
          <dt>Mode</dt>
          <dd>
            {modeName(r.mode)} · {r.source === 'sentences' ? 'projects' : r.source === 'words' ? 'mix' : 'code'}
          </dd>
        </div>
        <div>
          <dt>Raw</dt>
          <dd>{r.raw}</dd>
        </div>
        <div>
          <dt>Consistency</dt>
          <dd>{r.consistency}%</dd>
        </div>
        <div>
          <dt>Letters</dt>
          <dd title="correct / incorrect / extra / missed">
            {r.counts.correct}/<em>{r.counts.incorrect}</em>/<em>{r.counts.extra}</em>/{r.counts.missed}
          </dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{Math.round(r.secs)}s</dd>
        </div>
      </dl>
      <div className={s.extras}>
        <div>
          <h3>Keys you missed</h3>
          <Heatmap misses={r.misses} />
        </div>
        <div>
          {r.slow.length > 0 && (
            <>
              <h3>Slowest words</h3>
              <p className={s.slow}>
                {r.slow.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </p>
            </>
          )}
          {r.history.length > 1 && (
            <>
              <h3>Your last {r.history.length} runs</h3>
              <History runs={r.history} />
            </>
          )}
        </div>
      </div>
      {r.about.length > 0 && <p className={s.about}>You typed about: {r.about.join(', ')}.</p>}
      <button type="button" className={s.go} onClick={onAgain}>
        Next test
      </button>
      <p className={s.hint}>
        <kbd>Tab</kbd> or <kbd>Enter</kbd> for the next test
      </p>
    </section>
  );
}

/** a keyboard, each key tinted by how often you missed it */
const ROWS_KB = ['qwertyuiop', 'asdfghjkl;', 'zxcvbnm,./'];
function Heatmap({ misses }: { misses: Record<string, number> }) {
  const max = Math.max(1, ...Object.values(misses));
  const none = Object.keys(misses).length === 0;
  return (
    <div className={s.kb} aria-label={none ? 'No missed keys' : `Missed keys: ${Object.keys(misses).join(', ')}`}>
      {ROWS_KB.map((row, i) => (
        <div key={row} style={{ paddingLeft: i * 12 }}>
          {[...row].map((k) => (
            <span key={k} style={{ ['--heat' as string]: (misses[k] ?? 0) / max }} data-hit={misses[k] ? '' : undefined}>
              {k}
            </span>
          ))}
        </div>
      ))}
      {none && <p className={s.clean}>Not a single missed key.</p>}
    </div>
  );
}

/** your recent runs as a little bar chart */
function History({ runs }: { runs: Run[] }) {
  const max = Math.max(...runs.map((r) => r.wpm), 1);
  return (
    <div className={s.history}>
      {runs.map((r, i) => (
        <span key={r.at} title={`${r.wpm} wpm · ${r.acc}% · ${r.mode}`} style={{ height: `${Math.max(8, (r.wpm / max) * 100)}%` }} data-last={i === runs.length - 1 ? '' : undefined}>
          <em>{r.wpm}</em>
        </span>
      ))}
    </div>
  );
}

/** speed and raw speed over the run, mistakes as red marks, the ghost as a dashed line */
function Graph({ samples, ghost }: { samples: Sample[]; ghost: number }) {
  if (samples.length < 2) return null;
  const W = 640;
  const H = 150;
  const max = Math.max(ghost, ...samples.map((x) => Math.max(x.wpm, x.raw))) * 1.15;
  const x = (k: number) => 34 + (k / (samples.length - 1)) * (W - 44);
  const y = (v: number) => 10 + (H - 30) * (1 - v / max);
  const line = (key: 'wpm' | 'raw') => samples.map((v, k) => `${x(k)},${y(v[key])}`).join(' ');
  const ticks = [0, Math.round(max / 2), Math.round(max * 0.87)];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={s.graph} role="img" aria-label="Your speed over the test">
      {ticks.map((v) => (
        <g key={v}>
          <line x1="34" x2={W - 10} y1={y(v)} y2={y(v)} className={s.grid1} />
          <text x="28" y={y(v) + 4} textAnchor="end" className={s.axis}>
            {v}
          </text>
        </g>
      ))}
      <line x1="34" x2={W - 10} y1={y(ghost)} y2={y(ghost)} className={s.ghostLine} />
      <polyline points={line('raw')} className={s.rawLine} />
      <polyline points={line('wpm')} className={s.speedLine} />
      {samples.map((v, k) =>
        v.errs ? (
          <text key={k} x={x(k)} y={y(v.wpm) - 10} textAnchor="middle" className={s.err}>
            ×
          </text>
        ) : null,
      )}
      <text x={W - 10} y={H - 2} textAnchor="end" className={s.axis}>
        {samples.length}s
      </text>
    </svg>
  );
}
