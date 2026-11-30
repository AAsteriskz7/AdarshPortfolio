'use client';

/* Sprint Planner: six sprints to launch day on a whiteboard of sticky notes. Each sprint, tap
   tickets from the backlog into the sprint without going over the team's capacity, then run it.
   Tickets show clues (votes, points, who asked) but their real worth only shows once they ship.
   Live bugs drain happiness every sprint, tech debt slows the team and makes work overrun, pet
   projects do nothing, and rushed features bring new bugs. Score: users × happiness on launch day. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Caveat } from 'next/font/google';
import {
  BUGS,
  DEBT,
  EVENTS,
  FEATURES,
  PETS,
  POLISH,
  SPRINTS,
  START,
  bugFrom,
  capacityFor,
  rankFor,
  scoreFor,
  slipChance,
  type SprintEvent,
  type Ticket,
} from '@/data/arcade/sprint';
import { bringIntoView, getBest, saveBest, setBarColours, shuffle } from '@/lib/arcade';
import s from './SprintPlanner.module.css';

const hand = Caveat({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-hand' });

const ID = 'sprint-planner';
const KIND_NAME: Record<Ticket['kind'], string> = { feature: 'Feature', bug: 'Bug', debt: 'Tech debt', polish: 'Polish', pet: 'Pet project' };
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const left = (t: Ticket) => t.points - (t.done ?? 0);

type Phase = 'intro' | 'plan' | 'run' | 'review' | 'over';
type Metrics = { users: number; happiness: number; debt: number };
type Outcome = { ticket: Ticket; status: 'shipped' | 'slipped' | 'unfinished'; effect: string; good: boolean; spent?: number };
type Sprint = { n: number; event: SprintEvent; before: Metrics; after: Metrics; outcomes: Outcome[]; notes: string[]; newBugs: Ticket[]; capacity: number };
type Decks = { features: Ticket[]; bugs: Ticket[]; debt: Ticket[]; polish: Ticket[]; pets: Ticket[] };

const draw = (deck: Ticket[], n: number) => deck.splice(0, n);

/** runs one sprint: what ships, what slips, and what it does to the app */
function runSprint(picks: Ticket[], backlog: Ticket[], m: Metrics, event: SprintEvent, n: number): Sprint {
  const capacity = capacityFor(m.debt) + (event.capacity ?? 0);
  let used = 0;
  const outcomes: Outcome[] = [];
  const shipped: Ticket[] = [];
  for (const t of picks) {
    let work = left(t);
    const slipped = Math.random() < slipChance(m.debt);
    if (slipped) work += Math.max(1, Math.ceil(work * 0.5));
    if (used + work <= capacity) {
      used += work;
      shipped.push(t);
      outcomes.push({ ticket: t, status: slipped ? 'slipped' : 'shipped', effect: '', good: true });
    } else {
      const spent = Math.max(0, capacity - used);
      used = capacity;
      outcomes.push({
        ticket: t,
        status: 'unfinished',
        effect: `Ran over${slipped ? ' (it was bigger than it looked)' : ''}. ${spent} pts done, the rest goes back to the backlog.`,
        good: false,
        spent,
      });
    }
  }

  let growth = 0;
  let happy = 0;
  let debt = 0;
  const newBugs: Ticket[] = [];
  for (const o of outcomes) {
    if (o.status === 'unfinished') continue;
    const t = o.ticket;
    const late = o.status === 'slipped' ? 'Took longer than estimated, but shipped. ' : '';
    if (t.kind === 'feature') {
      growth += t.value ?? 0;
      debt += 2;
      o.effect = `${late}+${t.value}% user growth.`;
      if (Math.random() < 0.15 + m.debt / 250) {
        const b = bugFrom(t, n);
        newBugs.push(b);
        o.effect += ` Shipped with a bug: “${b.title}”.`;
      }
    } else if (t.kind === 'bug') {
      happy += 3 * (t.severity ?? 1);
      o.effect = `${late}Fixed. +${3 * (t.severity ?? 1)} happiness.`;
    } else if (t.kind === 'debt') {
      debt -= t.paydown ?? 0;
      o.effect = `${late}−${t.paydown} tech debt. The team speeds up.`;
    } else if (t.kind === 'polish') {
      happy += 4;
      o.effect = `${late}+4 happiness.`;
    } else {
      o.effect = `${late}Shipped. Nobody used it.`;
      o.good = false;
    }
  }
  const notes: string[] = [];
  const liveBugs = backlog.filter((t) => t.kind === 'bug' && !shipped.includes(t));
  const drain = liveBugs.reduce((n, b) => n + 2 * (b.severity ?? 1), 0);
  if (drain) notes.push(`${liveBugs.length} live bug${liveBugs.length > 1 ? 's' : ''} cost ${drain} happiness.`);
  const happiness = clamp(m.happiness + happy - drain);
  const nextDebt = clamp(m.debt + debt);
  // growth lands harder when users are happy; unhappy users churn
  let users = m.users * (1 + (growth / 100) * (0.9 + happiness / 120)) * (1 - (100 - happiness) / 900);
  if (event.users) {
    const works = event.needsHappy === undefined || happiness >= event.needsHappy;
    users *= works ? event.users : 2 - event.users;
    if (event.needsHappy !== undefined) notes.push(works ? `${event.title}: it went well.` : `${event.title}: users weren’t happy enough, and it backfired.`);
  }
  if (nextDebt >= 70) notes.push('The codebase is fighting back: tech debt is very high.');
  return {
    n,
    event,
    capacity,
    before: m,
    after: { users: Math.round(users), happiness, debt: nextDebt },
    outcomes,
    notes,
    newBugs,
  };
}

export function SprintPlanner() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [sprintNo, setSprintNo] = useState(1);
  const [backlog, setBacklog] = useState<Ticket[]>([]);
  const [picks, setPicks] = useState<string[]>([]);
  const [metrics, setMetrics] = useState<Metrics>(START);
  const [event, setEvent] = useState<SprintEvent>(EVENTS[0]);
  const [history, setHistory] = useState<Sprint[]>([]);
  const [shown, setShown] = useState(0); // outcomes revealed so far while the sprint runs
  const [shake, setShake] = useState<string | null>(null);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const decks = useRef<Decks>({ features: [], bugs: [], debt: [], polish: [], pets: [] });
  /** every feature that has been on the board, for the retro's "one that got away" */
  const seen = useRef(new Set<string>());
  const board = useRef<HTMLElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    return setBarColours({ bg: '#f4f1ea', ink: '#1f2a37', soft: 'rgba(31,42,55,0.07)', accent: '#2563eb', accentInk: '#ffffff' });
  }, []);

  const capacity = capacityFor(metrics.debt) + (event.capacity ?? 0);
  const picked = picks.map((id) => backlog.find((t) => t.id === id)!).filter(Boolean);
  const used = picked.reduce((n, t) => n + left(t), 0);
  const current = history[history.length - 1];

  const drawEvent = (n: number) => (n === 1 ? EVENTS[0] : EVENTS[Math.floor(Math.random() * EVENTS.length)]);

  const start = () => {
    const d: Decks = { features: shuffle(FEATURES), bugs: shuffle(BUGS), debt: shuffle(DEBT), polish: shuffle(POLISH), pets: shuffle(PETS) };
    decks.current = d;
    const first = [...draw(d.features, 5), ...draw(d.bugs, 2), ...draw(d.debt, 1), ...draw(d.polish, 1), ...draw(d.pets, 1)];
    seen.current = new Set(first.map((t) => t.id));
    setBacklog(first);
    setPicks([]);
    setMetrics(START);
    setHistory([]);
    setSprintNo(1);
    setEvent(drawEvent(1));
    setRecord(false);
    setPhase('plan');
  };

  const toggle = (t: Ticket) => {
    if (phase !== 'plan') return;
    if (picks.includes(t.id)) setPicks((p) => p.filter((x) => x !== t.id));
    else if (used + left(t) <= capacity) setPicks((p) => [...p, t.id]);
    else {
      setShake(t.id);
      window.setTimeout(() => setShake(null), 400);
    }
  };

  const runIt = () => {
    if (phase !== 'plan' || !picked.length) return;
    const result = runSprint(picked, backlog, metrics, event, sprintNo);
    setHistory((h) => [...h, result]);
    setShown(0);
    setPhase('run');
  };

  /* the sprint plays out one sticky at a time */
  useEffect(() => {
    if (phase !== 'run' || !current) return;
    if (shown >= current.outcomes.length) {
      const t = window.setTimeout(() => setPhase('review'), 700);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? 500 : 750);
    return () => window.clearTimeout(t);
  }, [phase, shown, current]);

  const nextSprint = useCallback(() => {
    if (!current) return;
    setMetrics(current.after);
    if (sprintNo >= SPRINTS) {
      const r = saveBest(ID, scoreFor(current.after.users, current.after.happiness));
      setBest(r.best);
      setRecord(r.record);
      setSeenIds([...seen.current]);
      setPhase('over');
      return;
    }
    // what's left, what came back unfinished, and what arrived this week
    const shippedIds = new Set(current.outcomes.filter((o) => o.status !== 'unfinished').map((o) => o.ticket.id));
    const unfinished = new Map(
      current.outcomes
        .filter((o) => o.status === 'unfinished')
        .map((o) => [o.ticket.id, { ...o.ticket, done: Math.min(o.ticket.points - 1, (o.ticket.done ?? 0) + (o.spent ?? 0)) }]),
    );
    const d = decks.current;
    const arrivals = [...draw(d.features, 2), ...(Math.random() < 0.5 ? draw(d.bugs, 1) : []), ...(Math.random() < 0.35 ? draw(d.pets, 1) : [])];
    if (Math.random() < 0.4) arrivals.push(...draw(Math.random() < 0.5 ? d.polish : d.debt, 1));
    arrivals.forEach((t) => seen.current.add(t.id));
    setBacklog((b) => [...b.filter((t) => !shippedIds.has(t.id)).map((t) => unfinished.get(t.id) ?? t), ...current.newBugs, ...arrivals]);
    setPicks([]);
    setSprintNo((n) => n + 1);
    setEvent(drawEvent(sprintNo + 1));
    setPhase('plan');
  }, [current, sprintNo]);

  useEffect(() => {
    if (phase === 'plan' || phase === 'review' || phase === 'over') bringIntoView(board.current);
  }, [phase, sprintNo]);

  /* Enter: start the sprint, continue, play again */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [role="dialog"], button')) return;
      e.preventDefault();
      if (phase === 'plan') runIt();
      else if (phase === 'review') nextSprint();
      else if (phase === 'intro' || phase === 'over') start();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const liveBugs = backlog.filter((t) => t.kind === 'bug' && !picks.includes(t.id));
  const shownMetrics = phase === 'review' && current ? current.after : metrics;

  return (
    <div className={`${s.room} ${hand.variable}`}>
      <div className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <span className={s.product}>Cram · the study app · product team</span>
      </div>

      <main ref={board} className={s.board}>
        <header className={s.boardHead}>
          <h1 className={s.title}>
            {phase === 'intro' ? 'Sprint Planner' : phase === 'over' ? 'Launch day!' : `Sprint ${sprintNo} of ${SPRINTS}`}
          </h1>
          {phase !== 'intro' && <Gauges m={shownMetrics} from={phase === 'review' ? current?.before : undefined} />}
        </header>

        {phase === 'intro' && <Intro best={best} onStart={start} />}
        {phase === 'over' && <Launch history={history} seen={new Set(seenIds)} best={best} record={record} onAgain={start} />}

        {(phase === 'plan' || phase === 'run') && (
          <>
            <div className={s.event}>
              <span className={s.magnet} aria-hidden />
              <b>This sprint: {event.title}.</b> {event.note}
            </div>
            <div className={s.columns}>
              <section className={s.col}>
                <h2>
                  Backlog <small>{backlog.length - picks.length} tickets · tap to add</small>
                </h2>
                {liveBugs.length > 0 && phase === 'plan' && (
                  <p className={s.warn}>
                    {liveBugs.length} live bug{liveBugs.length > 1 ? 's' : ''} will cost {liveBugs.reduce((n, b) => n + 2 * (b.severity ?? 1), 0)} happiness at the end of
                    this sprint unless fixed.
                  </p>
                )}
                <div className={s.stickies}>
                  {backlog
                    .filter((t) => !picks.includes(t.id))
                    .map((t) => (
                      <Sticky key={t.id} t={t} onClick={() => toggle(t)} shake={shake === t.id} disabled={phase !== 'plan'} />
                    ))}
                </div>
              </section>

              <section className={s.col} data-sprint>
                <h2>
                  This sprint{' '}
                  <small>
                    {used}/{capacity} pts
                  </small>
                </h2>
                <div className={s.cap} aria-label={`${used} of ${capacity} points planned`}>
                  {Array.from({ length: capacity }, (_, k) => (
                    <i key={k} data-on={k < used ? '' : undefined} />
                  ))}
                </div>
                <p className={s.capNote}>
                  Team capacity {capacityFor(metrics.debt)} pts{event.capacity ? ` ${event.capacity > 0 ? '+' : '−'} ${Math.abs(event.capacity)} this sprint` : ''}. Tech debt
                  shrinks it and makes work run over ({Math.round(slipChance(metrics.debt) * 100)}% chance per ticket).
                </p>
                <div className={s.stickies}>
                  {picked.length === 0 && <p className={s.empty}>Tap stickies in the backlog to plan the sprint.</p>}
                  {picked.map((t, k) => {
                    const o = phase === 'run' && current && k < shown ? current.outcomes[k] : null;
                    return (
                      <Sticky key={t.id} t={t} onClick={() => toggle(t)} disabled={phase !== 'plan'} status={o?.status} running={phase === 'run' && k === shown} />
                    );
                  })}
                </div>
                {phase === 'plan' ? (
                  <button type="button" className={s.go} onClick={runIt} disabled={!picked.length}>
                    Start sprint {sprintNo} <kbd>↵</kbd>
                  </button>
                ) : (
                  <p className={s.running}>Sprint in progress…</p>
                )}
              </section>
            </div>
          </>
        )}

        {phase === 'review' && current && <Review sprint={current} last={sprintNo >= SPRINTS} onNext={nextSprint} />}
      </main>

      {phase === 'plan' && (
        <div className={s.dock}>
          <span>
            <b>
              {used}/{capacity}
            </b>{' '}
            pts planned
          </span>
          <button type="button" className={s.go} onClick={runIt} disabled={!picked.length}>
            Start sprint
          </button>
        </div>
      )}
    </div>
  );
}

function Sticky({
  t,
  onClick,
  disabled,
  shake,
  status,
  running,
}: {
  t: Ticket;
  onClick: () => void;
  disabled?: boolean;
  shake?: boolean;
  status?: Outcome['status'];
  running?: boolean;
}) {
  return (
    <button
      type="button"
      className={s.sticky}
      data-kind={t.kind}
      data-shake={shake ? '' : undefined}
      data-status={status}
      data-running={running ? '' : undefined}
      onClick={onClick}
      disabled={disabled}
      style={{ ['--tilt' as string]: `${(([...t.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 5) - 2) * 0.8}deg` }}
    >
      <span className={s.kind}>
        {KIND_NAME[t.kind]}
        {t.severity ? ` ${'!'.repeat(t.severity)}` : ''}
      </span>
      <span className={s.ticketTitle}>{t.title}</span>
      <span className={s.meta}>
        <span className={s.pts}>{left(t)}</span>
        {t.votes !== undefined && <span>▲ {t.votes}</span>}
        <span className={s.from}>{t.from}</span>
      </span>
      {t.done ? <span className={s.partial}>{t.done} pts already done</span> : null}
      {status && <span className={s.stamp}>{status === 'unfinished' ? 'Ran over' : status === 'slipped' ? 'Shipped late' : 'Shipped'}</span>}
    </button>
  );
}

function Gauges({ m, from }: { m: Metrics; from?: Metrics }) {
  /** the change since the sprint started; for tech debt, going down is the good direction */
  const delta = (a: number, b?: number, pct = false, lowerIsBetter = false) => {
    if (b === undefined || a === b) return null;
    const d = pct ? Math.round(((a - b) / b) * 100) : a - b;
    return <em data-good={(d > 0) !== lowerIsBetter ? '' : undefined}>{`${d > 0 ? '+' : ''}${d}${pct ? '%' : ''}`}</em>;
  };
  return (
    <dl className={s.gauges}>
      <div>
        <dt>Users</dt>
        <dd>
          {m.users.toLocaleString()} {delta(m.users, from?.users, true)}
        </dd>
      </div>
      <div>
        <dt>Happiness</dt>
        <dd>
          {m.happiness} {delta(m.happiness, from?.happiness)}
        </dd>
        <span className={s.meter} style={{ ['--v' as string]: `${m.happiness}%` }} data-tone="happy" />
      </div>
      <div>
        <dt>Tech debt</dt>
        <dd>
          {m.debt} {delta(m.debt, from?.debt, false, true)}
        </dd>
        <span className={s.meter} style={{ ['--v' as string]: `${m.debt}%` }} data-tone="debt" />
      </div>
    </dl>
  );
}

function Review({ sprint, last, onNext }: { sprint: Sprint; last: boolean; onNext: () => void }) {
  return (
    <section className={s.review}>
      <h2 className={s.reviewTitle}>Sprint {sprint.n} review</h2>
      <ul className={s.outcomes}>
        {sprint.outcomes.map((o) => (
          <li key={o.ticket.id} data-good={o.good ? '' : undefined}>
            <span className={s.dot} data-kind={o.ticket.kind} aria-hidden />
            <div>
              <b>{o.ticket.title}</b>
              <p>{o.effect}</p>
            </div>
          </li>
        ))}
      </ul>
      {sprint.notes.length > 0 && (
        <ul className={s.notes}>
          {sprint.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      <button type="button" className={s.go} onClick={onNext} autoFocus>
        {last ? 'Launch!' : `Plan sprint ${sprint.n + 1}`} <kbd>↵</kbd>
      </button>
    </section>
  );
}

function Intro({ best, onStart }: { best: number; onStart: () => void }) {
  return (
    <section className={s.intro}>
      <div className={s.introNote}>
        <p className={s.handBig}>You’re the new head of product.</p>
        <p>
          Cram, a study app for students, launches in six sprints. Your job: decide what the team builds. There’s always too much to do and never enough sprint.
        </p>
        <ul>
          <li>
            <b>Tap stickies into the sprint</b> without going over the team’s capacity.
          </li>
          <li>
            <b>Read the clues:</b> user votes, story points, who asked. A ticket’s real worth only shows once it ships.
          </li>
          <li>
            <b>Live bugs</b> drain happiness every sprint until you fix them.
          </li>
          <li>
            <b>Tech debt</b> shrinks your capacity and makes work run over. Rushed features bring new bugs.
          </li>
          <li>
            <b>Pet projects</b> from the CEO and investors cost points and do nothing. Say no.
          </li>
        </ul>
        <p>
          Launch day score: <b>users × happiness</b>.
        </p>
      </div>
      <div className={s.introSide}>
        <button type="button" className={s.go} onClick={onStart} autoFocus>
          Walk into sprint planning <kbd>↵</kbd>
        </button>
        {best > 0 && <p className={s.handSmall}>Your best launch: {best.toLocaleString()}</p>}
      </div>
    </section>
  );
}

function Launch({ history, seen, best, record, onAgain }: { history: Sprint[]; seen: Set<string>; best: number; record: boolean; onAgain: () => void }) {
  const end = history[history.length - 1].after;
  const score = scoreFor(end.users, end.happiness);
  const series = [START.users, ...history.map((h) => h.after.users)];
  const W = 420;
  const H = 150;
  const max = Math.max(...series) * 1.1;
  const pts = series.map((u, k) => `${(k / (series.length - 1)) * W},${H - (u / max) * H}`).join(' ');
  const shipped = history.flatMap((h) => h.outcomes.filter((o) => o.status !== 'unfinished').map((o) => o.ticket));
  const pets = shipped.filter((t) => t.kind === 'pet').length;
  const bestShip = shipped.filter((t) => t.kind === 'feature').sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0];
  const shippedIds = new Set(shipped.map((t) => t.id));
  const missed = FEATURES.filter((f) => seen.has(f.id) && !shippedIds.has(f.id)).sort((a, b) => (b.value ?? 0) - (a.value ?? 0))[0];
  return (
    <section className={s.launch}>
      <div>
        <p className={s.handBig}>
          {score.toLocaleString()} <small>launch score</small>
        </p>
        <p>
          {end.users.toLocaleString()} users × {end.happiness}% happy. {record ? 'A new best launch!' : best > 0 ? `Your best: ${best.toLocaleString()}.` : ''}
        </p>
        <p className={s.rank}>
          Outcome: <b>{rankFor(score)}</b>
        </p>
        <svg className={s.chart} viewBox={`-10 -10 ${W + 20} ${H + 40}`} role="img" aria-label="Users over the six sprints">
          <polyline points={pts} />
          {series.map((u, k) => (
            <g key={k}>
              <circle cx={(k / (series.length - 1)) * W} cy={H - (u / max) * H} r="4" />
              <text x={(k / (series.length - 1)) * W} y={H + 22} textAnchor="middle">
                {k === 0 ? 'start' : `S${k}`}
              </text>
            </g>
          ))}
        </svg>
        <div className={s.actions}>
          <button type="button" className={s.go} onClick={onAgain} autoFocus>
            Run it back <kbd>↵</kbd>
          </button>
          <Link href="/arcade" className={s.ghost}>
            Back to the arcade
          </Link>
        </div>
      </div>
      <div className={s.retro}>
        <h2>Retro</h2>
        <ul>
          <li>
            Shipped <b>{shipped.length}</b> tickets over {history.length} sprints.
          </li>
          {bestShip && (
            <li>
              Best call: <b>{bestShip.title}</b> (+{bestShip.value}% growth).
            </li>
          )}
          {missed && (
            <li>
              The one that got away: <b>{missed.title}</b> was worth +{missed.value}%.
            </li>
          )}
          <li>
            Tech debt finished at <b>{end.debt}</b>
            {end.debt >= 60 ? ': the next team will not thank you.' : end.debt <= 25 ? ': a clean handover.' : '.'}
          </li>
          <li>{pets ? `You built ${pets} pet project${pets > 1 ? 's' : ''}. The CEO is thrilled; users didn’t notice.` : 'You said no to every pet project. Respect.'}</li>
        </ul>
      </div>
    </section>
  );
}
