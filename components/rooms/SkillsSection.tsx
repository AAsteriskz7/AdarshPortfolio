'use client';

/* Skills, after Certifications: a bookcase. One shelf per area, a hardcover book per skill.
   How big a book is comes from the skill's hand-set level (core / strong / working, in the data),
   not from raw counts, so a skill that lots of small projects happen to call doesn't crowd out the
   ones that come from real roles. Hovering (or focusing) a book pulls it out and shows the proof:
   the projects that list it, the roles that used it, and any certificates about it. */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { certifications, experience, projects, skills } from '@/data/profile';
import type { Certification, Experience, Project, Skill } from '@/data/types';
import { LensChip, type PillarLens } from './PillarPicker';

/* ------------------------------------------------------------------ */
/* Data: areas, colours, and the evidence behind each skill            */
/* ------------------------------------------------------------------ */

type Group = Skill['group'];
const GROUPS: { id: Group; label: string; color: string }[] = [
  { id: 'language', label: 'Languages', color: '#6e8bff' },
  { id: 'ai', label: 'AI & ML', color: '#b26bff' },
  { id: 'frontend', label: 'Frontend & mobile', color: '#4fb6e8' },
  { id: 'backend', label: 'Backend & data', color: '#8f7dff' },
  { id: 'data', label: 'Data science', color: '#e0b23f' },
  { id: 'devops', label: 'Ship & run', color: '#f08a5d' },
  { id: 'product', label: 'Product', color: '#4fd39a' },
  { id: 'design', label: 'Design', color: '#e36bbd' },
];
const GROUP = Object.fromEntries(GROUPS.map((g) => [g.id, g])) as Record<Group, (typeof GROUPS)[number]>;

/** Extra names a skill goes by in stacks, role skill lists and certificate titles. */
const ALIAS: Record<string, string[]> = {
  'Chrome Extensions (MV3)': ['Manifest V3', 'Chrome Extension'],
  'Claude API': ['Claude', 'Anthropic'],
  'Multi-agent orchestration': ['multi-agent', 'agents'],
  'Node.js / Express': ['Express.js'],
  'Pandas / NumPy': ['pandas_ta'],
};
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function matcher(s: Skill) {
  const names = [
    ...s.name
      .replace(/\(.*?\)/g, '')
      .split('/')
      .map((x) => x.trim())
      .filter((x) => x.length >= 2),
    ...(ALIAS[s.name] ?? []),
  ];
  const res = names.map((a) => new RegExp(`(^|[^a-z0-9+#])${esc(a.toLowerCase())}($|[^a-z0-9+#])`));
  return (items: string[]) => items.some((i) => res.some((r) => r.test(i.toLowerCase())));
}
type Row = Skill & { uses: Project[]; roles: Experience[]; certs: Certification[]; color: string };
const LEVEL_RANK = { core: 3, strong: 2, working: 1 } as const;

function useRows(lens: PillarLens) {
  return useMemo(() => {
    const rows: Row[] = skills.map((s) => {
      const has = matcher(s);
      return {
        ...s,
        uses: projects.filter((p) => p.tier <= 3 && has(p.stack)),
        roles: experience.filter((e) => has(e.skills)),
        certs: certifications.filter((c) => has([c.title])),
        color: GROUP[s.group].color,
      };
    });
    const on = (r: Row) => (lens === 'all' || r.lenses.includes(lens) ? 1 : 0);
    // strongest first on each shelf; the picked pillar's skills ahead of the rest
    return rows.sort((a, b) => on(b) - on(a) || LEVEL_RANK[b.level] - LEVEL_RANK[a.level] || b.uses.length + b.roles.length * 3 - (a.uses.length + a.roles.length * 3));
  }, [lens]);
}
const dim = (r: Row, lens: PillarLens) => (lens === 'all' || r.lenses.includes(lens) ? 1 : 0.4);

/** A small stable number from a string (for each book's little differences). */
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};

function Heading({ className = '', lens = 'all' }: { className?: string; lens?: PillarLens }) {
  return (
    <div className={className}>
      <h2 className="font-display text-4xl font-bold leading-[0.95] tracking-tight text-paper sm:text-6xl">Skills</h2>
      <p className="mt-3 max-w-[46ch] text-xl font-medium leading-snug text-paper sm:text-2xl">What I build with. The thicker the book, the more I lean on it.</p>
      <LensChip lens={lens} what="first" />
    </div>
  );
}

/** The evidence for the book in hand. */
function Proof({ r }: { r: Row | null }) {
  if (!r) return <p className="pt-4 text-sm text-paper/45">Hover or tap a book to see what backs it up.</p>;
  const bits = [
    r.uses.length
      ? `${r.uses.length} project${r.uses.length > 1 ? 's' : ''} (${r.uses
          .slice(0, 3)
          .map((p) => p.title)
          .join(', ')}${r.uses.length > 3 ? ', …' : ''})`
      : '',
    r.roles.length ? `${r.roles.length} role${r.roles.length > 1 ? 's' : ''} (${r.roles.map((e) => e.org).join(', ')})` : '',
    r.certs.length ? `${r.certs.length} certificate${r.certs.length > 1 ? 's' : ''}` : '',
  ].filter(Boolean);
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-[0.2em]" style={{ color: r.color }}>
        {GROUP[r.group].label} · {r.level}
      </p>
      <p className="mt-1 font-display text-2xl font-bold text-paper">{r.name}</p>
      <p className="mt-1 text-sm text-paper/65">{bits.length ? bits.join(' · ') : 'From coursework and practice.'}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* A book                                                              */
/* ------------------------------------------------------------------ */

const SIZE = { core: { w: 54, h: 218 }, strong: { w: 40, h: 198 }, working: { w: 30, h: 178 } } as const;

function Book({ r, lens, onHover }: { r: Row; lens: PillarLens; onHover: (r: Row | null) => void }) {
  const k = hash(r.name);
  const { w, h: base } = SIZE[r.level];
  const h = base + Math.round((k - 0.5) * 18);
  // each book a slightly different shade of its shelf's colour, like a real set
  const tone = Math.round(28 + k * 22);
  const cloth = `color-mix(in srgb, ${r.color} ${100 - tone}%, #0b0b12)`;
  const title = r.name.replace(' / ', ' · ').replace(' (MV3)', '');
  // fit the title along the spine: one line if it can, otherwise two
  const room = h - 58;
  const oneLine = Math.min(13, room / (title.length * 0.62));
  const twoLines = title.length > 14 && oneLine < 9.5 && w >= 34;
  const size = twoLines ? Math.min(12, room / ((title.length / 2) * 0.62)) : Math.max(8, oneLine);
  const band = 'linear-gradient(90deg, #8a7342, #e9d49a, #8a7342)';
  return (
    <button
      type="button"
      data-book
      data-name={r.name}
      onMouseEnter={() => onHover(r)}
      onFocus={() => onHover(r)}
      onMouseLeave={() => onHover(null)}
      onBlur={() => onHover(null)}
      aria-label={`${r.name}, ${r.level}`}
      className="relative shrink-0 origin-bottom outline-none transition-transform duration-300 ease-out hover:-translate-y-6 hover:-rotate-[4deg] focus-visible:-translate-y-6"
      style={{ width: w, height: h, opacity: dim(r, lens) }}
    >
      <span
        className="absolute inset-0 rounded-[3px_3px_2px_2px]"
        style={{
          background: `linear-gradient(90deg, rgba(0,0,0,.45) 0%, rgba(255,255,255,.10) 14%, rgba(255,255,255,.02) 30%, rgba(0,0,0,.05) 70%, rgba(0,0,0,.5) 100%), repeating-linear-gradient(0deg, rgba(255,255,255,.025) 0 1px, transparent 1px 3px), ${cloth}`,
          boxShadow: '0 2px 0 rgba(255,255,255,.08) inset, 2px 0 6px rgba(0,0,0,.55), -1px 0 0 rgba(0,0,0,.6)',
        }}
      />
      {/* raised bands at the head and tail, in foil */}
      {[10, 16, h - 18, h - 12].map((top) => (
        <span key={top} aria-hidden className="absolute inset-x-[3px] h-[2px] rounded-full" style={{ top, background: band, opacity: 0.8 }} />
      ))}
      {/* the title, gold on cloth, centred on the spine */}
      <span className="absolute inset-x-0 bottom-[26px] top-[24px] flex items-center justify-center">
        <span
          className="rotate-180 text-center font-display font-bold uppercase leading-[1.05] tracking-[0.06em] [writing-mode:vertical-rl]"
          style={{ fontSize: size, color: '#f1dfa8', textShadow: '0 1px 0 rgba(0,0,0,.6)', maxHeight: room, whiteSpace: twoLines ? 'normal' : 'nowrap' }}
        >
          {title}
        </span>
      </span>
      {/* the level as a small foil mark at the foot */}
      <span aria-hidden className="absolute bottom-[3px] left-1/2 -translate-x-1/2 font-mono text-[8px] text-[#e9d49a]/80">
        {r.level === 'core' ? '★' : r.level === 'strong' ? '◆' : '·'}
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Sorting: visitors choose how the books are ordered                  */
/* ------------------------------------------------------------------ */

type SortKey = 'area' | 'level' | 'used' | 'az' | 'pillar';
const SORTS: { id: SortKey; label: string }[] = [
  { id: 'area', label: 'Area' },
  { id: 'level', label: 'Strength' },
  { id: 'used', label: 'Most used' },
  { id: 'pillar', label: 'Pillar' },
  { id: 'az', label: 'A–Z' },
];

const PILLAR_ORDER = ['swe', 'safety', 'product'] as const;
const pillarOf = (r: Row): (typeof PILLAR_ORDER)[number] => {
  // a skill sits on its most distinctive pillar: safety beats engineering, product beats visual
  if (r.lenses.includes('safety') && !r.lenses.includes('swe')) return 'safety';
  if (r.group === 'ai' && r.lenses.includes('safety')) return 'safety';
  if (r.group === 'product' || r.group === 'design') return 'product';
  return 'swe';
};
const areaIndex = (r: Row) => GROUPS.findIndex((g) => g.id === r.group);
const weight = (r: Row) => r.uses.length + r.roles.length * 3 + r.certs.length;
function sortBooks(rows: Row[], key: SortKey) {
  const list = [...rows];
  const lv = (a: Row, b: Row) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level];
  if (key === 'area') return list.sort((a, b) => areaIndex(a) - areaIndex(b) || lv(a, b));
  if (key === 'level') return list.sort((a, b) => lv(a, b) || areaIndex(a) - areaIndex(b));
  if (key === 'used') return list.sort((a, b) => weight(b) - weight(a) || lv(a, b));
  if (key === 'pillar') return list.sort((a, b) => PILLAR_ORDER.indexOf(pillarOf(a)) - PILLAR_ORDER.indexOf(pillarOf(b)) || lv(a, b));
  return list.sort((a, b) => a.name.localeCompare(b.name));
}
const bookW = (r: Row) => SIZE[r.level].w + 3;

type ShelfLine = { key: string; books: Row[] };
/** Split one run of books into as few shelves as fit `maxW`, each about the same width. */
function toShelves(books: Row[], maxW: number): ShelfLine[] {
  const total = books.reduce((n, r) => n + bookW(r), 0);
  const count = Math.max(2, Math.ceil(total / Math.max(200, maxW)));
  const target = total / count;
  const out: ShelfLine[] = [];
  let cur: Row[] = [];
  let w = 0;
  books.forEach((r) => {
    if (w + bookW(r) / 2 > target && cur.length && out.length < count - 1) {
      out.push({ key: `s${out.length}`, books: cur });
      cur = [];
      w = 0;
    }
    cur.push(r);
    w += bookW(r);
  });
  if (cur.length) out.push({ key: `s${out.length}`, books: cur });
  return out;
}
/* ------------------------------------------------------------------ */
/* The bookcase                                                        */
/* ------------------------------------------------------------------ */

const plate = { background: 'linear-gradient(180deg, #f0d99a, #b8954f)', boxShadow: '0 2px 4px rgba(0,0,0,.6)' };
const Board = () => <div className="h-4 rounded-[2px]" style={{ background: 'linear-gradient(180deg, #5a4331 0%, #3a2b1f 60%, #261c14 100%)', boxShadow: '0 12px 22px rgba(0,0,0,.65)' }} />;

export function SkillsSection({ lens }: { lens: PillarLens }) {
  const rows = useRows(lens);
  const [hover, setHover] = useState<Row | null>(null);
  const [sort, setSort] = useState<SortKey>('area');
  const wrap = useRef<HTMLDivElement>(null);
  // how wide the case is, so the shelves wrap to fit (more, shorter shelves on narrow screens)
  const [caseW, setCaseW] = useState(1200);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setCaseW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const shelves = useMemo(() => toShelves(sortBooks(rows, sort), caseW - 48), [rows, sort, caseW]);

  // re-shelving: every book slides from where it was to where it's going (FLIP)
  const last = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const books = [...el.querySelectorAll<HTMLElement>('[data-name]')];
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    books.forEach((b, i) => {
      const now = b.getBoundingClientRect();
      const was = last.current.get(b.dataset.name!);
      if (was && !reduced && (Math.abs(was.left - now.left) > 1 || Math.abs(was.top - now.top) > 1)) {
        b.animate([{ transform: `translate(${was.left - now.left}px, ${was.top - now.top}px)` }, { transform: 'translate(0, -14px)', offset: 0.55 }, { transform: 'none' }], { duration: 750, delay: (i % 24) * 12, easing: 'cubic-bezier(.3,.7,.2,1)' });
      }
    });
    last.current = new Map(books.map((b) => [b.dataset.name!, b.getBoundingClientRect()]));
  }, [shelves]);

  // books slide onto their shelves the first time the case comes into view
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        el.querySelectorAll<HTMLElement>('[data-shelf]').forEach((s, si) =>
          s.querySelectorAll<HTMLElement>('[data-book]').forEach((b, i) => b.animate([{ transform: 'translateX(-60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, delay: si * 90 + i * 30, easing: 'cubic-bezier(.2,.9,.3,1.15)', fill: 'backwards' })),
        );
        // remember where everything sits, so the first re-sort can slide from here
        last.current = new Map([...el.querySelectorAll<HTMLElement>('[data-name]')].map((b) => [b.dataset.name!, b.getBoundingClientRect()]));
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className="relative px-5 py-28 sm:px-10">
      <Heading className="mb-8" lens={lens} />
      <div className="sticky top-16 z-20 -mx-2 mb-6 min-h-[5.5rem] rounded-xl bg-[#0b0c10]/85 px-2 py-2 backdrop-blur-sm">
        <Proof r={hover} />
      </div>
      <div className="mx-auto mb-4 flex max-w-[1320px] flex-wrap items-center gap-2" role="radiogroup" aria-label="Sort the books by">
          <span className="mr-1 font-mono text-[11px] uppercase tracking-[0.2em] text-paper/50">Sort by</span>
          {SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={sort === s.id}
              onClick={() => {
                if (wrap.current) last.current = new Map([...wrap.current.querySelectorAll<HTMLElement>('[data-name]')].map((b) => [b.dataset.name!, b.getBoundingClientRect()]));
                setSort(s.id);
              }}
              className="rounded-full px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.16em] transition-colors"
              style={sort === s.id ? { ...plate, color: '#3a2b12', fontWeight: 700 } : { border: '1px solid rgba(241,240,234,.18)', color: 'rgba(241,240,234,.75)' }}
            >
              {s.label}
            </button>
          ))}
        </div>
      <div ref={wrap} className="mx-auto grid max-w-[1320px] gap-y-14 overflow-x-auto rounded-[18px] border border-[#3a2c20] px-5 pb-10 pt-6 shadow-[inset_0_0_60px_rgba(0,0,0,.7),0_40px_100px_rgba(0,0,0,.5)] [scrollbar-width:none]" style={{ background: 'linear-gradient(180deg, #1a1410, #120e0b)' }}>
        {shelves.map((line) => (
          <div key={line.key} data-shelf className="relative min-w-max">
            <div className="flex items-end justify-center gap-[3px] px-2">
              {line.books.map((r) => (
                <Book key={r.name} r={r} lens={lens} onHover={setHover} />
              ))}
            </div>
            <Board />
          </div>
        ))}
      </div>
      <div className="mx-auto mt-10 flex max-w-[1320px] flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] uppercase tracking-[0.16em] text-paper/50">
        <span>★ Core · ◆ Strong · · Working</span>
        {GROUPS.map((g) => (
          <span key={g.id} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: g.color }} />
            {g.label}
          </span>
        ))}
      </div>
    </div>
  );
}
