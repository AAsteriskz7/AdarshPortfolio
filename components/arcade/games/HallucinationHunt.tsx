'use client';

/* Hallucination Hunt, dressed as "The Daily Model": tonight's proof is twelve "facts" a model wrote
   about me, and you're the fact-checker with the rubber stamps. Some are real, some it made up by
   blending details that sit near each other. Stamp each REAL or HALLUCINATED, with a pen pressure
   (how sure you are). Scoring is a log score, the way forecasts and model calibration are graded:
   right and certain pays most, wrong and certain costs far more, so honest uncertainty wins. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { makeRound, type Claim } from '@/data/arcade/hallucination';
import { bringIntoView, getBest, saveBest, setBarColours } from '@/lib/arcade';
import s from './HallucinationHunt.module.css';

const ID = 'hallucination-hunt';
const ROUND = 12;
const SECONDS = 20;
const LEVELS = [
  { p: 0.55, name: 'Light', sure: 'guessing' },
  { p: 0.75, name: 'Firm', sure: 'fairly sure' },
  { p: 0.95, name: 'Hard', sure: 'certain' },
] as const;
/** log score: 10 × (log₂ of the probability you gave the true answer + 1) */
const points = (p: number, right: boolean) => Math.round(10 * (Math.log2(right ? p : 1 - p) + 1));
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

type Phase = 'intro' | 'play' | 'reveal' | 'over';
type Answer = { claim: Claim; said: boolean | null; level: number; right: boolean; pts: number };

const RANKS: [number, string][] = [
  [-Infinity, 'Spreading misinformation'],
  [0, 'Copy kid'],
  [30, 'Fact-checker'],
  [60, 'Standards editor'],
  [85, 'Editor-in-chief'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];
const today = () => new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

export function HallucinationHunt() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [claims, setClaims] = useState<Claim[]>([]);
  const [i, setI] = useState(0);
  const [level, setLevel] = useState(1);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [left, setLeft] = useState(1);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [date, setDate] = useState('');
  const [edition, setEdition] = useState(1);
  const deadline = useRef(0);
  const board = useRef<HTMLElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setDate(today());
    return setBarColours({ bg: '#2b211b', ink: '#f4efe3', soft: 'rgba(244,239,227,0.1)', accent: '#c92a2a', accentInk: '#ffffff' });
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
    setEdition((e) => (phase === 'intro' ? e : e + 1));
    begin(0);
  };

  const answer = useCallback(
    (said: boolean | null) => {
      if (phase !== 'play') return;
      const claim = claims[i];
      const right = said !== null && said === claim.truth;
      // no stamp in time counts as a 50/50 shrug: zero points either way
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

  /* the deadline */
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

  /* keep the copy in view on small screens */
  useEffect(() => {
    if (phase === 'play' || phase === 'over') bringIntoView(board.current);
  }, [phase, i]);

  /* keys: R or ← for Real, H or → for Hallucinated, 1–3 for pen pressure, Enter to continue */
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

  const score = answers.reduce((n, a) => n + a.pts, 0);
  const correct = answers.filter((a) => a.right).length;

  return (
    <div className={s.desk}>
      <div className={s.deskTop}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <span className={s.deskNote}>Night desk · proofs due at midnight</span>
      </div>

      <article ref={board} className={s.sheet}>
        <header className={s.masthead}>
          <p className={s.dateline}>
            <span>Vol. I · No. {edition}</span>
            <span>{date}</span>
            <span className={s.proof}>Proof · do not print</span>
          </p>
          <h1 className={s.name}>The Daily Model</h1>
          <p className={s.motto}>Written by a model, checked by you · Fact-check edition</p>
        </header>

        {phase === 'intro' && <Memo best={best} onStart={start} />}
        {phase === 'over' && <FrontPage answers={answers} best={best} record={record} onAgain={start} />}

        {(phase === 'play' || phase === 'reveal') && claims[i] && (
          <>
            <div className={s.strip}>
              <span>
                Item <b>{i + 1}</b> of {claims.length}
              </span>
              <span>
                Credibility <b>{signed(score)}</b>
              </span>
              <span>
                Checked <b>{correct}</b>/{answers.length}
              </span>
              {best > 0 && (
                <span>
                  Best <b>{best}</b>
                </span>
              )}
              <span className={s.deadline} data-low={phase === 'play' && left < 0.25 ? '' : undefined}>
                Deadline <b>0:{String(phase === 'play' ? Math.ceil(left * SECONDS) : 0).padStart(2, '0')}</b>
              </span>
            </div>
            <div className={s.columns} aria-label="Items checked so far">
              {claims.map((_, k) => {
                const a = answers[k];
                return <i key={k} data-state={a ? (a.right ? 'right' : 'wrong') : k === i ? 'now' : undefined} />;
              })}
            </div>

            <Item claim={claims[i]} n={i + 1} last={phase === 'reveal' ? answers[answers.length - 1] : null} />

            {phase === 'play' && (
              <div className={s.tools}>
                <div className={s.pressure} role="radiogroup" aria-label="Pen pressure: how sure are you?">
                  <span className={s.toolLabel}>Pen pressure · how sure?</span>
                  {LEVELS.map((l, k) => (
                    <button key={l.name} type="button" role="radio" aria-checked={level === k} onClick={() => setLevel(k)}>
                      <b>{l.name}</b>
                      <small>
                        {l.sure}, {Math.round(l.p * 100)}% <kbd>{k + 1}</kbd>
                      </small>
                      <em>
                        {signed(points(l.p, true))} / {points(l.p, false)}
                      </em>
                    </button>
                  ))}
                </div>
                <div className={s.stamps}>
                  <button type="button" className={s.stampReal} onClick={() => answer(true)}>
                    Real <kbd>R</kbd>
                  </button>
                  <button type="button" className={s.stampFake} onClick={() => answer(false)}>
                    Hallucinated <kbd>H</kbd>
                  </button>
                </div>
              </div>
            )}

            {phase === 'reveal' && (
              <div className={s.after}>
                <button type="button" className={s.next} onClick={next} autoFocus>
                  {i + 1 >= claims.length ? 'Send the page to print' : 'Next item'} <kbd>↵</kbd>
                </button>
              </div>
            )}
          </>
        )}
      </article>
    </div>
  );
}

/** one line of copy, and once checked: the stamp and the editor's margin note */
function Item({ claim, n, last }: { claim: Claim; n: number; last: Answer | null }) {
  return (
    <section className={s.item}>
      <p className={s.kicker}>
        {claim.topic} · Model output №{n}
      </p>
      <p className={s.copy}>{claim.text}</p>
      {last && (
        <>
          <span className={s.stamp} data-kind={last.claim.truth ? 'real' : 'fake'} aria-hidden>
            {last.claim.truth ? 'Real' : 'Hallucinated'}
          </span>
          <aside className={s.margin} data-right={last.right ? '' : undefined} role="status">
            <p className={s.marginHead}>
              {last.said === null
                ? 'No stamp before the deadline. No points.'
                : `${last.right ? 'Good catch' : 'Missed it'}: ${last.claim.truth ? 'this one is true' : 'the model made this up'}. ${signed(last.pts)}`}
            </p>
            <p>
              <b>Editor’s note:</b> {last.claim.fact}
            </p>
          </aside>
        </>
      )}
    </section>
  );
}

function Memo({ best, onStart }: { best: number; onStart: () => void }) {
  return (
    <section className={s.memo}>
      <div className={s.memoHead}>
        <p>
          <b>To:</b> the new fact-checker
        </p>
        <p>
          <b>From:</b> the Editor
        </p>
        <p>
          <b>Re:</b> tonight’s proof
        </p>
      </div>
      <p>
        A language model filed twelve items about Adarsh for tonight’s edition. Some are true. Some it hallucinated, the way models do: blending details that sit
        near each other, the right project with the wrong tool, the right hackathon in the wrong year.
      </p>
      <p>
        Stamp each item <b className={s.inkReal}>Real</b> or <b className={s.inkFake}>Hallucinated</b> before the deadline, and choose your pen pressure: how
        sure you are. We grade with a log score, the way forecasts and model calibration are graded:
      </p>
      <table className={s.payoff}>
        <thead>
          <tr>
            <th>Pen pressure</th>
            <th>Right</th>
            <th>Wrong</th>
          </tr>
        </thead>
        <tbody>
          {LEVELS.map((l) => (
            <tr key={l.name}>
              <td>
                {l.name} ({l.sure}, {Math.round(l.p * 100)}%)
              </td>
              <td>{signed(points(l.p, true))}</td>
              <td>{points(l.p, false)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>Confidence pays only when it’s earned. Overconfidence is how hallucinations get printed. Every night is a new proof.</p>
      <div className={s.memoFoot}>
        <button type="button" className={s.next} onClick={onStart} autoFocus>
          Pick up the red pen <kbd>↵</kbd>
        </button>
        <span className={s.keysHint}>
          <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> pressure · <kbd>R</kbd> real · <kbd>H</kbd> hallucinated
        </span>
        {best > 0 && <span className={s.small}>Your best edition: {best}</span>}
      </div>
    </section>
  );
}

function FrontPage({ answers, best, record, onAgain }: { answers: Answer[]; best: number; record: boolean; onAgain: () => void }) {
  const total = answers.reduce((n, a) => n + a.pts, 0);
  const called = answers.filter((a) => a.said !== null);
  const accuracy = called.length ? Math.round((called.filter((a) => a.right).length / called.length) * 100) : 0;
  const buckets = LEVELS.map((l, k) => {
    const these = called.filter((a) => a.level === k);
    return { ...l, n: these.length, hit: these.length ? Math.round((these.filter((a) => a.right).length / these.length) * 100) : 0 };
  });
  // over- or underconfident: what you claimed against how often you were right, across every call
  const gap = called.length ? called.reduce((n, a) => n + (LEVELS[a.level].p - (a.right ? 1 : 0)), 0) / called.length : 0;
  const [verdict, line] =
    Math.abs(gap) < 0.1
      ? ['Well calibrated', 'When you pressed hard, you were usually right. That’s what we want from models too.']
      : gap > 0
        ? ['Overconfident', 'You stamped harder than your answers earned. That’s exactly how models hallucinate.']
        : ['Underconfident', 'You were right more often than you let on. Press a little harder.'];
  const fakes = answers.filter((a) => !a.claim.truth);
  return (
    <section className={s.front}>
      <h2 className={s.headline}>
        Fact-checker scores {signed(total)}; {fakes.filter((a) => a.right).length} of {fakes.length} hallucinations caught
      </h2>
      <p className={s.subhead}>
        {record ? 'A new personal best. ' : best > 0 ? `Personal best: ${best}. ` : ''}
        {accuracy}% of stamped items correct. Masthead title: <b>{rankFor(total)}</b>.
      </p>

      <div className={s.frontGrid}>
        <div>
          <div className={s.report}>
            <h3>Editor’s report: {verdict}</h3>
            <p>{line}</p>
            {buckets.map((b) => (
              <div key={b.name} className={s.reportRow}>
                <span>{b.name}</span>
                <span className={s.bar} aria-label={`claimed ${Math.round(b.p * 100)}%, right ${b.hit}%`}>
                  <i style={{ width: `${b.p * 100}%` }} data-kind="said" />
                  <i style={{ width: `${b.n ? b.hit : 0}%` }} data-kind="hit" />
                </span>
                <span className={s.small}>{b.n ? `${b.hit}% right, ${b.n} items` : 'unused'}</span>
              </div>
            ))}
            <p className={s.small}>
              <i className={s.keySaid} /> how sure you were · <i className={s.keyHit} /> how often you were right
            </p>
          </div>

          <div className={s.corrections}>
            <h3>Corrections</h3>
            {fakes.length === 0 ? (
              <p className={s.small}>None tonight: every item was true.</p>
            ) : (
              fakes.map((a, k) => (
                <p key={k}>
                  <b>An item read:</b> “{a.claim.text}” <b>In fact:</b> {a.claim.fact}
                </p>
              ))
            )}
          </div>

          <div className={s.frontActions}>
            <button type="button" className={s.next} onClick={onAgain} autoFocus>
              Tomorrow’s edition <kbd>↵</kbd>
            </button>
            <Link href="/arcade" className={s.ghost}>
              Back to the arcade
            </Link>
          </div>
        </div>

        <ol className={s.tape}>
          {answers.map((a, k) => (
            <li key={k} data-right={a.right ? '' : undefined}>
              <span className={s.mini} data-kind={a.claim.truth ? 'real' : 'fake'}>
                {a.claim.truth ? 'Real' : 'Halluc.'}
              </span>
              <p>{a.claim.text}</p>
              <p className={s.small}>
                {a.said === null ? 'Not stamped' : `${a.right ? '✓' : '✗'} you stamped ${a.said ? 'real' : 'hallucinated'}, ${LEVELS[a.level].name.toLowerCase()}`} ·{' '}
                {signed(a.pts)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
