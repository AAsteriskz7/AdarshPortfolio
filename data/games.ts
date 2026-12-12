/* The arcade's games. `status: 'soon'` shows a game as coming soon; set it to 'live' once it's built.
   Categories group them on the arcade page. */

export type GameCategory = 'ai' | 'markets' | 'product' | 'photo' | 'engineering' | 'classics';

export const CATEGORIES: { id: GameCategory; name: string; blurb: string }[] = [
  { id: 'ai', name: 'AI safety', blurb: 'Label, judge and catch models misbehaving.' },
  { id: 'markets', name: 'Markets & systems', blurb: 'Trade fast, build faster.' },
  { id: 'product', name: 'Product & startups', blurb: 'Ship the right thing before the money runs out.' },
  { id: 'photo', name: 'Photography', blurb: 'Played with my own photographs.' },
  { id: 'engineering', name: 'Engineering', blurb: 'Algorithms, networks and optimizers, played by hand.' },
  { id: 'classics', name: 'Classics, remixed', blurb: 'Arcade genres you know, with my twist.' },
];

export interface Game {
  id: string;
  title: string;
  tagline: string;
  category: GameCategory;
  /** plays until you lose, rather than in fixed rounds */
  endless?: boolean;
  /** built for a laptop: on a phone it opens to a note first (you can still play) */
  desktopOnly?: boolean;
  status: 'soon' | 'live';
  /** kept out of the arcade's list until it's unlocked (Lost Packet: reach 200 on the 404 page) */
  hidden?: boolean;
}

export const GAMES: Game[] = [
  { id: 'lost-packet', title: 'Lost Packet', tagline: 'The 404 page’s runner: get a lost request 200 hops home. A secret, unlocked by finishing it.', category: 'engineering', hidden: true, status: 'live' },
  { id: 'outsort', title: 'Outsort', tagline: 'Race a sorting algorithm with your own hands. Bubble sort first, heapsort last.', category: 'engineering', status: 'live' },
  { id: 'pathfinder', title: 'Pathfinder', tagline: 'You build the maze, a pathfinding bot solves it. Make its route as long as you can.', category: 'engineering', status: 'live' },
  { id: 'sandbox-breakout', title: 'Sandbox Breakout', tagline: 'Tower defense against an AI that learns your guardrails.', category: 'ai', endless: true, desktopOnly: true, status: 'live' },
  { id: 'jailbreak-invaders', title: 'Jailbreak Invaders', tagline: 'Shoot the jailbreaks raining on the model. Let the real questions land.', category: 'ai', endless: true, desktopOnly: true, status: 'live' },
  { id: 'context-window', title: 'Context Window', tagline: 'Facts scroll through a window that only holds so much. Answer before they’re evicted.', category: 'ai', endless: true, status: 'live' },
  { id: 'hallucination-hunt', title: 'Hallucination Hunt', tagline: 'True facts about me, or a model making things up? Call it.', category: 'ai', status: 'live' },
  { id: 'market-minute', title: 'Market Minute', tagline: 'Sixty seconds, ten grand of pretend money, one random market.', category: 'markets', status: 'live' },
  { id: 'latency-budget', title: 'Latency Budget', tagline: 'Get the order out in under 50ms without dropping reliability.', category: 'markets', status: 'live' },
  { id: 'founder-mode', title: 'Founder Mode', tagline: '$50k and twelve months to find product-market fit.', category: 'product', status: 'live' },
  { id: 'sprint-planner', title: 'Sprint Planner', tagline: 'Too many tickets, not enough sprint. Ship what users want.', category: 'product', status: 'live' },
  { id: 'darkroom-develop', title: 'Darkroom Develop', tagline: 'Pull the print at the perfect moment. Real photos, real tray.', category: 'photo', status: 'live' },
  { id: 'focus-pull', title: 'Focus Pull', tagline: 'Turn the ring until it’s sharp, then guess where it was shot.', category: 'photo', status: 'live' },
  { id: 'type-test', title: 'Type Test', tagline: 'A typing test on my project lines, a word mix or real code. Race your own ghost.', category: 'classics', status: 'live' },
  { id: 'tech-debt-tower', title: 'Tech Debt Tower', tagline: 'Stack features. Every miss gets cut off, and the tower gets thinner.', category: 'classics', endless: true, status: 'live' },
  { id: 'job-packer', title: 'Job Packer', tagline: 'Falling compute jobs, a GPU rack, and deadlines you can’t miss.', category: 'classics', endless: true, status: 'live' },
  { id: 'ping', title: 'Ping', tagline: 'Classic paddles, terrible internet. Your paddle lags behind you.', category: 'classics', status: 'live' },
  { id: 'gradient-descent', title: 'Gradient Descent', tagline: 'Golf on a loss landscape. Pick your learning rate, take a step.', category: 'engineering', status: 'live' },
  { id: 'bug-sweep', title: 'Bug Sweep', tagline: 'Number clues, hidden bugs. Clear the board without shipping one.', category: 'classics', status: 'live' },
];
