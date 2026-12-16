'use client';

/* The resume, tailored live. One master list of everything (data/profile.ts); each track keeps
   the entries and bullets tagged for it, the way Adarsh tailors his master resume for a role.
   Switching tracks animates the cut: lines that stay slide into place, lines that go fade out,
   lines that come in are marked. Every track has its own PDF in public/resume/.
   Three ways to read closer, each switchable while we pick: zoom into a section, open an entry
   to see what the track cut, and hover a line for a note on where it's used. */

import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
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

type Opt = 'zoom' | 'expand' | 'notes';
const OPTIONS: { id: Opt; name: string; how: string }[] = [
  { id: 'zoom', name: 'Zoom into a section', how: 'Click a section title.' },
  { id: 'expand', name: 'Open an entry', how: 'Click an entry to see the lines this track cut.' },
  { id: 'notes', name: 'Line notes', how: 'Hover a line to see which tracks keep it.' },
];

type Note = { b: Bullet; id: string; links?: Links; x: number; y: number; side: 'right' | 'above' };

function readTrack(): Track {
  const q = new URLSearchParams(window.location.search);
  const v = q.get('track') ?? q.get('lens');
  return v === 'swe' || v === 'safety' || v === 'product' || v === 'all' ? v : 'swe';
}

export function Resume() {
  // the track shown, and the one before it (to mark what came in)
  const [{ track, from }, setView] = useState<{ track: Track; from: Track }>({ track: 'swe', from: 'swe' });
  const [opts, setOpts] = useState<Record<Opt, boolean>>({ zoom: true, expand: true, notes: true });
  const [open, setOpen] = useState<string[]>([]);
  const [zoomed, setZoomed] = useState<SectionId | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [k, setK] = useState(1);
  const sheet = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const desk = useRef<HTMLElement>(null);
  const flip = useRef<Flip.FlipState | null>(null);
  const busy = useRef(false);
  const hideNote = useRef(0);
  const panel = useRef<HTMLDivElement>(null);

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

  const pick = (t: Track) => {
    if (t === track || busy.current) return;
    setNote(null);
    const go = () => {
      setOpen([]);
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

  // zoom: Esc closes, arrows step through the sections
  useEffect(() => {
    if (!zoomed) return;
    const i = SECTIONS.findIndex((x) => x.id === zoomed);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomed(null);
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') setZoomed(SECTIONS[(i + 1) % SECTIONS.length].id);
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') setZoomed(SECTIONS[(i + SECTIONS.length - 1) % SECTIONS.length].id);
    };
    window.addEventListener('keydown', key);
    if (panel.current) gsap.fromTo(panel.current, { opacity: 0, scale: 0.94, y: 12 }, { opacity: 1, scale: 1, y: 0, duration: 0.35, ease: 'power3.out' });
    return () => window.removeEventListener('keydown', key);
  }, [zoomed]);

  const now = CUTS[track];
  const was = CUTS[from];
  const info = TRACKS.find((t) => t.id === track)!;
  const kept = now.bullets.size;
  const isNew = (has: boolean, had: boolean) => (has && !had && from !== track ? '' : undefined);

  const showNote = (e: MouseEvent<HTMLElement>, b: Bullet, id: string, links?: Links) => {
    window.clearTimeout(hideNote.current);
    const r = e.currentTarget.getBoundingClientRect();
    const page = sheet.current!.getBoundingClientRect();
    const room = window.innerWidth - page.right;
    setNote(room > 250 ? { b, id, links, x: page.right + 16, y: r.top, side: 'right' } : { b, id, links, x: Math.max(12, Math.min(r.left, window.innerWidth - 292)), y: r.top - 8, side: 'above' });
  };
  const leaveNote = () => {
    window.clearTimeout(hideNote.current);
    hideNote.current = window.setTimeout(() => setNote(null), 220);
  };
  useEffect(() => {
    if (!note) return;
    const off = () => setNote(null);
    window.addEventListener('scroll', off, { passive: true });
    return () => window.removeEventListener('scroll', off);
  }, [note]);

  const toggle = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));

  /* ---------- the page's parts; `live` is the page itself, not the zoomed copy ---------- */

  const line = (b: Bullet, owner: string, on: boolean, ownerKeeps: (t: Track) => boolean, live: boolean, links?: Links) => {
    const has = now.bullets.has(b);
    const ghost = !has && on && opts.expand && open.includes(owner);
    return (
      <li
        key={b.label}
        data-flip={live ? `b-${owner}-${b.label}` : undefined}
        data-tracks={tracksAttr((t) => ownerKeeps(t) && CUTS[t].bullets.has(b))}
        hidden={!has && !ghost}
        data-ghost={ghost ? '' : undefined}
        data-new={live && on ? isNew(has, was.bullets.has(b)) : undefined}
        data-noted={note?.b === b ? '' : undefined}
        onMouseEnter={live && opts.notes ? (e) => showNote(e, b, owner, links) : undefined}
        onMouseLeave={live && opts.notes ? leaveNote : undefined}
      >
        <b>{b.label}</b>: {b.text}
        {ghost && <span className={s.cutTag}> cut for {info.name}</span>}
      </li>
    );
  };

  const entryProps = (id: string, on: boolean, cuts: number, live: boolean) => {
    const canOpen = live && opts.expand && cuts > 0 && track !== 'all';
    return {
      'data-cut': canOpen ? `+${cuts}` : undefined,
      'data-open': open.includes(id) ? '' : undefined,
      onClick: canOpen
        ? (e: MouseEvent) => {
            if ((e.target as HTMLElement).closest('a')) return;
            toggle(id);
          }
        : undefined,
      title: canOpen ? (open.includes(id) ? 'Hide the cut lines' : `${cuts} line${cuts > 1 ? 's' : ''} cut for ${info.name}. Click to see them.`) : undefined,
    };
  };

  const sectionHead = (id: SectionId, name: string, live: boolean) =>
    live && opts.zoom ? (
      <h3 className={`${s.section} ${s.zoomable}`} data-flip={`h-${id}`} data-tracks="all swe safety product">
        <button type="button" onClick={() => setZoomed(id)} aria-label={`Zoom into ${name}`}>
          {name}
        </button>
      </h3>
    ) : (
      <h3 className={s.section} data-flip={live ? `h-${id}` : undefined} data-tracks="all swe safety product">
        {name}
      </h3>
    );

  const sections = (live: boolean): Record<SectionId, ReactNode> => ({
    education: (
      <>
        {sectionHead('education', 'Education', live)}
        <ul className={s.entries}>
          <li className={s.entry}>
            <div className={s.head2} data-flip={live ? 'edu' : undefined} data-tracks="all swe safety product">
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
              <li data-flip={live ? 'edu-course' : undefined} data-tracks="all swe safety product">
                <b>Relevant Coursework</b>: {education.coursework.join(', ')}
              </li>
            </ul>
          </li>
        </ul>
      </>
    ),
    experience: (
      <>
        {sectionHead('experience', 'Experience', live)}
        <ul className={s.entries}>
          {ROLES.map((e) => {
            const on = now.roles.has(e.id);
            const keeps = (t: Track) => CUTS[t].roles.has(e.id);
            const cuts = e.bullets.filter((b) => !now.bullets.has(b)).length;
            return (
              <li key={e.id} className={s.entry} hidden={!on} {...entryProps(e.id, on, cuts, live)}>
                <div className={s.head2} data-flip={live ? `role-${e.id}` : undefined} data-tracks={tracksAttr(keeps)} data-new={live ? isNew(on, was.roles.has(e.id)) : undefined}>
                  <div className={s.row}>
                    <b>{e.org}</b>
                    <span>{e.location}</span>
                  </div>
                  <div className={`${s.row} ${s.sub}`}>
                    <i>{e.role}</i>
                    <i>{span(formatMonth(e.start), formatMonth(e.end))}</i>
                  </div>
                </div>
                <ul className={s.items}>{e.bullets.map((b) => line(b, e.id, on, keeps, live, e.links))}</ul>
              </li>
            );
          })}
        </ul>
      </>
    ),
    projects: (
      <>
        {sectionHead('projects', 'Projects', live)}
        <ul className={s.entries}>
          {PROJECTS.map((p) => {
            const on = now.projects.has(p.id);
            const keeps = (t: Track) => CUTS[t].projects.has(p.id);
            const cuts = p.bullets.filter((b) => !now.bullets.has(b)).length;
            return (
              <li key={p.id} className={`${s.entry} ${s.project}`} hidden={!on} {...entryProps(p.id, on, cuts, live)}>
                <div className={s.head2} data-flip={live ? `proj-${p.id}` : undefined} data-tracks={tracksAttr(keeps)} data-new={live ? isNew(on, was.projects.has(p.id)) : undefined}>
                  <div className={s.row}>
                    <span>
                      <b>{p.title}</b> | <i className={s.small}>{p.stack.join(', ')}</i>
                    </span>
                    <span>{p.date ? formatMonth(p.date) : ''}</span>
                  </div>
                </div>
                <ul className={s.items}>
                  {p.bullets.length ? (
                    p.bullets.map((b) => line(b, p.id, on, keeps, live, p.links))
                  ) : (
                    <li data-flip={live ? `sum-${p.id}` : undefined} data-tracks={tracksAttr(keeps)}>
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
        {sectionHead('skills', 'Skills', live)}
        <div className={s.skills}>
          {SKILL_GROUPS.map((g) => {
            const list = skills.filter((x) => g.id.includes(x.group) && now.skills.has(x.name)).map((x) => x.name);
            const has = (t: Track) => skills.some((x) => g.id.includes(x.group) && CUTS[t].skills.has(x.name));
            return (
              <p key={g.name} data-flip={live ? `sg-${g.name}` : undefined} data-tracks={tracksAttr(has)} hidden={!list.length}>
                <b>{g.name}</b>: {list.join(', ')}
              </p>
            );
          })}
        </div>
      </>
    ),
  });

  const live = sections(true);
  const zi = zoomed ? SECTIONS.findIndex((x) => x.id === zoomed) : -1;
  const noteCase = note ? caseFor(note.id) : undefined;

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

        {/* while we choose: each way of reading closer can be switched on and off */}
        <fieldset className={s.opts}>
          <legend>Try these</legend>
          {OPTIONS.map((o) => (
            <label key={o.id} className={s.opt}>
              <input
                type="checkbox"
                checked={opts[o.id]}
                onChange={() => {
                  setOpts((x) => ({ ...x, [o.id]: !x[o.id] }));
                  setOpen([]);
                  setNote(null);
                }}
              />
              <span>
                <b>{o.name}</b>
                <small>{o.how}</small>
              </span>
            </label>
          ))}
        </fieldset>
      </aside>

      <main ref={desk} className={s.desk}>
        <div ref={frame} className={s.frame}>
          <article ref={sheet} className={s.page} style={{ width: PAGE_W, transform: `scale(${k})` }} aria-label={`${info.name} resume`} data-opts={Object.keys(opts).filter((x) => opts[x as Opt]).join(' ')}>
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
              <section key={x.id}>{live[x.id]}</section>
            ))}
          </article>
        </div>
      </main>

      {note && (
        <div
          className={s.note}
          data-side={note.side}
          style={{ left: note.x, top: note.y }}
          onMouseEnter={() => window.clearTimeout(hideNote.current)}
          onMouseLeave={leaveNote}
          role="tooltip"
        >
          <p className={s.noteHead}>Kept for</p>
          <div className={s.chips}>
            {TRACKS.filter((t) => t.id !== 'all').map((t) => {
              const has = CUTS[t.id].bullets.has(note.b);
              return (
                <span key={t.id} className={s.chip} data-id={t.id} data-off={has ? undefined : ''}>
                  {has ? '✓' : '✕'} {t.name}
                </span>
              );
            })}
          </div>
          {(noteCase || note.links) && (
            <div className={s.noteLinks}>
              {noteCase && <Link href={`/work/${noteCase}`}>Case study →</Link>}
              {note.links &&
                LINK_NAMES.filter(([key]) => note.links![key]).map(([key, name]) => (
                  <a key={key} href={note.links![key]} target="_blank" rel="noreferrer">
                    {name} ↗
                  </a>
                ))}
            </div>
          )}
        </div>
      )}

      {zoomed && (
        <div className={s.zoom} onClick={(e) => e.target === e.currentTarget && setZoomed(null)} role="dialog" aria-modal="true" aria-label={`${SECTIONS[zi].name}, zoomed in`}>
          <div ref={panel} className={s.zoomPanel}>
            <div className={s.zoomBar}>
              <button type="button" onClick={() => setZoomed(SECTIONS[(zi + SECTIONS.length - 1) % SECTIONS.length].id)} aria-label="Previous section">
                ←
              </button>
              <span>
                {SECTIONS[zi].name} · {zi + 1} of {SECTIONS.length}
              </span>
              <button type="button" onClick={() => setZoomed(SECTIONS[(zi + 1) % SECTIONS.length].id)} aria-label="Next section">
                →
              </button>
              <button type="button" className={s.zoomClose} onClick={() => setZoomed(null)}>
                Close <kbd>Esc</kbd>
              </button>
            </div>
            <div className={s.zoomBody}>
              <div className={s.zoomPage} style={{ zoom: Math.min(1.7, (Math.min(1100, window.innerWidth * 0.94) - 76) / 760) }}>
                {sections(false)[zoomed]}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
