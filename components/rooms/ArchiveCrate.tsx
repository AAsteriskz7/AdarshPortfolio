'use client';

/* The archive (/archive) as a record crate: one LP per year, newest first. Pull a record and its
   back cover lists the year as tracks. Side A is the work (roles and wins), Side B what I built,
   with that year's certificates as bonus tracks. Track length is time spent, in years:months.
   Searching presses a compilation across every year; ?q= in the URL opens one directly. */

import { useRef, useState } from 'react';
import { education, highSchool } from '@/data/profile';
import { ITEMS, KIND_LABEL, dateLabel, matches, mi, year, type Item } from './archiveItems';
import s from './ArchiveCrate.module.css';

const YEARS = [...new Set(ITEMS.map((i) => year(i.start)))].sort((a, b) => b - a);
const ofYear = (y: number) => ITEMS.filter((i) => year(i.start) === y);
const SLEEVE = ['#e4572e', '#29335c', '#f3a712', '#669bbc', '#a8c686', '#c3423f', '#5b3758', '#2a9d8f', '#e9c46a', '#264653'];
const colour = (y: number) => SLEEVE[y % SLEEVE.length];

/** time spent on something, as years:months */
function length(it: Item) {
  const m = Math.max(1, (it.end ? mi(it.end) : mi(it.start)) - mi(it.start) + 1);
  return `${Math.floor(m / 12)}:${String(m % 12).padStart(2, '0')}`;
}

function Links({ it }: { it: Item }) {
  if (!it.links.length) return null;
  return (
    <span className={s.linerLinks}>
      {it.links.map((l) =>
        l.href.startsWith('/') ? (
          <a key={l.href} href={l.href}>
            {l.label} →
          </a>
        ) : (
          <a key={l.href} href={l.href} target="_blank" rel="noreferrer">
            {l.label} ↗
          </a>
        ),
      )}
    </span>
  );
}

function Tracks({ prefix, list, open, toggle, showYear }: { prefix: string; list: Item[]; open: string | null; toggle: (id: string) => void; showYear?: boolean }) {
  return (
    <ol className={s.tracks}>
      {list.map((it, n) => (
        <li key={it.id}>
          <button type="button" className={s.track} onClick={() => toggle(it.id)} aria-expanded={open === it.id}>
            <span className={s.trackNo}>
              {prefix}
              {n + 1}
            </span>
            <span className={s.trackName}>
              {it.title}
              <small>
                {it.sub}
                {showYear ? ` · ${year(it.start)}` : ''}
              </small>
            </span>
            <span className={s.trackLen}>{length(it)}</span>
          </button>
          {open === it.id && (
            <div className={s.liner}>
              <p className={s.linerWhen}>
                {KIND_LABEL[it.kind]} · {dateLabel(it)}
              </p>
              {it.summary && <p>{it.summary}</p>}
              {it.tags.length > 0 && <p className={s.linerTags}>{it.tags.join(' · ')}</p>}
              <Links it={it} />
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

export function ArchiveCrate({ initialQuery = '' }: { initialQuery?: string }) {
  const [y, setY] = useState(YEARS[0]);
  const [q, setQ] = useState(initialQuery);
  const [open, setOpen] = useState<string | null>(null);
  const [bonus, setBonus] = useState(false);
  const [edge, setEdge] = useState({ start: true, end: false });
  const bin = useRef<HTMLDivElement>(null);

  const toggle = (id: string) => setOpen((o) => (o === id ? null : id));
  const search = (v: string) => {
    setQ(v);
    setOpen(null);
    const url = new URL(window.location.href);
    if (v) url.searchParams.set('q', v);
    else url.searchParams.delete('q');
    window.history.replaceState(null, '', url);
  };
  const pick = (yy: number) => {
    setY(yy);
    setOpen(null);
    setBonus(false);
    if (q) search('');
  };
  const nudge = (dir: 1 | -1) => bin.current?.scrollBy({ left: dir * bin.current.clientWidth * 0.8, behavior: 'smooth' });
  const onScroll = () => {
    const el = bin.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };

  const results = q ? ITEMS.filter((i) => matches(i, q)) : [];
  const all = ofYear(y);
  const sideA = all.filter((i) => i.kind === 'role' || i.kind === 'award');
  const sideB = all.filter((i) => i.kind === 'project');
  const certs = all.filter((i) => i.kind === 'cert');
  const tint = q ? '#f2e9dc' : colour(y);

  return (
    <main className={s.crate}>
      <header className={s.head}>
        <p className={s.kicker}>The archive, pressed on vinyl</p>
        <h1>Crate digging</h1>
        <p className={s.lede}>
          Everything I&rsquo;ve done, one record per year. Pull one out and read the back. Track lengths are time spent, in years and months.
        </p>
        <input className={s.search} value={q} onChange={(e) => search(e.target.value)} placeholder="Search the crate: Python, hackathon, Reno…" aria-label="Search the archive" />
      </header>

      <div className={s.binWrap} data-start={edge.start ? '' : undefined} data-end={edge.end ? '' : undefined}>
        <button type="button" className={s.nudge} data-side="left" onClick={() => nudge(-1)} disabled={edge.start} aria-label="Earlier records">
          ‹
        </button>
        <div className={s.bin} ref={bin} onScroll={onScroll}>
          {YEARS.map((yy) => {
            const on = !q && yy === y;
            return (
              <button key={yy} type="button" className={s.sleeve} data-on={on ? '' : undefined} onClick={() => pick(yy)} style={{ ['--c' as string]: colour(yy) }} aria-pressed={on}>
                {on && <i className={s.disc} />}
                <span className={s.sleeveCover}>
                  <span className={s.sleeveYear}>{yy}</span>
                  <span className={s.sleeveArtist}>Adarsh Setty</span>
                  <span className={s.sleeveCount}>{ofYear(yy).length} tracks</span>
                </span>
              </button>
            );
          })}
        </div>
        <button type="button" className={s.nudge} data-side="right" onClick={() => nudge(1)} disabled={edge.end} aria-label="Older records">
          ›
        </button>
      </div>

      <section className={s.back} style={{ ['--c' as string]: tint }}>
        {q ? (
          <>
            <header>
              <h2>Compilation: &ldquo;{q}&rdquo;</h2>
              <p>{results.length ? `${results.length} tracks from across the years` : 'Nothing in the crate matches that.'}</p>
            </header>
            <Tracks prefix="" list={results} open={open} toggle={toggle} showYear />
          </>
        ) : (
          <>
            <header>
              <h2>Adarsh Setty — {y}</h2>
              <p>
                {all.length} tracks · Side A {sideA.length} · Side B {sideB.length + certs.length}
              </p>
            </header>
            <div className={s.sides}>
              <div>
                <h3>Side A · Work and wins</h3>
                {sideA.length ? <Tracks prefix="A" list={sideA} open={open} toggle={toggle} /> : <p className={s.silent}>(silence)</p>}
              </div>
              <div>
                <h3>Side B · Builds</h3>
                {sideB.length ? <Tracks prefix="B" list={sideB} open={open} toggle={toggle} /> : <p className={s.silent}>(no builds this year)</p>}
                {certs.length > 0 && (
                  <div className={s.bonus}>
                    <button type="button" className={s.bonusToggle} onClick={() => setBonus((b) => !b)} aria-expanded={bonus}>
                      {bonus ? '−' : '+'} {certs.length} bonus {certs.length === 1 ? 'track' : 'tracks'}: certificates
                    </button>
                    {bonus && <Tracks prefix="★" list={certs} open={open} toggle={toggle} />}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </section>

      <section className={s.notes}>
        <h2>Liner notes</h2>
        <div className={s.notesGrid}>
          <div>
            <p className={s.notesKicker}>Education · class of {education.graduation.slice(0, 4)}</p>
            <p className={s.notesSchool}>{education.school}</p>
            <p>
              {education.degree}
              {education.minor ? `, minor in ${education.minor}` : ''}
              {education.concentrations?.length ? `. Threads: ${education.concentrations.join(' & ')}` : ''}
            </p>
            <p className={s.notesList}>{education.coursework.join(' · ')}</p>
          </div>
          <div>
            <p className={s.notesKicker}>Before that · class of {highSchool.graduation}</p>
            <p className={s.notesSchool}>{highSchool.school}</p>
            <p>
              {highSchool.track} track · {highSchool.years} · {highSchool.location}
            </p>
            <p className={s.notesList}>{highSchool.coursework.join(' · ')}</p>
            <p className={s.notesMuted}>{highSchool.before}</p>
          </div>
        </div>
      </section>
    </main>
  );
}
