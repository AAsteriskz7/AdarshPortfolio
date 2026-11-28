'use client';

/* Simple's Now (tickets), Experience (by year), Projects (a shelf that slides with the scroll)
   and Certifications (a ticker). */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { certifications, experience, projects } from '@/data/profile';
import type { Project } from '@/data/types';
import { formatMonth } from '@/lib/content';
import { ITEMS as NOW } from './NowSection';
import { tricolour } from './SimpleHero';
import { AWARD, CARD, Dot, Head, ISSUER_INK, PALETTE, Reveal, SERIF, Section, on, proof, tint, when, type Lens } from './SimpleKit';

gsap.registerPlugin(ScrollTrigger);

const PAPER = '#fbf8f1';
/* Now items keep one colour each wherever they appear, from their place in the list */
const NOW_COL = new Map(NOW.map((it, i) => [it.id, PALETTE[[0, 1, 2, 4, 6, 7][i % 6]]]));
const sortedNow = (lens: Lens) => [...NOW].sort((a, b) => Number(on(b.lenses, lens)) - Number(on(a.lenses, lens)));
const roles = () => experience.filter((e) => e.tier <= 2).sort((a, b) => b.start.localeCompare(a.start));
const ROLE_COL = new Map(roles().map((e, i) => [e.id, PALETTE[i % PALETTE.length]]));
const linkOf = (p: Project) => p.links?.demo ?? p.links?.site ?? p.links?.store ?? p.links?.repo;
const byIssuer = () => {
  const m = new Map<string, typeof certifications>();
  [...certifications].sort((a, b) => b.date.localeCompare(a.date)).forEach((c) => m.set(c.issuer, [...(m.get(c.issuer) ?? []), c]));
  return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
};

/* ================================================================== */
/* Sideways scroller: on desktop the section sticks and scrolling      */
/* down slides its track sideways; on phones you swipe it.             */
/* ================================================================== */

// scroll this many px down per px the shelf slides (under 1: it moves faster than you scroll)
const SPEED = 0.65;
function SideScroller({ id, head, count, children, height = 'h-[min(560px,66vh)]' }: { id: string; head: ReactNode; count: number; children: ReactNode; height?: string }) {
  const zone = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [dist, setDist] = useState(0);
  const [at, setAt] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 900px)');
    const measure = () => {
      const t = track.current;
      if (t) setDist(mq.matches ? Math.max(0, t.scrollWidth - window.innerWidth) : 0);
    };
    measure();
    window.addEventListener('resize', measure);
    mq.addEventListener('change', measure);
    return () => {
      window.removeEventListener('resize', measure);
      mq.removeEventListener('change', measure);
    };
  }, [count]);

  useEffect(() => {
    const t = track.current;
    const z = zone.current;
    if (!t || !z) return;
    if (!dist) {
      t.style.transform = '';
      return;
    }
    const st = ScrollTrigger.create({
      trigger: z,
      // start sliding as soon as the cards come into view, not once the section has stuck
      start: 'top 92%',
      end: 'bottom bottom',
      onUpdate: (s) => {
        t.style.transform = `translate3d(${-dist * s.progress}px, 0, 0)`;
        if (bar.current) bar.current.style.transform = `scaleX(${s.progress})`;
        setAt(Math.min(count - 1, Math.round(s.progress * (count - 1))));
      },
    });
    ScrollTrigger.refresh();
    return () => st.kill();
  }, [dist, count]);

  const onSwipe = (el: HTMLDivElement) => {
    const p = el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth);
    if (bar.current) bar.current.style.transform = `scaleX(${p})`;
    setAt(Math.min(count - 1, Math.round(p * (count - 1))));
  };

  return (
    <section id={id} className="pt-[clamp(64px,9vw,128px)]">
      <div className="mx-auto max-w-[1400px] px-[var(--pad)]">{head}</div>
      <div ref={zone} className="relative" style={{ height: dist ? `calc(100vh + ${Math.round(dist * SPEED)}px)` : undefined }}>
        <div className={dist ? 'sticky top-0 flex h-screen flex-col justify-center overflow-hidden' : ''}>
          <div
            ref={track}
            onScroll={dist ? undefined : (ev) => onSwipe(ev.currentTarget)}
            className={`${height} ${dist ? 'flex w-max gap-5 px-[var(--pad)] will-change-transform' : 'flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-[var(--pad)] px-[var(--pad)] pb-6 [scrollbar-width:none]'}`}
          >
            {children}
          </div>
          <div className="mx-auto mt-8 flex w-full max-w-[1400px] items-center gap-6 px-[var(--pad)]">
            <span className="font-mono text-[13px] tabular-nums text-[var(--ink)]">
              {String(at + 1).padStart(2, '0')} / {count}
            </span>
            <span className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-[var(--line)]">
              <span ref={bar} className="absolute inset-0 origin-left rounded-full" style={{ transform: 'scaleX(0)', background: 'linear-gradient(90deg, #3f5fe0, #e0663f, #1f9a63, #e8b931, #7a3fe0)' }} />
            </span>
            <span className="font-mono text-[12px] uppercase tracking-[0.16em] text-[var(--ink)] opacity-70">{dist ? 'keep scrolling' : 'swipe'} →</span>
          </div>
        </div>
      </div>
      <div className="pb-[clamp(64px,9vw,128px)]" />
    </section>
  );
}

/* ================================================================== */
/* NOW                                                                 */
/* ================================================================== */




/** Now: tickets, one per thing; the stub says admit one. */
export function NowTickets({ lens }: { lens: Lens }) {
  const items = sortedNow(lens);
  return (
    <Section id="s-now">
      <Head n="02" title="Now showing" line="What’s on my desk at the moment. One ticket each." />
      <div className="grid gap-8 lg:grid-cols-2">
        {items.map((it, i) => {
          const { bg, fg } = NOW_COL.get(it.id)!;
          return (
            <Reveal key={it.id} delay={(i % 2) * 120} style={{ opacity: on(it.lenses, lens) ? 1 : 0.45 }}>
              <article className="flex drop-shadow-[0_18px_30px_rgba(20,19,26,.16)] transition-transform duration-500 hover:-translate-y-1 hover:rotate-0" style={{ rotate: `${[-1.2, 1, 0.8, -0.9][i % 4]}deg` }}>
                <div className="relative flex min-h-[300px] min-w-0 flex-1 flex-col justify-between rounded-l-[14px] p-5 sm:p-7" style={{ background: bg, color: fg }}>
                  <div className="flex items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.16em] opacity-85 sm:text-[11px] sm:tracking-[0.2em]">
                    <span><span className="hidden sm:inline">Now showing · </span>{it.kind}</span>
                    <span>№ {String(i + 1).padStart(3, '0')}</span>
                  </div>
                  <div>
                    <p className={`${SERIF} text-[clamp(40px,4vw,64px)] leading-[0.9] tracking-[-0.02em]`}>{it.name}</p>
                    <p className="mt-2 text-lg italic opacity-90">{it.line}</p>
                    <p className="mt-4 text-[15px] leading-snug opacity-90">{it.blurb}</p>
                  </div>
                </div>
                {/* the stub, torn along the dotted line */}
                <div className="relative flex w-[78px] shrink-0 flex-col sm:w-[112px] items-center justify-between rounded-r-[14px] border-l-2 border-dashed py-6" style={{ background: CARD, borderColor: tint(bg, 60, 'transparent') }}>
                  <span aria-hidden className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-[var(--paper)]" />
                  <span aria-hidden className="absolute -bottom-3 -left-3 h-6 w-6 rounded-full bg-[var(--paper)]" />
                  <span className="font-mono text-[11px] uppercase tracking-[0.2em] [writing-mode:vertical-rl]" style={{ color: bg === '#e8b931' ? '#a07a10' : bg }}>
                    Admit one
                  </span>
                  <span className="text-center font-mono text-[10px] uppercase leading-tight tracking-[0.12em] text-[var(--ink)] opacity-70">{it.placeholder ? 'soon' : it.since.replace('Since ', '')}</span>
                  <span aria-hidden className="flex h-9 items-stretch gap-[2px]">
                    {[3, 1, 2, 1, 3, 2, 1, 1, 3, 1, 2].map((w, k) => (
                      <span key={k} className="bg-[var(--ink)]" style={{ width: w }} />
                    ))}
                  </span>
                </div>
              </article>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}

/* ================================================================== */
/* EXPERIENCE                                                          */
/* ================================================================== */




/** Experience: pick a year; see everything that was going on in it. */
export function ExpYears({ lens }: { lens: Lens }) {
  const list = useMemo(() => roles(), []);
  const thisYear = new Date().getFullYear();
  const years = useMemo(() => {
    const first = Math.min(...list.map((e) => Number(e.start.slice(0, 4))));
    const ys: number[] = [];
    for (let y = first; y <= thisYear; y++) ys.push(y);
    return ys;
  }, [list, thisYear]);
  const [year, setYear] = useState(thisYear);
  const live = list.filter((e) => Number(e.start.slice(0, 4)) <= year && (e.end === 'present' || Number(e.end.slice(0, 4)) >= year));
  return (
    <Section id="s-exp">
      <Head n="03" title="Experience" line="Pick a year and see everything I had going on in it." />
      <Reveal className="flex flex-wrap items-baseline gap-x-[clamp(16px,3vw,48px)] gap-y-2">
        {years.map((y) => (
          <button key={y} type="button" onClick={() => setYear(y)} onMouseEnter={() => setYear(y)} className={`${SERIF} text-[clamp(56px,8vw,140px)] leading-[0.9] tracking-[-0.03em] transition-all duration-300`} style={y === year ? tricolour : { color: 'transparent', WebkitTextStroke: '1.5px var(--ink)' }}>
            {y}
          </button>
        ))}
      </Reveal>
      <p className="mt-6 font-mono text-[13px] uppercase tracking-[0.16em] text-[var(--ink)]">
        {live.length} {live.length === 1 ? 'thing' : 'things'} going on in {year}
      </p>
      <div key={year} className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {live.map((e, i) => {
          const { bg, fg } = ROLE_COL.get(e.id)!;
          return (
            <article key={e.id} className="flex min-h-[230px] flex-col justify-between rounded-[12px] p-6 shadow-[0_14px_30px_rgba(20,19,26,.12)] [animation:rise_.5s_ease-out_both]" style={{ background: bg, color: fg, animationDelay: `${i * 60}ms`, opacity: on(e.lenses, lens) ? 1 : 0.45 }}>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] opacity-80">
                {formatMonth(e.start)} – {formatMonth(e.end)}
              </p>
              <div>
                <h3 className={`${SERIF} text-[34px] leading-[0.92]`}>{e.org}</h3>
                <p className="mt-1.5 text-[15px] italic opacity-90">{e.role}</p>
                <p className="mt-3 line-clamp-3 text-[15px] leading-snug opacity-90">{e.summary}</p>
              </div>
            </article>
          );
        })}
      </div>
    </Section>
  );
}

/* ================================================================== */
/* PROJECTS: the shelf. Each card its own colour; scroll slides it.    */
/* ================================================================== */

function useRanked(lens: Lens) {
  return useMemo(() => {
    const score = (p: Project) => (lens !== 'all' && p.lenses.includes(lens) ? 1000 : 0) + (p.tier === 1 ? 300 : 0) + (p.status === 'live' ? 120 : 0) + (AWARD.has(p.id) ? 80 : 0) + (p.date ? Number(p.date.replace('-', '')) / 1e4 : 0);
    return projects
      .filter((p) => p.tier <= 2)
      .sort((a, b) => score(b) - score(a))
      .slice(0, 12);
  }, [lens]);
}
export function ProjShelf({ lens }: { lens: Lens }) {
  const list = useRanked(lens);
  return (
    <SideScroller id="s-projects" count={list.length} head={<Head n="04" title="Projects" line="The bigger things I’ve built. Keep scrolling and they slide past." />}>
      {list.map((p, i) => {
        const { bg, fg } = PALETTE[i % PALETTE.length];
        const a = AWARD.get(p.id);
        const link = linkOf(p);
        const inner = (
          <>
            <div className="flex items-start justify-between">
              <span className={`${SERIF} text-[clamp(80px,7vw,112px)] leading-[0.8] opacity-90`}>{String(i + 1).padStart(2, '0')}</span>
              {a && (
                <span className="grid h-[88px] w-[88px] rotate-12 place-items-center rounded-full p-2 text-center font-mono text-[10px] font-semibold uppercase leading-tight tracking-[0.1em] shadow-[0_6px_14px_rgba(0,0,0,.25)] transition-transform duration-500 group-hover:rotate-[36deg]" style={{ background: fg, color: bg }}>
                  {a.title.split(',')[0]}
                </span>
              )}
            </div>
            <div>
              <p className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.16em] opacity-80">
                {p.status === 'live' && <Dot c={fg} live />}
                {p.kind} · {p.date?.slice(0, 4)}
              </p>
              <h3 className={`${SERIF} mt-3 text-[clamp(40px,3.6vw,60px)] leading-[0.9] tracking-[-0.02em]`}>{p.title}</h3>
              <p className="mt-4 text-[16px] leading-snug opacity-90">{p.summary}</p>
              <p className="mt-5 flex justify-between gap-4 border-t pt-3 font-mono text-[11px] uppercase tracking-[0.14em]" style={{ borderColor: fg === PAPER ? 'rgba(255,255,255,.3)' : 'rgba(20,19,26,.25)' }}>
                <span>{proof(p)}</span>
                {link && <span className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5">↗</span>}
              </p>
            </div>
          </>
        );
        const cls = 'group flex h-full w-[min(400px,80vw)] shrink-0 snap-start flex-col justify-between rounded-[14px] p-8 shadow-[0_18px_40px_rgba(20,19,26,.16)] transition-transform duration-500 hover:-translate-y-2 hover:rotate-[-1deg]';
        const style = { background: bg, color: fg, opacity: on(p.lenses, lens) ? 1 : 0.45 };
        return link ? (
          <a key={p.id} href={link} target="_blank" rel="noreferrer" className={cls} style={style}>
            {inner}
          </a>
        ) : (
          <div key={p.id} className={cls} style={style}>
            {inner}
          </div>
        );
      })}
      <Link href="/archive" className="group flex h-full w-[min(400px,80vw)] shrink-0 snap-start flex-col justify-between rounded-[14px] border-2 border-dashed border-[var(--ink)] p-8 text-[var(--ink)]">
        <span className="font-mono text-[12px] uppercase tracking-[0.16em]">+ {projects.length - list.length} more</span>
        <span className={`${SERIF} text-[clamp(44px,4vw,64px)] leading-[0.9]`}>
          Everything else, in the archive
          <span className="mt-6 grid h-16 w-16 place-items-center rounded-full bg-[var(--ink)] text-2xl text-[var(--paper)] transition-transform duration-300 group-hover:translate-x-2">→</span>
        </span>
      </Link>
    </SideScroller>
  );
}

/* ================================================================== */
/* CERTIFICATIONS: the ticker                                          */
/* ================================================================== */

export function CertMarquee() {
  const list = useMemo(() => [...certifications].sort((a, b) => b.date.localeCompare(a.date)), []);
  const rows = [0, 1, 2].map((r) => list.filter((_, i) => i % 3 === r));
  return (
    <Section id="s-certs">
      <Head
        n="05"
        title="Certifications"
        line="AI safety from BlueDot, building with Claude from Anthropic, and a few more. Hover a row to stop it; click to open."
        aside={
          <p className="text-[var(--ink)]">
            <span className={`${SERIF} block text-[96px] leading-none`} style={tricolour}>
              {list.length}
            </span>
            <span className="font-mono text-[12px] uppercase tracking-[0.16em]">certificates</span>
          </p>
        }
      />
      <div className="-mx-[var(--pad)] flex flex-col gap-4 overflow-hidden py-2">
        {rows.map((row, r) => (
          <div key={r} className="flex w-max hover:[animation-play-state:paused]" style={{ animation: `marquee ${50 + r * 12}s linear infinite`, animationDirection: r % 2 ? 'reverse' : 'normal' }}>
            {[...row, ...row].map((c, i) => {
              const k = ISSUER_INK(c.issuer);
              return (
                <a
                  key={`${c.id}-${i}`}
                  href={c.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-hidden={i >= row.length}
                  tabIndex={i >= row.length ? -1 : 0}
                  className="relative mr-4 flex shrink-0 items-center gap-4 rounded-[10px] border-2 px-6 py-5 transition-transform duration-300 hover:-translate-y-1"
                  style={{ borderColor: k, background: tint(k, 8), rotate: `${[-1, 0.8, -0.5, 1.2][i % 4]}deg` }}
                >
                  <span className="h-3 w-3 rounded-full" style={{ background: k }} />
                  <span className={`${SERIF} whitespace-nowrap text-[clamp(26px,2.4vw,38px)] leading-none text-[var(--ink)]`}>{c.title}</span>
                  <span className="whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.14em]" style={{ color: k }}>
                    {c.issuer} · {when(c.date)}
                  </span>
                </a>
              );
            })}
          </div>
        ))}
      </div>
      <Reveal className="mt-10 flex flex-wrap gap-x-8 gap-y-2 font-mono text-[12px] uppercase tracking-[0.14em] text-[var(--ink)]">
        {byIssuer().map(([iss, l]) => (
          <span key={iss} className="flex items-center gap-2">
            <Dot c={ISSUER_INK(iss)} /> {iss} × {l.length}
          </span>
        ))}
      </Reveal>
    </Section>
  );
}
