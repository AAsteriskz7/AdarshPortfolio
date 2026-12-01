'use client';

/* The arcade page, as an 8-bit world: every category is a world, every game a level (data/games.ts).
   Visitors filter by category and see their best scores, which each game saves in their browser. */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CATEGORIES, GAMES, type Game, type GameCategory } from '@/data/games';
import { GameArt } from './GameArt';
import { pixel } from './pixelFont';
import s from './Arcade.module.css';

/** the colour of each world's level cards */
const WORLD_COLOURS: Record<GameCategory, string> = { ai: '#7048e8', markets: '#2f9e6b', product: '#e2483d', photo: '#d9480f', classics: '#3b5bdb' };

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

type Cat = GameCategory | 'all';

function Filters({ cat, setCat, className }: { cat: Cat; setCat: (c: Cat) => void; className: string }) {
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
    {g.desktopOnly && <i title="Best on a laptop or bigger screen">Laptop</i>}
    <i>{g.status === 'live' ? 'Play' : 'Coming soon'}</i>
  </span>
);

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

export function Arcade() {
  const [cat, setCat] = useState<GameCategory | 'all'>('all');
  const bests = useBests();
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
                <article key={g.id} className={`${s.lvl} ${s.pixBox}`} data-live={g.status === 'live' ? '' : undefined} style={{ ['--w' as string]: WORLD_COLOURS[g.category] }}>
                  <div className={`${s.lvlTop} ${s.pixFont}`}>
                    <span>
                      {world}-{i + 1}
                    </span>
                    <span>{g.endless ? '∞' : '★★★'}</span>
                  </div>
                  <GameArt id={g.id} className={s.lvlArt} />
                  <div className={s.lvlBody}>
                    <h3 className={s.pixFont}>
                      {g.status === 'live' ? (
                        <Link href={`/arcade/${g.id}`} className={s.lvlLink}>
                          {g.title}
                        </Link>
                      ) : (
                        g.title
                      )}
                    </h3>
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
