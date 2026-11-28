'use client';

/* Simple-mode hero ideas, each switchable from a small preview panel (?hero=1,2,4 etc.):
   1 three-colour name   "Setty" flows through the three pillar colours (deep "ink" versions for paper)
   2 live line           "I build ___" cycles through one thing per pillar, in its colour
   3 photo               a small editorial portrait beside the name
   4 pillar tabs         the bottom line becomes three tabs with colour dots and a line each
   5 now strip           what's happening right now, with a pulsing dot
   The panel goes once the ideas are picked. */

import { useEffect, useState } from 'react';
import Image from 'next/image';

/** The pillar colours, deepened so they read on warm paper. */
export const INK = { safety: '#7a3fe0', swe: '#3f5fe0', product: '#1f9a63' } as const;
export type HeroIdea = 1 | 2 | 3 | 4 | 5;
const IDEAS: { id: HeroIdea; label: string }[] = [
  { id: 1, label: 'Three-colour name' },
  { id: 2, label: 'Live line' },
  { id: 3, label: 'Photo' },
  { id: 4, label: 'Pillar tabs' },
  { id: 5, label: 'Now strip' },
];

export function useHeroIdeas() {
  const [on, setOn] = useState<Set<HeroIdea>>(() => {
    if (typeof window === 'undefined') return new Set([1, 2, 4]);
    const q = new URLSearchParams(window.location.search).get('hero');
    return new Set((q ? q.split(',').map(Number) : [1, 2, 4]).filter((n) => n >= 1 && n <= 5) as HeroIdea[]);
  });
  const toggle = (id: HeroIdea) =>
    setOn((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      const u = new URL(window.location.href);
      u.searchParams.set('hero', [...next].sort().join(','));
      window.history.replaceState(null, '', u);
      return next;
    });
  return [on, toggle] as const;
}

export function HeroIdeasPanel({ on, toggle }: { on: Set<HeroIdea>; toggle: (id: HeroIdea) => void }) {
  return (
    <nav aria-label="Hero ideas" className="fixed bottom-4 left-4 z-[250] grid w-[220px] gap-1 rounded-2xl border border-black/10 bg-white/95 p-3 text-[13px] text-[#14131a] shadow-xl">
      <b className="mb-1 text-sm">Hero ideas</b>
      {IDEAS.map((x) => (
        <label key={x.id} className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={on.has(x.id)} onChange={() => toggle(x.id)} />
          {x.id} · {x.label}
        </label>
      ))}
    </nav>
  );
}

/** 1: the three-colour surname. */
export const tricolour: React.CSSProperties = {
  backgroundImage: `linear-gradient(100deg, ${INK.safety}, ${INK.swe}, ${INK.product}, ${INK.safety})`,
  backgroundSize: '300% 100%',
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
  animation: 'tricolour 9s linear infinite',
  // italic letters lean past their box; pad so the gradient (clipped to the text) doesn't cut the y off
  padding: '0 0.18em 0.12em 0.04em',
  margin: '0 -0.18em -0.12em -0.04em',
};

/** 2: "I build ___", typing out one phrase per pillar in its colour. */
const PHRASES: { text: string; color: string }[] = [
  { text: 'trading systems that run on their own', color: INK.swe },
  { text: 'evals that find where models fail', color: INK.safety },
  { text: 'products people actually use', color: INK.product },
];
export function LiveLine({ className = '' }: { className?: string }) {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const [del, setDel] = useState(false);
  useEffect(() => {
    const full = PHRASES[i].text;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const delay = reduced ? 2600 : !del && n === full.length ? 1900 : del ? 22 : 45;
    const id = window.setTimeout(() => {
      if (reduced) return setI((x) => (x + 1) % PHRASES.length);
      if (!del && n < full.length) setN(n + 1);
      else if (!del) setDel(true);
      else if (n > 0) setN(n - 1);
      else {
        setDel(false);
        setI((x) => (x + 1) % PHRASES.length);
      }
    }, delay);
    return () => window.clearTimeout(id);
  }, [i, n, del]);
  const p = PHRASES[i];
  return (
    <p className={className} aria-live="off">
      <span className="opacity-70">I build </span>
      <span style={{ color: p.color }}>{p.text.slice(0, n) || ' '}</span>
      <span className="ml-0.5 inline-block h-[0.9em] w-[2px] translate-y-[0.1em] animate-pulse" style={{ background: p.color }} />
    </p>
  );
}

export const TAPE: React.CSSProperties = {
  background: 'repeating-linear-gradient(90deg, rgba(255,255,255,.18) 0 2px, transparent 2px 6px), linear-gradient(180deg, rgba(240,226,190,.82), rgba(226,208,165,.78))',
  boxShadow: '0 1px 2px rgba(20,19,26,.18)',
  clipPath: 'polygon(2% 8%, 98% 0, 100% 92%, 0 100%)',
};
/** 3: a portrait, taped down like it's pinned to a board. */
export function HeroPhoto({ className = '' }: { className?: string }) {
  return (
    <figure className={className}>
      {/* two strips of tape holding it down */}
      <span aria-hidden className="absolute -left-5 -top-3 z-10 h-7 w-24 -rotate-[28deg] rounded-[2px]" style={TAPE} />
      <span aria-hidden className="absolute -right-6 -top-2 z-10 h-7 w-24 rotate-[24deg] rounded-[2px]" style={TAPE} />
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[3px] shadow-[0_24px_50px_rgba(20,19,26,.18)]">
        <Image src="/AdarshPhoto.jpeg" alt="Adarsh Setty" fill sizes="240px" className="object-cover" priority />
      </div>
    </figure>
  );
}

/** 4: the three pillars as tabs, each a jump into the work. */
const PILLARS: { label: string; line: string; color: string; href: string }[] = [
  { label: 'Engineering', line: 'Systems that run unattended', color: INK.swe, href: '#works' },
  { label: 'AI safety', line: 'Evals, red-teaming, interpretability', color: INK.safety, href: '#practice' },
  { label: 'Product', line: 'Things people actually use', color: INK.product, href: '#works' },
];
export function PillarTabs({ className = '' }: { className?: string }) {
  return (
    <div className={className}>
      {PILLARS.map((p) => (
        <a key={p.label} href={p.href} className="group flex items-start gap-2.5 py-1">
          <span className="mt-[0.45em] h-2 w-2 shrink-0 rounded-full transition-transform group-hover:scale-150" style={{ background: p.color }} />
          <span>
            <span className="block font-medium" style={{ color: p.color }}>
              {p.label}
            </span>
            <span className="block text-[13px] opacity-60">{p.line}</span>
          </span>
        </a>
      ))}
    </div>
  );
}

/** 5: what's happening now. */
export function NowStrip({ className = '' }: { className?: string }) {
  return (
    <p className={`flex items-center gap-2 ${className}`}>
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: INK.product }} />
        <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: INK.product }} />
      </span>
      <span>
        <b className="font-semibold">Now:</b> AI safety ops at Georgia Tech · building AutoTrade V4
      </span>
    </p>
  );
}
