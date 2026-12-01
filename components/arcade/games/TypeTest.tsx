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
type Source = 'sentences' | 'words';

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
function makeWords(source: Source, need: number) {
  if (source === 'words') {
    const out: string[] = [];
    while (out.length < need) out.push(...shuffle(WORD_BANK));
    return { words: out.slice(0, need), from: [] as { title: string; at: number }[] };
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
type Result = { wpm: number; raw: number; acc: number; consistency: number; counts: Counts; samples: Sample[]; secs: number; mode: Mode; source: Source; ghost: number; beat: boolean; about: string[] };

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
  const [words, setWords] = useState<string[]>([]);
  const [from, setFrom] = useState<{ title: string; at: number }[]>([]);
  const [typed, setTyped] = useState<string[]>(['']);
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

  const ghostWpm = best > 0 ? best : FIRST_GHOST;

  /** a fresh text for a mode */
  const reset = useCallback((m: Mode, src: Source) => {
    const need = m.kind === 'words' ? m.n : Math.ceil((m.n / 60) * 140) + 10;
    const r = makeWords(src, need);
    setWords(r.words);
    setFrom(r.from);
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
  const restart = () => reset(mode, source);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setBest(getBest(ID));
    setMute(isMuted());
    reset({ kind: 'time', n: 30 }, 'sentences');
    /* eslint-enable react-hooks/set-state-in-effect */
    return setBarColours({ bg: '#f4efe4', ink: '#1c1a17', soft: 'rgba(28,26,23,0.06)', accent: '#c0392b', accentInk: '#ffffff' });
  }, [reset]);

  const finish = useCallback(() => {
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
    setResult({ wpm, raw, acc, consistency, counts, samples: samples.current, secs, mode, source, ghost: ghostWpm, beat: wpm > ghostWpm, about: from.filter((f) => f.at < typed.length).map((f) => f.title) });
    setPhase('over');
    if (r.record) sfx('win');
  }, [words, typed, mode, source, ghostWpm, from]);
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
  const type1 = (ch: string) => {
    if (phase === 'over' || !words.length) return;
    if (phase === 'ready') {
      setPhase('typing');
      t0.current = performance.now();
    }
    const k = typed.length - 1;
    const cur = typed[k];
    const w = words[k] ?? '';
    keys.current.total++;
    if (ch !== w[cur.length]) {
      keys.current.wrong++;
      errsThisSec.current++;
    }
    if (cur.length >= w.length + 10) return;
    setTyped([...typed.slice(0, -1), cur + ch]);
    // the last word ends the run the moment it's right
    if (k === words.length - 1 && cur + ch === w) setTimeout(() => finishRef.current(), 0);
  };
  /** space: on to the next word */
  const space = () => {
    if (phase === 'over') return;
    const cur = typed[typed.length - 1];
    if (!cur) return; // no empty words
    keys.current.total++;
    if (cur !== words[typed.length - 1]) {
      keys.current.wrong++;
      errsThisSec.current++;
    }
    if (typed.length >= words.length) {
      finish();
      return;
    }
    setTyped([...typed, '']);
  };
  const back = (whole: boolean) => {
    const cur = typed[typed.length - 1];
    if (cur.length) setTyped([...typed.slice(0, -1), whole ? '' : cur.slice(0, -1)]);
    else if (typed.length > 1 && typed[typed.length - 2] !== words[typed.length - 2]) setTyped(typed.slice(0, -1)); // step back into a wrong word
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
        reset(mode, source);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, mode, source, reset]);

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
                {(['sentences', 'words'] as Source[]).map((src) => (
                  <button
                    key={src}
                    type="button"
                    role="radio"
                    aria-checked={source === src}
                    onClick={() => {
                      setSource(src);
                      reset(mode, src);
                    }}
                  >
                    {src === 'sentences' ? 'My projects' : 'Word mix'}
                  </button>
                ))}
              </div>
              <div className={s.group} role="radiogroup" aria-label="Length">
                {MODES.map((m) => (
                  <button
                    key={modeName(m)}
                    type="button"
                    role="radio"
                    aria-checked={mode.kind === m.kind && mode.n === m.n}
                    onClick={() => {
                      setMode(m);
                      reset(m, source);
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
            {modeName(r.mode)} · {r.source === 'sentences' ? 'projects' : 'mix'}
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
