/* Best scores for the arcade, kept in the visitor's browser only (localStorage 'arcade-bests').
   The arcade page reads the same map to show each game's best. */

const KEY = 'arcade-bests';

function readAll(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

/** this visitor's best score for a game, or 0 */
export function getBest(id: string): number {
  return Number(readAll()[id]) || 0;
}

/** records a finished game's score; returns the best so far and whether this one beat it */
export function saveBest(id: string, score: number): { best: number; record: boolean } {
  const prev = getBest(id);
  const record = score > prev;
  if (record) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [id]: String(score) }));
    } catch {}
  }
  return { best: Math.max(prev, score), record };
}

/** shuffles a copy of a list */
export function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** brings a game's board to the top of the screen (under the top bar) when it has scrolled away */
export function bringIntoView(el: HTMLElement | null) {
  if (!el) return;
  const top = el.getBoundingClientRect().top;
  // an instant jump: the site's smooth scrolling (Lenis) fights a native smooth scroll and overshoots
  if (top < 60 || top > window.innerHeight * 0.3) window.scrollTo(0, window.scrollY + top - 84);
}

/** colours the site's top bar to match a game while its page is open */
export function setBarColours(c: { bg: string; ink: string; soft: string; accent: string; accentInk: string }) {
  const root = document.documentElement;
  const vars: Record<string, string> = { bg: c.bg, ink: c.ink, soft: c.soft, accent: c.accent, 'accent-ink': c.accentInk };
  Object.entries(vars).forEach(([k, v]) => root.style.setProperty(`--game-${k}`, v));
  return () => Object.keys(vars).forEach((k) => root.style.removeProperty(`--game-${k}`));
}

/* Progress through a game's levels, also kept only in the visitor's browser
   (localStorage 'arcade-progress'), so a refresh or a trip elsewhere doesn't start you over. */
const PROGRESS = 'arcade-progress';
function readProgress(): Record<string, unknown> {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS) ?? '{}') ?? {};
  } catch {
    return {};
  }
}
export function getProgress<T>(id: string): T | null {
  return (readProgress()[id] as T | undefined) ?? null;
}
export function saveProgress(id: string, data: unknown) {
  try {
    localStorage.setItem(PROGRESS, JSON.stringify({ ...readProgress(), [id]: data }));
  } catch {
    /* private mode or full storage: progress just won't stick */
  }
}

/** the usual shape: how far you've got, your best per level, and a run to pick back up */
export type LevelProgress<R = unknown> = { reached: number; best: (number | null)[]; resume: R | null };
export function getLevels<R = unknown>(id: string): LevelProgress<R> {
  const p = getProgress<Partial<LevelProgress<R>>>(id);
  return { reached: p?.reached ?? 0, best: p?.best ?? [], resume: p?.resume ?? null };
}
/** after a level: unlock the next one, keep the better score, and remember the run (or clear it) */
export function saveLevels<R>(id: string, count: number, scores: (number | null | undefined)[], resume: R | null) {
  const p = getLevels<R>(id);
  const best = Array.from({ length: count }, (_, k) => {
    const a = p.best[k] ?? null;
    const b = scores[k] ?? null;
    return a === null || (b !== null && b > a) ? b : a;
  });
  const done = scores.filter((x) => x !== null && x !== undefined).length;
  const reached = Math.min(count - 1, Math.max(p.reached, done, ...scores.map((x, k) => (x === null || x === undefined ? 0 : k + 1))));
  saveProgress(id, { reached, best, resume });
}
