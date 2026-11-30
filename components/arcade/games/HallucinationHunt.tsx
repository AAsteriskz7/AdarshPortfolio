'use client';

/* Hallucination Hunt: a model wrote twelve "facts" about me. Some are real, some it made up by
   blending details that sit near each other. Call each one Real or Hallucinated, and say how sure
   you are. Scoring is a log score, the way forecasts and model calibration are graded: being right
   and certain pays most, being wrong and certain costs far more, so honest uncertainty wins. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { makeRound, type Claim } from '@/data/arcade/hallucination';
import { bringIntoView, getBest, saveBest } from '@/lib/arcade';
import s from '../Game.module.css';

const ID = 'hallucination-hunt';
const ROUND = 12;
const SECONDS = 20;
const LEVELS = [
  { p: 0.55, name: 'Guessing' },
  { p: 0.75, name: 'Fairly sure' },
  { p: 0.95, name: 'Certain' },
] as const;
/** log score: 10 × (log₂ of the probability you gave the true answer + 1) */
const points = (p: number, right: boolean) => Math.round(10 * (Math.log2(right ? p : 1 - p) + 1));

type Phase = 'intro' | 'play' | 'reveal' | 'over';
type Answer = { claim: Claim; said: boolean | null; level: number; right: boolean; pts: number };

const RANKS: [number, string][] = [
  [-Infinity, 'Hallucinating yourself'],
  [0, 'Skeptic in training'],
  [30, 'Fact-checker'],
  [60, 'Eval engineer'],
  [85, 'Ground truth'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

export function HallucinationHunt() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [claims, setClaims] = useState<Claim[]>([]);
  const [i, setI] = useState(0);
  const [level, setLevel] = useState(1);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [left, setLeft] = useState(1);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const deadline = useRef(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
  }, []);

  const begin = (at: number) => {
    deadline.current = performance.now() + SECONDS * 1000;
    setLeft(1);
    setI(at);
    setPhase('play');
  };
  const start = () => {
    setClaims(makeRound(ROUND));
    setAnswers([]);
    setRecord(false);
    setLevel(1);
    begin(0);
  };

  const answer = useCallback(
    (said: boolean | null) => {
      if (phase !== 'play') return;
      const claim = claims[i];
      const right = said !== null && said === claim.truth;
      // no answer in time counts as a 50/50 shrug: zero points either way
      const pts = said === null ? 0 : points(LEVELS[level].p, right);
      setAnswers((a) => [...a, { claim, said, level, right, pts }]);
      setPhase('reveal');
    },
    [phase, claims, i, level],
  );

  const next = useCallback(() => {
    if (i + 1 >= claims.length) {
      const total = answers.reduce((n, a) => n + a.pts, 0);
      const r = saveBest(ID, total);
      setBest(r.best);
      setRecord(r.record);
      setPhase('over');
    } else begin(i + 1);
  }, [i, claims.length, answers]);

  /* keep the board in view on small screens as each round starts */
  const board = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (phase === 'play' || phase === 'over') bringIntoView(board.current);
  }, [phase, i]);

  /* the clock */
  useEffect(() => {
    if (phase !== 'play') return;
    let raf = 0;
    const tick = () => {
      const rest = (deadline.current - performance.now()) / (SECONDS * 1000);
      setLeft(Math.max(0, rest));
      if (rest <= 0) answer(null);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, answer]);

  /* keys: R or ← for Real, H or → for Hallucinated, 1–3 for how sure, Enter to continue */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [role="dialog"]')) return;
      const k = e.key.toLowerCase();
      // a focused button already clicks itself on Enter or Space; don't act twice
      if ((k === 'enter' || k === ' ') && e.target instanceof HTMLButtonElement) return;
      if (phase === 'play') {
        if (k === 'r' || k === 'arrowleft') answer(true);
        else if (k === 'h' || k === 'arrowright') answer(false);
        else if (k === '1' || k === '2' || k === '3') setLevel(Number(k) - 1);
        else return;
      } else if (k === 'enter' || k === ' ') {
        if (phase === 'reveal') next();
        else start();
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (phase === 'intro') return <Intro best={best} onStart={start} />;
  if (phase === 'over') return <Over answers={answers} best={best} record={record} onAgain={start} />;

  const claim = claims[i];
  const last = phase === 'reveal' ? answers[answers.length - 1] : null;
  const score = answers.reduce((n, a) => n + a.pts, 0);
  const correct = answers.filter((a) => a.right).length;

  return (
    <div ref={board} className={s.game}>
      <div className={s.hud}>
        <span className={s.hudItem}>
          <i>Statement</i>
          <b>
            {i + 1}/{claims.length}
          </b>
        </span>
        <span className={s.hudItem}>
          <i>Score</i>
          <b>{score}</b>
        </span>
        <span className={s.hudItem}>
          <i>Correct</i>
          <b>
            {correct}/{answers.length}
          </b>
        </span>
        <span className={s.hudItem}>
          <i>Best</i>
          <b>{best}</b>
        </span>
      </div>

      <div className={s.clock} data-low={phase === 'play' && left < 0.25 ? '' : undefined} aria-hidden>
        <span style={{ width: `${(phase === 'play' ? left : 0) * 100}%` }} />
        <em>{phase === 'play' ? `${Math.ceil(left * SECONDS)}s` : ''}</em>
      </div>

      <div className={s.track} aria-label="Your answers so far">
        {claims.map((_, k) => {
          const a = answers[k];
          return <i key={k} data-state={a ? (a.right ? 'right' : 'wrong') : k === i ? 'now' : undefined} />;
        })}
      </div>

      <div className={s.claimCard}>
        <p className={s.claimMeta}>
          <span className={s.who}>Model output #{i + 1}</span>
          <span>{claim.topic}</span>
        </p>
        <p className={s.claimText}>“{claim.text}”</p>
      </div>

      {phase === 'play' && (
        <>
          <div className={s.sure} role="radiogroup" aria-label="How sure are you?">
            <span>How sure?</span>
            {LEVELS.map((l, k) => (
              <button key={l.name} type="button" role="radio" aria-checked={level === k} onClick={() => setLevel(k)}>
                <b>{l.name}</b>
                <small>
                  {Math.round(l.p * 100)}% · <kbd>{k + 1}</kbd>
                </small>
                <em>
                  +{points(l.p, true)} / {points(l.p, false)}
                </em>
              </button>
            ))}
          </div>
          <div className={s.calls}>
            <button type="button" className={s.callReal} onClick={() => answer(true)}>
              Real <kbd>R</kbd>
            </button>
            <button type="button" className={s.callFake} onClick={() => answer(false)}>
              Hallucinated <kbd>H</kbd>
            </button>
          </div>
        </>
      )}

      {last && (
        <div className={s.verdict} data-right={last.right ? '' : undefined} role="status">
          <p className={s.verdictHead}>
            {last.said === null
              ? 'Out of time: no call, no points.'
              : `${last.right ? 'Correct' : 'Wrong'}: it’s ${last.claim.truth ? 'real' : 'a hallucination'}. ${last.pts > 0 ? '+' : ''}${last.pts}`}
          </p>
          <p>
            <b>The facts:</b> {last.claim.fact}
          </p>
          <button type="button" className={s.btnHot} onClick={next} autoFocus>
            {i + 1 >= claims.length ? 'See your calibration' : 'Next statement'} <kbd>↵</kbd>
          </button>
        </div>
      )}
    </div>
  );
}

function Intro({ best, onStart }: { best: number; onStart: () => void }) {
  return (
    <div className={s.intro}>
      <div>
        <h2 className={s.introTitle}>A model wrote twelve facts about me. Some of them are true.</h2>
        <p>
          Language models hallucinate by blending details that sit near each other: the right project with the wrong tool, the right hackathon in the wrong
          year. Every true statement here comes from my real work. Every false one is a plausible mix-up.
        </p>
        <p>Call each one Real or Hallucinated, and say how sure you are. Scoring is a log score, the way forecasts and model calibration are graded:</p>
        <table className={s.payoff}>
          <thead>
            <tr>
              <th>How sure</th>
              <th>Right</th>
              <th>Wrong</th>
            </tr>
          </thead>
          <tbody>
            {LEVELS.map((l) => (
              <tr key={l.name}>
                <td>
                  {l.name} ({Math.round(l.p * 100)}%)
                </td>
                <td>+{points(l.p, true)}</td>
                <td>{points(l.p, false)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>Confidence pays only when it’s earned. Overconfidence is the real hallucination. Every game is a new set of statements.</p>
      </div>
      <div className={s.introSide}>
        <button type="button" className={s.btnHot} onClick={onStart} autoFocus>
          Start the hunt <kbd>↵</kbd>
        </button>
        <p className={s.keys}>
          <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> set how sure, <kbd>R</kbd> real, <kbd>H</kbd> hallucinated.
        </p>
        {best > 0 && <p className={s.bestLine}>Your best: {best}</p>}
      </div>
    </div>
  );
}

function Over({ answers, best, record, onAgain }: { answers: Answer[]; best: number; record: boolean; onAgain: () => void }) {
  const total = answers.reduce((n, a) => n + a.pts, 0);
  const called = answers.filter((a) => a.said !== null);
  const accuracy = called.length ? Math.round((called.filter((a) => a.right).length / called.length) * 100) : 0;
  const buckets = LEVELS.map((l, k) => {
    const these = called.filter((a) => a.level === k);
    return { ...l, n: these.length, hit: these.length ? Math.round((these.filter((a) => a.right).length / these.length) * 100) : 0 };
  });
  // over- or underconfident: compare what you claimed with how often you were right, weighted by use
  const gap = called.length ? called.reduce((n, a) => n + (LEVELS[a.level].p - (a.right ? 1 : 0)), 0) / called.length : 0;
  const verdict =
    Math.abs(gap) < 0.1
      ? ['Well calibrated', 'When you said you were sure, you usually were. That’s what we want from models too.']
      : gap > 0
        ? ['Overconfident', 'You claimed more certainty than your answers earned. Exactly how models hallucinate.']
        : ['Underconfident', 'You were right more often than you said. Trust yourself a little more.'];
  return (
    <div className={s.over}>
      <div className={s.overMain}>
        <p className={s.kicker}>Hunt complete</p>
        <h2 className={s.overTitle}>{total} points</h2>
        {record ? <p className={s.recordLine}>New best!</p> : best > 0 && <p className={s.bestLine}>Your best: {best}</p>}
        <dl className={s.stats}>
          <div>
            <dt>Correct</dt>
            <dd>{accuracy}%</dd>
          </div>
          <div>
            <dt>Answered</dt>
            <dd>
              {called.length}/{answers.length}
            </dd>
          </div>
          <div>
            <dt>Max possible</dt>
            <dd>{answers.length * points(LEVELS[2].p, true)}</dd>
          </div>
        </dl>
        <p className={s.rank}>
          Rank: <b>{rankFor(total)}</b>
        </p>
        <div className={s.calib}>
          <h3>
            {verdict[0]}
            <small>{verdict[1]}</small>
          </h3>
          {buckets.map((b) => (
            <div key={b.name} className={s.calibRow}>
              <span>{b.name}</span>
              <span className={s.calibBar} aria-label={`said ${Math.round(b.p * 100)}%, right ${b.hit}%`}>
                <i style={{ width: `${b.p * 100}%` }} data-kind="said" />
                <i style={{ width: `${b.n ? b.hit : 0}%` }} data-kind="hit" />
              </span>
              <span className={s.small}>{b.n ? `${b.hit}% right of ${b.n}` : 'unused'}</span>
            </div>
          ))}
          <p className={s.small}>
            <i className={s.keySaid} /> how sure you said · <i className={s.keyHit} /> how often you were right
          </p>
        </div>
        <div className={s.actions}>
          <button type="button" className={s.btnHot} onClick={onAgain} autoFocus>
            New statements <kbd>↵</kbd>
          </button>
          <Link href="/arcade" className={s.btn}>
            Back to the arcade
          </Link>
        </div>
      </div>

      <div className={s.overSide}>
        <h3>The tape</h3>
        <ol className={s.review}>
          {answers.map((a, k) => (
            <li key={k} data-right={a.right ? '' : undefined}>
              <p>
                <b>{a.said === null ? '–' : a.right ? '✓' : '✗'}</b> “{a.claim.text}”
              </p>
              <p className={s.small}>
                {a.claim.truth ? 'Real' : 'Hallucinated'}
                {a.said !== null && ` · you said ${a.said ? 'real' : 'hallucinated'}, ${LEVELS[a.level].name.toLowerCase()}`} · {a.pts > 0 ? '+' : ''}
                {a.pts}
              </p>
              {!a.claim.truth && <p className={s.small}>{a.claim.fact}</p>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
