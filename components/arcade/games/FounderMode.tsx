'use client';

/* Founder Mode: $50k and twelve months to find product-market fit. Each month you get a hand of
   cards and three hours of founder time to spend on them: talk to users, ship features, run a
   launch, hire, raise money, cut costs or pivot. The idea itself has a hidden quality: talking to
   users tells you how good it is, and a pivot draws a new one. Every month cash burns, users grow
   or churn with retention, and a random event hits. Reach 100% product-market fit to win early;
   run out of cash and it's over. Every company and number here is made up for the game. */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, saveBest, setBarColours, shuffle } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './FounderMode.module.css';

const ID = 'founder-mode';
const MONTHS = 12;
const IDEAS = [
  'a group-chat app for roommates’ chores',
  'AI flashcards from your lecture slides',
  'a marketplace for used lab equipment',
  'a budgeting app for freelancers',
  'a booking tool for barbershops',
  'a plant-care app that reads soil sensors',
  'an inbox for every job application you send',
  'a study-room finder for campus libraries',
];

interface Co {
  month: number;
  cash: number;
  team: number;
  burnCut: number;
  users: number;
  retention: number;
  insight: number;
  /** hidden: how good the idea really is, 0.25–0.95 */
  fit: number;
  idea: string;
  pmf: number;
  hours: number;
  log: { month: number; text: string; tone: 'good' | 'bad' | 'info' }[];
  raised: number;
  pivots: number;
}
type CardId = 'talk' | 'ship' | 'launch' | 'outreach' | 'hire' | 'raise' | 'cut' | 'onboard' | 'pivot';
interface Card {
  id: CardId;
  name: string;
  cost: number;
  what: string;
  money?: number;
}
const CARDS: Record<CardId, Card> = {
  talk: { id: 'talk', name: 'Talk to users', cost: 1, what: 'Learn what they actually want. Makes every feature better.' },
  ship: { id: 'ship', name: 'Ship a feature', cost: 2, what: 'Raises retention, more if you’ve talked to users.' },
  launch: { id: 'launch', name: 'Launch', cost: 1, money: 3000, what: 'Costs $3k. Lots of new users if people stick around.' },
  outreach: { id: 'outreach', name: 'Cold outreach', cost: 1, what: 'A handful of new users, for free.' },
  hire: { id: 'hire', name: 'Hire an engineer', cost: 1, what: '+1 hour every month, +$6k burn.' },
  raise: { id: 'raise', name: 'Pitch investors', cost: 2, what: 'Money, if your numbers are good. Usually a no.' },
  cut: { id: 'cut', name: 'Cut costs', cost: 1, what: 'Burn −20%. The team grumbles.' },
  onboard: { id: 'onboard', name: 'Fix onboarding', cost: 1, what: 'A small, reliable bump to retention.' },
  pivot: { id: 'pivot', name: 'Pivot', cost: 2, what: 'A new idea. Users and retention mostly reset.' },
};
const burnOf = (c: Co) => Math.round((2500 + (c.team - 1) * 6000) * (1 - c.burnCut));
const hoursOf = (c: Co) => 3 + (c.team - 1);
const pmfOf = (c: Co) => Math.max(0, Math.min(100, Math.round(c.retention * c.fit * 1.9 + Math.min(32, Math.sqrt(c.users) * 0.9))));

/** what users say when you talk to them, depending on how good the idea really is */
function feedback(fit: number) {
  if (fit > 0.75) return pick(['“I’d be very sad if this went away.”', '“Can I pay for this already?”', '“I told my whole team about it.”']);
  if (fit > 0.55) return pick(['“It’s useful. Mostly.”', '“I’d use it if it did one more thing.”', '“Nice, but not a must-have yet.”']);
  if (fit > 0.4) return pick(['“I forgot I signed up.”', '“It’s fine? I guess?”', '“I don’t really have this problem.”']);
  return pick(['“Why would anyone need this?”', '“I already use a spreadsheet for that.”', '“…what does it do again?”']);
}
const pick = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];

type Event = { text: string; tone: 'good' | 'bad'; apply: (c: Co) => void };
const EVENTS: Event[] = [
  { text: 'A blog post about you goes viral.', tone: 'good', apply: (c) => (c.users += 150 + c.users * 0.4) },
  { text: 'A competitor raises $20M and copies your landing page.', tone: 'bad', apply: (c) => (c.users *= 0.85) },
  { text: 'Your cloud bill doubles for a month.', tone: 'bad', apply: (c) => (c.cash -= 3500) },
  { text: 'A big customer signs a pilot.', tone: 'good', apply: (c) => (c.cash += 6000) },
  { text: 'Your best user writes you a glowing review.', tone: 'good', apply: (c) => (c.retention += 3) },
  { text: 'Outage during a launch week.', tone: 'bad', apply: (c) => (c.retention -= 4) },
  { text: 'You win a small startup grant.', tone: 'good', apply: (c) => (c.cash += 10000) },
  { text: 'A co-worker quits to join big tech.', tone: 'bad', apply: (c) => (c.team = Math.max(1, c.team - 1)) },
  { text: 'A quiet month. You get some sleep.', tone: 'good', apply: () => {} },
];

function fresh(): Co {
  return {
    month: 1,
    cash: 50000,
    team: 1,
    burnCut: 0,
    users: 0,
    retention: 12,
    insight: 0,
    fit: 0.25 + Math.random() * 0.6,
    idea: pick(IDEAS),
    pmf: 0,
    hours: 3,
    log: [],
    raised: 0,
    pivots: 0,
  };
}
function deal(c: Co): CardId[] {
  const pool: CardId[] = ['talk', 'talk', 'ship', 'ship', 'launch', 'outreach', 'onboard', 'cut', 'raise', 'hire', 'pivot'];
  if (c.users < 50) pool.push('outreach');
  return shuffle(pool).slice(0, 5);
}

type Phase = 'intro' | 'month' | 'over';

export function FounderMode() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [co, setCo] = useState<Co>(fresh);
  const [hand, setHand] = useState<CardId[]>([]);
  const [played, setPlayed] = useState<number[]>([]);
  const [ending, setEnding] = useState<{ won: boolean; why: string; score: number } | null>(null);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const board = useRef<HTMLElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBest(getBest(ID));
    setMute(isMuted());
    return setBarColours({ bg: '#1b1714', ink: '#f1e9dc', soft: 'rgba(241,233,220,0.08)', accent: '#ff8a4c', accentInk: '#1b1714' });
  }, []);

  useEffect(() => {
    if (phase !== 'intro') bringIntoView(board.current);
  }, [phase]);

  const say = (c: Co, text: string, tone: 'good' | 'bad' | 'info') => {
    c.log = [{ month: c.month, text, tone }, ...c.log].slice(0, 30);
  };

  const start = () => {
    const c = fresh();
    say(c, `Day one. You’re building ${c.idea}.`, 'info');
    setCo(c);
    setHand(deal(c));
    setPlayed([]);
    setEnding(null);
    setRecord(false);
    setPhase('month');
    sfx('click');
  };

  const play = (k: number) => {
    const id = hand[k];
    const card = CARDS[id];
    if (played.includes(k) || card.cost > co.hours || (card.money ?? 0) > co.cash) return;
    const c: Co = { ...co, log: [...co.log] };
    c.hours -= card.cost;
    switch (id) {
      case 'talk': {
        c.insight = Math.min(100, c.insight + 15);
        say(c, `Users say: ${feedback(c.fit)}`, 'info');
        break;
      }
      case 'ship': {
        const gain = Math.round(3 + (c.insight / 100) * 9 * (0.5 + c.fit));
        c.retention = Math.min(65, c.retention + gain);
        say(c, `Shipped a feature. Retention +${gain}%.`, 'good');
        break;
      }
      case 'launch': {
        c.cash -= 3000;
        const n = Math.round((120 + Math.random() * 120) * (0.4 + c.retention / 40));
        c.users += n;
        say(c, `Launch: +${n} users.`, 'good');
        break;
      }
      case 'outreach': {
        const n = 15 + Math.round(Math.random() * 25);
        c.users += n;
        say(c, `Cold emails: +${n} users.`, 'good');
        break;
      }
      case 'hire': {
        c.team += 1;
        say(c, `Hired engineer #${c.team - 1}. More hours, higher burn.`, 'info');
        break;
      }
      case 'cut': {
        c.burnCut = Math.min(0.5, c.burnCut + 0.2);
        c.retention = Math.max(0, c.retention - 1);
        say(c, 'Cut costs. Burn down 20%.', 'info');
        break;
      }
      case 'onboard': {
        c.retention = Math.min(65, c.retention + 3);
        say(c, 'Fixed onboarding. Retention +3%.', 'good');
        break;
      }
      case 'raise': {
        const pmf = pmfOf(c);
        const chance = pmf >= 50 ? 0.8 : pmf >= 30 ? 0.45 : 0.15;
        if (Math.random() < chance) {
          const amt = Math.round((20000 + pmf * 1500) / 1000) * 1000;
          c.cash += amt;
          c.raised += amt;
          say(c, `Investors said yes: +$${amt.toLocaleString()}.`, 'good');
          sfx('coin');
        } else say(c, pick(['Investors: “Come back when you have traction.”', 'Investors: “Love it. Not for us.”', 'Investors: “Who else is in the round?”']), 'bad');
        break;
      }
      case 'pivot': {
        c.fit = 0.25 + Math.random() * 0.6;
        c.idea = pick(IDEAS.filter((x) => x !== c.idea));
        c.users = Math.round(c.users * 0.25);
        c.retention = Math.round(c.retention * 0.5);
        c.insight = Math.round(c.insight * 0.5);
        c.pivots += 1;
        say(c, `Pivoted. Now building ${c.idea}.`, 'info');
        break;
      }
    }
    c.pmf = pmfOf(c);
    setCo(c);
    setPlayed([...played, k]);
    setFlash(id);
    sfx(id === 'pivot' ? 'zap' : 'build');
  };

  const end = (c: Co, won: boolean, why: string) => {
    const score = Math.round(won ? 10000 + c.cash / 5 + c.users * 2 + (MONTHS - c.month) * 800 : c.users + c.pmf * 60 + Math.max(0, c.cash) / 20);
    const r = saveBest(ID, score);
    setBest(r.best);
    setRecord(r.record);
    setEnding({ won, why, score });
    setCo(c);
    setPhase('over');
    sfx(won ? 'win' : 'bad');
  };

  /** the month ends: burn, growth, churn, an event, then the next hand */
  const nextMonth = () => {
    const c: Co = { ...co, log: [...co.log] };
    const burn = burnOf(c);
    c.cash -= burn;
    const growth = Math.round(c.users * (c.retention / 100) * 0.35);
    const churn = Math.round(c.users * (1 - c.retention / 100) * 0.22);
    c.users = Math.max(0, c.users + growth - churn);
    const ev = pick(EVENTS);
    ev.apply(c);
    c.users = Math.round(c.users);
    c.retention = Math.max(0, Math.min(65, c.retention));
    say(c, `Month ${c.month} closes: −$${burn.toLocaleString()} burn, ${growth - churn >= 0 ? '+' : ''}${growth - churn} users. ${ev.text}`, ev.tone);
    c.pmf = pmfOf(c);
    if (c.pmf >= 100) return end(c, true, `Product-market fit in month ${c.month}. Users are pulling the product out of your hands.`);
    if (c.cash <= 0) return end(c, false, `Out of runway in month ${c.month}.`);
    if (c.month >= MONTHS) return end(c, c.pmf >= 80, c.pmf >= 80 ? 'Twelve months in, and it’s working. Close enough to fit.' : 'Twelve months, and it’s not quite there yet.');
    c.month += 1;
    c.hours = hoursOf(c);
    setCo(c);
    setHand(deal(c));
    setPlayed([]);
    sfx('wave');
  };

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 500);
    return () => clearTimeout(t);
  }, [flash]);

  /* keys: 1–5 play a card, Enter ends the month */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
      if (phase !== 'month') {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          start();
        }
        return;
      }
      const n = Number(e.key);
      if (n >= 1 && n <= hand.length) play(n - 1);
      else if (e.key === 'Enter') nextMonth();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const runway = co.cash / Math.max(1, burnOf(co));

  return (
    <div className={s.room}>
      <header className={s.top}>
        <Link href="/arcade" className={s.back}>
          ← Arcade
        </Link>
        <h1 className={s.title}>Founder Mode</h1>
        <dl className={s.readout}>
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

      <main ref={board} className={s.desk}>
        {phase === 'intro' && (
          <section className={s.card}>
            <h2>$50k. Twelve months. Find product-market fit.</h2>
            <ol className={s.steps}>
              <li>Each month, spend your hours on cards</li>
              <li>Talk to users: they tell you if the idea is any good</li>
              <li>Hit 100% fit before the money runs out</li>
            </ol>
            <button type="button" className={s.go} onClick={start}>
              Quit your job
            </button>
            {best > 0 && <p className={s.small}>Your best: {best.toLocaleString()}</p>}
          </section>
        )}

        {phase === 'month' && (
          <section className={s.game}>
            <div className={s.stats}>
              <div>
                <small>Month</small>
                <b>
                  {co.month}
                  <span>/12</span>
                </b>
              </div>
              <div>
                <small>Cash</small>
                <b data-low={runway < 2 ? '' : undefined}>${Math.round(co.cash / 1000)}k</b>
                <em>{runway < 12 ? `${runway.toFixed(1)} months left` : 'plenty of runway'}</em>
              </div>
              <div>
                <small>Users</small>
                <b>{co.users.toLocaleString()}</b>
              </div>
              <div>
                <small>Retention</small>
                <b>{Math.round(co.retention)}%</b>
              </div>
            </div>
            <div className={s.pmf}>
              <span>Product-market fit</span>
              <i>
                <b style={{ width: `${co.pmf}%` }} />
              </i>
              <strong>{co.pmf}%</strong>
            </div>
            <p className={s.idea}>
              Building <b>{co.idea}</b> · team of {co.team} · burn ${burnOf(co).toLocaleString()}/mo
            </p>

            <div className={s.hours}>
              Founder time this month:{' '}
              {Array.from({ length: hoursOf(co) }, (_, i) => (
                <i key={i} data-used={i >= co.hours ? '' : undefined} />
              ))}
            </div>
            <div className={s.hand}>
              {hand.map((id, k) => {
                const c = CARDS[id];
                const used = played.includes(k);
                const cant = !used && (c.cost > co.hours || (c.money ?? 0) > co.cash);
                return (
                  <button key={k} type="button" className={s.cardBtn} data-used={used ? '' : undefined} data-cant={cant ? '' : undefined} data-flash={flash === id && used ? '' : undefined} onClick={() => play(k)} disabled={used || cant}>
                    <span className={s.cost}>{'●'.repeat(c.cost)}</span>
                    <b>{c.name}</b>
                    <span className={s.what}>{c.what}</span>
                    <kbd>{k + 1}</kbd>
                  </button>
                );
              })}
            </div>
            <button type="button" className={s.next} onClick={nextMonth}>
              End month {co.month} <kbd>Enter</kbd>
            </button>

            <ol className={s.log}>
              {co.log.slice(0, 6).map((l, i) => (
                <li key={`${l.month}-${i}-${l.text}`} data-tone={l.tone}>
                  <span>M{l.month}</span> {l.text}
                </li>
              ))}
            </ol>
          </section>
        )}

        {phase === 'over' && ending && (
          <section className={s.card}>
            <p className={s.kicker}>{ending.won ? 'You found it' : 'Startup over'}</p>
            <h2>{ending.why}</h2>
            <p className={s.big}>
              {ending.score.toLocaleString()}
              {record && <em>New best</em>}
            </p>
            <dl className={s.final}>
              <div>
                <dt>Users</dt>
                <dd>{co.users.toLocaleString()}</dd>
              </div>
              <div>
                <dt>Fit</dt>
                <dd>{co.pmf}%</dd>
              </div>
              <div>
                <dt>Raised</dt>
                <dd>${Math.round(co.raised / 1000)}k</dd>
              </div>
              <div>
                <dt>Pivots</dt>
                <dd>{co.pivots}</dd>
              </div>
            </dl>
            <p className={s.small}>The idea’s real quality was {Math.round(co.fit * 100)}/100.</p>
            <button type="button" className={s.go} onClick={start}>
              Start another company
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
