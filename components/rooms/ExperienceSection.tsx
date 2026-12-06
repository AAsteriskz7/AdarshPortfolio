'use client';

/* Experience, after the Now tunnel: the roles wrap a 3D double helix (DNA) that turns as you
   scroll, each role swinging round to the front in turn, with a glowing partner strand and
   rungs in each role's pillar colour. Picking a pillar in Act II highlights matching roles. */

import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { experience } from '@/data/profile';
import type { Experience } from '@/data/types';
import { bulletsFor, formatMonth } from '@/lib/content';
import { LensChip, type PillarLens } from './PillarPicker';

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

const COLOR: Record<string, string> = { safety: '#b26bff', swe: '#6e8bff', product: '#7dffb3', visual: '#f1f0ea' };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const ROLES = experience.filter((e) => e.tier <= 2);
const month = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return (y - 2022) * 12 + (m - 1);
};
const dates = (e: Experience) => `${formatMonth(e.start)} — ${e.end === 'present' ? 'Now' : formatMonth(e.end)}`;
const colorOf = (e: Experience, lens: PillarLens) => COLOR[lens !== 'all' && e.lenses.includes(lens) ? lens : (e.lenses[0] ?? 'visual')];
const matches = (e: Experience, lens: PillarLens) => lens === 'all' || e.lenses.includes(lens);

function Heading({ className = '', lens = 'all' }: { className?: string; lens?: PillarLens }) {
  return (
    <div className={className}>
      <h2 className="font-display text-4xl font-bold leading-[0.95] tracking-tight text-paper sm:text-6xl">Experience</h2>
      <p className="mt-3 max-w-[44ch] text-xl font-medium leading-snug text-paper sm:text-2xl">Where I&apos;ve worked, often a few things at once.</p>
      <LensChip lens={lens} what="only" />
    </div>
  );
}

/** rAF loop with a smoothed pin progress (0 when the section reaches the top, 1 as it releases). */
function usePin(ref: React.RefObject<HTMLElement | null>, fn: (p: number, rect: DOMRect, vh: number) => void, deps: unknown[]) {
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
      fn(reduced ? 1 : s, r, vh);
    };
    tick();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/* ------------------------------------------------------------------ */
/* Shared card                                                         */
/* ------------------------------------------------------------------ */

const BY_NEWEST = [...ROLES].sort((a, b) => month(b.start) - month(a.start));

function RoleCard({ e, lens, full = false, className = '', style }: { e: Experience; lens: PillarLens; full?: boolean; className?: string; style?: CSSProperties }) {
  const c = colorOf(e, lens);
  return (
    <article
      className={`flex flex-col justify-between rounded-3xl border bg-[#0d0e15] p-6 sm:p-7 ${className}`}
      // a brighter border with the faintest glow around the edge, in the role's colour
      style={{ borderColor: `${c}b3`, boxShadow: `0 0 10px ${c}38, 0 30px 80px rgba(0,0,0,.7)`, ...style }}
    >
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-3xl" style={{ background: `radial-gradient(90% 70% at 100% 0%, ${c}33, transparent 65%)` }} />
      <div className="relative">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-paper/60">{dates(e)}</p>
        <h3 className="mt-3 font-display text-2xl font-extrabold uppercase leading-[0.95] tracking-tight text-paper sm:text-[1.7rem]">{e.org}</h3>
        <p className="mt-2 font-editorial text-lg italic sm:text-xl" style={{ color: c }}>
          {e.role}
        </p>
      </div>
      {full ? (
        <ul className="relative mt-4 grid gap-2 text-[15px] leading-snug text-paper/80">
          {bulletsFor(e.bullets, lens, 2).map((b) => (
            <li key={b.label}>
              <b className="font-semibold text-paper">{b.label}:</b> {b.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="relative mt-4 text-[15px] leading-snug text-paper/80">{e.summary}</p>
      )}
    </article>
  );
}

function Counter({ refEl, total }: { refEl: React.RefObject<HTMLSpanElement | null>; total: number }) {
  return (
    <p className="absolute bottom-8 left-1/2 z-20 -translate-x-1/2 font-mono text-xs uppercase tracking-[0.25em] text-paper/70">
      <span ref={refEl}>01</span> / {String(total).padStart(2, '0')}
    </p>
  );
}
const pad2 = (n: number) => String(n).padStart(2, '0');

/* ------------------------------------------------------------------ */
/* Helix: the roles wrap a 3D double helix that turns as you scroll    */
/* ------------------------------------------------------------------ */

function Helix({ lens }: { lens: PillarLens }) {
  // a picked pillar shows only its roles (each pillar has plenty to fill the helix)
  const roles = useMemo(() => (lens === 'all' ? BY_NEWEST : BY_NEWEST.filter((e) => e.lenses.includes(lens))), [lens]);
  const sec = useRef<HTMLDivElement>(null);
  const spiral = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const STEP = 36; // degrees between roles around the helix
  const RISE = 120; // px each role sits below the previous

  usePin(
    sec,
    (p) => {
      const n = roles.length;
      const at = p * (n - 1);
      if (count.current) count.current.textContent = pad2(Math.round(at) + 1);
      // turn the whole helix so role `at` faces you, and lift it so that role is centred
      if (spiral.current) spiral.current.style.transform = `translateY(${(-at * RISE).toFixed(1)}px) rotateY(${(-at * STEP).toFixed(2)}deg)`;
      spiral.current?.querySelectorAll<HTMLElement>('[data-card]').forEach((el, i) => {
        const front = 1 - clamp01(Math.abs(i - at));
        el.style.opacity = (0.25 + front * 0.75).toFixed(3);
      });
    },
    [roles.length, lens],
  );

  const R = 'min(36vw, 430px)';
  return (
    <div ref={sec} className="relative" style={{ height: `${roles.length * 45 + 80}vh` }}>
      <div className="sticky top-0 h-screen overflow-hidden [perspective:1500px]">
        <Heading className="absolute inset-x-0 top-0 z-30 px-5 pb-12 pt-24 max-md:bg-[linear-gradient(180deg,#08090d_72%,transparent)] sm:px-10" lens={lens} />
        <div className="absolute left-1/2 top-[62%] md:top-[56%]" style={{ transformStyle: 'preserve-3d' }}>
          <div ref={spiral} className="will-change-transform" style={{ transformStyle: 'preserve-3d' }}>
            {roles.map((e, i) => {
              const c = colorOf(e, lens);
              const a = i * STEP;
              const y = i * RISE;
              return (
                <div key={e.id} style={{ transformStyle: 'preserve-3d' }}>
                  {/* the rung: a line through the axis from this role to its partner dot */}
                  <span
                    aria-hidden
                    className="absolute left-0 top-0 h-[2px] rounded-full"
                    style={{
                      width: `calc(${R} * 2)`,
                      transform: `translate(-50%, ${y}px) rotateY(${a + 90}deg)`,
                      // a touch more visible: thicker, brighter, only a soft dip through the axis, faint glow
                      background: `linear-gradient(90deg, ${c}, ${c}66 42%, ${c}33 50%, ${c}66 58%, ${c})`,
                      boxShadow: `0 0 8px ${c}66`,
                      opacity: 0.8,
                    }}
                  />
                  {/* the partner strand: a glowing dot on the opposite side */}
                  <span
                    aria-hidden
                    className="absolute left-0 top-0 h-3 w-3 rounded-full"
                    style={{ background: c, boxShadow: `0 0 14px ${c}`, transform: `translate(-50%, calc(${y}px - 50%)) rotateY(${a + 180}deg) translateZ(${R})` }}
                  />
                  <div
                    data-card
                    className="absolute left-0 top-0 [backface-visibility:hidden]"
                    style={{ transform: `translate(-50%, calc(${y}px - 50%)) rotateY(${a}deg) translateZ(${R})`, opacity: 0.3 }}
                  >
                    <div style={{ opacity: matches(e, lens) ? 1 : 0.45 }}>
                      <RoleCard e={e} lens={lens} className="relative min-h-[200px] w-[min(64vw,320px)] md:min-h-[220px]" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <Counter refEl={count} total={roles.length} />
      </div>
    </div>
  );
}

export function ExperienceSection({ lens }: { lens: PillarLens }) {
  return <Helix lens={lens} />;
}
