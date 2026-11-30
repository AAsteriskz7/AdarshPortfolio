'use client';

/* A playable game's page. Each game brings its own world (look, type, layout and a way back to the
   arcade); only the arcade page itself is in the 8-bit style. */

import { DarkroomDevelop } from './games/DarkroomDevelop';
import { HallucinationHunt } from './games/HallucinationHunt';

const PLAY: Record<string, () => React.ReactNode> = {
  'hallucination-hunt': () => <HallucinationHunt />,
  'darkroom-develop': () => <DarkroomDevelop />,
};

export function GameScreen({ id }: { id: string }) {
  return <>{PLAY[id]?.()}</>;
}
