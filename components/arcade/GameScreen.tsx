'use client';

/* The frame around a playable game: the arcade's sky, a way back, the game's level and title,
   then the game itself on a paper screen. */

import Link from 'next/link';
import { CATEGORIES, GAMES } from '@/data/games';
import { HallucinationHunt } from './games/HallucinationHunt';
import { RewardModel } from './games/RewardModel';
import { pixel } from './pixelFont';
import s from './Game.module.css';

const PLAY: Record<string, () => React.ReactNode> = {
  'reward-model': () => <RewardModel />,
  'hallucination-hunt': () => <HallucinationHunt />,
};

export function GameScreen({ id }: { id: string }) {
  const g = GAMES.find((x) => x.id === id)!;
  const cat = CATEGORIES.find((c) => c.id === g.category)!;
  const world = CATEGORIES.indexOf(cat) + 1;
  const level = GAMES.filter((x) => x.category === g.category).indexOf(g) + 1;
  return (
    <main className={`${s.page} ${pixel.variable}`}>
      <header className={s.head}>
        <Link href="/arcade" className={s.back}>
          ◂ Arcade
        </Link>
        <p className={s.level}>
          World {world}-{level} · {cat.name}
          {g.endless ? ' · Endless' : ''}
        </p>
        <h1 className={s.title}>{g.title}</h1>
        <p className={s.tagline}>{g.tagline}</p>
      </header>
      <section className={s.screen}>{PLAY[id]?.()}</section>
      <div className={s.ground} aria-hidden />
    </main>
  );
}
