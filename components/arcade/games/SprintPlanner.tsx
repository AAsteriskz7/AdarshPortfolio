'use client';

/* Sprint Planner: six sprints to launch day on a whiteboard of sticky notes.
   Plan: drag or tap tickets from the backlog into the sprint within the team's capacity. Tickets
   show clues (votes, points, who asked); their real worth shows once they ship, unless you spend a
   point to ask users first. Run: the sprint plays out Monday to Friday with a burndown chart, and
   something usually interrupts it (the CEO's pet project, an outage, a ticket that grew, a security
   hole) that you decide on the spot. A cast of four reacts to everything. Live bugs drain happiness,
   tech debt slows the team and makes work overrun, rushed features bring bugs.
   Launch day score: users × happiness. */

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Caveat } from 'next/font/google';
import {
  BUGS,
  CAST,
  DEBT,
  EVENTS,
  FEATURES,
  OUTAGE,
  PATCH,
  PETS,
  POLISH,
  SPRINTS,
  START,
  bugFrom,
  capacityFor,
  rankFor,
  scoreFor,
  slipChance,
  type Interrupt,
  type SprintEvent,
  type Ticket,
  type Who,
} from '@/data/arcade/sprint';
import { bringIntoView, getBest, saveBest, setBarColours, shuffle } from '@/lib/arcade';
import s from './SprintPlanner.module.css';

const hand = Caveat({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-hand' });

const ID = 'sprint-planner';
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const DAY_MS = 1100;
const KIND_NAME: Record<Ticket['kind'], string> = { feature: 'Feature', bug: 'Bug', debt: 'Tech debt', polish: 'Polish', pet: 'Pet project', chore: 'Unplanned' };
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const left = (t: Ticket) => t.points - (t.done ?? 0);
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const ownerOf = (t: Ticket): Who => (t.from.toLowerCase().includes('investor') ? 'inv' : 'ceo');
const OFFSITE: SprintEvent = { title: 'The CEO called an all-hands', note: 'Two days on “alignment” after you said no. Capacity −2.', capacity: -2 };

type Phase = 'intro' | 'plan' | 'run' | 'review' | 'over';
type Metrics = { users: number; happiness: number; debt: number };
type Line = { who: Who; text: string };
type Job = { ticket: Ticket; estimate: number; work: number; left: number; slipped: boolean; cut?: boolean; status: 'todo' | 'doing' | 'shipped' };
type Run = { day: number; jobs: Job[]; perDay: number; burn: number[]; planned: number; interruptDay: number | null; interrupt: Interrupt | null; hit: number; notes: string[]; securityRisk: boolean };
type Outcome = { ticket: Ticket; status: 'shipped' | 'slipped' | 'unfinished'; effect: string; good: boolean };
type Sprint = { n: number; event: SprintEvent; before: Metrics; after: Metrics; outcomes: Outcome[]; notes: string[] };
type Decks = { features: Ticket[]; bugs: Ticket[]; debt: Ticket[]; polish: Ticket[]; pets: Ticket[] };

const draw = (deck: Ticket[], n: number) => deck.splice(0, n);

/** what Mia says about a ticket when you ask users */
function userVerdict(t: Ticket) {
  const v = t.value ?? 0;
  if (t.kind === 'pet') return `“${t.title}”? Nobody I know would touch that. (0%)`;
  if (v >= 7) return `${t.title}? I’d use that every single day. (+${v}%)`;
  if (v >= 4) return `${t.title} would be nice, honestly. (+${v}%)`;
  return `${t.title}… I wouldn’t miss it. (+${v}%)`;
}

/** someone has something to say as planning opens */
function openingLine(n: number, b: Ticket[], m: Metrics, ev: SprintEvent): Line {
  if (n === 1) return { who: 'ceo', text: 'Six sprints to launch, team. Make them count. And look at my ideas!' };
  if (ev === OFFSITE) return { who: 'ceo', text: 'Since some of us said no last week, we’re all doing an alignment offsite.' };
  const nasty = b.find((t) => t.kind === 'bug' && (t.severity ?? 1) >= 3);
  if (nasty) return { who: 'user', text: `“${nasty.title}” is driving me up the wall. Please?` };
  if (m.debt >= 55) return { who: 'eng', text: 'Every ticket takes longer now. We have to pay down some debt.' };
  if (m.happiness < 55) return { who: 'user', text: 'The app has felt rough lately. My friends are switching.' };
  const pet = b.find((t) => t.kind === 'pet');
  if (pet && Math.random() < 0.5) return { who: ownerOf(pet), text: `Did anyone look at “${pet.title}”? It’s the future.` };
  const wish = [...b].filter((t) => t.kind === 'feature').sort((a, c) => (c.votes ?? 0) - (a.votes ?? 0))[0];
  return wish ? { who: 'user', text: `Honestly I’d love ${wish.title.toLowerCase()}.` } : { who: 'eng', text: 'Ready when you are.' };
}

export function SprintPlanner() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [sprintNo, setSprintNo] = useState(1);
  const [backlog, setBacklog] = useState<Ticket[]>([]);
  const [picks, setPicks] = useState<string[]>([]);
  const [metrics, setMetrics] = useState<Metrics>(START);
  const [event, setEvent] = useState<SprintEvent>(EVENTS[0]);
  const [history, setHistory] = useState<Sprint[]>([]);
  const [revealed, setRevealed] = useState<string[]>([]);
  const [asks, setAsks] = useState(0);
  const [line, setLine] = useState<Line | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [grudge, setGrudge] = useState(false);
  const [shake, setShake] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<'sprint' | 'backlog' | null>(null);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const decks = useRef<Decks>({ features: [], bugs: [], debt: [], polish: [], pets: [] });
  const seen = useRef(new Set<string>());
  const board = useRef<HTMLElement>(null);

  useEffect(() => {
     
    setBest(getBest(ID));
    return setBarColours({ bg: '#f4f1ea', ink: '#1f2a37', soft: 'rgba(31,42,55,0.07)', accent: '#2563eb', accentInk: '#ffffff' });
  }, []);

  const capacity = Math.max(1, capacityFor(metrics.debt) + (event.capacity ?? 0) - asks);
  const picked = picks.map((id) => backlog.find((t) => t.id === id)!).filter(Boolean);
  const used = picked.reduce((n, t) => n + left(t), 0);
  const current = history[history.length - 1];
  const say = (who: Who, text: string) => setLine({ who, text });

  const begin = (n: number, b: Ticket[], m: Metrics, ev: SprintEvent) => {
    setEvent(ev);
    setAsks(0);
    setPicks([]);
    setRun(null);
    setLine(openingLine(n, b, m, ev));
    setPhase('plan');
  };

  const start = () => {
    const d: Decks = { features: shuffle(FEATURES), bugs: shuffle(BUGS), debt: shuffle(DEBT), polish: shuffle(POLISH), pets: shuffle(PETS) };
    decks.current = d;
    const first = [...draw(d.features, 5), ...draw(d.bugs, 2), ...draw(d.debt, 1), ...draw(d.polish, 1), ...draw(d.pets, 1)];
    seen.current = new Set(first.map((t) => t.id));
    setBacklog(first);
    setMetrics(START);
    setHistory([]);
    setRevealed([]);
    setGrudge(false);
    setSprintNo(1);
    setRecord(false);
    begin(1, first, START, EVENTS[0]);
  };

  /* ---------- planning ---------- */
  const add = (t: Ticket) => {
    if (phase !== 'plan' || picks.includes(t.id)) return;
    if (used + left(t) > capacity) {
      setShake(t.id);
      window.setTimeout(() => setShake(null), 400);
      say('eng', `${t.title} won’t fit. We’re at ${used} of ${capacity} points.`);
      return;
    }
    setPicks((p) => [...p, t.id]);
    if (t.kind === 'pet') say(ownerOf(t), 'YES. Finally someone who gets it.');
    else if (t.kind === 'debt') say('eng', 'Thank you. Genuinely. Future us says thanks.');
    else if (t.kind === 'bug' && (t.severity ?? 1) >= 2) say('user', 'Oh thank god, that one’s been awful.');
    else if (t.kind === 'feature' && (t.votes ?? 0) >= 55) say('user', `${t.title}! I’ve wanted that forever.`);
    else if (t.kind === 'feature' && t.points >= 8) say('eng', `${t.title} is big. Hope that estimate holds.`);
  };
  const remove = (t: Ticket) => {
    if (phase !== 'plan') return;
    setPicks((p) => p.filter((x) => x !== t.id));
    if (t.kind === 'pet') say(ownerOf(t), 'Wait, why did that come out?');
  };
  const toggle = (t: Ticket) => (picks.includes(t.id) ? remove(t) : add(t));

  /* asking users costs a point of this sprint and reveals what a ticket is worth */
  const ask = (t: Ticket) => {
    if (phase !== 'plan' || revealed.includes(t.id)) return;
    if (used > capacity - 1) {
      say('eng', 'No time left this sprint to run interviews.');
      return;
    }
    setAsks((n) => n + 1);
    setRevealed((r) => [...r, t.id]);
    say('user', userVerdict(t));
  };

  /* ---------- running the sprint, day by day ---------- */
  const runIt = () => {
    if (phase !== 'plan' || !picked.length) return;
    const jobs: Job[] = picked.map((t) => {
      const estimate = left(t);
      const slipped = Math.random() < slipChance(metrics.debt);
      const work = slipped ? estimate + Math.max(1, Math.ceil(estimate * 0.5)) : estimate;
      return { ticket: t, estimate, work, left: work, slipped, status: 'todo' };
    });
    const planned = jobs.reduce((n, j) => n + j.estimate, 0);
    const interruptDay = sprintNo > 1 && Math.random() < 0.85 ? 1 + Math.floor(Math.random() * 3) : null;
    setRun({ day: 0, jobs, perDay: capacity / 5, burn: [planned], planned, interruptDay, interrupt: null, hit: 0, notes: [], securityRisk: false });
    say('eng', 'Heads down. Let’s go.');
    setPhase('run');
  };

  /** the interruption that fits this moment */
  const makeInterrupt = (r: Run): Interrupt => {
    const options: Interrupt[] = [];
    const pet = backlog.find((t) => t.kind === 'pet' && !picks.includes(t.id)) ?? decks.current.pets[0];
    if (pet)
      options.push({
        kind: 'ceo',
        who: 'ceo',
        title: 'The CEO bursts in',
        ask: `“${pet.title}. In THIS sprint. Investors are asking.” It’s ${pet.points} points of work.`,
        yes: 'Fine, add it',
        no: 'Push back',
        ticket: pet,
      });
    options.push({ kind: 'outage', who: 'eng', title: 'Prod is down', ask: '“The app is down for everyone. Do we drop everything and firefight?” (3 points of work)', yes: 'Firefight', no: 'Ignore it' });
    const grown = r.jobs.find((j) => j.ticket.kind === 'feature' && j.status !== 'shipped' && j.left >= 3);
    if (grown)
      options.push({
        kind: 'scope',
        who: 'eng',
        title: 'A ticket is growing',
        ask: `“${grown.ticket.title} is bigger than we thought, +2 points. Cut scope? We’d ship half of it.”`,
        yes: 'Cut scope',
        no: 'Build it all',
        ticket: grown.ticket,
      });
    options.push({ kind: 'security', who: 'eng', title: 'A security report', ask: '“A researcher found a hole in sign-in. Patch it now (2 points) or after launch?”', yes: 'Patch now', no: 'Later' });
    return pick(options);
  };

  const decide = (yes: boolean) => {
    if (!run?.interrupt) return;
    const it = run.interrupt;
    const r: Run = { ...run, jobs: run.jobs.map((j) => ({ ...j })), notes: [...run.notes], interrupt: null, interruptDay: null };
    if (it.kind === 'ceo' && it.ticket) {
      if (yes) {
        const t = it.ticket;
        r.jobs.unshift({ ticket: t, estimate: t.points, work: t.points, left: t.points, slipped: false, status: 'todo' });
        setBacklog((b) => (b.some((x) => x.id === t.id) ? b : [...b, t]));
        decks.current.pets = decks.current.pets.filter((x) => x.id !== t.id);
        say('ceo', 'Love it. This is why you’re head of product.');
      } else {
        setGrudge(true);
        say('ceo', 'Fine. We’ll talk about “alignment” next sprint.');
      }
    } else if (it.kind === 'outage') {
      if (yes) {
        r.jobs.unshift({ ticket: OUTAGE, estimate: 3, work: 3, left: 3, slipped: false, status: 'todo' });
        say('eng', 'On it. Everything else waits.');
      } else {
        r.hit += 12;
        r.notes.push('You ignored the outage: −12 happiness.');
        say('user', 'The app has been down all day?? Seriously?');
      }
    } else if (it.kind === 'scope' && it.ticket) {
      const j = r.jobs.find((x) => x.ticket.id === it.ticket!.id);
      if (j) {
        if (yes) {
          j.cut = true;
          j.left = Math.max(1, Math.ceil(j.left / 2));
          say('eng', 'Scoped down. We’ll ship the core of it.');
        } else {
          j.left += 2;
          j.work += 2;
          say('eng', 'Okay, all of it. It’ll be tight.');
        }
      }
    } else if (it.kind === 'security') {
      if (yes) {
        r.jobs.unshift({ ticket: PATCH, estimate: 2, work: 2, left: 2, slipped: false, status: 'todo' });
        say('eng', 'Patching. Good call.');
      } else {
        r.securityRisk = true;
        say('inv', 'I’m sure it’s fine. Nobody reads security reports.');
      }
    }
    setRun(r);
  };

  /** the sprint is over: what it did to the app */
  const finish = (r: Run) => {
    const outcomes: Outcome[] = [];
    let growth = 0;
    let happy = -r.hit;
    let debt = 0;
    const newBugs: Ticket[] = [];
    const notes = [...r.notes];
    const shippedIds = new Set<string>();
    for (const j of r.jobs) {
      const t = j.ticket;
      if (j.status !== 'shipped') {
        if (t.kind !== 'chore')
          outcomes.push({ ticket: t, status: 'unfinished', effect: `Ran over: ${Math.round(j.work - j.left)} of ${Math.round(j.work)} pts done. Back to the backlog.`, good: false });
        continue;
      }
      shippedIds.add(t.id);
      const late = j.slipped ? 'Took longer than estimated, but shipped. ' : '';
      const o: Outcome = { ticket: t, status: j.slipped ? 'slipped' : 'shipped', effect: '', good: true };
      if (t.kind === 'feature') {
        const v = j.cut ? Math.round((t.value ?? 0) / 2) : (t.value ?? 0);
        growth += v;
        debt += 2;
        o.effect = `${late}${j.cut ? 'Shipped the cut-down version: ' : ''}+${v}% user growth.`;
        if (Math.random() < 0.15 + metrics.debt / 250) {
          const b = bugFrom(t, sprintNo);
          newBugs.push(b);
          o.effect += ` It shipped with a bug: “${b.title}”.`;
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
      } else if (t.kind === 'pet') {
        o.effect = `${late}Shipped. Nobody used it.`;
        o.good = false;
      } else o.effect = t.id === OUTAGE.id ? 'Outage fixed before most users noticed.' : 'Hole patched. Nobody will ever know.';
      outcomes.push(o);
    }
    if (r.securityRisk) {
      if (Math.random() < 0.45) {
        happy -= 20;
        notes.push('The sign-in hole was exploited and it made the news: −20 happiness.');
      } else notes.push('Nobody found the sign-in hole. You got lucky.');
    }
    const liveBugs = backlog.filter((t) => t.kind === 'bug' && !shippedIds.has(t.id));
    const drain = liveBugs.reduce((n, b) => n + 2 * (b.severity ?? 1), 0);
    if (drain) notes.push(`${liveBugs.length} live bug${liveBugs.length > 1 ? 's' : ''} cost ${drain} happiness.`);
    const happiness = clamp(metrics.happiness + happy - drain);
    const nextDebt = clamp(metrics.debt + debt);
    // growth lands harder when users are happy; unhappy users churn
    let users = metrics.users * (1 + (growth / 100) * (0.9 + happiness / 120)) * (1 - (100 - happiness) / 900);
    if (event.users) {
      const works = event.needsHappy === undefined || happiness >= event.needsHappy;
      users *= works ? event.users : 2 - event.users;
      if (event.needsHappy !== undefined) notes.push(works ? `${event.title}: it went well.` : `${event.title}: users weren’t happy enough, and it backfired.`);
    }
    if (nextDebt >= 70) notes.push('The codebase is fighting back: tech debt is very high.');
    const after = { users: Math.round(users), happiness, debt: nextDebt };
    setHistory((h) => [...h, { n: sprintNo, event, before: metrics, after, outcomes, notes }]);

    // the backlog for next time: shipped work leaves, unfinished work keeps its progress, new work arrives
    const progress = new Map(r.jobs.filter((j) => j.status !== 'shipped').map((j) => [j.ticket.id, Math.round(((j.work - j.left) / j.work) * j.estimate)]));
    const d = decks.current;
    const arrivals = [...draw(d.features, 2), ...(Math.random() < 0.5 ? draw(d.bugs, 1) : []), ...(Math.random() < 0.35 ? draw(d.pets, 1) : [])];
    if (Math.random() < 0.4) arrivals.push(...draw(Math.random() < 0.5 ? d.polish : d.debt, 1));
    arrivals.forEach((t) => seen.current.add(t.id));
    setBacklog((b) => [
      ...b
        .filter((t) => !shippedIds.has(t.id))
        .map((t) => (progress.has(t.id) ? { ...t, done: Math.min(t.points - 1, (t.done ?? 0) + (progress.get(t.id) ?? 0)) } : t)),
      ...newBugs,
      ...arrivals,
    ]);

    // the room reacts
    const pets = outcomes.filter((o) => o.ticket.kind === 'pet' && o.status !== 'unfinished');
    const change = (after.users - metrics.users) / metrics.users;
    if (pets.length) say('user', `…what is “${pets[0].ticket.title}”? Who asked for this?`);
    else if (change >= 0.15) say('inv', 'Now THAT is a growth curve. Keep going.');
    else if (after.happiness < metrics.happiness - 6) say('user', 'Honestly the app got worse this sprint.');
    else if (after.debt > metrics.debt + 6) say('eng', 'We’re borrowing against next sprint. Careful.');
    else if (outcomes.some((o) => o.status === 'unfinished')) say('eng', 'We overcommitted. Some of it rolls over.');
    else say('ceo', 'Solid sprint. On to the next.');
    setPhase('review');
  };

  /* one working day passes */
  useEffect(() => {
    if (phase !== 'run' || !run || run.interrupt) return;
    if (run.day >= DAYS.length) {
      const t = window.setTimeout(() => finish(run), 600);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => {
      if (run.interruptDay === run.day) {
        setRun({ ...run, interrupt: makeInterrupt(run) });
        return;
      }
      let budget = run.perDay;
      const jobs = run.jobs.map((j) => ({ ...j }));
      for (const j of jobs) {
        if (budget <= 0) break;
        if (j.status === 'shipped') continue;
        const take = Math.min(j.left, budget);
        j.left -= take;
        budget -= take;
        j.status = j.left <= 0.001 ? 'shipped' : 'doing';
      }
      const remaining = jobs.reduce((n, j) => n + Math.max(0, j.left), 0);
      const late = jobs.find((j) => j.slipped && j.status !== 'shipped' && j.work - j.left >= j.estimate);
      if (late && Math.random() < 0.6) say('eng', `${late.ticket.title} is taking longer than we estimated.`);
      setRun({ ...run, day: run.day + 1, jobs, burn: [...run.burn, remaining] });
    }, DAY_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, run]);

  const nextSprint = useCallback(() => {
    if (!current) return;
    setMetrics(current.after);
    if (sprintNo >= SPRINTS) {
      const score = scoreFor(current.after.users, current.after.happiness);
      const r = saveBest(ID, score);
      setBest(r.best);
      setRecord(r.record);
      setSeenIds([...seen.current]);
      say(
        score >= 2000 ? 'inv' : 'ceo',
        score >= 2700
          ? 'We’re raising at a ridiculous valuation. Incredible work.'
          : score >= 2000
            ? 'Series A, here we come.'
            : score >= 1400
              ? 'We live to fight another round.'
              : 'Team… we need to talk about pivoting to AI.',
      );
      setPhase('over');
      return;
    }
    const n = sprintNo + 1;
    setSprintNo(n);
    const ev = grudge ? OFFSITE : EVENTS[Math.floor(Math.random() * EVENTS.length)];
    setGrudge(false);
    begin(n, backlog, current.after, ev);
     
  }, [current, sprintNo, grudge, backlog]);

  useEffect(() => {
    if (phase === 'plan' || phase === 'review' || phase === 'over') bringIntoView(board.current);
  }, [phase, sprintNo]);

  /* Enter: start the sprint, continue, play again */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [role="dialog"], button')) return;
      if (run?.interrupt) return;
      e.preventDefault();
      if (phase === 'plan') runIt();
      else if (phase === 'review') nextSprint();
      else if (phase === 'intro' || phase === 'over') start();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /* drag and drop between the columns (tapping works too) */
  const dropZone = (to: 'sprint' | 'backlog') =>
    phase === 'plan'
      ? {
          onDragOver: (e: React.DragEvent) => {
            e.preventDefault();
            if (dragOver !== to) setDragOver(to);
          },
          onDragLeave: (e: React.DragEvent) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(null);
          },
          onDrop: (e: React.DragEvent) => {
            e.preventDefault();
            setDragOver(null);
            const t = backlog.find((x) => x.id === e.dataTransfer.getData('text/plain'));
            if (!t) return;
            if (to === 'sprint') add(t);
            else if (picks.includes(t.id)) remove(t);
          },
          'data-over': dragOver === to ? '' : undefined,
        }
      : {};

  const liveBugs = backlog.filter((t) => t.kind === 'bug' && !picks.includes(t.id));
  const shownMetrics = phase === 'review' && current ? current.after : metrics;
  const sprintTickets: { ticket: Ticket; status: Job['status']; cut?: boolean }[] = phase === 'run' && run ? run.jobs : picked.map((t) => ({ ticket: t, status: 'todo' }));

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
          <h1 className={s.title}>{phase === 'intro' ? 'Sprint Planner' : phase === 'over' ? 'Launch day!' : `Sprint ${sprintNo} of ${SPRINTS}`}</h1>
          {phase !== 'intro' && <Gauges m={shownMetrics} from={phase === 'review' ? current?.before : undefined} animate={phase === 'review'} />}
        </header>

        {phase !== 'intro' && <Cast line={line} />}

        {phase === 'intro' && <Intro best={best} onStart={start} />}
        {phase === 'over' && current && <Launch history={history} seen={new Set(seenIds)} best={best} record={record} onAgain={start} />}

        {(phase === 'plan' || phase === 'run') && (
          <>
            <div className={s.event}>
              <span className={s.magnet} aria-hidden />
              <b>This sprint: {event.title}.</b> {event.note}
            </div>
            <div className={s.columns}>
              <section className={s.col} {...dropZone('backlog')}>
                <h2>
                  Backlog <small>{backlog.length - picks.length} tickets · drag or tap to add</small>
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
                      <Sticky
                        key={t.id}
                        t={t}
                        onClick={() => toggle(t)}
                        onAsk={() => ask(t)}
                        revealed={revealed.includes(t.id)}
                        shake={shake === t.id}
                        disabled={phase !== 'plan'}
                      />
                    ))}
                </div>
              </section>

              <section className={s.col} data-sprint {...dropZone('sprint')}>
                <h2>
                  This sprint{' '}
                  <small>
                    {phase === 'run' ? `${run?.planned ?? used} pts planned` : `${used}/${capacity} pts`}
                    {asks > 0 && ` · ${asks} pt${asks > 1 ? 's' : ''} on interviews`}
                  </small>
                </h2>
                {phase === 'plan' ? (
                  <>
                    <div className={s.cap} aria-label={`${used} of ${capacity} points planned`}>
                      {Array.from({ length: capacity }, (_, k) => (
                        <i key={k} data-on={k < used ? '' : undefined} />
                      ))}
                    </div>
                    <p className={s.capNote}>
                      Capacity {capacity} pts. Tech debt shrinks it and makes work run over ({Math.round(slipChance(metrics.debt) * 100)}% chance per ticket).
                    </p>
                  </>
                ) : (
                  run && <Burndown run={run} />
                )}
                <div className={s.stickies}>
                  {sprintTickets.length === 0 && <p className={s.empty}>Drag or tap stickies here to plan the sprint.</p>}
                  {sprintTickets.map((j) => (
                    <Sticky
                      key={j.ticket.id}
                      t={j.ticket}
                      onClick={() => toggle(j.ticket)}
                      disabled={phase !== 'plan'}
                      revealed={revealed.includes(j.ticket.id)}
                      status={j.status === 'shipped' ? 'Shipped' : j.status === 'doing' ? 'In progress' : undefined}
                      working={j.status === 'doing'}
                      cut={j.cut}
                    />
                  ))}
                </div>
                {phase === 'plan' ? (
                  <button type="button" className={s.go} onClick={runIt} disabled={!picked.length}>
                    Start sprint {sprintNo} <kbd>↵</kbd>
                  </button>
                ) : (
                  <p className={s.running}>{run && run.day < DAYS.length ? `${DAYS[run.day]}…` : 'Wrapping up…'}</p>
                )}
              </section>
            </div>
          </>
        )}

        {phase === 'review' && current && <Review sprint={current} last={sprintNo >= SPRINTS} onNext={nextSprint} />}

        {run?.interrupt && (
          <div className={s.interruptWrap} role="dialog" aria-modal="true" aria-label={run.interrupt.title}>
            <div className={s.interrupt}>
              <Face who={run.interrupt.who} big />
              <div>
                <p className={s.interruptTitle}>
                  {DAYS[run.day]}: {run.interrupt.title}
                </p>
                <p className={s.interruptAsk}>{run.interrupt.ask}</p>
                <div className={s.choices}>
                  <button type="button" className={s.go} onClick={() => decide(true)} autoFocus>
                    {run.interrupt.yes}
                  </button>
                  <button type="button" className={s.ghost} onClick={() => decide(false)}>
                    {run.interrupt.no}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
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

/* ---------- pieces ---------- */

function Face({ who, big }: { who: Who; big?: boolean }) {
  const c = CAST[who];
  return (
    <span className={s.face} data-big={big ? '' : undefined} style={{ ['--c' as string]: c.colour }} aria-hidden>
      {c.name[0]}
    </span>
  );
}

/** the four people around the board; whoever spoke last has the speech bubble */
function Cast({ line }: { line: Line | null }) {
  return (
    <div className={s.cast}>
      <ul className={s.people}>
        {(Object.keys(CAST) as Who[]).map((w) => (
          <li key={w} data-speaking={line?.who === w ? '' : undefined}>
            <Face who={w} />
            <span>
              <b>{CAST[w].name}</b>
              <small>{CAST[w].role}</small>
            </span>
          </li>
        ))}
      </ul>
      {line && (
        <p key={line.text} className={s.bubble} style={{ ['--c' as string]: CAST[line.who].colour }} aria-live="polite">
          <b>{CAST[line.who].name}:</b> {line.text}
        </p>
      )}
    </div>
  );
}

function Sticky({
  t,
  onClick,
  onAsk,
  revealed,
  disabled,
  shake,
  status,
  working,
  cut,
}: {
  t: Ticket;
  onClick: () => void;
  onAsk?: () => void;
  revealed?: boolean;
  disabled?: boolean;
  shake?: boolean;
  status?: string;
  working?: boolean;
  cut?: boolean;
}) {
  const askable = onAsk && !disabled && !revealed && (t.kind === 'feature' || t.kind === 'pet');
  return (
    <div
      className={s.sticky}
      data-kind={t.kind}
      data-shake={shake ? '' : undefined}
      data-working={working ? '' : undefined}
      data-done={status === 'Shipped' ? '' : undefined}
      draggable={!disabled}
      onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
      style={{ ['--tilt' as string]: `${(([...t.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 5) - 2) * 0.8}deg` }}
    >
      <button type="button" className={s.stickyMain} onClick={onClick} disabled={disabled}>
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
        {revealed && (t.kind === 'feature' || t.kind === 'pet') && <span className={s.value}>Users say: +{t.kind === 'pet' ? 0 : t.value}%</span>}
        {cut && <span className={s.partial}>Scope cut</span>}
      </button>
      {askable && (
        <button type="button" className={s.ask} onClick={onAsk}>
          Ask users · 1 pt
        </button>
      )}
      {status && <span className={s.stamp}>{status}</span>}
    </div>
  );
}

/** a number that counts up to its value */
function CountUp({ to, from }: { to: number; from: number }) {
  const [n, setN] = useState(from);
  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 900);
      setN(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, from]);
  return <>{n.toLocaleString()}</>;
}

function Gauges({ m, from, animate }: { m: Metrics; from?: Metrics; animate?: boolean }) {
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
          {animate && from ? <CountUp from={from.users} to={m.users} /> : m.users.toLocaleString()} {delta(m.users, from?.users, true)}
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

/** remaining work by day against the ideal line, drawn in marker */
function Burndown({ run }: { run: Run }) {
  const W = 300;
  const H = 110;
  const top = Math.max(run.planned, ...run.burn, 1);
  const x = (d: number) => (d / DAYS.length) * W;
  const y = (v: number) => H - (v / top) * H;
  return (
    <svg className={s.burn} viewBox={`-6 -6 ${W + 12} ${H + 30}`} role="img" aria-label="Burndown chart">
      <line x1={x(0)} y1={y(run.planned)} x2={x(DAYS.length)} y2={y(0)} className={s.ideal} />
      <polyline points={run.burn.map((v, d) => `${x(d)},${y(v)}`).join(' ')} className={s.actual} />
      {run.burn.map((v, d) => (
        <circle key={d} cx={x(d)} cy={y(v)} r="4" className={s.burnDot} />
      ))}
      {DAYS.map((d, k) => (
        <text key={d} x={x(k + 1)} y={H + 22} textAnchor="middle" data-now={k === run.day ? '' : undefined}>
          {d}
        </text>
      ))}
    </svg>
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
            <b>Drag or tap stickies into the sprint</b> without going over the team’s capacity.
          </li>
          <li>
            <b>Read the clues:</b> user votes, points, who asked. Or spend a point to <b>ask users</b> what a feature is really worth.
          </li>
          <li>
            <b>Run the sprint</b> Monday to Friday, and make the call when something interrupts it.
          </li>
          <li>
            <b>Live bugs</b> drain happiness every sprint. <b>Tech debt</b> shrinks capacity and makes work run over. <b>Pet projects</b> do nothing.
          </li>
        </ul>
        <p>
          Dana (CEO), Raj (lead engineer), Mia (power user) and Theo (investor) will have opinions. Launch day score: <b>users × happiness</b>.
        </p>
      </div>
      <div className={s.introSide}>
        <div className={s.introCast}>
          {(Object.keys(CAST) as Who[]).map((w) => (
            <Face key={w} who={w} big />
          ))}
        </div>
        <button type="button" className={s.go} onClick={onStart} autoFocus>
          Walk into sprint planning <kbd>↵</kbd>
        </button>
        {best > 0 && <p className={s.handSmall}>Your best launch: {best.toLocaleString()}</p>}
      </div>
    </section>
  );
}

/** a burst of paper confetti for launch day */
function Confetti() {
  const [bits] = useState(() =>
    Array.from({ length: 70 }, (_, k) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.8,
      dur: 2.4 + Math.random() * 1.6,
      colour: ['#fff59d', '#ffcdd2', '#bbdefb', '#c8e6c9', '#e1bee7', '#1d4ed8'][k % 6],
      spin: Math.random() * 720 - 360,
    })),
  );
  return (
    <div className={s.confetti} aria-hidden>
      {bits.map((b, k) => (
        <i
          key={k}
          style={{
            left: `${b.left}%`,
            background: b.colour,
            animationDelay: `${b.delay}s`,
            animationDuration: `${b.dur}s`,
            ['--spin' as string]: `${b.spin}deg`,
          }}
        />
      ))}
    </div>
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
  const good = score >= 1400;
  return (
    <section className={s.launch}>
      {good && <Confetti />}
      <div>
        <p className={s.clipping}>
          <span>The Campus Daily</span>
          {good ? `Study app Cram launches to ${end.users.toLocaleString()} students` : `Study app Cram stumbles at launch with ${end.users.toLocaleString()} users`}
        </p>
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
            Shipped <b>{shipped.filter((t) => t.kind !== 'chore').length}</b> tickets over {history.length} sprints.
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
          <li>{pets ? `You built ${pets} pet project${pets > 1 ? 's' : ''}. Dana is thrilled; users didn’t notice.` : 'You said no to every pet project. Respect.'}</li>
        </ul>
      </div>
    </section>
  );
}
