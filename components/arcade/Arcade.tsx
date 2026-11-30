'use client';

/* The arcade page. Looks to choose from (temporary switcher, bottom right):
   B · Cartridge Shelf, C · Prize Counter, D · Arcade OS, E · Pixel Quest.
   Every look shows the same games (data/games.ts), filters by category and the visitor's best scores. */

import { useEffect, useState } from 'react';
import { Press_Start_2P } from 'next/font/google';
import { CATEGORIES, FEATURED, GAMES, type Game, type GameCategory } from '@/data/games';
import { GameArt } from './GameArt';
import s from './Arcade.module.css';

const pixel = Press_Start_2P({ weight: '400', subsets: ['latin'], variable: '--font-pixel' });

type Look = 'b' | 'c' | 'd' | 'e';
const LOOKS: { id: Look; name: string }[] = [
  { id: 'b', name: 'Cartridge Shelf' },
  { id: 'c', name: 'Prize Counter' },
  { id: 'd', name: 'Arcade OS' },
  { id: 'e', name: 'Pixel Quest' },
];
/* the top bar's colours on each look (read by the bar's 'arcade' tone) */
const BAR: Record<Look, Record<string, string>> = {
  e: { bg: '#7ec8f2', ink: '#14213d', soft: 'rgba(20,33,61,0.1)', accent: '#ff5a36', 'accent-ink': '#ffffff' },
  b: { bg: '#efe7da', ink: '#2b2118', soft: 'rgba(43,33,24,0.08)', accent: '#d9480f', 'accent-ink': '#ffffff' },
  c: { bg: '#fff4e0', ink: '#1f1a14', soft: 'rgba(31,26,20,0.08)', accent: '#e2483d', 'accent-ink': '#ffffff' },
  d: { bg: '#0f7c7a', ink: '#f4fbfa', soft: 'rgba(255,255,255,0.14)', accent: '#ffd43b', 'accent-ink': '#11302f' },
};

const catName = (c: GameCategory) => CATEGORIES.find((x) => x.id === c)?.name ?? c;
const featured = GAMES.find((g) => g.id === FEATURED) ?? GAMES[0];

/** the visitor's best score for a game, saved in their browser by each game once games exist */
function useBests() {
  const [bests, setBests] = useState<Record<string, string>>({});
  useEffect(() => {
    try {
      const raw = localStorage.getItem('arcade-bests');
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setBests(JSON.parse(raw));
    } catch {}
  }, []);
  return bests;
}

export function Arcade() {
  const [look, setLook] = useState<Look>('e');
  const [cat, setCat] = useState<GameCategory | 'all'>('all');
  const bests = useBests();

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('v') as Look | null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q && LOOKS.some((l) => l.id === q)) setLook(q);
  }, []);
  // colour the top bar to match the look
  useEffect(() => {
    const root = document.documentElement;
    Object.entries(BAR[look]).forEach(([k, v]) => root.style.setProperty(`--arcade-${k}`, v));
    return () => Object.keys(BAR[look]).forEach((k) => root.style.removeProperty(`--arcade-${k}`));
  }, [look]);
  const pick = (l: Look) => {
    setLook(l);
    const url = new URL(window.location.href);
    url.searchParams.set('v', l);
    window.history.replaceState(null, '', url);
  };

  const shown = GAMES.filter((g) => cat === 'all' || g.category === cat);
  const props = { cat, setCat, shown, bests };
  return (
    <>
      {look === 'b' && <Shelf {...props} />}
      {look === 'c' && <Counter {...props} />}
      {look === 'd' && <Desktop {...props} />}
      {look === 'e' && <Pixel {...props} />}
      <div className={s.switch} role="group" aria-label="Arcade looks">
        <span>Arcade looks</span>
        {LOOKS.map((l) => (
          <button key={l.id} type="button" aria-pressed={look === l.id} onClick={() => pick(l.id)}>
            {l.id.toUpperCase()} · {l.name}
          </button>
        ))}
      </div>
    </>
  );
}

type Props = { cat: GameCategory | 'all'; setCat: (c: GameCategory | 'all') => void; shown: Game[]; bests: Record<string, string> };

function Filters({ cat, setCat, className }: { cat: Props['cat']; setCat: Props['setCat']; className: string }) {
  return (
    <div className={className} role="tablist" aria-label="Categories">
      {[{ id: 'all' as const, name: 'All games' }, ...CATEGORIES].map((c) => (
        <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)}>
          {c.name}
        </button>
      ))}
    </div>
  );
}
const Badges = ({ g, className }: { g: Game; className: string }) => (
  <span className={className}>
    {g.endless && <i>Endless</i>}
    <i>{g.status === 'live' ? 'Play' : 'Coming soon'}</i>
  </span>
);

/* ---------- B · Cartridge Shelf ---------- */
function Shelf({ cat, setCat, bests }: Props) {
  const cats = CATEGORIES.filter((c) => cat === 'all' || c.id === cat);
  return (
    <main className={s.shelf}>
      <header className={s.shelfHero}>
        <div>
          <h1 className={s.shelfTitle}>The Arcade</h1>
          <p className={s.shelfLede}>Pick a cartridge. Every game is built around something I work on, from AI safety to my own photographs.</p>
          <Filters cat={cat} setCat={setCat} className={s.shelfTabs} />
        </div>
        <div className={s.console}>
          <div className={s.consoleScreen}>
            <GameArt id={featured.id} className={s.consoleArt} />
            <p>
              <span>Now loaded</span>
              {featured.title}
            </p>
          </div>
          <div className={s.consoleSlot} aria-hidden />
        </div>
      </header>
      {cats.map((c) => (
        <section key={c.id} className={s.shelfRow}>
          <div className={s.shelfLabel}>
            <h2>{c.name}</h2>
            <p>{c.blurb}</p>
          </div>
          <div className={s.carts}>
            {GAMES.filter((g) => g.category === c.id).map((g) => (
              <article key={g.id} className={s.cart} data-cat={g.category}>
                <div className={s.cartRidges} aria-hidden />
                <div className={s.cartLabel}>
                  <GameArt id={g.id} className={s.cartArt} />
                  <h3>{g.title}</h3>
                  <Badges g={g} className={s.cartBadges} />
                </div>
                <p className={s.cartBest}>Best: {bests[g.id] ?? '—'}</p>
              </article>
            ))}
          </div>
          <div className={s.plank} aria-hidden />
        </section>
      ))}
    </main>
  );
}

/* ---------- C · Prize Counter ---------- */
const TICKET_COLOURS: Record<GameCategory, string> = { ai: '#7048e8', markets: '#2f9e6b', product: '#e2483d', photo: '#d9480f', classics: '#3b5bdb' };
function Counter({ cat, setCat, shown, bests }: Props) {
  return (
    <main className={s.counter}>
      <header className={s.counterHero}>
        <div className={s.marquee}>
          <span>★</span> ARCADE <span>★</span>
        </div>
        <p className={s.counterLede}>Grab a ticket, play a game. Every one is built around something I work on. Tokens: unlimited, it’s free.</p>
        <Filters cat={cat} setCat={setCat} className={s.counterTabs} />
      </header>
      <div className={s.tickets}>
        {shown.map((g, i) => (
          <article key={g.id} className={s.ticket} style={{ ['--t' as string]: TICKET_COLOURS[g.category] }}>
            <div className={s.stub}>
              <span>Admit one</span>
              <b>№ {String(i + 1).padStart(3, '0')}</b>
            </div>
            <div className={s.ticketBody}>
              <GameArt id={g.id} className={s.ticketArt} />
              <div>
                <p className={s.ticketCat}>{catName(g.category)}</p>
                <h3>{g.title}</h3>
                <p className={s.ticketTag}>{g.tagline}</p>
                <Badges g={g} className={s.ticketBadges} />
              </div>
            </div>
          </article>
        ))}
      </div>
      <section className={s.prizes}>
        <h2>Prize board</h2>
        <p>Your best scores, kept in your browser.</p>
        <ul>
          {GAMES.map((g) => (
            <li key={g.id}>
              <span>{g.title}</span>
              <b>{bests[g.id] ?? '—'}</b>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

/* ---------- D · Arcade OS ---------- */
function Desktop({ cat, setCat, bests }: Props) {
  const cats = CATEGORIES.filter((c) => cat === 'all' || c.id === cat);
  return (
    <main className={s.desk}>
      <div className={s.menubar}>
        <b>◆ Arcade OS</b>
        <Filters cat={cat} setCat={setCat} className={s.menuTabs} />
      </div>
      <div className={s.deskGrid}>
        <section className={`${s.win} ${s.readme}`}>
          <div className={s.winBar}>
            <i />
            <i />
            <i />
            <span>README.txt</span>
          </div>
          <div className={s.winBody}>
            <h1>Arcade</h1>
            <p>Small games built around what I work on: AI safety, markets, startups, photography, and a few classics with a twist.</p>
            <p>Double-click a game to play. {GAMES.length} installed, more on the way.</p>
          </div>
        </section>
        {cats.map((c) => (
          <section key={c.id} className={s.win}>
            <div className={s.winBar}>
              <i />
              <i />
              <i />
              <span>{c.name}</span>
            </div>
            <div className={s.icons}>
              {GAMES.filter((g) => g.category === c.id).map((g) => (
                <button key={g.id} type="button" className={s.icon} title={g.tagline}>
                  <span className={s.iconTile}>
                    <GameArt id={g.id} className={s.iconArt} />
                  </span>
                  <span className={s.iconName}>{g.title}</span>
                  <span className={s.iconMeta}>{g.endless ? 'endless · ' : ''}soon</span>
                </button>
              ))}
            </div>
          </section>
        ))}
        <section className={`${s.win} ${s.scoresWin}`}>
          <div className={s.winBar}>
            <i />
            <i />
            <i />
            <span>Scores.app</span>
          </div>
          <ul className={s.scoresList}>
            {GAMES.map((g) => (
              <li key={g.id}>
                <span>{g.title}</span>
                <b>{bests[g.id] ?? '—'}</b>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

/* ---------- E · Pixel Quest ---------- */
/** draws a little picture from rows of characters, one square per character ('.' is empty) */
function Sprite({ rows, colours, className, style }: { rows: string[]; colours: Record<string, string>; className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox={`0 0 ${rows[0].length} ${rows.length}`} className={`${s.sprite} ${className ?? ''}`} style={style} aria-hidden>
      {rows.flatMap((row, y) =>
        [...row].map((ch, x) => (ch === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={colours[ch]} />)),
      )}
    </svg>
  );
}
const CLOUD = ['....wwww........', '..wwwwwwww.www..', '.wwwwwwwwwwwwww.', 'wwwwwwwwwwwwwwww', 'wbwwwwbwwwwwbwww', '.bbbbbbbbbbbbbb.'];
const CLOUD_COLOURS = { w: '#ffffff', b: '#cfe9f7' };
/* me, in 12×16 pixels: hoodie, camera, sneakers */
const ME = [
  '...kkkkkk...',
  '..khhhhhhk..',
  '.khhhhhhhhk.',
  '.khsssssshk.',
  '.kssksskssk.',
  '.kssssssssk.',
  '..kssssssk..',
  '...kkkkkk...',
  '..kvvvvvvk..',
  '.kvvvccvvvk.',
  '.kvvcggcvvk.',
  '.ksvvccvvsk.',
  '..kvvvvvvk..',
  '..kddkkddk..',
  '..kddk.kddk.',
  '.kkkk..kkkk.',
];
const ME_COLOURS = { k: '#14213d', h: '#2b1d14', s: '#c98b5e', v: '#6a4dd6', c: '#222222', g: '#7ec8f2', d: '#2d4f8a' };

function Pixel({ cat, setCat, bests }: Props) {
  const cats = CATEGORIES.filter((c) => cat === 'all' || c.id === cat);
  const cleared = GAMES.filter((g) => bests[g.id]).length;
  return (
    <main className={`${s.pix} ${pixel.variable}`}>
      <div className={s.clouds} aria-hidden>
        {[
          { top: 0, s: 7, t: 70, d: -10 },
          { top: 90, s: 5, t: 95, d: -60 },
          { top: 40, s: 9, t: 120, d: -95 },
          { top: 170, s: 4, t: 80, d: -35 },
        ].map((c, i) => (
          <Sprite
            key={i}
            rows={CLOUD}
            colours={CLOUD_COLOURS}
            className={s.cloud}
            style={{ top: c.top, ['--s' as string]: c.s, ['--t' as string]: `${c.t}s`, animationDelay: `${c.d}s` }}
          />
        ))}
      </div>

      <div className={`${s.hud} ${s.pixFont}`}>
        <span>Player<b>Adarsh</b></span>
        <span>Cleared<b>{String(cleared).padStart(2, '0')}/{GAMES.length}</b></span>
        <span>Worlds<b>{CATEGORIES.length}</b></span>
        <span>Coins<b>Free</b></span>
      </div>

      <header className={s.pixHero}>
        <div>
          <h1 className={`${s.pixTitle} ${s.pixFont}`}>Arcade</h1>
          <p className={s.pixLede}>
            Small games built around what I work on: AI safety, markets, startups, photography, and a few classics with a twist. Every category is a world, every game a level.
          </p>
          <p className={`${s.start} ${s.pixFont}`}>Press start ▸</p>
        </div>
        <Sprite rows={ME} colours={ME_COLOURS} className={s.hero1} />
      </header>

      <Filters cat={cat} setCat={setCat} className={s.pixTabs} />

      {cats.map((c) => {
        const world = CATEGORIES.indexOf(c) + 1;
        return (
          <section key={c.id} className={s.world}>
            <div className={s.worldHead}>
              <h2 className={s.pixFont}>
                World {world} · {c.name}
              </h2>
              <p>{c.blurb}</p>
            </div>
            <div className={s.levels}>
              {GAMES.filter((g) => g.category === c.id).map((g, i) => (
                <article key={g.id} className={`${s.lvl} ${s.pixBox}`} style={{ ['--w' as string]: TICKET_COLOURS[g.category] }}>
                  <div className={`${s.lvlTop} ${s.pixFont}`}>
                    <span>
                      {world}-{i + 1}
                    </span>
                    <span>{g.endless ? '∞' : '★★★'}</span>
                  </div>
                  <GameArt id={g.id} className={s.lvlArt} />
                  <div className={s.lvlBody}>
                    <h3 className={s.pixFont}>{g.title}</h3>
                    <p>{g.tagline}</p>
                    <div className={s.lvlFoot}>
                      <span>Best {bests[g.id] ?? '——'}</span>
                      <Badges g={g} className={s.lvlBadges} />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}

      <section className={`${s.pixScores} ${s.pixBox}`}>
        <h2 className={s.pixFont}>High scores</h2>
        <ol>
          {GAMES.map((g, i) => (
            <li key={g.id}>
              <span>{i + 1}.</span>
              <span>{g.title}</span>
              <span>{bests[g.id] ?? '------'}</span>
            </li>
          ))}
        </ol>
        <p>Saved in your browser only.</p>
      </section>
      <div className={s.ground} aria-hidden />
    </main>
  );
}
