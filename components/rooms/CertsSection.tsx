'use client';

/* Certifications, after Projects: all 26 print out of a thermal receipt printer as you scroll,
   grouped by who issued them, sorted by the pillar picked in Act II (then newest).
   Either side of the receipt, the background dots gather into an A and an S (MorphDots), which
   fill in as the receipt prints; this section tells the dot field how far it has printed. */

import { useEffect, useMemo, useRef } from 'react';
import { certifications } from '@/data/profile';
import type { Certification } from '@/data/types';
import type { PillarLens } from './PillarPicker';


/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

type Lane = 'safety' | 'swe' | 'product';
const COLOR: Record<Lane, string> = { safety: '#b26bff', swe: '#6e8bff', product: '#7dffb3' };
/** Which pillar a certificate belongs to, from its issuer and subject. */
function laneOf(c: Certification): Lane {
  if (c.issuer === 'BlueDot Impact' || /capabilities|safety/i.test(c.title)) return 'safety';
  if (/fluency|teaching|101|cowork|leader/i.test(c.title) || c.issuer === 'Google Cloud') return 'product';
  return 'swe';
}
const ISSUER_ORDER = ['Anthropic', 'BlueDot Impact', 'Google Cloud', 'Microsoft & LinkedIn'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1] ?? ''} ${d.slice(0, 4)}`;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const dim = (c: Certification, lens: PillarLens) => (lens === 'all' || laneOf(c) === lens ? 1 : 0.4);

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

function Heading({ className = '' }: { className?: string }) {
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
/* The printer                                                         */
/* ------------------------------------------------------------------ */

/** A thermal receipt printer: smoked lid over the paper roll, status light, feed button, and a
    serrated cutter at the slot the paper comes out of. */
function Printer({ width, statusRef, bodyRef }: { width: string; statusRef: React.RefObject<HTMLSpanElement | null>; bodyRef: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div ref={bodyRef} className="relative z-20 mx-auto" style={{ width }}>
      <div className="relative h-[104px] rounded-[26px] border border-white/10 shadow-[0_30px_70px_rgba(0,0,0,.7),inset_0_1px_0_rgba(255,255,255,.12)]" style={{ background: 'linear-gradient(180deg, #2b2c35 0%, #1b1c23 55%, #121318 100%)' }}>
        {/* the smoked lid, with the paper roll showing through */}
        <div className="absolute left-4 right-[96px] top-3 h-[52px] overflow-hidden rounded-[16px] border border-white/10" style={{ background: 'linear-gradient(180deg, rgba(10,11,15,.9), rgba(20,22,30,.75))', boxShadow: 'inset 0 6px 14px rgba(0,0,0,.6)' }}>
          <span aria-hidden className="absolute inset-x-6 top-2 h-9 rounded-full" style={{ background: 'linear-gradient(180deg, #d9d7cf, #f1f0ea 45%, #b9b7ae)', opacity: 0.35 }} />
          <span aria-hidden className="absolute inset-0" style={{ background: 'linear-gradient(115deg, rgba(255,255,255,.12) 0 20%, transparent 32%)' }} />
        </div>
        {/* status and feed button */}
        <div className="absolute right-4 top-3 flex w-[68px] flex-col items-end gap-2">
          <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-paper/60">
            <span ref={statusRef} data-state="ready">
              Ready
            </span>
            <span aria-hidden className="h-2 w-2 rounded-full bg-[#7dffb3] shadow-[0_0_10px_#7dffb3]" />
          </span>
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full border border-white/15 shadow-[0_3px_0_#0a0a0e,inset_0_1px_0_rgba(255,255,255,.15)]" style={{ background: 'radial-gradient(circle at 40% 35%, #3a3b45, #1c1d24)' }}>
            <span className="font-mono text-[8px] text-paper/60">FEED</span>
          </span>
        </div>
        <span className="absolute bottom-[26px] left-5 font-mono text-[9px] uppercase tracking-[0.3em] text-paper/35">AS · TP-26 thermal</span>
        {/* the slot, and the cutter's teeth along it */}
        <span aria-hidden className="absolute bottom-3 left-[5%] right-[5%] h-[9px] rounded-full bg-black shadow-[inset_0_2px_4px_rgba(0,0,0,.9)]" />
        <span aria-hidden className="absolute bottom-[7px] left-[6%] right-[6%] h-[6px]" style={{ background: 'linear-gradient(135deg, #8a8d99 25%, transparent 25%) -3px 0 / 8px 6px, linear-gradient(225deg, #8a8d99 25%, transparent 25%) -3px 0 / 8px 6px' }} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The receipt                                                         */
/* ------------------------------------------------------------------ */

const ZIGZAG =
  'linear-gradient(-45deg, transparent 7px, #000 7px) bottom left / 14px 14px repeat-x, linear-gradient(45deg, transparent 7px, #000 7px) bottom left / 14px 14px repeat-x, linear-gradient(#000, #000) top / 100% calc(100% - 13px) no-repeat';

function Receipt({ lens }: { lens: PillarLens }) {
  const groups = useMemo(() => byIssuer(sorted(lens)), [lens]);
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const sec = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const printer = useRef<HTMLDivElement>(null);
  const lastPrinted = useRef(0);
  const W = 'min(92vw, 620px)';
  const total = flat.length;

  usePin(
    sec,
    (p) => {
      const el = paper.current;
      if (!el) return;
      // it prints from the top down: header first, then each line in order; once the printout is
      // longer than the window, it rides up so the newest line stays in view
      const h = el.offsetHeight;
      const win = el.parentElement?.offsetHeight ?? h;
      const printed = 60 + ease(clamp01(p / 0.9)) * (h - 60);
      el.style.clipPath = `inset(0 0 ${Math.max(0, h - printed).toFixed(1)}px 0)`;
      el.style.transform = `translateY(${(-Math.max(0, printed - win + 20)).toFixed(1)}px)`;
      // tell the dot field how much has printed (the A · S option fills in with it)
      const host = sec.current?.closest<HTMLElement>('#act-certs');
      if (host) {
        host.dataset.dots = 'as';
        host.dataset.print = (printed / h).toFixed(3);
      }

      // the printer hums (and shakes a hair) while paper is moving
      const moving = Math.abs(printed - lastPrinted.current) > 0.6;
      lastPrinted.current = printed;
      const state = moving ? 'on' : printed >= h - 2 ? 'done' : 'ready';
      if (status.current && status.current.dataset.state !== state) {
        status.current.dataset.state = state;
        status.current.textContent = state === 'on' ? 'Printing' : state === 'done' ? 'Done' : 'Ready';
      }
      if (printer.current) printer.current.style.transform = moving ? `translateX(${((Math.random() - 0.5) * 1.2).toFixed(2)}px)` : 'none';

    },
    [lens],
  );

  return (
    <div ref={sec} className="relative" style={{ height: '320vh' }}>
      <div className="sticky top-0 h-screen overflow-hidden">
        <Heading className="absolute left-5 top-24 z-30 sm:left-10" />

        {/* the printer and the paper coming out of it */}
        <div className="absolute inset-x-0 top-[33vh]">
          <Printer width={W} statusRef={status} bodyRef={printer} />
        </div>
        <div className="absolute left-1/2 top-[calc(33vh+96px)] z-10 h-[calc(67vh-96px)] -translate-x-1/2 overflow-hidden" style={{ width: `calc(${W} - 44px)` }}>
          <div
            ref={paper}
            className="px-7 pb-12 pt-6 font-mono text-[15px] leading-relaxed text-ink shadow-[0_10px_30px_rgba(0,0,0,.5)]"
            style={{
              background: 'repeating-linear-gradient(0deg, rgba(0,0,0,.018) 0 1px, transparent 1px 3px), linear-gradient(90deg, #e9e7df, #f4f3ee 12%, #f4f3ee 88%, #e5e3da)',
              WebkitMaskImage: ZIGZAG,
              maskImage: ZIGZAG,
            }}
          >
            <p className="text-center font-bold uppercase tracking-[0.2em]">Adarsh Setty</p>
            <p className="text-center text-[11px] uppercase tracking-[0.2em] text-ink/60">Certifications · receipt</p>
            <p className="my-3 border-t border-dashed border-ink/40" />
            {groups.map((g) => (
              <div key={g.issuer} className="mb-3">
                <p className="font-bold uppercase tracking-[0.12em]">
                  {g.issuer} <span className="text-ink/50">× {g.items.length}</span>
                </p>
                {g.items.map((c) => (
                  <a key={c.id} data-row href={c.url} target="_blank" rel="noreferrer" className="flex gap-2 hover:bg-ink/5" style={{ opacity: dim(c, lens) }}>
                    <span className="min-w-0 flex-1">{c.title}</span>
                    <span className="shrink-0 text-ink/55">{when(c.date)}</span>
                  </a>
                ))}
              </div>
            ))}
            <p className="my-3 border-t border-dashed border-ink/40" />
            <p className="flex justify-between font-bold uppercase">
              <span>Total</span>
              <span>{total} certificates</span>
            </p>
            <p className="flex justify-between text-ink/60">
              <span>Paid in</span>
              <span>curiosity</span>
            </p>
            <p className="mt-4 text-center text-[11px] uppercase tracking-[0.2em] text-ink/60">Thank you · come again</p>
            <div aria-hidden className="mx-auto mt-3 h-12 w-3/4" style={{ background: 'repeating-linear-gradient(90deg, #0b0b0e 0 2px, transparent 2px 4px, #0b0b0e 4px 7px, transparent 7px 8px, #0b0b0e 8px 9px, transparent 9px 12px)' }} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function CertsSection({ lens }: { lens: PillarLens }) {
  return <Receipt lens={lens} />;
}
