'use client';

/* Right-edge section indicator for Overdrive: variations on "one mark per section".
   Preview with ?meter=<id>. Every mark is a button: hover shows the section name, click jumps. */

import { useEffect, useState } from 'react';

export type MeterId = 'dots' | 'track' | 'pill' | 'ticks' | 'ring';

export const METER_OPTIONS: { id: MeterId; label: string; note: string }[] = [
  { id: 'dots', label: '1 · Section dots', note: 'The active dot grows and glows; the rest stay small.' },
  { id: 'track', label: '2 · Dots on a track', note: 'Dots threaded on a thin line that fills with colour as you scroll.' },
  { id: 'pill', label: '3 · Stretching pill', note: 'The active dot stretches into a tall glowing pill; others stay dots.' },
  { id: 'ticks', label: '4 · Ticks', note: 'Short horizontal ticks; the active one grows long and coloured.' },
  { id: 'ring', label: '5 · Progress ring (chosen)', note: 'The active dot becomes a ring that fills as you read that section.' },
];

// [element id, label] in page order
const SECTION_IDS: [string, string][] = [
  ['act-1', 'Intro'],
  ['act-2', 'What brings you here'],
  ['act-3', 'Now'],
  ['act-exp', 'Experience'],
  ['act-projects', 'Projects'],
  ['act-certs', 'Certifications'],
  ['act-skills', 'Skills'],
  ['act-7', 'Contact'],
];
const SECTIONS = SECTION_IDS.map(([, name]) => name);
const ACCENTS = ['#b26bff', '#6e8bff', '#7dffb3'];
const MUTED = 'rgba(241,240,234,.3)';

export function readMeterVariant(): MeterId {
  const q = new URLSearchParams(window.location.search).get('meter') as MeterId | null;
  return q && METER_OPTIONS.some((o) => o.id === q) ? q : 'ring';
}

function useScrollState() {
  const [state, setState] = useState({ progress: 0, active: 0, local: 0 });
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, window.scrollY / max));
      let active = 0;
      let local = 0;
      for (let i = 0; i < SECTIONS.length; i++) {
        const el = document.getElementById(SECTION_IDS[i][0]);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= window.innerHeight * 0.4) {
          active = i;
          local = Math.min(1, Math.max(0, (window.innerHeight * 0.4 - r.top) / Math.max(1, r.height)));
        }
      }
      setState((s) => (s.active === active && Math.abs(s.progress - progress) < 0.002 && Math.abs(s.local - local) < 0.01 ? s : { progress, active, local }));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return state;
}

const jump = (i: number) => document.getElementById(SECTION_IDS[i][0])?.scrollIntoView({ behavior: 'smooth' });

/** Shared shell: a column of buttons with hover labels. */
function Marks({ active, gap = 12, children }: { active: number; gap?: number; children: (i: number, on: boolean) => React.ReactNode }) {
  return (
    <nav aria-label="Sections" className="fixed right-4 top-1/2 z-[65] hidden -translate-y-1/2 flex-col items-end sm:flex" style={{ gap }}>
      {SECTIONS.map((name, i) => {
        const on = i === active;
        return (
          <button key={name} type="button" onClick={() => jump(i)} aria-label={`Go to ${name}`} aria-current={on ? 'true' : undefined} className="group relative flex items-center gap-3">
            <span className="pointer-events-none whitespace-nowrap rounded-full bg-ink/85 px-2.5 py-1 text-xs text-paper opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{name}</span>
            <span className="grid w-4 place-items-center">{children(i, on)}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function ScrollMeter({ variant }: { variant: MeterId }) {
  const { active, local } = useScrollState();
  const color = (i: number) => ACCENTS[i % 3];

  if (variant === 'track') {
    // dots on a thin line; the line fills up to the active dot
    const step = 22;
    return (
      <div className="fixed right-4 top-1/2 z-[65] hidden -translate-y-1/2 sm:block">
        <div className="absolute right-[7px] top-[8px] w-px bg-paper/15" style={{ height: step * (SECTIONS.length - 1) }}>
          <div className="w-full transition-all duration-500" style={{ height: `${((active + local) / (SECTIONS.length - 1)) * 100}%`, background: 'linear-gradient(to bottom,#b26bff,#6e8bff,#7dffb3)' }} />
        </div>
        <Marks active={active} gap={step - 16}>
          {(i, on) => (
            <span
              className="block rounded-full transition-all duration-300"
              style={{ width: on ? 10 : 6, height: on ? 10 : 6, background: i <= active ? color(i) : '#08090d', border: `1px solid ${i <= active ? color(i) : MUTED}`, boxShadow: on ? `0 0 12px ${color(i)}` : 'none' }}
            />
          )}
        </Marks>
      </div>
    );
  }

  if (variant === 'pill') {
    return (
      <Marks active={active} gap={10}>
        {(i, on) => (
          <span
            className="block rounded-full transition-all duration-500"
            style={{ width: 6, height: on ? 28 : 6, background: on ? `linear-gradient(to bottom, ${color(i)}, ${color(i + 1)})` : MUTED, boxShadow: on ? `0 0 14px ${color(i)}` : 'none' }}
          />
        )}
      </Marks>
    );
  }

  if (variant === 'ticks') {
    return (
      <Marks active={active} gap={12}>
        {(i, on) => (
          <span className="block h-[2px] justify-self-end rounded-full transition-all duration-300" style={{ width: on ? 22 : 8, background: on ? color(i) : MUTED, boxShadow: on ? `0 0 10px ${color(i)}` : 'none' }} />
        )}
      </Marks>
    );
  }

  if (variant === 'ring') {
    const R = 7;
    const C = 2 * Math.PI * R;
    return (
      <Marks active={active} gap={10}>
        {(i, on) =>
          on ? (
            <svg width="18" height="18" viewBox="0 0 18 18" className="-rotate-90" aria-hidden>
              <circle cx="9" cy="9" r={R} fill="none" stroke="rgba(241,240,234,.2)" strokeWidth="1.5" />
              <circle cx="9" cy="9" r={R} fill="none" stroke={color(i)} strokeWidth="1.8" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - local)} style={{ filter: `drop-shadow(0 0 4px ${color(i)})`, transition: 'stroke-dashoffset .2s linear' }} />
              <circle cx="9" cy="9" r="2.2" fill={color(i)} />
            </svg>
          ) : (
            <span className="block h-1.5 w-1.5 rounded-full" style={{ background: MUTED }} />
          )
        }
      </Marks>
    );
  }

  // dots (default)
  return (
    <Marks active={active}>
      {(i, on) => (
        <span className="block rounded-full transition-all duration-300" style={{ width: on ? 12 : 6, height: on ? 12 : 6, background: on ? color(i) : MUTED, boxShadow: on ? `0 0 14px ${color(i)}` : 'none' }} />
      )}
    </Marks>
  );
}

export function MeterPicker({ current }: { current: MeterId }) {
  return (
    <nav
      aria-label="Section indicator options"
      style={{ position: 'fixed', left: 16, top: 80, zIndex: 250, display: 'grid', gap: 4, width: 280, padding: 8, borderRadius: 14, background: 'rgba(14,13,18,.92)', border: '1px solid rgba(255,255,255,.08)', color: '#f1f0ea', font: '500 13px/1.3 var(--font-geist-sans), system-ui' }}
    >
      <span style={{ padding: '4px 8px', opacity: 0.6 }}>Right-edge indicator · preview</span>
      {METER_OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={current === o.id}
          onClick={() => {
            const url = new URL(window.location.href);
            url.searchParams.set('meter', o.id);
            window.history.replaceState(null, '', url);
            window.dispatchEvent(new Event('meterchange'));
          }}
          style={{ all: 'unset', cursor: 'pointer', padding: '8px 10px', borderRadius: 10, background: current === o.id ? 'rgba(125,255,179,.14)' : 'transparent', outline: current === o.id ? '1px solid rgba(125,255,179,.5)' : 'none' }}
        >
          <b style={{ display: 'block', fontWeight: 600 }}>{o.label}</b>
          {current === o.id && <span style={{ display: 'block', marginTop: 2, opacity: 0.7 }}>{o.note}</span>}
        </button>
      ))}
    </nav>
  );
}

/** Current variant + whether the preview picker should show. */
export function useMeterPreview(): [MeterId, boolean] {
  const [state, setState] = useState<[MeterId, boolean]>(['ring', false]);
  useEffect(() => {
    const sync = () => setState([readMeterVariant(), new URLSearchParams(window.location.search).has('meter')]);
    sync();
    window.addEventListener('meterchange', sync);
    return () => window.removeEventListener('meterchange', sync);
  }, []);
  return state;
}
