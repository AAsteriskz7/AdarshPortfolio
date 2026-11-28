'use client';

/* Simple mode's Experience: the desk pile. The section holds while you scroll and each role is
   dealt onto the pile as a record card, oldest first, so today's role lands last, on top. */

import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { experience } from '@/data/profile';
import type { Experience } from '@/data/types';
import { formatMonth } from '@/lib/content';
import { Head, PALETTE, SERIF, on, tint, type Lens } from './SimpleKit';

gsap.registerPlugin(ScrollTrigger);

const PAPER = '#fbf8f1';
const INKD = '#14131a';
/** deterministic 0…1 from a number, so layouts don't jump between renders */
const rnd = (i: number, s = 1) => {
  const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const ROLES = experience.filter((e) => e.tier <= 2).sort((a, b) => b.start.localeCompare(a.start)); // newest first
const COL = new Map(ROLES.map((e, i) => [e.id, PALETTE[i % PALETTE.length]]));
const col = (e: Experience) => COL.get(e.id)!;
const initials = (org: string) =>
  org
    .split(/\s+/)
    .filter((w) => /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
const short = (org: string) => org.replace(/ at Georgia Tech$/, ' · GT').replace('Georgia Tech Office of Information Technology', 'Georgia Tech OIT').replace(/ \(Georgia Tech\)$/, '');
const live = (e: Experience) => e.end === 'present';
const inkOf = (bg: string) => (bg === '#e8b931' ? '#a87b0a' : bg === INKD ? '#3b3557' : bg);

/* ================================================================== */
/* The desk pile                                                       */
/* ================================================================== */

function Record({ e, n, total }: { e: Experience; n: number; total: number }) {
  const { bg, fg } = col(e);
  return (
    <article className="flex h-full w-full flex-col overflow-hidden rounded-[12px] shadow-[0_30px_60px_rgba(20,19,26,.22),0_2px_6px_rgba(20,19,26,.08)]" style={{ background: PAPER }}>
      <header className="flex items-start justify-between gap-5 p-[clamp(18px,2.2vw,30px)] pb-5" style={{ background: bg, color: fg }}>
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] opacity-80">
            Record {String(n).padStart(2, '0')} / {total} · {e.kind}
          </p>
          <h3 className={`${SERIF} mt-3 text-[clamp(32px,3.4vw,54px)] leading-[0.92] tracking-[-0.015em]`}>{e.org}</h3>
          <p className="mt-2 text-[clamp(15px,1.3vw,19px)] italic opacity-90">{e.role}</p>
        </div>
        <span className={`${SERIF} grid h-16 w-16 shrink-0 place-items-center rounded-full border-2 text-[26px]`} style={{ borderColor: fg }}>
          {initials(e.org)}
        </span>
      </header>
      <div className="relative flex flex-1 flex-col p-[clamp(18px,2.2vw,30px)]">
        <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-[var(--ink)] opacity-60">
          {formatMonth(e.start)} – {formatMonth(e.end)} · {e.location}
        </p>
        <p className="mt-3 text-[clamp(16px,1.3vw,19px)] leading-snug text-[var(--ink)]">{e.summary}</p>
        <ul className="mt-4 grid gap-2">
          {e.bullets.slice(0, 2).map((b) => (
            <li key={b.label} className="flex gap-3 text-[14px] leading-snug text-[var(--ink)] opacity-85">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: bg }} />
              <span className="line-clamp-2">{b.text}</span>
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
          {e.skills.slice(0, 5).map((s) => (
            <span key={s} className="rounded-full px-3 py-1 text-[12px] text-[var(--ink)]" style={{ background: tint(bg, 14, 'transparent') }}>
              {s}
            </span>
          ))}
        </div>
        {live(e) && (
          <span className="absolute right-[clamp(18px,2.2vw,30px)] top-4 rotate-[-10deg] rounded-[6px] border-[3px] px-3 py-1 font-mono text-[13px] font-bold uppercase tracking-[0.22em] text-[#e0663f] opacity-85" style={{ borderColor: '#e0663f' }}>
            Current
          </span>
        )}
      </div>
    </article>
  );
}

export function ExpPile({ lens }: { lens: Lens }) {
  const list = useMemo(() => [...ROLES].reverse(), []); // oldest first: today's card lands last, on top
  const n = list.length;
  const zone = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const [cur, setCur] = useState(0);

  useEffect(() => {
    const z = zone.current;
    if (!z) return;
    const rest = list.map((_, i) => ({ x: (rnd(i, 2) - 0.5) * 70, y: (rnd(i, 3) - 0.5) * 36, r: (rnd(i, 4) - 0.5) * 11 }));
    const place = (prog: number) => {
      const steps = prog * (n - 1);
      let top = 0;
      list.forEach((_, i) => {
        const el = cards.current[i];
        if (!el) return;
        const t = i === 0 ? 1 : Math.max(0, Math.min(1, steps - (i - 1)));
        const k = 1 - (1 - t) ** 3; // ease out: it slides in fast and settles
        const { x, y, r } = rest[i];
        const above = Math.max(0, Math.min(n - 1, Math.floor(steps + 0.5)) - i);
        el.style.transform = `translate(${x + (1 - k) * x * 5}px, ${y + (1 - k) * window.innerHeight * 1.05}px) rotate(${r + (1 - k) * (i % 2 ? 22 : -22)}deg)`;
        el.style.filter = `brightness(${1 - Math.min(above, 4) * 0.05})`;
        el.style.visibility = t <= 0 ? 'hidden' : 'visible';
        if (t >= 0.5) top = i;
      });
      setCur(top);
    };
    place(0);
    const st = ScrollTrigger.create({ trigger: z, start: 'top top', end: 'bottom bottom', onUpdate: (s) => place(s.progress) });
    return () => st.kill();
  }, [list, n]);

  const jump = (i: number) => {
    const z = zone.current;
    if (!z) return;
    const top = z.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (i / (n - 1)) * (z.offsetHeight - window.innerHeight) + 2, behavior: 'smooth' });
  };
  const e = list[cur];

  return (
    <section id="s-exp" className="pt-[clamp(64px,9vw,128px)]">
      <div className="mx-auto max-w-[1400px] px-[var(--pad)]">
        <Head n="03" title="Experience" line="Every role, dealt onto the desk as you scroll. Oldest first, today on top." />
      </div>
      <div ref={zone} className="relative" style={{ height: `${n * 42 + 70}vh` }}>
        <div className="sticky top-0 flex h-screen items-center overflow-hidden">
          <div className="mx-auto grid w-full max-w-[1400px] items-center gap-6 px-[var(--pad)] pt-16 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="font-mono text-[12px] uppercase tracking-[0.18em] text-[var(--mute)]">
                {String(cur + 1).padStart(2, '0')} / {n}
              </p>
              <p className={`${SERIF} text-[clamp(72px,10vw,168px)] leading-[0.85] tracking-[-0.03em] transition-colors duration-500`} style={{ color: inkOf(col(e).bg) }}>
                {e.start.slice(0, 4)}
              </p>
              <ol className="mt-6 hidden gap-1 lg:grid">
                {list.map((r, i) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => jump(i)} className="flex w-full items-center gap-3 text-left text-[15px] transition-opacity" style={{ opacity: i === cur ? 1 : i < cur ? 0.6 : 0.28 }}>
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: col(r).bg }} />
                      <span className={`truncate ${i === cur ? 'font-semibold' : ''} text-[var(--ink)]`}>{short(r.org)}</span>
                      <span className="ml-auto font-mono text-[11px] text-[var(--mute)]">{r.start.slice(0, 4)}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
            <div className="relative h-[min(540px,64vh)] lg:col-span-8">
              {list.map((r, i) => (
                <div
                  key={r.id}
                  ref={(el) => {
                    cards.current[i] = el;
                  }}
                  className="absolute inset-0 mx-auto max-w-[640px] will-change-transform"
                  style={{ zIndex: i, opacity: on(r.lenses, lens) ? 1 : 0.55, visibility: i === 0 ? 'visible' : 'hidden' }}
                >
                  <Record e={r} n={i + 1} total={n} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
