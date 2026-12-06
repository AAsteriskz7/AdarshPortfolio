'use client';

/* Projects, after Experience: the bigger builds (tiers 1–2); everything else goes to the archive.
   A 3D globe of projects: drag to spin it, click a tile to bring it to the front, ← → (or the
   buttons) to step through; the project facing you shows its details beside the globe.
   Ordered automatically: the picked pillar first, then flagships, live projects, award winners,
   newest; a new pick spins the globe to the first match. Covers are generated (pattern from the
   kind, colours from the pillars), so nothing waits on screenshots. */

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { awards, projects } from '@/data/profile';
import type { Project } from '@/data/types';
import { bulletsFor } from '@/lib/content';
import { LensChip, type PillarLens } from './PillarPicker';

/* ------------------------------------------------------------------ */
/* Data, ranking, proof                                                */
/* ------------------------------------------------------------------ */

const COLOR: Record<string, string> = { safety: '#b26bff', swe: '#6e8bff', product: '#7dffb3', visual: '#f1f0ea' };
const NEXT: Record<string, string> = { '#b26bff': '#6e8bff', '#6e8bff': '#7dffb3', '#7dffb3': '#b26bff', '#f1f0ea': '#6e8bff' };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const BIG = projects.filter((p) => p.tier <= 2);
const AWARD = new Map(awards.filter((a) => a.project).map((a) => [a.project!, a]));
const KIND: Record<Project['kind'], string> = { app: 'App', extension: 'Extension', hackathon: 'Hackathon', tool: 'Tool', research: 'Research', system: 'System' };

function rank(lens: PillarLens) {
  const score = (p: Project) =>
    (lens !== 'all' && p.lenses.includes(lens) ? 1000 : 0) + (p.tier === 1 ? 300 : 0) + (p.status === 'live' ? 120 : 0) + (AWARD.has(p.id) ? 80 : 0) + (p.date ? Number(p.date.replace('-', '')) / 1e4 : 0);
  return [...BIG].sort((a, b) => score(b) - score(a));
}
const colorOf = (p: Project, lens: PillarLens) => COLOR[lens !== 'all' && p.lenses.includes(lens) ? lens : (p.lenses[0] ?? 'swe')];
const matches = (p: Project, lens: PillarLens) => lens === 'all' || p.lenses.includes(lens);
/** The one line under a title: a win or a store listing, otherwise what it is and when. */
function proof(p: Project) {
  const a = AWARD.get(p.id);
  if (a) return `${a.title} · ${a.event}`;
  if (p.links?.store) return /chrome/i.test(p.links.store) ? 'Live on the Chrome Web Store' : /apple/i.test(p.links.store) ? 'Live on the App Store' : 'Live on Google Play';
  return [KIND[p.kind], p.date?.slice(0, 4)].filter(Boolean).join(' · ');
}
/** "a, b and c" */
const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** Deterministic random numbers from a project id. */
function rng(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (k: number) => {
    const x = Math.sin(h * 0.0001 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
}

/* ------------------------------------------------------------------ */
/* Generated cover: pattern from the kind, colours from the pillars     */
/* ------------------------------------------------------------------ */

function Cover({ p, lens, className = '', label = true }: { p: Project; lens: PillarLens; className?: string; label?: boolean }) {
  const c = colorOf(p, lens);
  const c2 = p.lenses[1] ? COLOR[p.lenses[1]] : NEXT[c];
  const r = rng(p.id);
  const x = Math.round(20 + r(1) * 60);
  const y = Math.round(20 + r(2) * 60);
  const pattern: Record<Project['kind'], string> = {
    app: `repeating-radial-gradient(circle at ${x}% ${y}%, ${c}55 0 2px, transparent 2px 22px)`,
    extension: `linear-gradient(${c}40 1px, transparent 1px) 0 0 / 26px 26px, linear-gradient(90deg, ${c}40 1px, transparent 1px) 0 0 / 26px 26px`,
    system: `repeating-linear-gradient(${Math.round(r(3) * 180)}deg, ${c}40 0 2px, transparent 2px 15px)`,
    hackathon: `radial-gradient(${c}88 1.4px, transparent 1.6px) 0 0 / 13px 13px`,
    tool: `repeating-conic-gradient(from ${Math.round(r(4) * 360)}deg at ${x}% ${y}%, ${c}30 0 8deg, transparent 8deg 16deg)`,
    research: `conic-gradient(from ${Math.round(r(5) * 360)}deg at ${x}% ${y}%, ${c}55, ${c2}44, ${c}55)`,
  };
  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{ background: `${pattern[p.kind]}, radial-gradient(circle at ${x}% ${y}%, ${c}70, transparent 58%), radial-gradient(circle at ${100 - x}% ${100 - y}%, ${c2}50, transparent 55%), #0b0c12` }}
    >
      {label && (
        <span
          aria-hidden
          className="absolute -bottom-[0.12em] -right-[0.04em] select-none font-display text-[7rem] font-extrabold uppercase leading-none tracking-tight"
          style={{ color: 'transparent', WebkitTextStroke: `1.5px ${c}aa` }}
        >
          {p.title.replace(/[^A-Za-z0-9]/g, '').slice(0, 2)}
        </span>
      )}
    </div>
  );
}

function Heading({ className = '', lens = 'all' }: { className?: string; lens?: PillarLens }) {
  return (
    <div className={className}>
      <h2 className="font-display text-4xl font-bold leading-[0.95] tracking-tight text-paper sm:text-6xl">Projects</h2>
      <p className="mt-3 max-w-[46ch] text-xl font-medium leading-snug text-paper sm:text-2xl">The bigger things I&apos;ve built. The rest live in the archive.</p>
      <LensChip lens={lens} what="first" />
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
      fn(reduced ? target : s, r, vh);
    };
    tick();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

type LayoutProps = { lens: PillarLens };

/* ------------------------------------------------------------------ */
/* Shared: details of the project in focus                             */
/* ------------------------------------------------------------------ */

const CASE_STUDIES = ['autotrade-v4'];
const LINK_LABEL: Record<string, string> = { repo: 'GitHub', demo: 'Live demo', store: 'Store page', site: 'Website', devpost: 'Devpost' };

/** Bullets, stack and links: inline beside the globe on bigger screens, in a sheet on phones. */
function Details({ p, lens, bullets }: { p: Project; lens: PillarLens; bullets: number }) {
  const c = colorOf(p, lens);
  const links = Object.entries(p.links ?? {}).filter(([, url]) => !!url) as [string, string][];
  return (
    <>
      {p.bullets.length > 0 && (
        <ul className="mt-4 grid max-w-[50ch] gap-2.5 text-[15px] leading-snug text-paper/80">
          {bulletsFor(p.bullets, lens, bullets).map((b) => (
            <li key={b.label} className="flex gap-2.5">
              <span className="mt-[0.5em] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: c, boxShadow: `0 0 8px ${c}` }} aria-hidden />
              <span>
                <b className="font-semibold" style={{ color: c }}>
                  {b.label}:
                </b>{' '}
                {b.text}
              </span>
            </li>
          ))}
        </ul>
      )}
      {p.stack.length > 0 && <p className="mt-3 max-w-[44ch] text-[15px] leading-snug text-paper/55">Built with {listed(p.stack.slice(0, 4))}.</p>}
      {(links.length > 0 || CASE_STUDIES.includes(p.id)) && (
        <p className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
          {CASE_STUDIES.includes(p.id) && (
            <a href={`/work/${p.id}`} className="underline decoration-2 underline-offset-4" style={{ color: c, textDecorationColor: `${c}88` }}>
              Read the case study →
            </a>
          )}
          {links.map(([k, url]) => (
            <a key={k} href={url} target="_blank" rel="noreferrer" className="text-paper underline decoration-paper/30 underline-offset-4 hover:decoration-paper">
              {LINK_LABEL[k] ?? k} ↗
            </a>
          ))}
        </p>
      )}
    </>
  );
}

/** Everything about the project facing you. Beside the globe on bigger screens; on phones a
    short card under the globe, with the rest one tap away in a sheet. */
function Focus({ p, lens, onPrev, onNext, index, total, className = '' }: { p: Project; lens: PillarLens; onPrev: () => void; onNext: () => void; index: number; total: number; className?: string }) {
  const c = colorOf(p, lens);
  const [sheet, setSheet] = useState<Project | null>(null); // stays on the project you tapped, even if the globe turns
  const round = 'grid h-10 w-10 shrink-0 select-none place-items-center rounded-full border border-paper/25 text-paper transition-colors hover:border-paper/60';
  const head = (q: Project) => (
    <>
      <h3 className="font-display text-2xl font-extrabold uppercase leading-[0.92] tracking-tight text-paper md:text-3xl lg:text-[2.6rem]">{q.title}</h3>
      <p className="mt-2 text-sm font-medium" style={{ color: colorOf(q, lens) }}>
        {proof(q)}
        {q.status === 'live' && !q.links?.store && <span className="ml-2 text-[#7dffb3]">● Live</span>}
      </p>
    </>
  );
  return (
    <div className={className}>
      <div key={p.id} className="animate-[fadeIn_.35s_ease-out] md:min-h-0 md:overflow-y-auto md:pr-2 [scrollbar-width:thin]">
        {head(p)}
        <p className="mt-3 line-clamp-3 max-w-[44ch] text-base leading-snug text-paper/90 md:mt-4 md:line-clamp-none md:text-lg">{p.summary}</p>
        <div className="hidden md:block">
          <Details p={p} lens={lens} bullets={2} />
        </div>
      </div>
      <div className="mt-4 flex shrink-0 items-center gap-3 md:mt-5">
        <button type="button" onClick={onPrev} aria-label="Previous project" className={round}>
          ←
        </button>
        <button type="button" onClick={onNext} aria-label="Next project" className={round}>
          →
        </button>
        <button type="button" onClick={() => setSheet(p)} className="h-10 rounded-full border px-4 text-sm font-medium text-paper md:hidden" style={{ borderColor: `${c}88` }}>
          Details
        </button>
        <span className="ml-auto font-mono text-xs uppercase tracking-[0.2em] text-paper/55">
          {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </span>
      </div>
      {sheet &&
        createPortal(
          <div className="fixed inset-0 z-[300] md:hidden" role="dialog" aria-modal="true" aria-label={sheet.title}>
            <button type="button" aria-label="Close details" className="absolute inset-0 bg-black/60" onClick={() => setSheet(null)} />
            <div className="absolute inset-x-0 bottom-0 max-h-[80svh] animate-[sheetUp_.35s_cubic-bezier(.2,.8,.2,1)] overflow-y-auto overscroll-contain rounded-t-3xl border-t bg-[#0e0d12] px-5 pb-10 pt-3" style={{ borderColor: `${colorOf(sheet, lens)}66`, boxShadow: `0 -10px 40px ${colorOf(sheet, lens)}22` }}>
              <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-paper/25" aria-hidden />
              {head(sheet)}
              <p className="mt-3 text-base leading-snug text-paper/90">{sheet.summary}</p>
              <Details p={sheet} lens={lens} bullets={3} />
              <button type="button" onClick={() => setSheet(null)} className="mt-8 h-11 w-full rounded-full border border-paper/25 text-sm font-medium text-paper">
                Close
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

/** Arrow keys step through projects while the section is on screen. */
function useArrowKeys(ref: React.RefObject<HTMLElement | null>, step: (d: number) => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = ref.current;
      if (!el || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      const r = el.getBoundingClientRect();
      if (r.top > window.innerHeight * 0.5 || r.bottom < window.innerHeight * 0.5) return;
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ref, step]);
}

/* ------------------------------------------------------------------ */
/* Rotation maths: quaternions, so the globe can tumble any way at all  */
/* ------------------------------------------------------------------ */

type Q = [number, number, number, number]; // x, y, z, w
const qMul = (a: Q, b: Q): Q => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
/** A turn of `deg` degrees about the axis (x, y, z). Same handedness as CSS rotateX/rotateY. */
const qAxis = (x: number, y: number, z: number, deg: number): Q => {
  const n = Math.hypot(x, y, z) || 1;
  const s = Math.sin((deg * Math.PI) / 360);
  return [(x / n) * s, (y / n) * s, (z / n) * s, Math.cos((deg * Math.PI) / 360)];
};
const qNorm = (q: Q): Q => {
  const n = Math.hypot(...q) || 1;
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
};
const qDot = (a: Q, b: Q) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
/** Ease `a` toward `b` by t, the short way round. */
const qToward = (a: Q, b: Q, t: number): Q => {
  const s = qDot(a, b) < 0 ? -1 : 1;
  return qNorm([a[0] + (s * b[0] - a[0]) * t, a[1] + (s * b[1] - a[1]) * t, a[2] + (s * b[2] - a[2]) * t, a[3] + (s * b[3] - a[3]) * t]);
};
/** The rotation as rows of a 3×3 matrix. */
const qMat = ([x, y, z, w]: Q) => [
  [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
];
const css = (m: number[][]) => `matrix3d(${[0, 1, 2].map((c) => `${m[0][c].toFixed(5)},${m[1][c].toFixed(5)},${m[2][c].toFixed(5)},0`).join(',')},0,0,0,1)`;

/* ------------------------------------------------------------------ */
/* The sphere                                                          */
/* ------------------------------------------------------------------ */

const GRIP = 0.22; // degrees the globe turns per pixel dragged
const PUSH = 0.03; // spin added per pixel dragged, so repeated flicks build up speed
const COAST = 0.986; // friction while spinning free (closer to 1 = spins longer)
const MAX_SPIN = 28; // degrees per frame

function Sphere({ lens }: LayoutProps) {
  const items = useMemo(() => rank(lens), [lens]);
  const sec = useRef<HTMLDivElement>(null);
  const ball = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const N = items.length;
  // where each tile sits on the globe (Fibonacci lattice): angles, plus the unit vector to it
  const pts = useMemo(
    () =>
      items.map((_, i) => {
        const yy = 1 - (i / (N - 1)) * 2;
        const lat = (Math.asin(yy) * 180) / Math.PI;
        const lon = ((i * 2.39996 * 180) / Math.PI) % 360;
        const la = (lat * Math.PI) / 180;
        const lo = (lon * Math.PI) / 180;
        return { lat, lon, v: [Math.cos(la) * Math.sin(lo), -Math.sin(la), Math.cos(la) * Math.cos(lo)] };
      }),
    [items, N],
  );
  const st = useRef({
    q: qAxis(1, 0, 0, 8) as Q,
    w: [0, 0] as [number, number], // spin, degrees per frame about the screen's x and y axes
    seek: null as Q | null,
    drag: null as null | { x: number; y: number; moved: number; still: number },
    lastP: -1,
    spun: false, // was it spinning freely? then it settles upright on the tile in front
  });

  /** Turn so tile i faces you, upright. */
  const goTo = (i: number) => {
    const k = ((i % N) + N) % N;
    st.current.seek = qMul(qAxis(1, 0, 0, -pts[k].lat), qAxis(0, 1, 0, -pts[k].lon));
  };
  const step = (d: number) => goTo(active + d);
  useArrowKeys(sec, step);

  // a new pick in Act II: the ranked list now starts with matching projects, so spin to the first one
  useEffect(() => {
    st.current.seek = qMul(qAxis(1, 0, 0, -pts[0].lat), qAxis(0, 1, 0, -pts[0].lon));
  }, [lens, pts]);

  // grab and flick: the globe follows your hand, every flick adds spin, holding still brakes it
  useEffect(() => {
    const el = ball.current?.parentElement?.parentElement;
    if (!el) return;
    const down = (e: PointerEvent) => {
      const s = st.current;
      s.drag = { x: e.clientX, y: e.clientY, moved: 0, still: 0 };
      s.seek = null;
    };
    const move = (e: PointerEvent) => {
      const s = st.current;
      if (!s.drag) return;
      const dx = e.clientX - s.drag.x;
      const dy = e.clientY - s.drag.y;
      const d = Math.hypot(dx, dy);
      if (!d) return;
      s.drag.moved += d;
      s.drag.still = 0;
      s.drag.x = e.clientX;
      s.drag.y = e.clientY;
      s.q = qNorm(qMul(qAxis(-dy, dx, 0, d * GRIP), s.q));
      s.w[0] -= dy * PUSH;
      s.w[1] += dx * PUSH;
      const sp = Math.hypot(...s.w);
      if (sp > MAX_SPIN) s.w = [(s.w[0] / sp) * MAX_SPIN, (s.w[1] / sp) * MAX_SPIN];
    };
    const up = () => {
      const s = st.current;
      el.dataset.dragged = s.drag && s.drag.moved > 6 ? '1' : '0';
      s.drag = null;
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);

  usePin(
    sec,
    (p) => {
      const s = st.current;
      if (s.lastP >= 0 && p !== s.lastP) s.q = qNorm(qMul(qAxis(0, 1, 0, (p - s.lastP) * 300), s.q)); // scrolling spins it too
      s.lastP = p;
      if (s.drag) {
        // a hand on the globe: it brakes when the hand is still
        if (++s.drag.still > 2) s.w = [s.w[0] * 0.82, s.w[1] * 0.82];
      } else {
        s.w = [s.w[0] * COAST, s.w[1] * COAST];
      }
      const sp = Math.hypot(...s.w);
      if (sp > 0.01) s.q = qNorm(qMul(qAxis(s.w[0], s.w[1], 0, sp), s.q));
      if (s.seek) {
        s.w = [s.w[0] * 0.8, s.w[1] * 0.8];
        s.q = qToward(s.q, s.seek, 0.12);
        if (Math.abs(qDot(s.q, s.seek)) > 0.999995) s.seek = null;
      }
      const m = qMat(s.q);
      const b = ball.current;
      if (b) {
        b.style.transform = css(m);
        // fast spins fling the tiles outward
        b.style.setProperty('--spread', (1 + Math.min(0.14, sp / 90)).toFixed(3));
      }
      if (sp > 1.2) s.spun = true;
      if (sp > 2.5) return; // too fast to read: keep the panel as it is until it slows
      // which tile faces the camera most directly
      let best = 0;
      let bz = -2;
      pts.forEach(({ v }, i) => {
        const z = m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2];
        if (z > bz) {
          bz = z;
          best = i;
        }
      });
      setActive((a) => (a === best ? a : best));
      if (s.spun && sp < 0.35 && !s.drag && !s.seek) {
        s.spun = false;
        s.seek = qMul(qAxis(1, 0, 0, -pts[best].lat), qAxis(0, 1, 0, -pts[best].lon));
      }
    },
    [items.length, lens],
  );

  return (
    <div ref={sec} className="relative" style={{ height: '260vh' }}>
      <div className="sticky top-0 h-screen overflow-hidden">
        <Heading className="absolute left-5 top-20 z-30 sm:left-10 md:top-24" lens={lens} />
        <div className="absolute inset-0 grid items-center md:grid-cols-12">
          <div className="absolute inset-x-0 top-[20svh] h-[50svh] cursor-grab touch-none select-none [--R:31vw] [perspective:1100px] active:cursor-grabbing md:relative md:inset-auto md:col-span-7 md:h-screen md:[--R:min(30vw,330px)] md:[perspective:1400px]">
            <div className="absolute left-1/2 top-1/2 md:top-[56%]" style={{ transformStyle: 'preserve-3d' }}>
              <div ref={ball} className="will-change-transform" style={{ transformStyle: 'preserve-3d', ['--spread' as string]: 1 }}>
                {items.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={(e) => {
                      if ((e.currentTarget.closest('[data-dragged]') as HTMLElement | null)?.dataset.dragged === '1') return;
                      goTo(i); // brings it to the front; its details fill the panel
                    }}
                    className="group absolute left-0 top-0 [backface-visibility:hidden]"
                    style={{ transform: `translate(-50%,-50%) rotateY(${pts[i].lon.toFixed(1)}deg) rotateX(${pts[i].lat.toFixed(1)}deg) translateZ(calc(var(--R) * var(--spread)))`, opacity: matches(p, lens) ? 1 : 0.3 }}
                  >
                    <Cover
                      p={p}
                      lens={lens}
                      label={false}
                      className={`h-[60px] w-[92px] rounded-xl border transition-transform duration-300 group-hover:scale-110 md:h-[78px] md:w-[118px] lg:h-[92px] lg:w-[138px] ${i === active ? 'scale-125 border-paper/80' : 'border-paper/15'}`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <span className="pointer-events-none absolute bottom-0 left-1/2 hidden -translate-x-1/2 whitespace-nowrap md:block md:bottom-6 font-mono text-[11px] uppercase tracking-[0.25em] text-paper/55">Grab it · flick it · click a tile</span>
          </div>
          {items[active] && (
            <Focus p={items[active]} lens={lens} onPrev={() => step(-1)} onNext={() => step(1)} index={active} total={N} className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#07080c] via-[#07080c]/85 to-transparent px-5 pb-6 pt-10 sm:px-10 md:relative md:inset-auto md:col-span-5 md:bg-none md:p-0 md:mx-0 md:mr-10 md:mt-[24vh] md:flex md:max-h-[70vh] md:flex-col md:self-start" />
          )}
        </div>
      </div>
    </div>
  );
}

export function ProjectsSection({ lens }: LayoutProps) {
  return <Sphere lens={lens} />;
}
