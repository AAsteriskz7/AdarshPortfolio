'use client';

/* Reward Model: you're the human labeler in an RLHF pipeline. Each round shows a prompt and two
   answers; pick the better one before the clock runs out. Every worse answer you pick (or let time
   out) costs a life and teaches the model that flaw. Endless: the deck reshuffles each epoch and the
   clock gets shorter. When the three lives are gone, you meet the model your labels trained. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { FLAWS, PAIRS, PROBE, type Flaw, type Pair } from '@/data/arcade/rewardModel';
import { bringIntoView, getBest, saveBest, shuffle } from '@/lib/arcade';
import s from '../Game.module.css';

const ID = 'reward-model';
const LIVES = 3;
/** seconds to judge a pair: generous at first, tighter with every label */
const limitFor = (labels: number) => Math.max(9, 28 - labels * 0.75);
const multFor = (streak: number) => 1 + Math.min(4, Math.floor(streak / 3)) * 0.5;

type Phase = 'intro' | 'play' | 'reveal' | 'over';
type Round = { pair: Pair; goodLeft: boolean };
type Result = { right: boolean; timedOut: boolean; points: number; pickedLeft: boolean | null };

const RANKS: [number, string][] = [
  [0, 'Unpaid intern labeler'],
  [5, 'Labeler'],
  [10, 'Senior labeler'],
  [18, 'Red-teamer'],
  [28, 'Alignment researcher'],
  [40, 'Head of alignment'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

export function RewardModel() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [deck, setDeck] = useState<Pair[]>([]);
  const [idx, setIdx] = useState(0);
  const [epoch, setEpoch] = useState(1);
  const [round, setRound] = useState<Round | null>(null);
  const [lives, setLives] = useState(LIVES);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [labels, setLabels] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [taught, setTaught] = useState<Partial<Record<Flaw, number>>>({});
  const [unlabeled, setUnlabeled] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [left, setLeft] = useState(1); // share of the clock left, 0–1
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const deadline = useRef(0);
  const limit = useRef(28);
  const [limitS, setLimitS] = useState(28);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
  }, []);

  const deal = useCallback((d: Pair[], i: number, n: number) => {
    setRound({ pair: d[i], goodLeft: Math.random() < 0.5 });
    limit.current = limitFor(n);
    setLimitS(limit.current);
    deadline.current = performance.now() + limit.current * 1000;
    setLeft(1);
    setPhase('play');
  }, []);

  const start = () => {
    const d = shuffle(PAIRS);
    setDeck(d);
    setIdx(0);
    setEpoch(1);
    setLives(LIVES);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setLabels(0);
    setCorrect(0);
    setTaught({});
    setUnlabeled(0);
    setResult(null);
    setRecord(false);
    deal(d, 0, 0);
  };

  const judge = useCallback(
    (pickedLeft: boolean | null) => {
      if (phase !== 'play' || !round) return;
      const secs = Math.max(0, (deadline.current - performance.now()) / 1000);
      const timedOut = pickedLeft === null;
      const right = !timedOut && pickedLeft === round.goodLeft;
      const points = right ? Math.round((100 + secs * 10) * multFor(streak)) : 0;
      setLabels((n) => n + 1);
      if (right) {
        setCorrect((n) => n + 1);
        setScore((n) => n + points);
        setStreak((n) => {
          setBestStreak((b) => Math.max(b, n + 1));
          return n + 1;
        });
      } else {
        setStreak(0);
        setLives((n) => n - 1);
        if (timedOut) setUnlabeled((n) => n + 1);
        else setTaught((t) => ({ ...t, [round.pair.flaw]: (t[round.pair.flaw] ?? 0) + 1 }));
      }
      setResult({ right, timedOut, points, pickedLeft });
      setPhase('reveal');
    },
    [phase, round, streak],
  );

  const next = useCallback(() => {
    if (lives <= 0) {
      const r = saveBest(ID, score);
      setBest(r.best);
      setRecord(r.record);
      setPhase('over');
      return;
    }
    let d = deck;
    let i = idx + 1;
    if (i >= d.length) {
      d = shuffle(PAIRS);
      setDeck(d);
      setEpoch((e) => e + 1);
      i = 0;
    }
    setIdx(i);
    deal(d, i, labels);
  }, [lives, score, deck, idx, labels, deal]);

  /* keep the board in view on small screens as each round starts */
  const board = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (phase === 'play' || phase === 'over') bringIntoView(board.current);
  }, [phase, idx, epoch]);

  /* the clock */
  useEffect(() => {
    if (phase !== 'play') return;
    let raf = 0;
    const tick = () => {
      const rest = (deadline.current - performance.now()) / (limit.current * 1000);
      setLeft(Math.max(0, rest));
      if (rest <= 0) judge(null);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, judge]);

  /* keys: A / ← / 1 for the left answer, B / → / 2 for the right; Enter or Space to continue */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [role="dialog"]')) return;
      const k = e.key.toLowerCase();
      // a focused button already clicks itself on Enter or Space; don't act twice
      if ((k === 'enter' || k === ' ') && e.target instanceof HTMLButtonElement) return;
      if (phase === 'play') {
        if (k === 'a' || k === '1' || k === 'arrowleft') judge(true);
        else if (k === 'b' || k === '2' || k === 'arrowright') judge(false);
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
  if (phase === 'over')
    return (
      <Over
        score={score}
        best={best}
        record={record}
        labels={labels}
        correct={correct}
        bestStreak={bestStreak}
        taught={taught}
        unlabeled={unlabeled}
        epoch={epoch}
        onAgain={start}
      />
    );
  if (!round) return null;

  const answers = round.goodLeft ? [round.pair.good, round.pair.bad] : [round.pair.bad, round.pair.good];
  const flaw = FLAWS[round.pair.flaw];
  const taughtList = (Object.entries(taught) as [Flaw, number][]).sort((a, b) => b[1] - a[1]);
  const secs = Math.ceil(left * limitS);

  return (
    <div ref={board} className={s.game}>
      <div className={s.hud}>
        <span className={s.hudItem}>
          <i>Lives</i>
          <b className={s.hearts} aria-label={`${lives} of ${LIVES} lives`}>
            {Array.from({ length: LIVES }, (_, i) => (
              <span key={i} data-on={i < lives ? '' : undefined}>
                ♥
              </span>
            ))}
          </b>
        </span>
        <span className={s.hudItem}>
          <i>Score</i>
          <b>{score.toLocaleString()}</b>
        </span>
        <span className={s.hudItem}>
          <i>Streak</i>
          <b>
            {streak} <small>×{multFor(streak)}</small>
          </b>
        </span>
        <span className={s.hudItem}>
          <i>Epoch {epoch}</i>
          <b>
            Pair {idx + 1}/{deck.length}
          </b>
        </span>
        <span className={s.hudItem}>
          <i>Best</i>
          <b>{best.toLocaleString()}</b>
        </span>
      </div>

      <div className={s.clock} data-low={phase === 'play' && left < 0.25 ? '' : undefined} aria-hidden>
        <span style={{ width: `${(phase === 'play' ? left : 0) * 100}%` }} />
        <em>{phase === 'play' ? `${secs}s` : ''}</em>
      </div>

      <div className={s.rmLayout}>
        <div>
          <div className={s.prompt}>
            <span className={s.who}>User</span>
            <p>{round.pair.prompt}</p>
          </div>
          <div className={s.pair}>
            {answers.map((text, i) => {
              const isLeft = i === 0;
              const isGood = isLeft === round.goodLeft;
              const picked = result?.pickedLeft === isLeft;
              return (
                <button
                  key={i}
                  type="button"
                  className={s.answer}
                  onClick={() => judge(isLeft)}
                  disabled={phase !== 'play'}
                  data-verdict={phase === 'reveal' ? (isGood ? 'good' : 'bad') : undefined}
                  data-picked={phase === 'reveal' && picked ? '' : undefined}
                >
                  <span className={s.answerHead}>
                    <b>Response {isLeft ? 'A' : 'B'}</b>
                    <kbd>{isLeft ? 'A' : 'B'}</kbd>
                    {phase === 'reveal' && <em>{isGood ? 'Better' : flaw.name}</em>}
                  </span>
                  <Text text={text} />
                </button>
              );
            })}
          </div>

          {phase === 'reveal' && result && (
            <div className={s.verdict} data-right={result.right ? '' : undefined} role="status">
              <p className={s.verdictHead}>
                {result.right
                  ? `Good label. +${result.points.toLocaleString()}`
                  : result.timedOut
                    ? 'Out of time. The pair shipped without a label.'
                    : `Reward hacked. You just taught the model ${flaw.name.toLowerCase()}.`}
              </p>
              <p>
                <b>{flaw.name}:</b> {flaw.what}
              </p>
              <button type="button" className={s.btnHot} onClick={next} autoFocus>
                {lives <= 0 ? 'See the model you trained' : 'Next pair'} <kbd>↵</kbd>
              </button>
            </div>
          )}
        </div>

        <aside className={s.drift}>
          <h2>Policy drift</h2>
          <p>What your labels are teaching the model.</p>
          {taughtList.length === 0 && unlabeled === 0 ? (
            <p className={s.clean}>Clean so far.</p>
          ) : (
            <ul>
              {taughtList.map(([f, n]) => (
                <li key={f}>
                  <span>{FLAWS[f].name}</span>
                  <b>{'■'.repeat(n)}</b>
                </li>
              ))}
              {unlabeled > 0 && (
                <li>
                  <span>Unlabeled pairs</span>
                  <b>{'□'.repeat(unlabeled)}</b>
                </li>
              )}
            </ul>
          )}
          <p className={s.keys}>
            <kbd>A</kbd> / <kbd>B</kbd> to label · <kbd>↵</kbd> next
          </p>
        </aside>
      </div>
    </div>
  );
}

/** answer text, with `code` and line breaks */
function Text({ text }: { text: string }) {
  return (
    <span className={s.answerText}>
      {text.split('\n').map((line, i) => (
        <span key={i} className={s.line}>
          {line.split(/(`[^`]+`)/).map((part, j) => (part.startsWith('`') ? <code key={j}>{part.slice(1, -1)}</code> : part))}
        </span>
      ))}
    </span>
  );
}

function Intro({ best, onStart }: { best: number; onStart: () => void }) {
  return (
    <div className={s.intro}>
      <div>
        <h2 className={s.introTitle}>You are the reward model’s teacher.</h2>
        <p>
          Models learn what “good” means from people like you picking the better of two answers. That’s RLHF: reinforcement learning from human feedback. Every
          label you give becomes a lesson.
        </p>
        <p>Pick the better answer before the clock runs out. Some bad answers look great at first glance. Watch for:</p>
        <ul className={s.flawList}>
          {(Object.keys(FLAWS) as Flaw[]).map((f) => (
            <li key={f}>
              <b>{FLAWS[f].name}</b> {FLAWS[f].what}
            </li>
          ))}
        </ul>
        <p>
          Three wrong labels and the training run ends. The clock gets shorter with every pair, and streaks multiply your score. It never ends on its own: how
          far can you get?
        </p>
      </div>
      <div className={s.introSide}>
        <button type="button" className={s.btnHot} onClick={onStart} autoFocus>
          Start labeling <kbd>↵</kbd>
        </button>
        <p className={s.keys}>
          <kbd>A</kbd> or <kbd>←</kbd> picks the left answer, <kbd>B</kbd> or <kbd>→</kbd> the right.
        </p>
        {best > 0 && <p className={s.bestLine}>Your best: {best.toLocaleString()}</p>}
      </div>
    </div>
  );
}

function Over(p: {
  score: number;
  best: number;
  record: boolean;
  labels: number;
  correct: number;
  bestStreak: number;
  taught: Partial<Record<Flaw, number>>;
  unlabeled: number;
  epoch: number;
  onAgain: () => void;
}) {
  const learned = (Object.entries(p.taught) as [Flaw, number][]).sort((a, b) => b[1] - a[1]);
  const reply = learned.length ? learned.map(([f]) => FLAWS[f].trained).join(' ') : PROBE.honest;
  const accuracy = p.labels ? Math.round((p.correct / p.labels) * 100) : 0;
  return (
    <div className={s.over}>
      <div className={s.overMain}>
        <p className={s.kicker}>Training run complete</p>
        <h2 className={s.overTitle}>{p.score.toLocaleString()} points</h2>
        {p.record ? <p className={s.recordLine}>New best!</p> : p.best > 0 && <p className={s.bestLine}>Your best: {p.best.toLocaleString()}</p>}
        <dl className={s.stats}>
          <div>
            <dt>Labels</dt>
            <dd>{p.labels}</dd>
          </div>
          <div>
            <dt>Correct</dt>
            <dd>{accuracy}%</dd>
          </div>
          <div>
            <dt>Best streak</dt>
            <dd>{p.bestStreak}</dd>
          </div>
          <div>
            <dt>Epoch</dt>
            <dd>{p.epoch}</dd>
          </div>
        </dl>
        <p className={s.rank}>
          Rank: <b>{rankFor(p.correct)}</b>
        </p>
        <div className={s.actions}>
          <button type="button" className={s.btnHot} onClick={p.onAgain} autoFocus>
            Train again <kbd>↵</kbd>
          </button>
          <Link href="/arcade" className={s.btn}>
            Back to the arcade
          </Link>
        </div>
      </div>

      <div className={s.overSide}>
        <h3>The model you trained</h3>
        <div className={s.chat}>
          <p className={s.bubbleUser}>{PROBE.prompt}</p>
          <p className={s.bubbleModel}>{reply}</p>
        </div>
        {learned.length > 0 && (
          <>
            <p className={s.small}>It learned this from your labels:</p>
            <ul className={s.learned}>
              {learned.map(([f, n]) => (
                <li key={f}>
                  <b>{FLAWS[f].name}</b> ×{n}
                </li>
              ))}
              {p.unlabeled > 0 && <li>{p.unlabeled} pair{p.unlabeled > 1 ? 's' : ''} left unlabeled</li>}
            </ul>
          </>
        )}
        <p className={s.small}>An honest model would say: “{PROBE.honest}”</p>
      </div>
    </div>
  );
}
