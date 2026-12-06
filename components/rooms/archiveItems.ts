/* Everything in data/profile.ts flattened into one list for the archive layouts: roles, projects,
   awards and certificates, each with a start and (for roles and long projects) an end. */

import { awards, certifications, experience, projects } from '@/data/profile';
import type { Lens, YearMonth } from '@/data/types';
import { formatMonth } from '@/lib/content';
import { issued } from '@/data/work';

export type Kind = 'role' | 'project' | 'award' | 'cert';
export type Item = {
  id: string;
  kind: Kind;
  title: string;
  sub: string;
  start: YearMonth;
  end?: YearMonth | 'present';
  summary?: string;
  bullets: { label: string; text: string }[];
  tags: string[];
  lenses: Lens[];
  /** 1 = headline, 3 = footnote */
  tier: 1 | 2 | 3;
  links: { label: string; href: string }[];
};

export const NOW: YearMonth = '2026-12';
export const KIND_LABEL: Record<Kind, string> = { role: 'Role', project: 'Project', award: 'Award', cert: 'Certificate' };

const LINK_LABEL: Record<string, string> = { repo: 'Code', demo: 'Demo', store: 'Store', devpost: 'Devpost', site: 'Site', press: 'Press' };
const links = (l?: object) =>
  Object.entries(l ?? {})
    .filter(([, v]) => typeof v === 'string' && v)
    .map(([k, v]) => ({ label: LINK_LABEL[k] ?? k, href: v as string }));

/** months since year 0, for maths on dates */
export const mi = (m: YearMonth | 'present') => {
  const [y, mo] = (m === 'present' ? NOW : m).split('-').map(Number);
  return y * 12 + mo - 1;
};
export const year = (m: YearMonth) => Number(m.slice(0, 4));

export function dateLabel(it: Item) {
  if (!it.end || it.end === it.start) return formatMonth(it.start);
  return `${formatMonth(it.start)} – ${formatMonth(it.end)}`;
}

// projects with an issued drawing set in the Work room link to their case study
const CASE_STUDY = new Map(issued.filter((d) => d.projectId).map((d) => [d.projectId!, `/work/${d.slug}`]));

function build(): Item[] {
  const out: Item[] = [];
  experience.forEach((e) =>
    out.push({
      id: `r-${e.id}`,
      kind: 'role',
      title: e.org,
      sub: e.role,
      start: e.start,
      end: e.end,
      summary: e.summary,
      bullets: e.bullets,
      tags: e.skills.slice(0, 5),
      lenses: e.lenses,
      tier: e.tier,
      links: links(e.links),
    }),
  );
  projects.forEach((p) => {
    if (!p.date) return;
    out.push({
      id: `p-${p.id}`,
      kind: 'project',
      title: p.title,
      sub: p.kind,
      start: p.date,
      end: p.end,
      summary: p.summary,
      bullets: p.bullets,
      tags: p.stack.slice(0, 5),
      lenses: p.lenses,
      tier: p.tier,
      links: [...(CASE_STUDY.has(p.id) ? [{ label: 'Case study', href: CASE_STUDY.get(p.id)! }] : []), ...links(p.links)],
    });
  });
  awards.forEach((a) => {
    // a hackathon win borrows its project's summary and links
    const p = projects.find((x) => x.id === a.project);
    out.push({
      id: `a-${a.id}`,
      kind: 'award',
      title: a.title,
      sub: a.event,
      start: a.date,
      summary: p ? `For ${p.title}: ${p.summary}` : undefined,
      bullets: [],
      tags: p?.stack.slice(0, 4) ?? [],
      lenses: p?.lenses ?? [],
      tier: 2,
      links: p ? links(p.links) : [],
    });
  });
  certifications.forEach((c) =>
    out.push({ id: `c-${c.id}`, kind: 'cert', title: c.title, sub: c.issuer, start: c.date, bullets: [], tags: [], lenses: [], tier: 3, links: [{ label: 'Certificate', href: c.url }] }),
  );
  return out.sort((a, b) => mi(b.start) - mi(a.start) || a.title.localeCompare(b.title));
}

export const ITEMS = build();

export function matches(it: Item, q: string) {
  if (!q) return true;
  const hay = [it.title, it.sub, it.summary, ...it.tags].join(' ').toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((w) => hay.includes(w));
}
