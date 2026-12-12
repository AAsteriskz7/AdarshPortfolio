'use client';

/* A playable game's page. Each game brings its own world (look, type, layout and a way back to the
   arcade); only the arcade page itself is in the 8-bit style. Games built for a laptop open on a
   phone to a short note first, with a way to play anyway or pick a game that suits a phone. */

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { GAMES } from '@/data/games';
import { BugSweep } from './games/BugSweep';
import { ContextWindow } from './games/ContextWindow';
import { DarkroomDevelop } from './games/DarkroomDevelop';
import { FounderMode } from './games/FounderMode';
import { GradientDescent } from './games/GradientDescent';
import { FocusPull } from './games/FocusPull';
import { HallucinationHunt } from './games/HallucinationHunt';
import { JailbreakInvaders } from './games/JailbreakInvaders';
import { JobPacker } from './games/JobPacker';
import { LostPacketGame } from './games/LostPacketGame';
import { LatencyBudget } from './games/LatencyBudget';
import { MarketMinute } from './games/MarketMinute';
import { Pathfinder } from './games/Pathfinder';
import { Outsort } from './games/Outsort';
import { Ping } from './games/Ping';
import { SandboxBreakout } from './games/SandboxBreakout';
import { SprintPlanner } from './games/SprintPlanner';
import { TechDebtTower } from './games/TechDebtTower';
import { TypeTest } from './games/TypeTest';
import s from './GameScreen.module.css';

const PLAY: Record<string, () => React.ReactNode> = {
  'hallucination-hunt': () => <HallucinationHunt />,
  'darkroom-develop': () => <DarkroomDevelop />,
  'sprint-planner': () => <SprintPlanner />,
  'sandbox-breakout': () => <SandboxBreakout />,
  'jailbreak-invaders': () => <JailbreakInvaders />,
  'market-minute': () => <MarketMinute />,
  'latency-budget': () => <LatencyBudget />,
  'focus-pull': () => <FocusPull />,
  'type-test': () => <TypeTest />,
  'founder-mode': () => <FounderMode />,
  'bug-sweep': () => <BugSweep />,
  'ping': () => <Ping />,
  'gradient-descent': () => <GradientDescent />,
  'job-packer': () => <JobPacker />,
  'tech-debt-tower': () => <TechDebtTower />,
  'pathfinder': () => <Pathfinder />,
  'context-window': () => <ContextWindow />,
  'outsort': () => <Outsort />,
  'lost-packet': () => <LostPacketGame />,
};

const SMALL = '(max-width: 700px)';
const subscribe = (on: () => void) => {
  const mq = window.matchMedia(SMALL);
  mq.addEventListener('change', on);
  return () => mq.removeEventListener('change', on);
};

export function GameScreen({ id }: { id: string }) {
  const game = GAMES.find((g) => g.id === id);
  const small = useSyncExternalStore(subscribe, () => window.matchMedia(SMALL).matches, () => false);
  const [anyway, setAnyway] = useState(false);

  if (game?.desktopOnly && small && !anyway) {
    const phoneFriendly = GAMES.filter((g) => g.status === 'live' && !g.desktopOnly && !g.hidden);
    return (
      <div className={s.gate}>
        <div className={s.card}>
          <p className={s.kicker}>{game.title}</p>
          <h1>This one’s built for a bigger screen.</h1>
          <p className={s.lede}>It plays best on a laptop or desktop. You can still try it here, or pick one made for phones.</p>
          <button type="button" className={s.anyway} onClick={() => setAnyway(true)}>
            Play anyway
          </button>
          <p className={s.label}>Good on a phone</p>
          <ul className={s.list}>
            {phoneFriendly.map((g) => (
              <li key={g.id}>
                <Link href={`/arcade/${g.id}`}>
                  <b>{g.title}</b>
                  <span>{g.tagline}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/arcade" className={s.back}>
            ← Back to the arcade
          </Link>
        </div>
      </div>
    );
  }
  return <>{PLAY[id]?.()}</>;
}
