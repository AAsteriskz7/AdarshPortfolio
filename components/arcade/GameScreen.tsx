'use client';

/* A playable game's page. Each game brings its own world (look, type, layout and a way back to the
   arcade); only the arcade page itself is in the 8-bit style. */

import { DarkroomDevelop } from './games/DarkroomDevelop';
import { HallucinationHunt } from './games/HallucinationHunt';
import { JailbreakInvaders } from './games/JailbreakInvaders';
import { SandboxBreakout } from './games/SandboxBreakout';
import { SprintPlanner } from './games/SprintPlanner';

const PLAY: Record<string, () => React.ReactNode> = {
  'hallucination-hunt': () => <HallucinationHunt />,
  'darkroom-develop': () => <DarkroomDevelop />,
  'sprint-planner': () => <SprintPlanner />,
  'sandbox-breakout': () => <SandboxBreakout />,
  'jailbreak-invaders': () => <JailbreakInvaders />,
};

export function GameScreen({ id }: { id: string }) {
  return <>{PLAY[id]?.()}</>;
}
