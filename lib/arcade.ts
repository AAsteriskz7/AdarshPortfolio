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
