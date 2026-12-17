'use client';

/* The resume, tailored live. One master list of everything (data/profile.ts); each track keeps
   the entries and bullets tagged for it, the way Adarsh tailors his master resume for a role.
   Switching tracks animates the cut: lines that stay slide into place, lines that go fade out,
   lines that come in are marked. Every track has its own PDF in public/resume/.
   Read it like a PDF you can touch: click any entry and the camera zooms onto it; scroll or the
   arrow keys move through the entries, Esc steps back out. */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { education, experience, profile, projects, skills } from '@/data/profile';
import { issued } from '@/data/work';
import type { Bullet, Lens, Links, Skill } from '@/data/types';
import { byRecency, byTier, formatMonth } from '@/lib/content';
import { cmu } from '@/app/fonts';
import s from './Resume.module.css';

gsap.registerPlugin(Flip);

type Track = 'swe' | 'safety' | 'product' | 'all';
const TRACKS: { id: Track; name: string; short: string; pdf?: string; about: string }[] = [
  { id: 'swe', name: 'Engineering', short: 'Engineering', pdf: '/resume/swe.pdf', about: 'Full-stack products, systems and applied ML.' },
  { id: 'safety', name: 'AI Safety', short: 'AI Safety', pdf: '/resume/safety.pdf', about: 'Red-teaming, evals, oversight and policy.' },
  { id: 'product', name: 'Product', short: 'Product', pdf: '/resume/pm.pdf', about: 'Founding, research and shipping to users.' },
  { id: 'all', name: 'Master', short: 'Master', about: 'Everything, before any cutting. Too long to send, which is why it gets tailored.' },
];

const MAX_ROLES = 4;
const MAX_PROJECTS = 3;
const MAX_BULLETS = 3;
const MAX_PROJECT_BULLETS = 2;

/* ---------- the master: everything that can ever appear ---------- */

const ROLES = byRecency(experience.filter((e) => e.tier <= 2));
const PROJECTS = byTier(projects.filter((p) => p.tier <= 2));
// the printed resume's skill lines
const SKILL_GROUPS: { id: Skill['group'][]; name: string }[] = [
  { id: ['language'], name: 'Languages' },
  { id: ['frontend'], name: 'Frontend & Mobile' },
  { id: ['backend', 'data'], name: 'Backend & Databases' },
  { id: ['ai'], name: 'AI & ML' },
  { id: ['devops'], name: 'DevOps & Systems' },
  { id: ['product', 'design'], name: 'Product & Design' },
];
// the header line, as printed
const EMAIL = 'adarsh@gatech.edu';
const PAGE_W = 816; // US Letter at 96 px per inch
const PHONE = 700; // below this, a zoomed entry opens in the reader sheet

const tagged = (b: Bullet, t: Track) => t === 'all' || !b.lenses || b.lenses.includes(t as Lens);
/** the bullets a track keeps: tagged ones first, capped; never empty */
function keepBullets(bullets: Bullet[], t: Track, max: number): Set<Bullet> {
  if (t === 'all') return new Set(bullets);
  const picked = bullets.filter((b) => tagged(b, t));
  return new Set((picked.length ? picked : bullets).slice(0, max));
}

/** what a track keeps, as sets of ids */
function cut(t: Track) {
  const roles = t === 'all' ? ROLES : [...ROLES].filter((e) => e.lenses.includes(t)).sort((a, b) => a.tier - b.tier).slice(0, MAX_ROLES);
  const projs = t === 'all' ? PROJECTS : PROJECTS.filter((p) => p.lenses.includes(t)).slice(0, MAX_PROJECTS);
  const bullets = new Set<Bullet>();
  for (const e of roles) keepBullets(e.bullets, t, MAX_BULLETS).forEach((b) => bullets.add(b));
  for (const p of projs) keepBullets(p.bullets, t, MAX_PROJECT_BULLETS).forEach((b) => bullets.add(b));
  const skillSet = new Set(skills.filter((k) => t === 'all' || (k.lenses.includes(t) && k.level !== 'working')).map((k) => k.name));
  return { roles: new Set(roles.map((e) => e.id)), projects: new Set(projs.map((p) => p.id)), bullets, skills: skillSet };
}

const CUTS = Object.fromEntries(TRACKS.map((t) => [t.id, cut(t.id)])) as Record<Track, ReturnType<typeof cut>>;
const TOTAL = CUTS.all.bullets.size;

const span = (a: string, b: string) => (a === b ? a : `${a} – ${b}`);
const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const GITHUB = profile.socials.find((x) => x.label === 'GitHub')!.url;
const LINKEDIN = profile.socials.find((x) => x.label === 'LinkedIn')!.url;
const DEGREE = `${education.degree.replace(/^B\.S\. /, 'Bachelor of Science in ')}${education.minor ? `; Minor in ${education.minor}` : ''}${
  education.concentrations?.length ? ` | ${education.concentrations.map((c) => c.replace('Artificial Intelligence', 'AI')).join(' & ')}` : ''
}${education.gpa ? ` (GPA: ${education.gpa}/4.0)` : ''}`;

/** the tracks that keep a line (or an entry) */
const keptBy = (has: (t: Track) => boolean) => TRACKS.filter((t) => t.id !== 'all' && has(t.id));
const tracksAttr = (has: (t: Track) => boolean) => ['all', ...keptBy(has).map((t) => t.id)].join(' ');

/** the case study for an entry, if there is one */
const caseFor = (id: string) => issued.find((d) => d.slug === id || d.slug.startsWith(`${id}-`))?.slug;
const LINK_NAMES: [keyof Links, string][] = [
  ['site', 'Site'],
  ['store', 'Store page'],
  ['demo', 'Demo'],
  ['repo', 'Code'],
  ['devpost', 'Devpost'],
  ['press', 'In the news'],
];

type SectionId = 'education' | 'experience' | 'projects' | 'skills';
const SECTIONS: { id: SectionId; name: string }[] = [
  { id: 'education', name: 'Education' },
  { id: 'experience', name: 'Experience' },
  { id: 'projects', name: 'Projects' },
  { id: 'skills', name: 'Skills' },
];

/** everything on the page you can zoom into, by its data-zoom id */
const ENTRIES: Record<string, { name: string; kind: string; links?: Links; study?: string }> = {
  edu: { name: education.school, kind: 'Education' },
  ...Object.fromEntries(ROLES.map((e) => [`role-${e.id}`, { name: e.org, kind: 'Experience', links: e.links, study: caseFor(e.id) }])),
  ...Object.fromEntries(PROJECTS.map((p) => [`proj-${p.id}`, { name: p.title, kind: 'Projects', links: p.links, study: caseFor(p.id) }])),
  skills: { name: 'Skills', kind: 'Skills' },
};

function readTrack(): Track {
  const q = new URLSearchParams(window.location.search);
  const v = q.get('track') ?? q.get('lens');
  return v === 'swe' || v === 'safety' || v === 'product' || v === 'all' ? v : 'swe';
}

export function Resume() {
  // the track shown, and the one before it (to mark what came in)
  const [{ track, from }, setView] = useState<{ track: Track; from: Track }>({ track: 'swe', from: 'swe' });
  const [k, setK] = useState(1);
  // the entry the camera is on; `lifted` stays true until the zoom out has finished
  const [focus, setFocus] = useState<string | null>(null);
  const [lifted, setLifted] = useState(false);
  const sheet = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const desk = useRef<HTMLElement>(null);
  const flip = useRef<Flip.FlipState | null>(null);
  const busy = useRef(false);
  const wasZoomed = useRef(false);
  const wheelAt = useRef(0);
  const reader = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setView({ track: readTrack(), from: readTrack() });
  }, []);

  // the page is a real 8.5in sheet, scaled to fit the desk
  useEffect(() => {
    const el = desk.current;
    if (!el) return;
    const fit = () => setK(Math.min(1.35, el.clientWidth / PAGE_W));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // the frame holds the scaled page's room in the layout; written straight to the DOM, no re-render
  useEffect(() => {
    const page = sheet.current;
    const box = frame.current;
    if (!page || !box) return;
    const size = () => (box.style.height = `${page.offsetHeight * k}px`);
    size();
    const ro = new ResizeObserver(size);
    ro.observe(page);
    return () => ro.disconnect();
  }, [k]);

  const zoomTo = (id: string | null) => {
    if (id) setLifted(true);
    setFocus(id);
  };

  const pick = (t: Track) => {
    if (t === track || busy.current) return;
    zoomTo(null);
    const go = () => {
      setView({ track: t, from: track });
      const url = new URL(window.location.href);
      url.searchParams.delete('lens');
      url.searchParams.set('track', t);
      window.history.replaceState(null, '', url);
    };
    const page = sheet.current;
    if (!page || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return go();
    // 1. what's leaving fades out where it stands
    const shown = [...page.querySelectorAll<HTMLElement>('[data-flip]')].filter((el) => el.offsetParent);
    const leaving = shown.filter((el) => !(el.dataset.tracks ?? '').split(' ').includes(t) && t !== 'all');
    busy.current = true;
    gsap.to(leaving, {
      opacity: 0,
      duration: leaving.length ? 0.16 : 0,
      ease: 'power1.in',
      onComplete: () => {
        // 2. the rest remember where they are, then the cut renders and they glide to their new places
        flip.current = Flip.getState(shown.filter((el) => !leaving.includes(el)));
        gsap.set(leaving, { clearProps: 'opacity' });
        go();
      },
    });
  };

  useLayoutEffect(() => {
    const state = flip.current;
    const page = sheet.current;
    if (!state || !page) return;
    flip.current = null;
    const targets = [...page.querySelectorAll<HTMLElement>('[data-flip]')].filter((el) => el.offsetParent);
    Flip.from(state, {
      targets,
      duration: 0.45,
      ease: 'power2.inOut',
      onEnter: (els) => gsap.fromTo(els, { opacity: 0 }, { opacity: 1, duration: 0.3, delay: 0.2, ease: 'power1.out' }),
      onComplete: () => {
        busy.current = false;
      },
    });
    page.querySelectorAll('[data-new]').forEach((el) => {
      el.classList.remove(s.fresh);
      void (el as HTMLElement).offsetWidth;
      el.classList.add(s.fresh);
    });
  }, [track]);

  // the camera: scale the sheet and move it so the entry sits in the middle of the screen
  useEffect(() => {
    const page = sheet.current;
    const box = frame.current;
    if (!page || !box) return;
    const dur = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.6;
    const el = focus ? page.querySelector<HTMLElement>(`[data-zoom="${focus}"]`) : null;
    if (!el) {
      if (!wasZoomed.current) return;
      wasZoomed.current = false;
      gsap.to(page, {
        x: 0,
        y: 0,
        scale: k,
        duration: dur,
        ease: 'power3.inOut',
        overwrite: true,
        onComplete: () => {
          gsap.set(page, { clearProps: 'transform' });
          setLifted(false);
        },
      });
      return;
    }
    wasZoomed.current = true;
    // phones: the page is already as wide as the screen, so the entry opens in a sheet at reading size
    const copy = el.cloneNode(true) as HTMLElement;
    copy.removeAttribute('data-focus');
    copy.removeAttribute('tabindex');
    reader.current?.replaceChildren(copy);
    reader.current?.scrollTo(0, 0);
    const place = () => {
      const vw = window.innerWidth;
      if (vw < PHONE) return { x: 0, y: 0, scale: k };
      const vh = window.innerHeight;
      const bar = 96; // the bar along the bottom
      // a margin of paper round the entry, more on the left for its hanging bullet
      const left = el.offsetLeft - 30;
      const top = el.offsetTop - 14;
      const w = el.offsetWidth + 44;
      const h = el.offsetHeight + 28;
      const z = Math.max(k, Math.min(2.4, (vw * 0.94) / w, (vh - bar - 40) / h));
      const f = box.getBoundingClientRect();
      return { x: vw / 2 - f.left - z * (left + w / 2), y: (vh - bar) / 2 - f.top - z * (top + h / 2), scale: z };
    };
    gsap.to(page, { ...place(), transformOrigin: '0 0', duration: dur, ease: 'power3.inOut', overwrite: true });
    const resize = () => gsap.set(page, place());
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [focus, k]);

  // while zoomed: scroll or the arrow keys step through the entries, Esc steps back out
  useEffect(() => {
    if (!focus) return;
    const page = sheet.current!;
    const step = (d: number) => {
      const order = [...page.querySelectorAll<HTMLElement>('[data-zoom]')].filter((el) => el.offsetParent).map((el) => el.dataset.zoom!);
      const next = order[order.indexOf(focus) + d];
      zoomTo(next ?? null);
    };
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') zoomTo(null);
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') step(1);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') step(-1);
      else return;
      e.preventDefault();
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = performance.now();
      if (Math.abs(e.deltaY) < 6 || now - wheelAt.current < 650) {
        if (Math.abs(e.deltaY) >= 6) wheelAt.current = now; // one step per flick, not per wheel tick
        return;
      }
      wheelAt.current = now;
      step(e.deltaY > 0 ? 1 : -1);
    };
    // the sheet scrolls; elsewhere a sideways swipe steps through the entries
    let sx = 0;
    let sy = 0;
    const touch = (e: TouchEvent) => {
      if (!reader.current?.contains(e.target as Node)) e.preventDefault();
    };
    const start = (e: TouchEvent) => {
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    };
    const end = (e: TouchEvent) => {
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - sy)) step(dx < 0 ? 1 : -1);
    };
    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchend', end);
    window.addEventListener('keydown', key);
    window.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('touchmove', touch, { passive: false });
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('touchmove', touch);
      window.removeEventListener('touchstart', start);
      window.removeEventListener('touchend', end);
    };
  }, [focus]);

  const onPage = (e: MouseEvent<HTMLElement>) => {
    const t = e.target as HTMLElement;
    if (t.closest('a')) return;
    const id = t.closest<HTMLElement>('[data-zoom]')?.dataset.zoom ?? null;
    zoomTo(focus && id === focus ? null : id);
  };
  const onPageKey = (e: KeyboardEvent<HTMLElement>) => {
    const id = (e.target as HTMLElement).dataset.zoom;
    if (id && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      zoomTo(id === focus ? null : id);
    }
  };

  const now = CUTS[track];
  const was = CUTS[from];
  const info = TRACKS.find((t) => t.id === track)!;
  const kept = now.bullets.size;
  const isNew = (has: boolean, had: boolean) => (has && !had && from !== track ? '' : undefined);
  const zoomable = (id: string) => ({
    'data-zoom': id,
    'data-focus': focus === id ? '' : undefined,
    tabIndex: 0,
    'aria-label': `Zoom into ${ENTRIES[id].name}`,
  });

  const line = (b: Bullet, owner: string, ownerKeeps: (t: Track) => boolean, on: boolean) => {
    const has = now.bullets.has(b);
    return (
      <li key={b.label} data-flip={`b-${owner}-${b.label}`} data-tracks={tracksAttr((t) => ownerKeeps(t) && CUTS[t].bullets.has(b))} hidden={!has} data-new={on ? isNew(has, was.bullets.has(b)) : undefined}>
        <b>{b.label}</b>: {b.text}
      </li>
    );
  };

  const heading = (id: SectionId, name: string) => (
    <h3 className={s.section} data-flip={`h-${id}`} data-tracks="all swe safety product">
      {name}
    </h3>
  );

  const body: Record<SectionId, ReactNode> = {
    education: (
      <>
        {heading('education', 'Education')}
        <ul className={s.entries}>
          <li className={s.entry} {...zoomable('edu')}>
            <div className={s.head2} data-flip="edu" data-tracks="all swe safety product">
              <div className={s.row}>
                <b>{education.school}</b>
                <span>{education.location}</span>
              </div>
              <div className={`${s.row} ${s.sub}`}>
                <i>{DEGREE}</i>
                <i>{formatMonth(education.graduation)}</i>
              </div>
            </div>
            <ul className={s.items}>
              <li data-flip="edu-course" data-tracks="all swe safety product">
                <b>Relevant Coursework</b>: {education.coursework.join(', ')}
              </li>
            </ul>
          </li>
        </ul>
      </>
    ),
    experience: (
      <>
        {heading('experience', 'Experience')}
        <ul className={s.entries}>
          {ROLES.map((e) => {
            const on = now.roles.has(e.id);
            const keeps = (t: Track) => CUTS[t].roles.has(e.id);
            return (
              <li key={e.id} className={s.entry} hidden={!on} {...zoomable(`role-${e.id}`)}>
                <div className={s.head2} data-flip={`role-${e.id}`} data-tracks={tracksAttr(keeps)} data-new={isNew(on, was.roles.has(e.id))}>
                  <div className={s.row}>
                    <b>{e.org}</b>
                    <span>{e.location}</span>
                  </div>
                  <div className={`${s.row} ${s.sub}`}>
                    <i>{e.role}</i>
                    <i>{span(formatMonth(e.start), formatMonth(e.end))}</i>
                  </div>
                </div>
                <ul className={s.items}>{e.bullets.map((b) => line(b, e.id, keeps, on))}</ul>
              </li>
            );
          })}
        </ul>
      </>
    ),
    projects: (
      <>
        {heading('projects', 'Projects')}
        <ul className={s.entries}>
          {PROJECTS.map((p) => {
            const on = now.projects.has(p.id);
            const keeps = (t: Track) => CUTS[t].projects.has(p.id);
            return (
              <li key={p.id} className={`${s.entry} ${s.project}`} hidden={!on} {...zoomable(`proj-${p.id}`)}>
                <div className={s.head2} data-flip={`proj-${p.id}`} data-tracks={tracksAttr(keeps)} data-new={isNew(on, was.projects.has(p.id))}>
                  <div className={s.row}>
                    <span>
                      <b>{p.title}</b> | <i className={s.small}>{p.stack.join(', ')}</i>
                    </span>
                    <span>{p.date ? formatMonth(p.date) : ''}</span>
                  </div>
                </div>
                <ul className={s.items}>
                  {p.bullets.length ? (
                    p.bullets.map((b) => line(b, p.id, keeps, on))
                  ) : (
                    <li data-flip={`sum-${p.id}`} data-tracks={tracksAttr(keeps)}>
                      {p.summary}
                    </li>
                  )}
                </ul>
              </li>
            );
          })}
        </ul>
      </>
    ),
    skills: (
      <>
        {heading('skills', 'Skills')}
        <div className={s.skills} {...zoomable('skills')}>
          {SKILL_GROUPS.map((g) => {
            const list = skills.filter((x) => g.id.includes(x.group) && now.skills.has(x.name)).map((x) => x.name);
            const has = (t: Track) => skills.some((x) => g.id.includes(x.group) && CUTS[t].skills.has(x.name));
            return (
              <p key={g.name} data-flip={`sg-${g.name}`} data-tracks={tracksAttr(has)} hidden={!list.length}>
                <b>{g.name}</b>: {list.join(', ')}
              </p>
            );
          })}
        </div>
      </>
    ),
  };

  // the bar under a zoomed entry: where you are, its links, and the way on
  const visible = (id: string) => (id.startsWith('role-') ? now.roles.has(id.slice(5)) : id.startsWith('proj-') ? now.projects.has(id.slice(5)) : true);
  const order = Object.keys(ENTRIES).filter(visible);
  const fi = focus ? order.indexOf(focus) : -1;
  const entry = focus ? ENTRIES[focus] : null;

  return (
    <div className={`${s.room} ${cmu.variable}`} data-track={track}>
      <aside className={s.rail}>
        <p className={s.kicker}>Resume</p>
        <h1 className={s.title}>Tailored live.</h1>
        <p className={s.lede}>One master list of everything I’ve done. Pick a track and watch it get cut down to one page, the way I tailor it for a role.</p>

        <div className={s.tracks} role="radiogroup" aria-label="Track">
          {TRACKS.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={t.id === track} className={s.track} data-id={t.id} onClick={() => pick(t.id)}>
              <span className={s.dot} aria-hidden />
              <span className={s.trackName}>{t.name}</span>
              <span className={s.trackCount}>{CUTS[t.id].bullets.size}</span>
            </button>
          ))}
        </div>

        <div className={s.meter} aria-live="polite">
          <div className={s.meterBar}>
            <span style={{ width: `${(kept / TOTAL) * 100}%` }} />
          </div>
          <p>
            {track === 'all' ? (
              <>All {TOTAL} lines, nothing cut.</>
            ) : (
              <>
                Kept <b>{kept}</b> of {TOTAL} lines for {info.name}.
              </>
            )}
          </p>
          <p className={s.about}>{info.about}</p>
        </div>

        {info.pdf ? (
          <a className={s.download} href={info.pdf} download={`Adarsh_Setty_Resume_${info.short.replace(/\s/g, '_')}.pdf`}>
            Download the {info.name} PDF <span aria-hidden>↓</span>
          </a>
        ) : (
          <p className={s.noPdf}>The master isn’t sent anywhere, so it has no PDF. Pick a track to download one.</p>
        )}
        <Link href="/#contact" className={s.ask}>
          Want one for a specific role? Send a note <span aria-hidden>→</span>
        </Link>
        <p className={s.hint}>
          <span aria-hidden>⌕</span> Click anything on the page to zoom in.
        </p>
      </aside>

      <main ref={desk} className={s.desk}>
        <div ref={frame} className={s.frame}>
          <article
            ref={sheet}
            className={s.page}
            style={{ width: PAGE_W, '--k': k } as CSSProperties}
            aria-label={`${info.name} resume`}
            data-zoomed={focus ? '' : undefined}
            data-lifted={lifted ? '' : undefined}
            onClick={onPage}
            onKeyDown={onPageKey}
          >
            <header className={s.head}>
              <div className={s.row}>
                <a href={profile.site} className={s.name}>
                  {profile.name}
                </a>
                <span>
                  Email: <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
                </span>
              </div>
              <div className={s.row}>
                <span>
                  <a href={profile.site}>{bare(profile.site)}</a> | <a href={GITHUB}>{bare(GITHUB)}</a>
                </span>
                <a href={LINKEDIN}>{bare(LINKEDIN)}</a>
              </div>
            </header>
            {SECTIONS.map((x) => (
              <section key={x.id}>{body[x.id]}</section>
            ))}
          </article>
        </div>
      </main>

      {lifted && <div className={s.backdrop} data-out={focus ? undefined : ''} onClick={() => zoomTo(null)} aria-hidden />}

      {entry && <div ref={reader} className={s.reader} />}

      {entry && (
        <div className={s.bar} role="toolbar" aria-label={`${entry.name}, zoomed in`}>
          <button type="button" onClick={() => zoomTo(order[fi - 1] ?? null)} disabled={fi <= 0} aria-label="Previous">
            ←
          </button>
          <div className={s.barWhere}>
            <small>
              {entry.kind} · {fi + 1} of {order.length}
            </small>
            <b>{entry.name}</b>
          </div>
          {(entry.study || entry.links) && (
            <div className={s.barLinks}>
              {entry.study && <Link href={`/work/${entry.study}`}>Case study →</Link>}
              {entry.links &&
                LINK_NAMES.filter(([key]) => entry.links![key]).map(([key, name]) => (
                  <a key={key} href={entry.links![key]} target="_blank" rel="noreferrer">
                    {name} ↗
                  </a>
                ))}
            </div>
          )}
          <button type="button" onClick={() => zoomTo(order[fi + 1] ?? null)} disabled={fi >= order.length - 1} aria-label="Next">
            →
          </button>
          <button type="button" className={s.barClose} onClick={() => zoomTo(null)}>
            Zoom out <kbd>Esc</kbd>
          </button>
        </div>
      )}
    </div>
  );
}
