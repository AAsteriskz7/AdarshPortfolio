/* Sprint Planner: the backlog of a small student study app ("Cram"), and the rules of a sprint.
   Every ticket shows clues (user votes, points, who asked); its real worth stays hidden until it
   ships. All of this is a made-up product for the game. */

export type Kind = 'feature' | 'bug' | 'debt' | 'polish' | 'pet' | 'chore';

export interface Ticket {
  id: string;
  title: string;
  kind: Kind;
  points: number;
  /** who asked for it, shown on the sticky */
  from: string;
  /** user upvotes on the request board, a noisy clue to value */
  votes?: number;
  /** hidden: % user growth a feature adds when it ships */
  value?: number;
  /** bugs: how badly it hurts happiness every sprint it stays live (1–3) */
  severity?: number;
  /** tech-debt work: how much debt it pays down */
  paydown?: number;
  /** points already spent on it in an earlier sprint */
  done?: number;
}

export const FEATURES: Ticket[] = [
  { id: 'dark', title: 'Dark mode', kind: 'feature', points: 3, from: 'Users', votes: 88, value: 4 },
  { id: 'cal', title: 'Calendar sync', kind: 'feature', points: 8, from: 'Users', votes: 64, value: 9 },
  { id: 'import', title: 'Import flashcards from a file', kind: 'feature', points: 5, from: 'Users', votes: 51, value: 7 },
  { id: 'streaks', title: 'Study streaks', kind: 'feature', points: 3, from: 'Users', votes: 42, value: 5 },
  { id: 'rooms', title: 'Group study rooms', kind: 'feature', points: 8, from: 'Users', votes: 37, value: 6 },
  { id: 'offline', title: 'Offline mode', kind: 'feature', points: 5, from: 'Users', votes: 29, value: 5 },
  { id: 'pomodoro', title: 'Focus timer', kind: 'feature', points: 2, from: 'Users', votes: 23, value: 2 },
  { id: 'themes', title: 'Custom colour themes', kind: 'feature', points: 3, from: 'Users', votes: 12, value: 1 },
  { id: 'summ', title: 'AI note summaries', kind: 'feature', points: 8, from: 'Users', votes: 71, value: 8 },
  { id: 'countdown', title: 'Exam countdown widget', kind: 'feature', points: 2, from: 'Users', votes: 34, value: 3 },
  { id: 'share', title: 'Share decks with a link', kind: 'feature', points: 3, from: 'Users', votes: 46, value: 6 },
  { id: 'boards', title: 'Class leaderboards', kind: 'feature', points: 5, from: 'Users', votes: 15, value: 1 },
  { id: 'voice', title: 'Quiz me by voice', kind: 'feature', points: 5, from: 'Users', votes: 19, value: 3 },
  { id: 'web', title: 'Web version', kind: 'feature', points: 8, from: 'Users', votes: 58, value: 8 },
  { id: 'remind', title: 'Smart review reminders', kind: 'feature', points: 3, from: 'Users', votes: 40, value: 5 },
  { id: 'math', title: 'Math formulas on cards', kind: 'feature', points: 5, from: 'Users', votes: 33, value: 4 },
];

export const BUGS: Ticket[] = [
  { id: 'b-login', title: 'Login fails on Safari', kind: 'bug', points: 2, from: 'Support', severity: 3 },
  { id: 'b-notif', title: 'Notifications fire twice', kind: 'bug', points: 1, from: 'Support', severity: 1 },
  { id: 'b-sync', title: 'Edits lost when offline', kind: 'bug', points: 5, from: 'Support', severity: 3 },
  { id: 'b-crash', title: 'Crash on decks over 500 cards', kind: 'bug', points: 3, from: 'Crash reports', severity: 2 },
  { id: 'b-tz', title: 'Reminders in the wrong time zone', kind: 'bug', points: 2, from: 'Support', severity: 2 },
  { id: 'b-typo', title: 'Typo on the pricing page', kind: 'bug', points: 1, from: 'A user', severity: 1 },
  { id: 'b-slow', title: 'Search takes 6 seconds', kind: 'bug', points: 3, from: 'Support', severity: 2 },
];

export const DEBT: Ticket[] = [
  { id: 'd-sync', title: 'Rewrite the sync engine', kind: 'debt', points: 5, from: 'Engineers', paydown: 22 },
  { id: 'd-upgrade', title: 'Upgrade the framework', kind: 'debt', points: 3, from: 'Engineers', paydown: 12 },
  { id: 'd-tests', title: 'Add tests to payments', kind: 'debt', points: 3, from: 'Engineers', paydown: 14 },
  { id: 'd-split', title: 'Split up the monolith', kind: 'debt', points: 8, from: 'Engineers', paydown: 35 },
  { id: 'd-ci', title: 'Speed up the CI pipeline', kind: 'debt', points: 2, from: 'Engineers', paydown: 8 },
];

export const POLISH: Ticket[] = [
  { id: 'p-start', title: 'Faster app start', kind: 'polish', points: 2, from: 'Design' },
  { id: 'p-empty', title: 'Friendlier empty states', kind: 'polish', points: 1, from: 'Design' },
  { id: 'p-onboard', title: 'Onboarding tooltips', kind: 'polish', points: 2, from: 'Design' },
  { id: 'p-a11y', title: 'Screen-reader labels', kind: 'polish', points: 2, from: 'Design' },
];

export const PETS: Ticket[] = [
  { id: 'x-nft', title: 'NFT study badges', kind: 'pet', points: 5, from: 'An investor' },
  { id: 'x-logo', title: 'Rebrand the logo (again)', kind: 'pet', points: 3, from: 'The CEO' },
  { id: 'x-pod', title: 'A podcast tab', kind: 'pet', points: 5, from: 'The CEO' },
  { id: 'x-meta', title: 'A metaverse study hall', kind: 'pet', points: 8, from: 'An investor' },
  { id: 'x-chat', title: 'Put a chatbot on every screen', kind: 'pet', points: 5, from: 'The CEO' },
];

/** something that happens to a sprint, drawn before planning */
export interface SprintEvent {
  title: string;
  note: string;
  capacity?: number;
  /** multiplies users at the end of the sprint */
  users?: number;
  /** only if happiness is at least this, otherwise the opposite happens */
  needsHappy?: number;
}

export const EVENTS: SprintEvent[] = [
  { title: 'A quiet sprint', note: 'Nothing on fire. Enjoy it.' },
  { title: 'A quiet sprint', note: 'Nothing on fire. Enjoy it.' },
  { title: 'Two engineers out sick', note: 'Capacity −3 this sprint.', capacity: -3 },
  { title: 'Hackathon week', note: 'Everyone is fired up. Capacity +3.', capacity: 3 },
  { title: 'Finals season', note: 'Students flood in looking for help: +8% users.', users: 1.08 },
  { title: 'A post about the app goes viral', note: 'Happy users share it: +15% users. Unhappy ones roast it.', users: 1.15, needsHappy: 60 },
  { title: 'Featured on the app store', note: '+10% users if the app holds up (happiness 50+).', users: 1.1, needsHappy: 50 },
  { title: 'All-hands offsite', note: 'Two days of slides. Capacity −2.', capacity: -2 },
];

export const SPRINTS = 6;
export const START = { users: 1000, happiness: 70, debt: 25 };
/** the team's points per sprint, shrinking as tech debt grows */
export const capacityFor = (debt: number) => Math.max(6, Math.round(15 * (1 - debt / 160)));
/** the chance a ticket takes longer than estimated */
export const slipChance = (debt: number) => 0.1 + debt / 320;
export const scoreFor = (users: number, happiness: number) => Math.round((users * happiness) / 100);

export const RANKS: [number, string][] = [
  [0, 'Pivot to AI'],
  [900, 'Ramen profitable'],
  [1400, 'Seed extension'],
  [2000, 'Series A'],
  [2700, 'Unicorn energy'],
];
export const rankFor = (n: number) => [...RANKS].reverse().find(([min]) => n >= min)![1];

const SYMPTOMS = ['breaks on Android', 'shows the wrong count', 'logs people out', 'is slow on old phones', 'loses data sometimes', 'misbehaves at midnight'];
/** a bug that a hastily shipped feature brings with it */
export function bugFrom(feature: Ticket, n: number): Ticket {
  const severity = Math.random() < 0.35 ? 2 : 1;
  return {
    id: `b-${feature.id}-${n}`,
    title: `${feature.title} ${SYMPTOMS[Math.floor(Math.random() * SYMPTOMS.length)]}`,
    kind: 'bug',
    points: severity + (Math.random() < 0.5 ? 0 : 1),
    from: 'Crash reports',
    severity,
  };
}

/* ---------- the cast: who reacts on the board ---------- */
export type Who = 'ceo' | 'eng' | 'user' | 'inv';
export const CAST: Record<Who, { name: string; role: string; colour: string }> = {
  ceo: { name: 'Dana', role: 'CEO', colour: '#f97316' },
  eng: { name: 'Raj', role: 'Lead engineer', colour: '#0ea5e9' },
  user: { name: 'Mia', role: 'Power user', colour: '#16a34a' },
  inv: { name: 'Theo', role: 'Investor', colour: '#9333ea' },
};

/* ---------- mid-sprint interruptions ---------- */
export type InterruptKind = 'ceo' | 'outage' | 'scope' | 'security';
export interface Interrupt {
  kind: InterruptKind;
  who: Who;
  title: string;
  ask: string;
  yes: string;
  no: string;
  /** the pet project the CEO wants, or the feature that grew */
  ticket?: Ticket;
}

/** extra work that can land in a sprint: firefighting and patches */
export const OUTAGE: Ticket = { id: 'c-outage', title: 'Firefight the outage', kind: 'chore', points: 3, from: 'On call' };
export const PATCH: Ticket = { id: 'c-patch', title: 'Patch the security hole', kind: 'chore', points: 2, from: 'Security' };
