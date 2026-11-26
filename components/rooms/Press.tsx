'use client';

import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import { profile, projects } from '@/data/profile';
import { bulletsFor, byTier, formatMonth, upToTier } from '@/lib/content';
import { Plate } from './Plate';
import s from './Press.module.css';

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

/* B · Botanical Press — a magazine issue: sage paper, forest-green ink, violet accents,
   soft wonky serif masthead, table of contents, feature spread with a drop cap. */

const P = { bg: '#D9CCF5', fg: '#1D3328', accent: '#6A4DD6', accent2: '#3E7A57' };
const PD = { bg: '#1D3328', fg: '#E9EEE4', accent: '#B9A6F5', accent2: '#7FC79A' };

const works = byTier(upToTier(projects, 1));
const briefs = byTier(projects.filter((p) => p.tier === 2)).slice(0, 6);
const flagship = projects.find((p) => p.id === 'autotrade-v4')!;
const fb = bulletsFor(flagship.bullets, 'all');

export function Press() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Masthead letters settle in like type being set
        const mast = SplitText.create('[data-mast]', { type: 'chars' });
        gsap.from(mast.chars, {
          yPercent: 60,
          rotate: (i) => (i % 2 ? 6 : -6),
          opacity: 0,
          duration: 1.2,
          ease: 'power4.out',
          stagger: 0.06,
        });
        gsap.from('[data-cover-in]', { opacity: 0, y: 20, duration: 1, ease: 'power2.out', stagger: 0.08, delay: 0.5 });

        // Headlines reveal line by line as they enter
        gsap.utils.toArray<HTMLElement>('[data-lines]').forEach((el) => {
          SplitText.create(el, {
            type: 'lines',
            mask: 'lines',
            autoSplit: true,
            onSplit: (self) =>
              gsap.from(self.lines, {
                yPercent: 105,
                duration: 1.1,
                ease: 'power4.out',
                stagger: 0.09,
                scrollTrigger: { trigger: el, start: 'top 88%' },
              }),
          });
        });

        // Plates drift at different speeds
        gsap.utils.toArray<HTMLElement>('[data-speed]').forEach((el) => {
          const speed = Number(el.dataset.speed);
          gsap.to(el, {
            yPercent: speed * 100,
            ease: 'none',
            scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
          });
        });
        // Artwork pans inside its frame
        gsap.utils.toArray<HTMLElement>('[data-inner]').forEach((el) => {
          gsap.fromTo(
            el,
            { yPercent: -8 },
            { yPercent: 8, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } },
          );
        });

        // Pull-quote number counts up
        const n = { v: 0 };
        gsap.to(n, {
          v: 92,
          duration: 1.6,
          ease: 'power3.out',
          scrollTrigger: { trigger: '[data-count]', start: 'top 80%' },
          onUpdate: () => {
            const el = root.current?.querySelector('[data-count]');
            if (el) el.textContent = `${Math.round(n.v)}%`;
          },
        });

        gsap.from('[data-brief]', {
          opacity: 0,
          y: 30,
          duration: 0.9,
          ease: 'power3.out',
          stagger: 0.07,
          scrollTrigger: { trigger: '[data-briefs]', start: 'top 75%' },
        });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className={s.root}>
      <header className={s.nav}>
        <span className={s.brand}>
          <em>A.</em>S.
        </span>
        <nav className={s.links}>
          <a href="#feature">Feature</a>
          <a href="#briefs">Briefs</a>
          <a href="#contact">Contact</a>
        </nav>
        <span className={s.issue}>Vol. 26 · No. 11</span>
      </header>

      {/* ---------- Cover ---------- */}
      <section className={s.cover}>
        <h1 className={s.masthead} aria-label="Adarsh Setty">
          <span data-mast>Adarsh</span> <span data-mast>Setty</span>
        </h1>
        <div data-cover-in className={s.dateline}>
          <span>The Portfolio</span>
          <span>{profile.location}</span>
          <span>Engineering · Product · AI Safety</span>
          <span>Est. 2022</span>
        </div>

        <div className={s.coverGrid}>
          <figure className={s.coverPlate} data-speed="-0.08">
            <div className={s.plateFrame}>
              <div data-inner className={s.inner}>
                <Plate seed="cover" variant="blobs" {...P} />
              </div>
            </div>
            <figcaption>Fig. 1 — On the cover: systems that run on their own.</figcaption>
          </figure>

          <div className={s.coverLede}>
            <p data-cover-in className={s.dek}>
              {/* Draft copy */}
              An engineer, founder and AI safety researcher who builds <em>systems that run on their own</em>, then
              the products around them.
            </p>

            <div data-cover-in className={s.toc}>
              <h2>In this issue</h2>
              <ol>
                {works.map((p, i) => (
                  <li key={p.id}>
                    <span className={s.page}>p. {String(6 + i * 8).padStart(2, '0')}</span>
                    <span className={s.tocTitle}>{p.title}</span>
                    <span className={s.tocKind}>{p.kind}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <figure className={s.smallPlate} data-speed="0.18" aria-hidden>
            <Plate seed="cover-2" variant="rings" {...PD} />
          </figure>
        </div>
      </section>

      {/* ---------- Feature ---------- */}
      <section id="feature" className={s.feature}>
        <header className={s.featureHead}>
          <span className={s.label}>The Feature · {flagship.date ? formatMonth(flagship.date) : ''}</span>
          <h2 data-lines className={s.featureTitle}>
            {flagship.title}: a trader that <em>argues with itself</em>
          </h2>
          <p className={s.deck}>{flagship.summary}</p>
        </header>

        <div className={s.featureBody}>
          <div className={s.columns}>
            <p className={s.dropcap}>{fb[0].text}</p>
            {fb.slice(1, 6).map((b) => (
              <p key={b.label}>
                <b>{b.label}.</b> {b.text}
              </p>
            ))}
          </div>

          <aside className={s.side}>
            <div className={s.pull}>
              <span data-count className={s.pullNum}>
                92%
              </span>
              <span className={s.pullText}>lower monthly LLM costs, by routing paper-trading bots to open-weight models.</span>
            </div>
            <figure className={s.featurePlate}>
              <div data-inner className={s.inner}>
                <Plate seed="feature" variant="candles" {...PD} />
              </div>
            </figure>
            <p className={s.stack}>{flagship.stack.join(' / ')}</p>
          </aside>
        </div>
      </section>

      {/* ---------- Briefs ---------- */}
      <section id="briefs" data-briefs className={s.briefs}>
        <div className={s.briefsHead}>
          <h2 data-lines className={s.briefsTitle}>
            Briefs
          </h2>
          <span className={s.label}>More from the workshop</span>
        </div>
        <div className={s.briefGrid}>
          {briefs.map((p) => (
            <article data-brief key={p.id} className={s.brief}>
              <span className={s.label}>
                {p.kind} · {p.date ? formatMonth(p.date) : '—'}
              </span>
              <h3>{p.title}</h3>
              <p>{p.summary}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ---------- Colophon ---------- */}
      <footer id="contact" className={s.foot}>
        <p data-lines className={s.footBig}>
          Write to the <em>editor</em>.
        </p>
        <div className={s.footRow}>
          {profile.socials.map((x) => (
            <a key={x.label} href={x.url} target="_blank" rel="noreferrer">
              {x.label} ↗
            </a>
          ))}
        </div>
      </footer>
    </div>
  );
}
