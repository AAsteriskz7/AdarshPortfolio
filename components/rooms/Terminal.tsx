'use client';

/* Terminal: certificates typed out as shell commands and output as you scroll.
   Built as a Certifications layout option; kept (unused for now) to reuse somewhere else later. */

import { useEffect, useMemo, useRef } from 'react';
import { certifications } from '@/data/profile';
import type { Certification } from '@/data/types';
import type { PillarLens } from './PillarPicker';

type Lane = 'safety' | 'swe' | 'product';
const COLOR: Record<Lane, string> = { safety: '#b26bff', swe: '#6e8bff', product: '#7dffb3' };
/** Which pillar a certificate belongs to, from its issuer and subject. */
function laneOf(c: Certification): Lane {
  if (c.issuer === 'BlueDot Impact' || /capabilities|safety/i.test(c.title)) return 'safety';
  if (/fluency|teaching|101|cowork|leader/i.test(c.title) || c.issuer === 'Google Cloud') return 'product';
  return 'swe';
}
const ISSUER_ORDER = ['Anthropic', 'BlueDot Impact', 'Google Cloud', 'Microsoft & LinkedIn'];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

function sorted(lens: PillarLens) {
  return [...certifications].sort((a, b) => {
    const m = (c: Certification) => (lens !== 'all' && laneOf(c) === lens ? 1 : 0);
    return m(b) - m(a) || b.date.localeCompare(a.date);
  });
}
function byIssuer(list: Certification[]) {
  const groups = ISSUER_ORDER.map((issuer) => ({ issuer, items: list.filter((c) => c.issuer === issuer) }));
  // the group holding the picked pillar's first match goes first
  return groups.filter((g) => g.items.length).sort((a, b) => list.indexOf(a.items[0]) - list.indexOf(b.items[0]));
}
const tint = (c: Certification, lens: PillarLens) => COLOR[laneOf(c)] + (lens === 'all' || laneOf(c) === lens ? '' : '');
const dim = (c: Certification, lens: PillarLens) => (lens === 'all' || laneOf(c) === lens ? 1 : 0.4);

/** rAF loop with a smoothed pin progress (0 when the section reaches the top, 1 as it releases). */
function usePin(ref: React.RefObject<HTMLElement | null>, fn: (p: number) => void, deps: unknown[]) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let s = -1;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.bottom < -200 || r.top > vh + 200) return;
      const target = clamp01(-r.top / Math.max(1, r.height - vh));
      s = s < 0 || reduced ? target : s + (target - s) * 0.14;
      fn(reduced ? 1 : s);
    };
    tick();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function TerminalHeading({ className = '' }: { className?: string }) {
  return (
    <div className={className}>
      <h2 className="font-display text-4xl font-bold leading-[0.95] tracking-tight text-paper sm:text-6xl">Certifications</h2>
      <p className="mt-3 max-w-[46ch] text-xl font-medium leading-snug text-paper sm:text-2xl">
        {certifications.length} of them: AI safety from BlueDot, building with Claude from Anthropic, and a few more.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 9 · Terminal                                                        */
/* ------------------------------------------------------------------ */

export function Terminal({ lens }: { lens: PillarLens }) {
  const groups = useMemo(() => byIssuer(sorted(lens)), [lens]);
  const list = useMemo(() => sorted(lens), [lens]);
  const sec = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
  // every line: what it says, its colour, and (for certificates) where it links
  const lines = useMemo(() => {
    const L: { text: string; kind: 'cmd' | 'out' | 'cert'; c?: Certification }[] = [];
    L.push({ text: 'ls certifications/', kind: 'cmd' });
    L.push({ text: groups.map((g) => `${slug(g.issuer)}/ (${g.items.length})`).join('   '), kind: 'out' });
    L.push({ text: `cat certifications/*/* | sort --newest${lens === 'all' ? '' : ` --first ${lens}`}`, kind: 'cmd' });
    list.forEach((c) => L.push({ text: `${c.date}  ${c.issuer.padEnd(20).slice(0, 20)}  ${c.title}`, kind: 'cert', c }));
    L.push({ text: 'wc -l', kind: 'cmd' });
    L.push({ text: `${list.length} certificates`, kind: 'out' });
    return L;
  }, [groups, list, lens]);
  const total = useMemo(() => lines.reduce((s, l) => s + l.text.length + 1, 0), [lines]);
  usePin(
    sec,
    (p) => {
      let left = ease(clamp01(p / 0.92)) * total;
      const el = body.current;
      if (!el) return;
      let last: HTMLElement | null = null;
      el.querySelectorAll<HTMLElement>('[data-line]').forEach((row, i) => {
        const text = lines[i].text;
        const n = Math.max(0, Math.min(text.length, Math.floor(left)));
        left -= text.length + 1;
        const out = row.querySelector<HTMLElement>('[data-text]')!;
        const want = text.slice(0, n);
        if (out.textContent !== want) out.textContent = want;
        row.style.display = n > 0 || (i > 0 && left > -text.length - 1 && lines[i].kind === 'cmd') ? '' : 'none';
        if (n > 0) last = row;
      });
      // keep the newest line in view, like a real terminal
      el.querySelectorAll('[data-caret]').forEach((c) => c.remove());
      if (last) {
        const caret = document.createElement('span');
        caret.dataset.caret = '';
        caret.className = 'ml-0.5 inline-block h-[1.05em] w-[0.55em] translate-y-[2px] animate-pulse bg-[#7dffb3]';
        (last as HTMLElement).appendChild(caret);
      }
      el.scrollTop = el.scrollHeight;
    },
    [lens, total],
  );
  return (
    <div ref={sec} className="relative" style={{ height: '300vh' }}>
      <div className="sticky top-0 flex h-screen flex-col overflow-hidden px-5 pt-24 sm:px-10">
        <TerminalHeading className="relative z-30" />
        <div className="mt-8 flex min-h-0 flex-1 flex-col pb-10">
          <div className="mx-auto flex min-h-0 w-full max-w-[1000px] flex-1 flex-col overflow-hidden rounded-xl border border-paper/15 bg-[#0a0b0f] shadow-[0_40px_100px_rgba(0,0,0,.7)]">
            <div className="flex items-center gap-2 border-b border-paper/10 px-4 py-2.5">
              <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
              <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
              <span className="h-3 w-3 rounded-full bg-[#28c840]" />
              <span className="ml-3 font-mono text-xs text-paper/45">adarsh@portfolio: ~/certifications</span>
            </div>
            <div ref={body} className="min-h-0 flex-1 overflow-hidden p-4 font-mono text-[12px] leading-relaxed sm:p-5 sm:text-[14px]">
              {lines.map((l, i) => {
                const col = l.c ? tint(l.c, lens) : undefined;
                const inner = (
                  <>
                    {l.kind === 'cmd' && <span className="text-[#7dffb3]">adarsh@portfolio:~$ </span>}
                    {l.kind === 'cert' && <span style={{ color: col }}>✓ </span>}
                    <span data-text className={l.kind === 'cmd' ? 'text-paper' : l.kind === 'out' ? 'text-[#6e8bff]' : 'text-paper/85'} />
                  </>
                );
                return l.c ? (
                  <a key={i} data-line href={l.c.url} target="_blank" rel="noreferrer" className="block whitespace-pre hover:bg-white/5" style={{ display: 'none', opacity: dim(l.c, lens) }}>
                    {inner}
                  </a>
                ) : (
                  <div key={i} data-line className="whitespace-pre-wrap" style={{ display: 'none' }}>
                    {inner}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

