'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { profile } from '@/data/profile';
import { Photo, type Scene } from './Photo';
import s from './Darkroom.module.css';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/* Darkroom — the photography imprint. Safelight red on warm black, negatives on
   contact-sheet strips that slide on scroll, frames that "develop" as they enter,
   grease-pencil picks, prints hung on a drying line, a loupe-style lightbox.
   Every frame and EXIF value is a PLACEHOLDER until real photos go in. */

interface Frame {
  id: string;
  scene: Scene;
  title: string;
  exif: string;
  pick?: boolean;
}

const SCENES: Scene[] = ['dusk', 'city', 'sea', 'ridge', 'bokeh', 'desert'];
const SHUTTER = ['1/125', '1/250', '1/60', '1/500', '1/30', '1/1000'];
const APERTURE = ['f/1.8', 'f/2.8', 'f/4', 'f/5.6', 'f/8', 'f/11'];
const ISO = ['100', '200', '400', '800', '1600', '3200'];
const LENS = ['35mm', '50mm', '85mm', '24mm'];

const frames: Frame[] = Array.from({ length: 18 }, (_, i) => ({
  id: `f${i}`,
  scene: SCENES[(i * 5) % SCENES.length],
  title: `Untitled ${String(i + 1).padStart(2, '0')}`,
  exif: `${LENS[i % LENS.length]} · ${APERTURE[(i * 3) % 6]} · ${SHUTTER[(i * 2) % 6]} · ISO ${ISO[i % 6]}`,
  pick: [2, 7, 9, 15].includes(i),
}));
const strips = [frames.slice(0, 6), frames.slice(6, 12), frames.slice(12, 18)];
const prints = frames.filter((f) => f.pick);

export function Darkroom() {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const all = frames;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // Hero title exposes like a print in the developer tray
        gsap.fromTo('[data-expose]', { opacity: 0, filter: 'blur(14px) brightness(2.4)' }, { opacity: 1, filter: 'blur(0px) brightness(1)', duration: 2.4, ease: 'power2.out', stagger: 0.25 });
        gsap.from('[data-hero-in]', { opacity: 0, y: 16, duration: 1, ease: 'power2.out', stagger: 0.08, delay: 0.9 });

        // Hero filmstrip drifts with scroll
        gsap.to('[data-hero-strip]', { xPercent: -30, ease: 'none', scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom top', scrub: true } });

        // Contact-sheet strips slide in alternating directions
        gsap.utils.toArray<HTMLElement>('[data-strip]').forEach((el, i) => {
          gsap.fromTo(el, { xPercent: i % 2 ? -14 : 6 }, { xPercent: i % 2 ? 6 : -14, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
        });

        // Frames develop: blank paper → image as they come into the light
        gsap.utils.toArray<HTMLElement>('[data-develop]').forEach((el) => {
          gsap.fromTo(
            el,
            { filter: 'brightness(3.2) contrast(0.25) blur(6px) sepia(0.6)' },
            { filter: 'brightness(1) contrast(1) blur(0px) sepia(0)', duration: 2.2, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 88%' } },
          );
        });

        // Grease-pencil circles draw on
        gsap.utils.toArray<SVGPathElement>('[data-grease]').forEach((p) => {
          const len = p.getTotalLength();
          gsap.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut', scrollTrigger: { trigger: p, start: 'top 80%' } });
        });

        // Prints on the drying line: drop in, then sway gently
        gsap.from('[data-print]', { y: -120, rotate: (i) => (i % 2 ? 8 : -8), opacity: 0, duration: 1.4, ease: 'elastic.out(1, 0.6)', stagger: 0.12, scrollTrigger: { trigger: '[data-line]', start: 'top 70%' } });
        gsap.utils.toArray<HTMLElement>('[data-print]').forEach((el, i) => {
          gsap.to(el, { rotate: i % 2 ? 1.6 : -1.6, duration: 2.6 + i * 0.4, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.5 });
        });

        // Safelight breathes
        gsap.to('[data-safelight]', { opacity: 0.55, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
      });
    },
    { scope: root },
  );

  const close = useCallback(() => setOpen(null), []);
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') setOpen((o) => (o === null ? o : (o + 1) % all.length));
      if (e.key === 'ArrowLeft') setOpen((o) => (o === null ? o : (o - 1 + all.length) % all.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close, all.length]);

  const openFrame = (f: Frame) => setOpen(all.findIndex((x) => x.id === f.id));
  const cur = open === null ? null : all[open];

  return (
    <div ref={root} className={s.root}>
      <div data-safelight className={s.safelight} aria-hidden />
      <div className={s.grain} aria-hidden />

      <header className={s.nav}>
        <span className={s.brand}>
          <i aria-hidden /> Adarsh Setty
        </span>
        <span className={s.navMid}>Darkroom · Photographs</span>
        <span className={s.navRight}>Safelight on</span>
      </header>

      {/* ---------- Hero ---------- */}
      <section data-hero className={s.hero}>
        <p data-hero-in className={s.kicker}>
          Contact sheets &amp; selected prints · 2023–2026
        </p>
        <h1 className={s.title}>
          <span data-expose>Dark</span>
          <em data-expose>room</em>
        </h1>
        <p data-hero-in className={s.lede}>
          {/* Draft copy */}
          Light, composition and patience. The same eye I bring to interfaces, pointed at the world.
        </p>
        <p data-hero-in className={s.placeholderNote}>
          Sample frames shown · your photographs replace these
        </p>

        <div className={s.heroStripWrap} aria-hidden>
          <div data-hero-strip className={s.filmStrip}>
            {[...frames, ...frames].slice(0, 14).map((f, i) => (
              <div key={i} className={s.heroFrame}>
                <Photo seed={f.id + 'h'} scene={f.scene} mono={i % 3 === 0} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Contact sheet ---------- */}
      <section className={s.sheet}>
        <div className={s.sheetHead}>
          <h2 className={s.h2}>Contact sheet</h2>
          <p className={s.note}>
            Picks circled in <span className={s.grease}>grease pencil</span>. Click any frame to view.
          </p>
        </div>

        {strips.map((strip, si) => (
          <div key={si} className={s.stripRow}>
            <div data-strip className={s.strip}>
              <div className={s.sprockets} aria-hidden />
              <div className={s.edgeText} aria-hidden>
                <span>SAFETY FILM 400</span>
                <span>▸ {si * 6 + 1}</span>
                <span>{si * 6 + 1}A</span>
                <span>▸ {si * 6 + 3}</span>
                <span>SAFETY FILM 400</span>
                <span>▸ {si * 6 + 5}</span>
              </div>
              <div className={s.frames}>
                {strip.map((f, i) => (
                  <button key={f.id} type="button" className={s.frame} onClick={() => openFrame(f)} aria-label={`View ${f.title}`}>
                    <div data-develop className={s.frameImg}>
                      <Photo seed={f.id} scene={f.scene} mono={(si + i) % 4 === 0} />
                    </div>
                    <span className={s.frameNo}>{si * 6 + i + 1}</span>
                    {f.pick && (
                      <svg className={s.circle} viewBox="0 0 200 140" preserveAspectRatio="none" aria-hidden>
                        <path data-grease d="M18,70 C10,24 70,6 112,10 C168,14 196,44 188,78 C180,118 120,134 74,128 C30,122 8,98 22,62 C30,44 54,30 80,26" />
                      </svg>
                    )}
                  </button>
                ))}
              </div>
              <div className={`${s.sprockets} ${s.sprocketsBottom}`} aria-hidden />
            </div>
          </div>
        ))}
      </section>

      {/* ---------- Drying line ---------- */}
      <section data-line className={s.prints}>
        <div className={s.sheetHead}>
          <h2 className={s.h2}>Selected prints</h2>
          <p className={s.note}>Hung to dry. Hover to lift.</p>
        </div>
        <div className={s.wire} aria-hidden />
        <div className={s.printRow}>
          {prints.map((f) => (
            <figure key={f.id} data-print className={s.print}>
              <span className={s.clip} aria-hidden />
              <button type="button" className={s.printPaper} onClick={() => openFrame(f)} aria-label={`View ${f.title}`}>
                <div className={s.printImg}>
                  <Photo seed={f.id} scene={f.scene} />
                </div>
                <figcaption>
                  <span className={s.printTitle}>{f.title}</span>
                  <span className={s.exif}>{f.exif}</span>
                </figcaption>
              </button>
            </figure>
          ))}
        </div>
      </section>

      <footer className={s.foot}>
        <p className={s.footBig}>
          Lights <em>on</em>.
        </p>
        <div className={s.footRow}>
          <a href="/">← Back to the portfolio</a>
          {profile.socials.map((x) => (
            <a key={x.label} href={x.url} target="_blank" rel="noreferrer">
              {x.label} ↗
            </a>
          ))}
        </div>
      </footer>

      {/* ---------- Lightbox ---------- */}
      {cur && (
        <div role="dialog" aria-modal="true" aria-label={cur.title} className={s.lightbox} onClick={(e) => e.target === e.currentTarget && close()}>
          <div className={s.lightImg}>
            <Photo seed={cur.id} scene={cur.scene} />
          </div>
          <div className={s.lightMeta}>
            <span className={s.printTitle}>{cur.title}</span>
            <span className={s.exif}>{cur.exif} · sample</span>
            <span className={s.exif}>
              {open! + 1} / {all.length} · ← → to browse · Esc to close
            </span>
          </div>
          <button type="button" className={s.lightClose} onClick={close} autoFocus>
            Close
          </button>
        </div>
      )}
    </div>
  );
}
