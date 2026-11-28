'use client';

/* Shared pieces for Simple mode's sections (and their layout options): the lens and its colours,
   the reveal-on-scroll wrapper, the section head, tape, dots, and a few data helpers. */

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { awards } from '@/data/profile';
import type { Project, Skill } from '@/data/types';
import { INK, TAPE } from './SimpleHero';

export type Lens = 'all' | 'swe' | 'safety' | 'product';
export type Lane = Exclude<Lens, 'all'>;
export const PILLARS: { id: Lane; label: string; line: string; color: string }[] = [
  { id: 'swe', label: 'Engineering', line: 'Systems that hold up.', color: INK.swe },
  { id: 'safety', label: 'AI safety', line: 'Models you can trust.', color: INK.safety },
  { id: 'product', label: 'Product', line: 'Things people actually use.', color: INK.product },
];
export const colorOf = (lenses: string[], lens: Lens) => {
  const pick = lens !== 'all' && lenses.includes(lens) ? lens : (lenses.find((l) => l === 'swe' || l === 'safety' || l === 'product') ?? 'swe');
  return INK[pick as Lane];
};
export const on = (lenses: string[], lens: Lens) => lens === 'all' || lenses.includes(lens);
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const when = (d?: string) => (d ? `${MONTHS[Number(d.slice(5, 7)) - 1] ?? ''} ${d.slice(0, 4)}` : '');
export const SERIF = 'font-[family-name:var(--serif)]';
export const CARD = '#fbf8f1'; // a sheet of paper a shade lighter than the page
export const tint = (c: string, pct: number, base = CARD) => `color-mix(in srgb, ${c} ${pct}%, ${base})`;

/** Fades and lifts its children in the first time they scroll into view. */
export function Reveal({ children, className = '', delay = 0, style }: { children: ReactNode; className?: string; delay?: number; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`transition-[opacity,transform] duration-700 ease-out ${shown ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'} ${className}`} style={{ transitionDelay: `${delay}ms`, ...style }}>
      {children}
    </div>
  );
}

/** Every section opens the same way: a number, a big serif title, one line. */
export function Head({ n, title, line, aside }: { n: string; title: string; line: string; aside?: ReactNode }) {
  return (
    <Reveal className="mb-14 grid gap-3 border-t border-[var(--line)] pt-6 md:grid-cols-12">
      <span className="font-mono text-[13px] tracking-[0.2em] text-[var(--mute)] md:col-span-2">{n}</span>
      <div className="md:col-span-7">
        <h2 className={`${SERIF} text-[clamp(52px,7.4vw,128px)] leading-[0.9] tracking-[-0.025em] text-[var(--ink)]`}>{title}</h2>
        <p className="mt-4 max-w-[52ch] text-lg leading-snug text-[var(--ink)] opacity-80 sm:text-xl">{line}</p>
      </div>
      {aside && <div className="md:col-span-3 md:self-end">{aside}</div>}
    </Reveal>
  );
}
export const Section = ({ id, children }: { id: string; children: ReactNode }) => (
  <section id={id} className="px-[var(--pad)] py-[clamp(64px,9vw,128px)]">
    <div className="mx-auto max-w-[1400px]">{children}</div>
  </section>
);
export const Dot = ({ c, live = false }: { c: string; live?: boolean }) => (
  <span className="relative inline-flex h-2.5 w-2.5">
    {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: c }} />}
    <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ background: c }} />
  </span>
);
export const Tape = ({ className = '' }: { className?: string }) => <span aria-hidden className={`absolute z-10 h-7 w-28 rounded-[2px] ${className}`} style={TAPE} />;

export const ym = (s: string) => {
  const [y, m] = s.split('-').map(Number);
  return y * 12 + (m - 1);
};

export const AWARD = new Map(awards.filter((a) => a.project).map((a) => [a.project!, a]));
export function proof(p: Project) {
  const a = AWARD.get(p.id);
  if (a) return a.event;
  if (p.links?.store) return /chrome/i.test(p.links.store) ? 'On the Chrome Web Store' : /apple/i.test(p.links.store) ? 'On the App Store' : 'On Google Play';
  if (p.status === 'live') return 'Live';
  return p.stack.slice(0, 3).join(' · ');
}

export const PERF: CSSProperties = {
  background: `radial-gradient(circle, var(--paper) 3.4px, transparent 3.9px) -6px -6px / 12px 12px, ${CARD}`,
};
export const ISSUER_INK = (issuer: string) => (/anthropic/i.test(issuer) ? INK.swe : /bluedot/i.test(issuer) ? INK.safety : INK.product);

export const AREAS: { id: Skill['group']; label: string }[] = [
  { id: 'language', label: 'Languages' },
  { id: 'ai', label: 'AI & ML' },
  { id: 'frontend', label: 'Frontend' },
  { id: 'backend', label: 'Backend' },
  { id: 'data', label: 'Data' },
  { id: 'devops', label: 'Ship' },
  { id: 'product', label: 'Product' },
  { id: 'design', label: 'Design' },
];
export const RANK = { core: 3, strong: 2, working: 1 } as const;

/* a run of colours for things that each get their own (shelf cards, Now cards, roles…) */
export const PALETTE: { bg: string; fg: string }[] = [
  { bg: INK.swe, fg: CARD },
  { bg: '#e0663f', fg: CARD },
  { bg: INK.product, fg: CARD },
  { bg: '#e8b931', fg: '#14131a' },
  { bg: INK.safety, fg: CARD },
  { bg: '#14131a', fg: CARD },
  { bg: '#d94f8a', fg: CARD },
  { bg: '#1f8a8a', fg: CARD },
];
