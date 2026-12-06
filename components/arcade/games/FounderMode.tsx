'use client';

/* Founder Mode: $50k and twelve months to find product-market fit. Each month you pick one of three
   cards, and every card says exactly what it does. Build features to raise fit; talk to users first
   and the next build counts 2.5× (they also tell you whether the idea is any good). Launch for
   users, raise money when your numbers are good, hire to build faster, or pivot to a new idea.
   Reach 100% fit to win; run out of cash and it's over. Everything here is made up for the game. */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { bringIntoView, getBest, saveBest, setBarColours, shuffle } from '@/lib/arcade';
import { isMuted, setMuted, sfx } from '@/lib/sfx';
import s from './FounderMode.module.css';

const ID = 'founder-mode';
const MONTHS = 12;
const IDEAS = [
  'a chore app for roommates',
  'AI flashcards from lecture slides',
  'a marketplace for used lab gear',
  'budgeting for freelancers',
  'booking for barbershops',
  'a plant-care app with soil sensors',
  'an inbox for job applications',
  'a study-room finder for libraries',
];
const pick = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];

interface Co {
  month: number;
  cash: number;
  burn: number;
  users: number;
  fit: number;
  /** hidden: how good the idea is, 0.6–1.5 (talking to users reveals it) */
  quality: number;
  known: boolean;
  talked: boolean;
  builders: number;
  idea: string;
  raised: number;
  log: { month: number; text: string; tone: 'good' | 'bad' | 'info' }[];
}
type CardId = 'build' | 'talk' | 'launch' | 'raise' | 'hire' | 'cut' | 'pivot';

/** a card's name and the exact effect it will have right now */
function describe(id: CardId, c: Co): { name: string; effect: string; ok: boolean } {
  const gain = buildGain(c);
  switch (id) {
    case 'build':
      return { name: 'Build a feature', effect: `+${gain}% fit${c.talked ? ' (×2.5: you talked to users)' : ''}`, ok: true };
    case 'talk':
      return { name: 'Talk to users', effect: c.talked ? 'Already did. Next build counts 2.5×.' : 'Next build counts 2.5×, and you learn if the idea is good', ok: !c.talked };
    case 'launch':
      return { name: 'Launch', effect: `−$3k, about +${launchUsers(c)} users`, ok: c.cash >= 3000 };
    case 'raise': {
      const odds = c.fit >= 50 ? 85 : c.fit >= 30 ? 50 : 20;
      return { name: 'Pitch investors', effect: `${odds}% chance of +$${raiseAmount(c) / 1000}k`, ok: true };
    }
    case 'hire':
      return { name: 'Hire an engineer', effect: '+$5k burn a month, every build +50%', ok: true };
    case 'cut':
      return { name: 'Cut costs', effect: `Burn −$1.5k a month (to $${((c.burn - 1500) / 1000).toFixed(1)}k)`, ok: c.burn > 2500 };
    case 'pivot':
      return { name: 'Pivot', effect: 'New idea. Fit back to 10%, users drop by half', ok: true };
  }
}
const buildGain = (c: Co) => Math.round(8 * c.quality * (1 + (c.builders - 1) * 0.5) * (c.talked ? 2.5 : 1));
const launchUsers = (c: Co) => Math.round(40 + c.fit * 8);
const raiseAmount = (c: Co) => Math.round((15000 + c.fit * 400 + c.users * 10) / 1000) * 1000;
const monthsLeft = (c: Co) => c.cash / c.burn;

/** what users say, depending on how good the idea really is */
function verdict(q: number) {
  if (q > 1.2) return pick(['“I’d be very sad if this went away.”', '“Can I pay for this already?”']);
  if (q > 0.95) return pick(['“It’s useful. I’d use it weekly.”', '“Nice. It needs one more thing.”']);
  return pick(['“I don’t really have this problem.”', '“…what does it do again?”']);
}

const EVENTS: { text: string; tone: 'good' | 'bad'; apply: (c: Co) => void }[] = [
  { text: 'A post about you goes viral: +100 users.', tone: 'good', apply: (c) => (c.users += 100) },
  { text: 'A rival copies you: −15% users.', tone: 'bad', apply: (c) => (c.users = Math.round(c.users * 0.85)) },
  { text: 'Cloud bill spikes: −$3k.', tone: 'bad', apply: (c) => (c.cash -= 3000) },
  { text: 'You win a small grant: +$8k.', tone: 'good', apply: (c) => (c.cash += 8000) },
  { text: 'A quiet month.', tone: 'good', apply: () => {} },
  { text: 'An outage: −3% fit.', tone: 'bad', apply: (c) => (c.fit = Math.max(0, c.fit - 3)) },
];

function fresh(): Co {
  return { month: 1, cash: 50000, burn: 4000, users: 0, fit: 10, quality: 0.6 + Math.random() * 0.9, known: false, talked: false, builders: 1, idea: pick(IDEAS), raised: 0, log: [] };
}
/** three cards: always a way to build, two others */
function deal(c: Co): CardId[] {
  const others: CardId[] = ['talk', 'launch', 'raise', 'hire', 'cut', 'pivot'].filter((x) => !(x === 'talk' && c.talked)) as CardId[];
  return ['build', ...shuffle(others).slice(0, 2)] as CardId[];
}

const RANKS: [number, string][] = [
  [0, 'Back to the job hunt'],
  [3000, 'Promising'],
  [10000, 'Product-market fit'],
  [16000, 'Rocket ship'],
];
const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

export function FounderMode() {
  const [phase, setPhase] = useState<'intro' | 'month' | 'over'>('intro');
  const [co, setCo] = useState<Co>(fresh);
  const [hand, setHand] = useState<CardId[]>([]);
  const [ending, setEnding] = useState<{ won: boolean; why: string; score: number } | null>(null);
  const [best, setBest] = useState(0);
  const [record, setRecord] = useState(false);
  const [muted, setMute] = useState(false);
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

  const start = () => {
    const c = fresh();
    c.log = [{ month: 1, text: `You’re building ${c.idea}. Is it any good? Talk to users to find out.`, tone: 'info' }];
    setCo(c);
    setHand(deal(c));
    setEnding(null);
    setRecord(false);
    setPhase('month');
    sfx('click');
  };

  const finish = (c: Co, won: boolean, why: string) => {
    const score = Math.round(won ? 10000 + (MONTHS - c.month) * 800 + c.users * 2 + Math.max(0, c.cash) / 10 : c.fit * 60 + c.users);
    const r = saveBest(ID, score);
    setBest(r.best);
    setRecord(r.record);
    setEnding({ won, why, score });
    setCo(c);
    setPhase('over');
    sfx(won ? 'win' : 'bad');
  };

  /** play a card, then the month ends */
  const play = (id: CardId) => {
    const c: Co = { ...co, log: [...co.log] };
    if (!describe(id, c).ok) return;
    const note = (text: string, tone: 'good' | 'bad' | 'info') => (c.log = [{ month: c.month, text, tone }, ...c.log].slice(0, 20));
    switch (id) {
      case 'build': {
        const g = buildGain(c);
        c.fit = Math.min(100, c.fit + g);
        c.talked = false;
        note(`Built a feature: +${g}% fit.`, 'good');
        break;
      }
      case 'talk':
        c.talked = true;
        c.known = true;
        note(`Users say ${verdict(c.quality)} Your next build counts 2.5×.`, 'info');
        break;
      case 'launch': {
        const n = launchUsers(c);
        c.cash -= 3000;
        c.users += n;
        note(`Launched: +${n} users.`, 'good');
        break;
      }
      case 'raise': {
        const odds = c.fit >= 50 ? 0.85 : c.fit >= 30 ? 0.5 : 0.2;
        if (Math.random() < odds) {
          const amt = raiseAmount(c);
          c.cash += amt;
          c.raised += amt;
          note(`Investors said yes: +$${amt / 1000}k.`, 'good');
        } else note('Investors passed. “Come back with more traction.”', 'bad');
        break;
      }
      case 'hire':
        c.builders += 1;
        c.burn += 5000;
        note('Hired an engineer. Builds go further, cash goes faster.', 'info');
        break;
      case 'cut':
        c.burn -= 1500;
        note('Cut costs.', 'info');
        break;
      case 'pivot':
        c.idea = pick(IDEAS.filter((x) => x !== c.idea));
        c.quality = 0.6 + Math.random() * 0.9;
        c.known = false;
        c.talked = false;
        c.fit = 10;
        c.users = Math.round(c.users / 2);
        note(`Pivoted to ${c.idea}.`, 'info');
        break;
    }
    // the month ends: burn, word of mouth, and something happens
    c.cash -= c.burn;
    c.users += Math.round(c.users * (c.fit / 100) * 0.3);
    const ev = pick(EVENTS);
    ev.apply(c);
    note(`End of month ${c.month}: −$${c.burn / 1000}k. ${ev.text}`, ev.tone);
    sfx(id === 'build' ? 'build' : id === 'pivot' ? 'zap' : 'click');

    if (c.fit >= 100) return finish(c, true, `Product-market fit in month ${c.month}!`);
    if (c.cash <= 0) return finish(c, false, `Out of cash in month ${c.month}.`);
    if (c.month >= MONTHS) return finish(c, false, `Twelve months, ${c.fit}% fit. Close, but not there.`);
    c.month += 1;
    setCo(c);
    setHand(deal(c));
  };

  /* keys: 1–3 play a card, Space or Enter starts */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return;
      if (phase === 'month') {
        const n = Number(e.key);
        if (n >= 1 && n <= hand.length) play(hand[n - 1]);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        start();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const left = monthsLeft(co);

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
            <h2>$50k. Twelve months. Get to 100% product-market fit.</h2>
            <ol className={s.steps}>
              <li>Each month, pick one card</li>
              <li>Building raises fit. Talk to users first and it counts 2.5×.</li>
              <li>Don’t run out of cash</li>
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
                <b data-low={left < 3 ? '' : undefined}>${Math.round(co.cash / 1000)}k</b>
                <em>
                  {left.toFixed(1)} months at ${co.burn / 1000}k/mo
                </em>
              </div>
              <div>
                <small>Users</small>
                <b>{co.users.toLocaleString()}</b>
              </div>
            </div>
            <div className={s.pmf}>
              <span>Fit</span>
              <i>
                <b style={{ width: `${co.fit}%` }} />
              </i>
              <strong>{co.fit}%</strong>
            </div>
            <p className={s.idea}>
              Building <b>{co.idea}</b>
              {co.known ? ` · users think it’s ${co.quality > 1.2 ? 'great' : co.quality > 0.95 ? 'okay' : 'meh'}` : ' · you haven’t asked users yet'}
            </p>

            <p className={s.prompt}>Month {co.month}: pick one</p>
            <div className={s.hand}>
              {hand.map((id, k) => {
                const d = describe(id, co);
                return (
                  <button key={id} type="button" className={s.cardBtn} data-kind={id} onClick={() => play(id)} disabled={!d.ok}>
                    <b>{d.name}</b>
                    <span className={s.effect}>{d.effect}</span>
                    <kbd>{k + 1}</kbd>
                  </button>
                );
              })}
            </div>

            <ol className={s.log}>
              {co.log.slice(0, 5).map((l, i) => (
                <li key={`${l.month}-${i}-${l.text}`} data-tone={l.tone}>
                  <span>M{l.month}</span> {l.text}
                </li>
              ))}
            </ol>
          </section>
        )}

        {phase === 'over' && ending && (
          <section className={s.card}>
            <p className={s.kicker}>{ending.won ? 'You did it' : 'Startup over'}</p>
            <h2>{ending.why}</h2>
            <p className={s.big}>
              {ending.score.toLocaleString()}
              {record && <em>New best</em>}
            </p>
            <dl className={s.final}>
              <div>
                <dt>Fit</dt>
                <dd>{co.fit}%</dd>
              </div>
              <div>
                <dt>Users</dt>
                <dd>{co.users.toLocaleString()}</dd>
              </div>
              <div>
                <dt>Raised</dt>
                <dd>${Math.round(co.raised / 1000)}k</dd>
              </div>
              <div>
                <dt>Rank</dt>
                <dd>{rankFor(ending.score)}</dd>
              </div>
            </dl>
            <p className={s.small}>Your last idea was {co.quality > 1.2 ? 'a great one' : co.quality > 0.95 ? 'decent' : 'a tough one'}.</p>
            <button type="button" className={s.go} onClick={start}>
              Start another company
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
