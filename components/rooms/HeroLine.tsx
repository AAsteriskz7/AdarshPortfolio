'use client';

/* The line under the name in the Overdrive hero (replaces the old pill).
   Preview: add ?line=<id> to the home URL to show a picker. */

import { useEffect, useState } from 'react';
import { projects, profile } from '@/data/profile';

export type LineId = 'plain' | 'cycle' | 'punchy' | 'proof' | 'status';

export const LINE_OPTIONS: { id: LineId; label: string }[] = [
  { id: 'plain', label: '1 · Plain sentence' },
  { id: 'cycle', label: '2 · Cycling “I build…”' },
  { id: 'punchy', label: '3 · Short and punchy' },
  { id: 'proof', label: '4 · Role + proof' },
  { id: 'status', label: '5 · Sentence + availability' },
];

/** Real things Adarsh has built, ending on the thesis. Keep each short enough for one line. */
const CYCLE = [
  'trading engines', // AutoTrade V4
  'apps on the Play Store', // OpenCal
  'Chrome extensions people use', // OpenGuesser, GitHired, Copy Code Block
  'B2B platforms', // GiftSpark
  'red-team benchmarks for LLMs', // AI Safety fellowship
  'systems that run on their own',
];

/** Types one phrase, holds, deletes, types the next. */
function Typer({ words }: { words: string[] }) {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const [del, setDel] = useState(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const id = setInterval(() => setI((x) => (x + 1) % words.length), 2600);
      setN(999);
      return () => clearInterval(id);
    }
    const word = words[i];
    const done = !del && n >= word.length;
    const empty = del && n <= 0;
    const id = setTimeout(
      () => {
        if (done) setDel(true);
        else if (empty) {
          setDel(false);
          setI((x) => (x + 1) % words.length);
        } else setN((x) => x + (del ? -1 : 1));
      },
      done ? 1600 : empty ? 250 : del ? 28 : 55,
    );
    return () => clearTimeout(id);
  }, [i, n, del, words]);
  const word = words[i];
  // each phrase gets its own colour, cycling green → blue → purple
  const color = ['#7dffb3', '#6e8bff', '#b26bff'][i % 3];
  return (
    <span>
      <span style={{ color }}>
        {word.slice(0, Math.min(n, word.length))}
      </span>
      <span className="ml-0.5 inline-block w-[2px] animate-pulse align-[-0.15em]" style={{ height: '1em', background: color }} aria-hidden />
    </span>
  );
}

export function HeroLine({ id }: { id: LineId }) {
  // Full-strength text, a size up, with a soft dark halo so it reads over the knot
  const base = 'mx-auto mt-7 max-w-[40ch] text-balance text-xl font-medium leading-snug text-paper sm:text-2xl [text-shadow:0_0_2px_rgba(8,9,13,0.9),0_2px_28px_rgba(8,9,13,0.95)]';
  switch (id) {
    case 'cycle':
      return (
        <p className={base} aria-label={`I build ${CYCLE.join(', ')}.`}>
          <span aria-hidden>
            I build <Typer words={CYCLE} />
          </span>
        </p>
      );
    case 'punchy':
      return <p className={base}>I build systems that run on their own.</p>;
    case 'proof':
      return (
        <p className={base}>
          Engineer and founder at Georgia Tech. {projects.length} projects shipped, one live trading account.
        </p>
      );
    case 'status':
      return (
        <div className="mt-6 grid justify-items-center gap-3">
          <p className={base.replace('mt-6 ', '')}>Software engineer, founder and AI safety researcher at Georgia Tech.</p>
          <p className="flex items-center gap-2 text-sm text-paper/70">
            <span className="h-1.5 w-1.5 rounded-full bg-acid" aria-hidden />
            {profile.status}
          </p>
        </div>
      );
    default:
      return <p className={base}>Software engineer, founder and AI safety researcher at Georgia Tech.</p>;
  }
}

export function useLinePreview(): [LineId, ((id: LineId) => void) | null] {
  const [state, setState] = useState<{ id: LineId; preview: boolean }>({ id: 'cycle', preview: false });
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('line') as LineId | null;
    if (q && LINE_OPTIONS.some((o) => o.id === q)) setState({ id: q, preview: true });
  }, []);
  const set = (id: LineId) => {
    const url = new URL(window.location.href);
    url.searchParams.set('line', id);
    window.history.replaceState(null, '', url);
    setState({ id, preview: true });
  };
  return [state.id, state.preview ? set : null];
}

export function LinePicker({ id, onPick }: { id: LineId; onPick: (id: LineId) => void }) {
  return (
    <nav
      aria-label="Hero line options"
      style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 250, display: 'grid', gap: 4, width: 260, padding: 8, borderRadius: 14, background: 'rgba(14,13,18,.92)', border: '1px solid rgba(255,255,255,.08)', color: '#f1f0ea', font: '500 13px/1.3 var(--font-geist-sans), system-ui' }}
    >
      <span style={{ padding: '4px 8px', opacity: 0.6 }}>Line under the name · preview</span>
      {LINE_OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onPick(o.id)}
          aria-pressed={id === o.id}
          style={{ all: 'unset', cursor: 'pointer', padding: '8px 10px', borderRadius: 10, background: id === o.id ? 'rgba(125,255,179,.14)' : 'transparent', outline: id === o.id ? '1px solid rgba(125,255,179,.5)' : 'none' }}
        >
          {o.label}
        </button>
      ))}
    </nav>
  );
}
