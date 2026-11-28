'use client';

/* Certifications, after Projects: all 26 print out of a thermal receipt printer as you scroll,
   grouped by who issued them, sorted by the pillar picked in Act II (then newest).
   Either side of the receipt, the background dots gather into an A and an S (MorphDots), which
   fill in as the receipt prints; this section tells the dot field how far it has printed. */

import { useEffect, useMemo, useRef, useState } from 'react';
import { certifications } from '@/data/profile';
import type { Certification } from '@/data/types';
import type { PillarLens } from './PillarPicker';


/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

type Lane = 'safety' | 'swe' | 'product';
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

export type PrinterStyle = 'classic' | 'retro' | 'alu' | 'clear' | 'neon';
const PRINTERS: { id: PrinterStyle; label: string; note: string }[] = [
  { id: 'classic', label: '1 · Current', note: 'Dark body, smoked lid, feed button.' },
  { id: 'retro', label: '2 · Retro till', note: 'A chunky beige 80s receipt printer with a green LCD counting the lines.' },
  { id: 'alu', label: '3 · Aluminium', note: 'One brushed-metal block and a light strip that pulses while it prints.' },
  { id: 'clear', label: '4 · See-through', note: 'Clear acrylic: watch the roll unwind, gears turn and the print head glow.' },
  { id: 'neon', label: '5 · Neon', note: 'Glossy black with a light bar in your pillar colours that surges as it prints.' },
];

/** Status text + light, shared by the printers that show one. */
function Status({ statusRef, tone = 'dark' }: { statusRef: React.RefObject<HTMLSpanElement | null>; tone?: 'dark' | 'light' }) {
  return (
    <span className={`flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] ${tone === 'dark' ? 'text-paper/60' : 'text-ink/60'}`}>
      <span ref={statusRef} data-state="ready">
        Ready
      </span>
      <span aria-hidden className="h-2 w-2 rounded-full bg-[#7dffb3] shadow-[0_0_10px_#7dffb3]" />
    </span>
  );
}
function Slot({ teeth = '#8a8d99' }: { teeth?: string }) {
  return (
    <>
      <span aria-hidden className="absolute bottom-3 left-[5%] right-[5%] h-[9px] rounded-full bg-black shadow-[inset_0_2px_4px_rgba(0,0,0,.9)]" />
      <span aria-hidden className="absolute bottom-[7px] left-[6%] right-[6%] h-[6px]" style={{ background: `linear-gradient(135deg, ${teeth} 25%, transparent 25%) -3px 0 / 8px 6px, linear-gradient(225deg, ${teeth} 25%, transparent 25%) -3px 0 / 8px 6px` }} />
    </>
  );
}

/** The printer, in one of five designs. Moving parts carry data-* hooks the receipt animates:
    data-roll (paper roll texture), data-gear (gears), data-head (print head glow), data-lcd, data-bar. */
function Printer({ kind, width, statusRef, bodyRef }: { kind: PrinterStyle; width: string; statusRef: React.RefObject<HTMLSpanElement | null>; bodyRef: React.RefObject<HTMLDivElement | null> }) {
  let body: React.ReactNode;
  if (kind === 'retro') {
    body = (
      <div className="relative h-[120px] rounded-[18px] border-b-[6px] border-[#b9ae94] shadow-[0_30px_70px_rgba(0,0,0,.7)]" style={{ background: 'linear-gradient(180deg, #efe8d6 0%, #ddd4bd 60%, #cfc5ab 100%)' }}>
        <span aria-hidden className="absolute inset-x-4 top-3 h-[5px] rounded-full" style={{ background: 'repeating-linear-gradient(90deg, #b8ad92 0 6px, transparent 6px 10px)' }} />
        <div className="absolute left-5 top-6 flex h-[46px] w-[44%] items-center rounded-md border-2 border-[#8f866f] bg-[#9fbf8f] px-3 shadow-[inset_0_2px_6px_rgba(0,0,0,.35)]">
          <span data-lcd className="font-mono text-[13px] font-bold tracking-[0.12em] text-[#1f2b17]">
            READY
          </span>
        </div>
        <div className="absolute right-5 top-6 grid grid-cols-3 gap-1.5">
          {['7', '8', '9', '4', '5', '6'].map((k) => (
            <span key={k} className="grid h-[20px] w-[26px] place-items-center rounded-[4px] border-b-2 border-[#9c937b] bg-[#f7f2e4] font-mono text-[10px] text-[#5a5444]">
              {k}
            </span>
          ))}
        </div>
        <span className="absolute bottom-[28px] left-5 font-display text-[11px] font-extrabold uppercase tracking-[0.25em] text-[#8f866f]">AS-26 · certificates</span>
        <span className="absolute bottom-[28px] right-5">
          <Status statusRef={statusRef} tone="light" />
        </span>
        <Slot teeth="#6f6857" />
      </div>
    );
  } else if (kind === 'alu') {
    body = (
      <div className="relative h-[96px] rounded-[22px] border border-white/40 shadow-[0_30px_70px_rgba(0,0,0,.7),inset_0_1px_0_#fff]" style={{ background: 'repeating-linear-gradient(90deg, rgba(255,255,255,.18) 0 1px, transparent 1px 3px), linear-gradient(180deg, #eceef2 0%, #c4c7ce 55%, #a7abb3 100%)' }}>
        <span aria-hidden className="absolute left-1/2 top-5 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[#2a2b31] shadow-[inset_0_1px_2px_rgba(0,0,0,.8)]" />
        <span className="absolute left-1/2 top-11 -translate-x-1/2 font-display text-[11px] font-bold tracking-[0.4em] text-[#6c7079]">AS</span>
        <span className="absolute right-5 top-4">
          <Status statusRef={statusRef} tone="light" />
        </span>
        <span aria-hidden className="absolute bottom-3 left-[5%] right-[5%] h-[8px] rounded-full bg-[#15161a] shadow-[inset_0_2px_4px_rgba(0,0,0,.9)]" />
        <span aria-hidden data-bar className="absolute bottom-[1px] left-[12%] right-[12%] h-[2px] rounded-full bg-[#7dffb3] shadow-[0_0_12px_#7dffb3]" style={{ opacity: 0.25 }} />
      </div>
    );
  } else if (kind === 'clear') {
    const gears: [string, number, number][] = [
      ['6%', 30, 1],
      ['84%', 26, -1],
    ];
    body = (
      <div className="relative h-[124px] overflow-hidden rounded-[24px] border border-white/25 shadow-[0_30px_70px_rgba(0,0,0,.6),inset_0_0_30px_rgba(125,211,255,.12)] backdrop-blur-sm" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.02))' }}>
        <span aria-hidden className="absolute inset-0" style={{ background: 'linear-gradient(115deg, rgba(255,255,255,.14) 0 14%, transparent 26%)' }} />
        {/* the paper roll, unwinding */}
        <span aria-hidden data-roll className="absolute left-[18%] right-[18%] top-4 h-[54px] rounded-full border border-black/20" style={{ background: 'repeating-linear-gradient(180deg, #f1f0ea 0 3px, #dcdad2 3px 5px)', boxShadow: 'inset 0 -10px 16px rgba(0,0,0,.35), inset 0 8px 10px rgba(255,255,255,.5)' }} />
        {/* gears */}
        {gears.map(([left, size, dir], i) => (
          <span key={i} aria-hidden data-gear data-dir={dir} className="absolute top-6 rounded-full" style={{ left, width: size, height: size, background: 'repeating-conic-gradient(#9aa0ad 0 15deg, transparent 15deg 30deg)', WebkitMaskImage: 'radial-gradient(circle, transparent 28%, #000 30%)', maskImage: 'radial-gradient(circle, transparent 28%, #000 30%)' }} />
        ))}
        {/* the print head: glows while it burns the lines in */}
        <span aria-hidden data-head className="absolute bottom-[26px] left-[8%] right-[8%] h-[5px] rounded-full" style={{ background: 'linear-gradient(90deg, transparent, #ff8a5b, #ffd36b, #ff8a5b, transparent)', boxShadow: '0 0 14px #ff8a5b', opacity: 0.15 }} />
        <span className="absolute right-4 top-3">
          <Status statusRef={statusRef} />
        </span>
        <Slot />
      </div>
    );
  } else if (kind === 'neon') {
    body = (
      <div className="relative h-[100px] overflow-hidden rounded-[24px] border border-white/10 shadow-[0_30px_70px_rgba(0,0,0,.7)]" style={{ background: 'linear-gradient(180deg, #17181e, #07080a)' }}>
        <span aria-hidden className="absolute inset-0" style={{ background: 'linear-gradient(170deg, rgba(255,255,255,.12) 0 22%, transparent 34%)' }} />
        <span aria-hidden data-bar className="absolute left-6 right-6 top-5 h-[6px] rounded-full" style={{ background: 'linear-gradient(90deg, #b26bff, #6e8bff, #7dffb3, #b26bff) 0 0 / 200% 100%', boxShadow: '0 0 18px #6e8bff, 0 0 40px #b26bff88', opacity: 0.35 }} />
        <span className="absolute left-6 top-9 font-display text-[11px] font-bold uppercase tracking-[0.35em] text-paper/40">Adarsh · certs</span>
        <span className="absolute right-6 top-9">
          <Status statusRef={statusRef} />
        </span>
        <Slot teeth="#6e8bff" />
      </div>
    );
  } else {
    body = (
      <div className="relative h-[104px] rounded-[26px] border border-white/10 shadow-[0_30px_70px_rgba(0,0,0,.7),inset_0_1px_0_rgba(255,255,255,.12)]" style={{ background: 'linear-gradient(180deg, #2b2c35 0%, #1b1c23 55%, #121318 100%)' }}>
        <div className="absolute left-4 right-[96px] top-3 h-[52px] overflow-hidden rounded-[16px] border border-white/10" style={{ background: 'linear-gradient(180deg, rgba(10,11,15,.9), rgba(20,22,30,.75))', boxShadow: 'inset 0 6px 14px rgba(0,0,0,.6)' }}>
          <span aria-hidden className="absolute inset-x-6 top-2 h-9 rounded-full" style={{ background: 'linear-gradient(180deg, #d9d7cf, #f1f0ea 45%, #b9b7ae)', opacity: 0.35 }} />
          <span aria-hidden className="absolute inset-0" style={{ background: 'linear-gradient(115deg, rgba(255,255,255,.12) 0 20%, transparent 32%)' }} />
        </div>
        <div className="absolute right-4 top-3 flex w-[68px] flex-col items-end gap-2">
          <Status statusRef={statusRef} />
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full border border-white/15 shadow-[0_3px_0_#0a0a0e,inset_0_1px_0_rgba(255,255,255,.15)]" style={{ background: 'radial-gradient(circle at 40% 35%, #3a3b45, #1c1d24)' }}>
            <span className="font-mono text-[8px] text-paper/60">FEED</span>
          </span>
        </div>
        <span className="absolute bottom-[26px] left-5 font-mono text-[9px] uppercase tracking-[0.3em] text-paper/35">AS · TP-26 thermal</span>
        <Slot />
      </div>
    );
  }
  return (
    <div ref={bodyRef} className="relative z-20 mx-auto" style={{ width }}>
      {body}
    </div>
  );
}

export function usePrinterStyle() {
  const [k, setK] = useState<PrinterStyle>(() => {
    if (typeof window === 'undefined') return 'clear';
    const q = new URLSearchParams(window.location.search).get('printer') as PrinterStyle | null;
    return q && PRINTERS.some((x) => x.id === q) ? q : 'clear';
  });
  const set = (next: PrinterStyle) => {
    setK(next);
    const u = new URL(window.location.href);
    u.searchParams.set('printer', next);
    window.history.replaceState(null, '', u);
  };
  return [k, set] as const;
}

/** A floating menu that shows while the Certifications section is on screen. */
export function PrinterMenu({ current, onPick }: { current: PrinterStyle; onPick: (k: PrinterStyle) => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = document.getElementById('act-certs');
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShow(e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  if (!show) return null;
  return (
    <nav aria-label="Printer designs" className="fixed bottom-4 left-4 z-[250] grid w-[270px] gap-1.5 rounded-2xl border border-paper/10 bg-[#0e0d12]/95 p-3 text-[13px] text-paper">
      <b className="text-sm">Printer: pick a design</b>
      {PRINTERS.map((x) => (
        <button
          key={x.id}
          type="button"
          onClick={() => onPick(x.id)}
          className="rounded-lg px-2.5 py-1.5 text-left outline outline-1"
          style={{ background: current === x.id ? 'rgba(125,255,179,.14)' : 'rgba(255,255,255,.04)', outlineColor: current === x.id ? 'rgba(125,255,179,.55)' : 'rgba(255,255,255,.07)' }}
        >
          <b className="block">{x.label}</b>
          <span className="text-xs text-paper/65">{x.note}</span>
        </button>
      ))}
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* The receipt                                                         */
/* ------------------------------------------------------------------ */

const ZIGZAG =
  'linear-gradient(-45deg, transparent 7px, #000 7px) bottom left / 14px 14px repeat-x, linear-gradient(45deg, transparent 7px, #000 7px) bottom left / 14px 14px repeat-x, linear-gradient(#000, #000) top / 100% calc(100% - 13px) no-repeat';

function Receipt({ lens, printerKind }: { lens: PillarLens; printerKind: PrinterStyle }) {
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
      const pb = printer.current;
      if (pb) {
        pb.style.transform = moving ? `translateX(${((Math.random() - 0.5) * 1.2).toFixed(2)}px)` : 'none';
        // moving parts: the roll unwinds, gears turn, the head and light bars glow while printing
        const roll = pb.querySelector<HTMLElement>('[data-roll]');
        if (roll) roll.style.backgroundPosition = `0 ${(-printed * 0.6).toFixed(1)}px`;
        pb.querySelectorAll<HTMLElement>('[data-gear]').forEach((g) => (g.style.transform = `rotate(${(printed * 1.4 * Number(g.dataset.dir)).toFixed(1)}deg)`));
        pb.querySelectorAll<HTMLElement>('[data-head], [data-bar]').forEach((g) => {
          g.style.opacity = moving ? '1' : '0.3';
          g.style.backgroundPosition = `${((printed * 0.5) % 200).toFixed(1)}% 0`;
        });
        const lcd = pb.querySelector<HTMLElement>('[data-lcd]');
        if (lcd) {
          const pct = Math.round(clamp01(printed / h) * 100);
          const text = state === 'done' ? `TOTAL ${total} CERTS` : moving ? `PRINTING ${pct}%` : 'READY';
          if (lcd.textContent !== text) lcd.textContent = text;
        }
      }

    },
    [lens],
  );

  return (
    <div ref={sec} className="relative" style={{ height: '320vh' }}>
      <div className="sticky top-0 h-screen overflow-hidden">
        <Heading className="absolute left-5 top-24 z-30 sm:left-10" />

        {/* the printer and the paper coming out of it */}
        <div className="absolute inset-x-0 top-[33vh]">
          <Printer kind={printerKind} width={W} statusRef={status} bodyRef={printer} />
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

export function CertsSection({ lens, printer = 'clear' }: { lens: PillarLens; printer?: PrinterStyle }) {
  return <Receipt lens={lens} printerKind={printer} />;
}
