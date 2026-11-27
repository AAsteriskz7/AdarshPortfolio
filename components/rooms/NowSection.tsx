'use client';

/* "Now": what Adarsh is doing right now, roles and projects mixed, after Act II.
   The screen pins and you fly down a 3D tunnel whose floor, ceiling and walls are made of the
   item names in their pillar colours; each item gets its own stretch of tunnel, and its details
   sit at the centre. Scroll-driven, so scrubbing back flies you out again.
   CONTENT IS PROVISIONAL: the AISI ops role and the lab project are placeholders until
   Adarsh sends the details; they are labelled as such on the page. */

import { useEffect, useRef, type CSSProperties } from 'react';
import type { PillarLens } from './PillarPicker';

/* ------------------------------------------------------------------ */
/* Items (provisional)                                                 */
/* ------------------------------------------------------------------ */

type Lane = 'swe' | 'safety' | 'product';
type NowItem = {
  id: string;
  kind: 'Role' | 'Project';
  name: string;
  short: string; // one big word for the split screen
  line: string;
  since: string;
  status: string;
  blurb: string;
  lenses: Lane[];
  placeholder?: boolean;
};

const COLOR: Record<Lane, string> = { swe: '#6e8bff', safety: '#b26bff', product: '#7dffb3' };

const ITEMS: NowItem[] = [
  {
    id: 'aisi-ops',
    kind: 'Role',
    name: 'AI Safety Initiative',
    short: 'AISI',
    line: 'Operations team, Georgia Tech',
    since: 'Placeholder date',
    status: 'Now',
    blurb: 'Placeholder: what you do on the AISI GT operations team goes here once you send it.',
    lenses: ['safety'],
    placeholder: true,
  },
  {
    id: 'safety-lab',
    kind: 'Project',
    name: 'AI Safety Lab project',
    short: 'Lab',
    line: 'Project lead',
    since: 'Placeholder date',
    status: 'Now',
    blurb: 'Placeholder: the project name and a line on what it is about go here once you send them.',
    lenses: ['safety', 'swe'],
    placeholder: true,
  },
  {
    id: 'handshake-ai',
    kind: 'Role',
    name: 'Handshake AI',
    short: 'Handshake',
    line: 'AI Trainer: Multimodal & Perception',
    since: 'Since Nov 2025',
    status: 'Now',
    blurb: 'Evaluating frontier vision-language models for failure modes; 150+ complex multi-turn prompts audited.',
    lenses: ['safety', 'swe'],
  },
  {
    id: 'autotrade-v4',
    kind: 'Project',
    name: 'AutoTrade V4',
    short: 'AutoTrade',
    line: 'Autonomous trading system',
    since: 'Live',
    status: 'Live',
    blurb: 'Runs on its own with 9 risk gates and 1,400+ tests.',
    lenses: ['swe', 'product'],
  },
];

const sortFor = (lens: PillarLens) => (lens === 'all' ? ITEMS : [...ITEMS].sort((a, b) => Number(b.lenses.includes(lens)) - Number(a.lenses.includes(lens))));
const colorOf = (it: NowItem, lens: PillarLens) => COLOR[lens !== 'all' && it.lenses.includes(lens) ? lens : it.lenses[0]];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Tunnel colours: each stretch takes the next brand colour so the tunnel keeps changing
    (most "now" items are AI Safety, which would otherwise be purple end to end). Once a pillar
    is picked in Act II, the items that match it take that pillar's colour. */
const CYCLE = ['#b26bff', '#6e8bff', '#7dffb3'];
const tunnelColors = (items: NowItem[], lens: PillarLens) => items.map((it, i) => (lens !== 'all' && it.lenses.includes(lens) ? COLOR[lens] : CYCLE[i % CYCLE.length]));

/** rAF loop that hands `fn` the section's pin progress (0 at the top, 1 when it releases). */
function usePin(ref: React.RefObject<HTMLElement | null>, fn: (p: number, vw: number, vh: number) => void, deps: unknown[]) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let smooth = -1;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      if (r.bottom < -100 || r.top > vh + 100) return;
      const target = clamp01(-r.top / Math.max(1, r.height - vh));
      smooth = smooth < 0 || reduced ? target : smooth + (target - smooth) * 0.14;
      fn(reduced ? target : smooth, window.innerWidth, vh);
    };
    tick();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/* ------------------------------------------------------------------ */
/* Shared: the active item's details, crossfading as it changes        */
/* ------------------------------------------------------------------ */

function Details({ items, lens, refCb, className = '', align = 'left', withName = false, colors }: { items: NowItem[]; lens: PillarLens; refCb: (el: HTMLDivElement | null) => void; className?: string; align?: 'left' | 'center'; withName?: boolean; colors?: string[] }) {
  return (
    <div ref={refCb} className={`relative ${className}`}>
      {items.map((it, i) => {
        const c = colors?.[i] ?? colorOf(it, lens);
        return (
          <div key={it.id} data-detail className={`absolute inset-x-0 top-0 transition-[opacity,transform] duration-500 ${align === 'center' ? 'text-center' : ''}`} style={{ opacity: 0 }}>
            {withName && <h3 className="font-display text-5xl font-extrabold uppercase leading-[0.9] tracking-tight text-paper sm:text-6xl">{it.name}</h3>}
            <p className="mt-4 font-editorial text-2xl italic sm:text-3xl" style={{ color: c }}>
              {it.line}
            </p>
            <p className={`mt-4 max-w-[46ch] text-lg leading-snug text-paper/85 ${align === 'center' ? 'mx-auto' : ''}`}>{it.blurb}</p>
            <p className="mt-4 text-sm text-paper/55">{it.since}</p>
          </div>
        );
      })}
    </div>
  );
}

/** Show detail block `active`, hide the rest (fade + small lift). */
function showDetail(host: HTMLElement | null, active: number) {
  host?.querySelectorAll<HTMLElement>('[data-detail]').forEach((el, i) => {
    const on = i === active;
    el.style.opacity = on ? '1' : '0';
    el.style.transform = on ? 'translateY(0)' : 'translateY(14px)';
    el.style.pointerEvents = on ? 'auto' : 'none';
  });
}

/** Text filled with a repeating gradient (background-clip: text). */
const gradientFill = (stops: string[]): CSSProperties => ({
  backgroundImage: `repeating-linear-gradient(90deg, ${[...stops, stops[0]].map((c, i, arr) => `${c} ${Math.round((i / (arr.length - 1)) * 900)}px`).join(', ')})`,
  WebkitBackgroundClip: 'text',
  backgroundClip: 'text',
  color: 'transparent',
});

/* ------------------------------------------------------------------ */
/* The tunnel: fly down a 3D tube whose walls are made of type          */
/* ------------------------------------------------------------------ */

export function NowSection({ lens }: { lens: PillarLens }) {
  const items = sortFor(lens);
  const sec = useRef<HTMLDivElement>(null);
  const tube = useRef<HTMLDivElement>(null);
  const details = useRef<HTMLDivElement | null>(null);
  const intro = useRef<HTMLDivElement>(null);
  const lastSeg = useRef(-1);
  const colors = tunnelColors(items, lens); // the colour each stretch "is" (walls, doorways, warp stars)
  const SEG = 1800; // px of tunnel per item
  const L = SEG * items.length;
  const INTRO = 700; // px of flight it takes to pass through the "Now" title

  usePin(
    sec,
    (p) => {
      const N = items.length;
      const depth = p * (L - 900);
      if (tube.current) tube.current.style.transform = `translateZ(${depth.toFixed(1)}px)`;
      // the entrance: "Now" sits at the mouth of the tunnel and you fly through it
      const k = clamp01(depth / INTRO);
      if (intro.current) {
        intro.current.style.opacity = (1 - k).toFixed(3);
        intro.current.style.transform = `translate(-50%,-50%) scale(${(1 + k * k * 3.2).toFixed(3)})`;
        intro.current.style.filter = k > 0.05 ? `blur(${(k * 10).toFixed(1)}px)` : 'none';
      }
      const seg = Math.min(N - 1, Math.floor((depth + 500) / SEG));
      showDetail(details.current, k < 0.85 ? -1 : seg);
      // tell the dot field which colour stretch we're in, so the warp stars match the walls
      if (seg !== lastSeg.current) {
        lastSeg.current = seg;
        window.dispatchEvent(new CustomEvent('tunnelcolor', { detail: colors[seg] }));
      }
    },
    [items.length, lens],
  );

  /** Filled rows: the stretch's colour, lit with a soft gradient (light tint → colour → a touch of the next). */
  const wallFill = (r: number, role: boolean, c: string): CSSProperties => {
    if (!(r % 3 === 0 || !role)) return {}; // outlined rows keep their solid stroke
    const next = CYCLE[(CYCLE.indexOf(c) + 1) % CYCLE.length] ?? c;
    return gradientFill([`color-mix(in srgb, ${c} 60%, #fff)`, c, `color-mix(in srgb, ${c} 65%, ${next})`]);
  };

  // one wall: `along` rows of text running down its length, one segment per item
  const wall = (side: 'floor' | 'ceil' | 'left' | 'right') => {
    const horizontal = side === 'floor' || side === 'ceil'; // length runs down the element's height
    const transform =
      side === 'floor'
        ? 'translate3d(-50vw, 50vh, 0) rotateX(-90deg)'
        : side === 'ceil'
          ? 'translate3d(-50vw, -50vh, 0) rotateX(-90deg)'
          : side === 'left'
            ? 'translate3d(-50vw, -50vh, 0) rotateY(90deg)'
            : 'translate3d(50vw, -50vh, 0) rotateY(90deg)';
    return (
      <div
        key={side}
        aria-hidden
        className="absolute left-0 top-0 overflow-hidden"
        style={{ width: horizontal ? '100vw' : L, height: horizontal ? L : '100vh', transformOrigin: '0 0', transform, display: 'flex', flexDirection: horizontal ? 'column' : 'row' }}
      >
        {items.map((it, i) => {
          const c = colors[i];
          const role = it.kind === 'Role';
          // roles: bold block caps; projects: italic serif, so the two read differently at speed
          const text = role ? `Role · ${it.short} · ${it.line} · ` : `Project — ${it.name} — ${it.line} — `;
          return (
            <div
              key={it.id}
              style={{
                flex: `0 0 ${SEG}px`,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-around',
                overflow: 'hidden',
                // each stretch fades out at both ends, so there's a dark breath between colours
                WebkitMaskImage: `linear-gradient(to ${horizontal ? 'bottom' : 'right'}, transparent, #000 16%, #000 84%, transparent)`,
                maskImage: `linear-gradient(to ${horizontal ? 'bottom' : 'right'}, transparent, #000 16%, #000 84%, transparent)`,
              }}
            >
              {Array.from({ length: horizontal ? 14 : 8 }, (_, r) => (
                <span
                  key={r}
                  className={`whitespace-nowrap leading-none ${role ? 'font-display font-extrabold uppercase tracking-tight' : 'font-editorial italic'}`}
                  style={{
                    fontSize: (horizontal ? 64 : 72) * (role ? 1 : 1.15),
                    color: r % 3 === 0 || !role ? c : 'transparent',
                    WebkitTextStroke: r % 3 === 0 || !role ? '0' : `1px ${c}88`,
                    ...wallFill(r, role, c),
                    opacity: role ? 0.75 : r % 2 ? 0.45 : 0.8,
                    transform: side === 'floor' ? 'scaleY(-1)' : side === 'right' ? 'scaleX(-1)' : undefined, // read the right way from inside the tube
                  }}
                >
                  {text + text}
                </span>
              ))}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div ref={sec} className="relative" style={{ height: `${items.length * 110 + 60}vh` }}>
      <div className="sticky top-0 h-screen overflow-hidden [perspective:420px]">
        <div ref={tube} className="absolute left-1/2 top-1/2 will-change-transform" style={{ transformStyle: 'preserve-3d' }}>
          {(['floor', 'ceil', 'left', 'right'] as const).map(wall)}
          {/* a glowing doorway at each boundary, in the colour of the stretch you're entering */}
          {items.slice(1).map((it, k) => (
            <span
              key={it.id}
              aria-hidden
              className="absolute"
              style={{
                left: '-50vw',
                top: '-50vh',
                width: '100vw',
                height: '100vh',
                transform: `translateZ(${-(k + 1) * SEG}px)`,
                border: `3px solid ${colors[k + 1]}`,
                boxShadow: `0 0 40px ${colors[k + 1]}, inset 0 0 40px ${colors[k + 1]}`,
              }}
            />
          ))}
        </div>
        {/* the far end fades to black, so the tube reads as deep */}
        <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 50%, #08090d 0 9%, rgba(8,9,13,.6) 18%, transparent 38%)' }} />
        <div ref={intro} className="absolute left-1/2 top-1/2 z-20 w-[92vw] text-center will-change-transform">
          <h2 className="font-display text-[22vw] font-extrabold uppercase leading-[0.85] tracking-tight text-paper md:text-[13vw]">Now</h2>
          <p className="mt-4 text-xl font-medium text-paper sm:text-2xl">What I&apos;m working on at the moment.</p>
        </div>
        <Details items={items} lens={lens} refCb={(el) => (details.current = el)} align="center" withName colors={colors} className="absolute left-1/2 top-[34%] z-20 h-[36vh] w-[min(86vw,620px)] -translate-x-1/2" />
      </div>
    </div>
  );
}

