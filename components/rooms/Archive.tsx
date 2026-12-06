'use client';

/* The archive (/archive): everything in one place. Every project, role, award and certificate from
   data/profile.ts, grouped by year, newest first. Filter by type (the big numbers up top), by
   pillar, or search; click a row to open it. Filters live in the URL so a view can be shared. */

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { awards, certifications, education, experience, highSchool, projects } from '@/data/profile';
import type { Lens as DataLens, YearMonth } from '@/data/types';
import { formatMonth } from '@/lib/content';
import { issued } from '@/data/work';
import s from './Monograph.module.css';
import { INK, tricolour } from './SimpleHero';
import { Dot, PILLARS, SERIF, tint, when, type Lens } from './SimpleKit';

type Kind = 'project' | 'role' | 'award' | 'cert';
type Row = {
  id: string;
  kind: Kind;
  title: string;
  sub: string;
  date?: YearMonth; // sorts and groups by this
  dateLabel: string;
  lenses: DataLens[];
  summary?: string;
  bullets?: { label: string; text: string }[];
  tags: string[];
  links: { label: string; href: string; internal?: boolean }[];
  badge?: string;
  live?: boolean;
};

const KINDS: { id: Kind; label: string; one: string; color: string; fg: string }[] = [
  { id: 'project', label: 'Projects', one: 'Project', color: INK.swe, fg: '#fbf8f1' },
  { id: 'role', label: 'Roles', one: 'Role', color: '#e0663f', fg: '#fbf8f1' },
  { id: 'award', label: 'Awards', one: 'Award', color: '#e8b931', fg: '#14131a' },
  { id: 'cert', label: 'Certificates', one: 'Certificate', color: '#1f8a8a', fg: '#fbf8f1' },
];
const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k])) as Record<Kind, (typeof KINDS)[number]>;
// projects with an issued drawing set in the Work room get a "Case study" button
const CASE_STUDIES = new Map(issued.filter((d) => d.projectId).map((d) => [d.projectId!, d.slug]));

/* everything, flattened into one list of rows */
function allRows(): Row[] {
  const awardFor = new Map(awards.filter((a) => a.project).map((a) => [a.project!, a]));
  const linkList = (l?: Record<string, string | undefined>) =>
    Object.entries(l ?? {})
      .filter(([, v]) => v)
      .map(([k, v]) => ({ label: { repo: 'Code', demo: 'Demo', store: 'Store', devpost: 'Devpost', site: 'Site', press: 'Press' }[k] ?? k, href: v! }));
  const rows: Row[] = [];
  projects.forEach((p) => {
    const a = awardFor.get(p.id);
    rows.push({
      id: `p-${p.id}`,
      kind: 'project',
      title: p.title,
      sub: p.kind,
      date: p.date,
      dateLabel: p.date ? (p.end && p.end !== p.date ? `${formatMonth(p.date)} – ${formatMonth(p.end)}` : formatMonth(p.date)) : 'Undated',
      lenses: p.lenses,
      summary: p.summary,
      bullets: p.bullets,
      tags: p.stack,
      links: [...(CASE_STUDIES.has(p.id) ? [{ label: 'Case study', href: `/work/${CASE_STUDIES.get(p.id)}`, internal: true }] : []), ...linkList(p.links as Record<string, string | undefined>)],
      badge: a ? `${a.title.split(',')[0]} · ${a.event}` : undefined,
      live: p.status === 'live',
    });
  });
  experience.forEach((e) =>
    rows.push({
      id: `r-${e.id}`,
      kind: 'role',
      title: e.org,
      sub: e.role,
      date: e.start,
      dateLabel: `${formatMonth(e.start)} – ${formatMonth(e.end)}`,
      lenses: e.lenses,
      summary: e.summary,
      bullets: e.bullets,
      tags: e.skills,
      links: linkList(e.links as Record<string, string | undefined>),
      live: e.end === 'present',
    }),
  );
  awards.forEach((a) => {
    const p = projects.find((x) => x.id === a.project);
    rows.push({
      id: `a-${a.id}`,
      kind: 'award',
      title: a.title,
      sub: a.event,
      date: a.date,
      dateLabel: formatMonth(a.date),
      lenses: p?.lenses ?? [],
      summary: p ? `For ${p.title}: ${p.summary}` : undefined,
      tags: p?.stack.slice(0, 4) ?? [],
      links: p?.links ? linkList(p.links as Record<string, string | undefined>).slice(0, 2) : [],
    });
  });
  certifications.forEach((c) =>
    rows.push({
      id: `c-${c.id}`,
      kind: 'cert',
      title: c.title,
      sub: c.issuer,
      date: c.date,
      dateLabel: when(c.date),
      lenses: /bluedot|safety|governance|agi/i.test(`${c.issuer} ${c.title}`) ? ['safety'] : ['swe'],
      tags: [],
      links: [{ label: 'Certificate', href: c.url }],
    }),
  );
  return rows.sort((a, b) => (b.date ?? '0000').localeCompare(a.date ?? '0000'));
}

export function Archive() {
  const rows = useMemo(() => allRows(), []);
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [lens, setLens] = useState<Lens>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  // read the filters from the URL once, then keep the URL in step
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const k = p.get('type');
    const l = p.get('lens');
    // read after mount (not in the initial state) so the server and first client render match
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (k && KIND[k as Kind]) setKind(k as Kind);
    if (l === 'swe' || l === 'safety' || l === 'product') setLens(l);
    setQ(p.get('q') ?? '');
  }, []);
  useEffect(() => {
    const u = new URL(window.location.href);
    const set = (k: string, v: string, empty: string) => (v === empty ? u.searchParams.delete(k) : u.searchParams.set(k, v));
    set('type', kind, 'all');
    set('lens', lens, 'all');
    set('q', q.trim(), '');
    window.history.replaceState(null, '', u);
  }, [kind, lens, q]);

  const counts = useMemo(() => Object.fromEntries(KINDS.map((k) => [k.id, rows.filter((r) => r.kind === k.id).length])) as Record<Kind, number>, [rows]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (kind === 'all' || r.kind === kind) &&
        (lens === 'all' || r.lenses.includes(lens)) &&
        (!needle || [r.title, r.sub, r.summary ?? '', ...r.tags].join(' ').toLowerCase().includes(needle)),
    );
  }, [rows, kind, lens, q]);
  const groups = useMemo(() => {
    const m = new Map<string, Row[]>();
    shown.forEach((r) => {
      const y = r.date?.slice(0, 4) ?? 'Undated';
      m.set(y, [...(m.get(y) ?? []), r]);
    });
    return [...m.entries()];
  }, [shown]);
  const first = rows.reduce((y, r) => (r.date && r.date < y ? r.date : y), '9999').slice(0, 4);

  return (
    <div className={s.root}>
      <main className="mx-auto max-w-[1400px] px-[var(--pad)] pb-24 pt-[clamp(110px,14vw,170px)]">
        {/* ---------- header ---------- */}
        <Link href="/?mode=simple" className="font-mono text-[13px] uppercase tracking-[0.18em] text-[var(--mute)]">
          ← Home
        </Link>
        <h1 className={`${SERIF} mt-6 text-[clamp(72px,13vw,220px)] leading-[0.82] tracking-[-0.035em] text-[var(--ink)]`}>
          The <em style={tricolour}>archive.</em>
        </h1>
        <p className="mt-6 max-w-[56ch] text-xl leading-snug text-[var(--ink)] opacity-80 sm:text-2xl">
          Everything I’ve built, worked on, won and finished since {first}: {rows.length} things, newest first. Pick a type, filter by pillar or search; click any row to open it.
        </p>

        {/* ---------- the four big numbers are the type filters ---------- */}
        <div className="mt-14 grid grid-cols-2 gap-3 md:grid-cols-4">
          {KINDS.map((k) => {
            const on = kind === k.id;
            return (
              <button
                key={k.id}
                type="button"
                onClick={() => setKind(on ? 'all' : k.id)}
                aria-pressed={on}
                className="group flex flex-col justify-between rounded-[12px] p-5 text-left transition-[transform,box-shadow,background-color] duration-300 hover:-translate-y-1"
                style={{ background: on ? k.color : tint(k.color, 12), color: on ? k.fg : 'var(--ink)', boxShadow: on ? '0 18px 36px rgba(20,19,26,.18)' : 'none' }}
              >
                <span className={`${SERIF} text-[clamp(56px,6vw,96px)] leading-none`} style={{ color: on ? k.fg : k.color === '#e8b931' ? '#a07a10' : k.color }}>
                  {counts[k.id]}
                </span>
                <span className="mt-3 flex items-center justify-between gap-2 font-mono text-[12px] uppercase tracking-[0.16em]">
                  {k.label}
                  <span className="hidden opacity-70 xl:inline">{on ? '✓ showing' : 'show'}</span>
                  {on && <span className="xl:hidden">✓</span>}
                </span>
              </button>
            );
          })}
        </div>

        {/* ---------- pillar filter + search ---------- */}
        <div className="sticky top-[64px] z-20 -mx-[var(--pad)] mt-6 flex flex-wrap items-center gap-2 border-b border-[var(--line)] bg-[var(--paper)]/90 px-[var(--pad)] py-3 backdrop-blur">
          {[{ id: 'all' as Lens, label: 'All pillars', color: 'var(--ink)' }, ...PILLARS].map((p) => {
            const on = lens === p.id;
            return (
              <button key={p.id} type="button" onClick={() => setLens(p.id)} aria-pressed={on} className="rounded-full border px-4 py-2 text-[14px] font-medium transition-colors" style={{ borderColor: p.color, background: on ? p.color : 'transparent', color: on ? '#fbf8f1' : p.color }}>
                {p.label}
              </button>
            );
          })}
          <label className="ml-auto flex min-w-[220px] flex-1 items-center gap-2 rounded-full border border-[var(--line)] bg-[#fbf8f1] px-4 py-2 sm:flex-none">
            <span aria-hidden className="text-[var(--mute)]">⌕</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: Python, hackathon, Claude…" aria-label="Search the archive" className="w-full bg-transparent text-[15px] text-[var(--ink)] outline-none placeholder:text-[var(--mute)]" />
            {q && (
              <button type="button" onClick={() => setQ('')} aria-label="Clear search" className="text-[var(--mute)]">
                ✕
              </button>
            )}
          </label>
          <span className="w-full font-mono text-[12px] uppercase tracking-[0.16em] text-[var(--mute)] sm:w-auto">
            {shown.length} of {rows.length}
          </span>
        </div>

        {/* ---------- the list, by year ---------- */}
        {groups.length === 0 && (
          <div className="py-24 text-center">
            <p className={`${SERIF} text-[48px] text-[var(--ink)]`}>Nothing matches that.</p>
            <button
              type="button"
              onClick={() => {
                setKind('all');
                setLens('all');
                setQ('');
              }}
              className="mt-4 font-mono text-[13px] uppercase tracking-[0.18em] text-[var(--ink)] underline underline-offset-4"
            >
              Clear the filters
            </button>
          </div>
        )}
        {groups.map(([year, list]) => (
          <section key={year} className="mt-14">
            <div className="flex items-baseline justify-between border-b-2 border-[var(--ink)] pb-2">
              <h2 className={`${SERIF} text-[clamp(56px,7vw,112px)] leading-none tracking-[-0.03em] text-[var(--ink)]`}>{year}</h2>
              <span className="font-mono text-[12px] uppercase tracking-[0.16em] text-[var(--mute)]">
                {list.length} {list.length === 1 ? 'thing' : 'things'}
              </span>
            </div>
            <ul>
              {list.map((r) => {
                const k = KIND[r.kind];
                const is = open === r.id;
                const detail = !!(r.summary || r.bullets?.length || r.tags.length || r.links.length);
                return (
                  <li key={r.id} className="border-b border-[var(--line)]">
                    <button type="button" onClick={() => detail && setOpen(is ? null : r.id)} aria-expanded={detail ? is : undefined} className="group grid w-full grid-cols-12 items-baseline gap-x-4 gap-y-1 py-4 text-left">
                      <span className="col-span-12 font-mono text-[12px] uppercase tracking-[0.12em] text-[var(--mute)] md:col-span-2">{r.dateLabel}</span>
                      <span className="col-span-12 flex items-baseline gap-3 md:col-span-6">
                        <span className="shrink-0 translate-y-[-3px] rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em]" style={{ background: k.color, color: k.fg }}>
                          {k.one}
                        </span>
                        <span className={`${SERIF} text-[clamp(24px,2.4vw,36px)] leading-[1.05] text-[var(--ink)] transition-transform duration-300 group-hover:translate-x-1.5`}>{r.title}</span>
                        {r.live && (
                          <span className="shrink-0 translate-y-[-4px]">
                            <Dot c={INK.product} live />
                          </span>
                        )}
                      </span>
                      <span className="col-span-10 text-[15px] text-[var(--ink)] opacity-75 md:col-span-3">
                        {r.sub}
                        {r.badge && <span className="ml-2 rounded-full px-2 py-0.5 text-[12px] font-medium text-[#14131a]" style={{ background: '#e8b931' }}>★ {r.badge.split(' · ')[0]}</span>}
                      </span>
                      <span className="col-span-2 text-right text-xl text-[var(--ink)] md:col-span-1">{detail ? <span className={`inline-block transition-transform duration-300 ${is ? 'rotate-45' : ''}`}>+</span> : null}</span>
                    </button>
                    {detail && (
                      <div className="grid transition-[grid-template-rows] duration-400 ease-out" style={{ gridTemplateRows: is ? '1fr' : '0fr' }}>
                        <div className="overflow-hidden">
                          <div className="mb-5 grid gap-6 rounded-[12px] p-6 md:grid-cols-12" style={{ background: tint(k.color, 9) }}>
                            <div className="md:col-span-5">
                              {r.summary && <p className="text-[18px] leading-snug text-[var(--ink)]">{r.summary}</p>}
                              {r.badge && <p className="mt-3 text-[15px] font-medium text-[var(--ink)]">★ {r.badge}</p>}
                              {r.links.length > 0 && (
                                <div className="mt-5 flex flex-wrap gap-2">
                                  {r.links.map((l) =>
                                    l.internal ? (
                                      <Link key={l.href} href={l.href} className="rounded-full px-4 py-2 font-mono text-[12px] uppercase tracking-[0.14em]" style={{ background: k.color, color: k.fg }}>
                                        {l.label} →
                                      </Link>
                                    ) : (
                                      <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="rounded-full px-4 py-2 font-mono text-[12px] uppercase tracking-[0.14em]" style={{ background: k.color, color: k.fg }}>
                                        {l.label} ↗
                                      </a>
                                    ),
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="md:col-span-7">
                              {r.bullets && r.bullets.length > 0 && (
                                <ul className="grid gap-2.5">
                                  {r.bullets.map((b) => (
                                    <li key={b.label} className="flex gap-3 text-[15px] leading-snug text-[var(--ink)] opacity-90">
                                      <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: k.color }} />
                                      {b.text}
                                    </li>
                                  ))}
                                </ul>
                              )}
                              {r.tags.length > 0 && (
                                <div className="mt-4 flex flex-wrap gap-1.5">
                                  {r.tags.map((t) => (
                                    <button key={t} type="button" onClick={() => setQ(t)} title={`Search for ${t}`} className="rounded-full bg-[#fbf8f1] px-3 py-1 text-[13px] text-[var(--ink)] transition-colors hover:bg-[var(--ink)] hover:text-[var(--paper)]">
                                      {t}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        {/* ---------- school, at the very start of it all ---------- */}
        <section className="mt-24 grid gap-6 rounded-[14px] p-[clamp(22px,3.4vw,48px)] text-[#fbf8f1] md:grid-cols-12" style={{ background: '#14131a' }}>
          <div className="md:col-span-7">
            <p className="font-mono text-[12px] uppercase tracking-[0.18em] opacity-60">Education · class of {education.graduation.slice(0, 4)}</p>
            <p className={`${SERIF} mt-4 text-[clamp(40px,4.6vw,72px)] leading-[0.92]`}>{education.school}</p>
            <p className="mt-3 text-xl opacity-85">
              {education.degree}
              {education.minor ? `, minor in ${education.minor}` : ''}
            </p>
            <p className="mt-1 text-[16px] opacity-70">{education.concentrations?.length ? `Threads: ${education.concentrations.join(' & ')} · ` : ''}{education.location}</p>
          </div>
          <div className="md:col-span-5">
            <p className="font-mono text-[12px] uppercase tracking-[0.18em] opacity-60">Coursework</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {education.coursework.map((c) => (
                <span key={c} className="rounded-full bg-white/10 px-3 py-1 text-[13px]">
                  {c}
                </span>
              ))}
            </div>
          </div>
          <div className="border-t border-white/15 pt-6 md:col-span-12">
            <p className="font-mono text-[12px] uppercase tracking-[0.18em] opacity-60">Before that · class of {highSchool.graduation}</p>
            <p className={`${SERIF} mt-3 text-[clamp(26px,2.6vw,38px)] leading-none`}>{highSchool.school}</p>
            <p className="mt-1 text-[15px] opacity-70">
              {highSchool.track} track · {highSchool.years} · {highSchool.location}
            </p>
            <p className="mt-1 text-[14px] opacity-55">{highSchool.before}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {highSchool.coursework.map((c) => (
                <span key={c} className="rounded-full bg-white/10 px-3 py-1 text-[13px]">
                  {c}
                </span>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
