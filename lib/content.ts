import type { Bullet, Lens, LensCopy, LensOrAll, Tier, YearMonth } from '@/data/types';

/** Pick the copy for a lens, falling back to the default version. */
export function copyFor(copy: LensCopy, lens: LensOrAll): string {
  return lens === 'all' ? copy.default : (copy[lens] ?? copy.default);
}

/** Items visible under a lens. "all" shows everything. */
export function forLens<T extends { lenses: Lens[] }>(items: T[], lens: LensOrAll): T[] {
  return lens === 'all' ? items : items.filter((i) => i.lenses.includes(lens));
}

/** Items at or above a tier (1 = flagship only, 3 = everything). */
export function upToTier<T extends { tier: Tier }>(items: T[], tier: Tier): T[] {
  return items.filter((i) => i.tier <= tier);
}

/**
 * Bullets to show for a lens: those tagged for it plus untagged ones, in order.
 * If nothing matches, fall back to all bullets so a card is never empty.
 */
export function bulletsFor(bullets: Bullet[], lens: LensOrAll, max?: number): Bullet[] {
  const picked =
    lens === 'all' ? bullets : bullets.filter((b) => !b.lenses || b.lenses.includes(lens));
  const list = picked.length ? picked : bullets;
  return max ? list.slice(0, max) : list;
}

const key = (m?: YearMonth | 'present') => (m === 'present' ? '9999-99' : (m ?? '0000-00'));

/** Experience, newest first: ongoing roles first, then by end date, then start date. */
export function byRecency<T extends { start: YearMonth; end: YearMonth | 'present' }>(items: T[]): T[] {
  return [...items].sort((a, b) => key(b.end).localeCompare(key(a.end)) || b.start.localeCompare(a.start));
}

/** Projects/awards/certs, newest first; undated items last. */
export function byDate<T extends { date?: YearMonth }>(items: T[]): T[] {
  return [...items].sort((a, b) => key(b.date).localeCompare(key(a.date)));
}

/** Rank by tier, then recency within a tier. */
export function byTier<T extends { tier: Tier; date?: YearMonth }>(items: T[]): T[] {
  return byDate(items).sort((a, b) => a.tier - b.tier);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2025-08" → "Aug 2025", "present" → "Present". */
export function formatMonth(m: YearMonth | 'present'): string {
  if (m === 'present') return 'Present';
  const [y, mo] = m.split('-');
  return `${MONTHS[Number(mo) - 1]} ${y}`;
}
