import { notFound } from 'next/navigation';
import { GAMES } from '@/data/games';
import { GameScreen } from '@/components/arcade/GameScreen';
import { meta } from '@/lib/meta';

/* One page per playable game: /arcade/reward-model, /arcade/hallucination-hunt, … */

const live = GAMES.filter((g) => g.status === 'live');

export const dynamicParams = false;
export function generateStaticParams() {
  return live.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const g = live.find((x) => x.id === id);
  return g ? meta(`${g.title} — Arcade`, g.tagline) : {};
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!live.some((g) => g.id === id)) notFound();
  return <GameScreen id={id} />;
}
