'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { profile } from '@/data/profile';
import Image from 'next/image';
import Link from 'next/link';
import { photos, type Photo as Shot } from '@/data/photos';
import s from './Darkroom.module.css';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/* Darkroom — the photography imprint. Safelight red on warm black, negatives on
   contact-sheet strips that slide on scroll, frames that "develop" as they enter,
   grease-pencil picks, prints hung on a drying line, a loupe-style lightbox.
   The photos and their details come from data/photos.ts. */

type Frame = Shot & { id: string };
const frames: Frame[] = photos.map((p) => ({ ...p, id: p.slug }));
const ROWS = Math.max(3, Math.ceil(frames.length / 5)); // ~4–5 photos per film strip so none clip off-screen
// every frame is the same height and as wide as its photo, so a frame's length on the strip is its shape
const span = (f: Shot) => f.w / f.h;
const total = frames.reduce((n, f) => n + span(f), 0);
const strips: Frame[][] = (() => {
  const buckets: Frame[][] = Array.from({ length: ROWS }, () => []);
  frames.reduce((run, f) => {
    const mid = run + span(f) / 2; // a frame goes on the strip its middle falls on
    buckets[Math.min(ROWS - 1, Math.floor((mid / total) * ROWS))].push(f);
    return run + span(f);
  }, 0);
  return buckets.filter((b) => b.length > 0);
})();
const prints = frames.filter((f) => f.pick);
const no = (f: Frame) => frames.indexOf(f) + 1; // a frame's number on the roll
const src = (f: Frame) => `/photos/${f.slug}.jpg`; // full web copy, for the lightbox
const thumb = (f: Frame) => `/photos/thumb/${f.slug}.jpg`; // small copy, for strips and prints
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (d?: string) => (d ? `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : '');
const caption = (f: Frame) => [f.place, when(f.date)].filter(Boolean).join(' · ');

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

        // Contact-sheet strips slide in alternating directions (consistent distance on every strip)
        gsap.utils.toArray<HTMLElement>('[data-strip]').forEach((el, i) => {
          gsap.fromTo(el, { x: i % 2 ? -64 : 64 }, { x: i % 2 ? 64 : -64, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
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
          gsap.to(el, { rotate: i % 2 ? 1.8 : -1.8, duration: 2.4 + (i % 3) * 0.45, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.2 + (i % 3) * 0.2 });
        });

        // Safelight breathes
        gsap.to('[data-safelight]', { opacity: 0.78, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1 });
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

      {/* ---------- Hero ---------- */}
      <section data-hero className={s.hero}>
        <h1 className={s.title}>
          <span data-expose>Dark</span>
          <em data-expose>room</em>
        </h1>
        <p data-hero-in className={s.lede}>
          {/* Draft copy */}
          Light, composition and patience. The same eye I bring to interfaces, pointed at the world.
        </p>

        <div className={s.heroStripWrap} aria-hidden>
          <div data-hero-strip className={s.filmStrip}>
            {[...prints, ...prints].map((f, i) => (
              <div key={i} className={s.heroFrame} style={{ aspectRatio: `${f.w / f.h}` }}>
                <Image src={thumb(f)} alt="" fill unoptimized loading="eager" className="object-cover" style={{ objectPosition: f.focus }} />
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
            Every photo, printed small on strips of film. My favourites are circled in <span className={s.grease}>grease pencil</span>. Click any frame to see it full size.
          </p>
        </div>

        {strips.map((strip, si) => (
          <div key={si} className={s.stripRow}>
            <div data-strip className={s.strip}>
              <div className={s.sprockets} aria-hidden />
              <div className={s.edgeText} aria-hidden>
                <span>SAFETY FILM 400</span>
                <span>▸ {no(strip[0])}</span>
                <span>{no(strip[0])}A</span>
                <span>▸ {no(strip[0]) + 2}</span>
                <span>SAFETY FILM 400</span>
                <span>▸ {no(strip[0]) + 4}</span>
              </div>
              <div className={s.frames}>
                {strip.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={s.frame}
                    style={{ ['--ar' as string]: `${f.w / f.h}` }}
                    onClick={() => openFrame(f)}
                    aria-label={`View ${f.title}`}
                  >
                    <div data-develop className={s.frameImg}>
                      <Image src={thumb(f)} alt={f.title} fill unoptimized className="object-cover" style={{ objectPosition: f.focus }} />
                    </div>
                    <span className={s.frameNo}>{no(f)}</span>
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
          <p className={s.note}>My favourites, printed big and hung up to dry. Click one to see it full size.</p>
        </div>
        <div className={s.printRow}>
          {prints.map((f) => (
            // each print brings its stretch of drying line, so every row of prints has one
            <div key={f.id} className={s.printSlot}>
            <figure data-print className={s.print}>
              <span className={s.clip} aria-hidden />
              <button type="button" className={s.printPaper} onClick={() => openFrame(f)} aria-label={`View ${f.title}`}>
                <div className={s.printImg}>
                  <Image src={thumb(f)} alt={f.title} fill unoptimized className="object-cover" style={{ objectPosition: f.focus }} />
                </div>
                <figcaption>
                  <span className={s.printTitle}>{f.title}</span>
                  <span className={s.exif}>{caption(f)}</span>
                  {f.exif && <span className={s.exif}>{f.exif}</span>}
                </figcaption>
              </button>
            </figure>
            </div>
          ))}
        </div>
      </section>

      <footer className={s.foot}>
        <p className={s.footBig}>
          Lights <em>on</em>.
        </p>
        <div className={s.footRow}>
          <Link href="/">← Back to the portfolio</Link>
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
          <div className={s.lightImg} style={{ ['--ar' as string]: `${cur.w / cur.h}` }}>
            <Image key={cur.id} src={src(cur)} alt={cur.title} fill unoptimized className="object-cover" priority />
          </div>
          <div className={s.lightMeta}>
            <span className={s.printTitle}>{cur.title}</span>
            <span className={s.exif}>{[caption(cur), cur.exif].filter(Boolean).join(' · ')}</span>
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
