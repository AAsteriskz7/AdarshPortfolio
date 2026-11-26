'use client';

import { useRef } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import { awards, experience, profile, projects } from '@/data/profile';
import { bulletsFor, byTier, formatMonth, upToTier } from '@/lib/content';
import { DEFAULT_SIMPLE_STYLE, type SimpleStyle } from '@/lib/simpleStyles';
import { Plate, type PlateVariant } from './Plate';
import s from './Monograph.module.css';

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

/* Atelier · Gallery Monograph — exhibition catalogue on warm paper, rebuilt with
   deep multi-layer parallax: every section has 3–5 planes moving at different
   speeds, the pointer tilts the hero planes, and scroll velocity shears the type.
   Images kept deliberately small. */

const VARIANT: Record<string, PlateVariant> = {
  'autotrade-v4': 'candles',
  opencal: 'rings',
  'wc26-monte-carlo': 'grid',
  buzzsort: 'bars',
  digitaltwin: 'contours',
  wattsthematter: 'contours',
};
const works = byTier(upToTier(projects, 1));
const flagship = projects.find((p) => p.id === 'autotrade-v4')!;
const pad2 = (n: number) => String(n).padStart(2, '0');

export function Monograph({ look = DEFAULT_SIMPLE_STYLE }: { look?: SimpleStyle }) {
  const root = useRef<HTMLDivElement>(null);
  // Artwork palettes follow the chosen look: dark plates (ink) and light plates (tint)
  const P = { bg: look.ink, fg: look.paper, accent: look.accent, accent2: look.accent2 };
  const PL = { bg: look.tint, fg: look.ink, accent: look.accent, accent2: look.accent2 };
  const vars = { '--paper': look.paper, '--ink': look.ink, '--iris': look.accent, '--serif': look.display } as React.CSSProperties;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(
        {
          motion: '(prefers-reduced-motion: no-preference)',
          desktop: '(min-width: 900px)',
          fine: '(pointer: fine)',
        },
        (ctx) => {
          const { motion, desktop, fine } = ctx.conditions as Record<string, boolean>;
          if (!motion) return;
          const depth = desktop ? 1 : 0.5; // gentler parallax on small screens

          /* ---------- intro ---------- */
          gsap.from('[data-rise]', { yPercent: 112, duration: 1.4, ease: 'power4.out', stagger: 0.1, delay: 0.1 });
          gsap.from('[data-fade]', { opacity: 0, y: 14, duration: 1, ease: 'power2.out', stagger: 0.05, delay: 0.6 });
          gsap.from('[data-float]', { opacity: 0, scale: 0.85, duration: 1.4, ease: 'expo.out', stagger: 0.12, delay: 0.4 });

          /* ---------- hero: pinned stage, 6 planes at different speeds ---------- */
          const hero = { trigger: '[data-hero]', start: 'top top', end: 'bottom bottom', scrub: true };
          gsap.to('[data-hero-grid]', { yPercent: 18 * depth, ease: 'none', scrollTrigger: hero });
          gsap.fromTo('[data-hero-num]', { scale: 0.9, opacity: 0.9 }, { scale: 1.9, yPercent: 30 * depth, opacity: 0, ease: 'none', scrollTrigger: hero });
          gsap.to('[data-line="1"]', { xPercent: -34 * depth, yPercent: -40 * depth, ease: 'none', scrollTrigger: hero });
          gsap.to('[data-line="2"]', { xPercent: 26 * depth, yPercent: 30 * depth, ease: 'none', scrollTrigger: hero });
          gsap.to('[data-hero-meta]', { opacity: 0, y: -60, ease: 'none', scrollTrigger: { ...hero, end: 'top -30%' } });
          // Name clears out before the statement arrives so the two never overlap
          gsap.to('[data-line]', { opacity: 0, ease: 'none', scrollTrigger: { ...hero, start: 'top -18%', end: 'top -42%' } });
          // Statement fades in once the name has split apart (hero scrolls ~90vh while pinned)
          gsap.fromTo('[data-hero-statement]', { opacity: 0, y: 80, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, ease: 'none', scrollTrigger: { ...hero, start: 'top -35%', end: 'top -75%' } });
          gsap.utils.toArray<HTMLElement>('[data-hero-plate]').forEach((el) => {
            const sp = Number(el.dataset.speed);
            gsap.to(el, { y: () => -sp * window.innerHeight * depth, rotate: Number(el.dataset.rot), ease: 'none', scrollTrigger: hero });
          });

          /* ---------- generic vertical parallax: [data-speed] ---------- */
          gsap.utils.toArray<HTMLElement>('[data-speed]:not([data-hero-plate])').forEach((el) => {
            const sp = Number(el.dataset.speed) * depth;
            gsap.fromTo(
              el,
              { y: () => sp * 220 },
              { y: () => -sp * 220, rotate: Number(el.dataset.rot || 0), ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true } },
            );
          });

          /* ---------- horizontal drift: [data-hspeed] ---------- */
          gsap.utils.toArray<HTMLElement>('[data-hspeed]').forEach((el) => {
            const sp = Number(el.dataset.hspeed);
            gsap.fromTo(el, { xPercent: sp * 20 }, { xPercent: -sp * 20, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
          });

          /* ---------- statement: words ink in ---------- */
          const split = SplitText.create('[data-statement]', { type: 'words' });
          gsap.from(split.words, { opacity: 0.12, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '[data-statement]', start: 'top 80%', end: 'bottom 50%', scrub: true } });

          /* ---------- facts count up ---------- */
          gsap.utils.toArray<HTMLElement>('[data-count]').forEach((el) => {
            const to = Number(el.dataset.count);
            const o = { v: 0 };
            gsap.to(o, { v: to, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%' }, onUpdate: () => (el.textContent = pad2(Math.round(o.v))) });
          });

          /* ---------- case study ---------- */
          gsap.fromTo('[data-flag-plate]', { clipPath: 'inset(22% 22% 22% 22%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: '[data-flag]', start: 'top 85%', end: 'top 15%', scrub: true } });
          gsap.fromTo('[data-flag-plate] svg', { scale: 1.35, yPercent: 10 }, { scale: 1, yPercent: -10, ease: 'none', scrollTrigger: { trigger: '[data-flag]', start: 'top bottom', end: 'bottom top', scrub: true } });
          gsap.fromTo('[data-flag-word="1"]', { xPercent: -30 * depth }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: '[data-flag]', start: 'top bottom', end: 'top 30%', scrub: true } });
          gsap.fromTo('[data-flag-word="2"]', { xPercent: 60 * depth }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: '[data-flag]', start: 'top bottom', end: 'top 30%', scrub: true } });
          gsap.from('[data-flag-item]', { opacity: 0, y: 30, stagger: 0.08, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: '[data-flag-body]', start: 'top 70%' } });

          /* ---------- footer: two lines converge ---------- */
          gsap.fromTo('[data-foot="1"]', { xPercent: -40 * depth }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: '[data-foot-wrap]', start: 'top bottom', end: 'bottom 80%', scrub: true } });
          gsap.fromTo('[data-foot="2"]', { xPercent: 40 * depth }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: '[data-foot-wrap]', start: 'top bottom', end: 'bottom 80%', scrub: true } });

          /* ---------- scroll velocity shears the big type ---------- */
          const skewTo = gsap.quickTo('[data-skew]', 'skewY', { duration: 0.6, ease: 'power3' });
          ScrollTrigger.create({ onUpdate: (self) => skewTo(gsap.utils.clamp(-3, 3, self.getVelocity() / -500)) });

          /* ---------- pointer: hero planes tilt by depth ---------- */
          if (fine && desktop) {
            const layers = gsap.utils.toArray<HTMLElement>('[data-depth]').map((el) => ({
              d: Number(el.dataset.depth),
              x: gsap.quickTo(el, 'x', { duration: 1.1, ease: 'power3' }),
              y: gsap.quickTo(el, 'y', { duration: 1.1, ease: 'power3' }),
            }));
            const onMove = (e: PointerEvent) => {
              const nx = e.clientX / window.innerWidth - 0.5;
              const ny = e.clientY / window.innerHeight - 0.5;
              for (const l of layers) {
                l.x(nx * l.d * 60);
                l.y(ny * l.d * 40);
              }
            };
            window.addEventListener('pointermove', onMove);
            return () => window.removeEventListener('pointermove', onMove);
          }
        },
      );

      /* ---------- desktop: pinned horizontal gallery with its own depth ---------- */
      mm.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
        const track = root.current!.querySelector<HTMLElement>('[data-track]')!;
        const distance = () => track.scrollWidth - window.innerWidth;
        const scroll = gsap.to(track, {
          x: () => -distance(),
          ease: 'none',
          scrollTrigger: { trigger: '[data-gallery]', start: 'top top', end: () => `+=${distance()}`, pin: true, scrub: 1, invalidateOnRefresh: true },
        });
        gsap.to('[data-gallery-progress]', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '[data-gallery]', start: 'top top', end: () => `+=${distance()}`, scrub: true } });
        // Background word runs slower than the cards
        gsap.to('[data-gallery-bg]', { xPercent: -30, ease: 'none', scrollTrigger: { trigger: '[data-gallery]', start: 'top top', end: () => `+=${distance()}`, scrub: true } });
        // Cards bob on alternating vertical lanes; artwork pans inside each frame
        gsap.utils.toArray<HTMLElement>('[data-card]').forEach((card, i) => {
          gsap.fromTo(card, { y: i % 2 ? 70 : -40 }, { y: i % 2 ? -50 : 60, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: scroll, start: 'left right', end: 'right left', scrub: true } });
          const art = card.querySelector('svg');
          if (art) gsap.fromTo(art, { xPercent: -10, scale: 1.2 }, { xPercent: 10, scale: 1.2, ease: 'none', scrollTrigger: { trigger: card, containerAnimation: scroll, start: 'left right', end: 'right left', scrub: true } });
        });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className={s.root} style={vars} data-upright={look.upright ? '' : undefined}>
      <header className={s.nav}>
        <span className={s.brand}>Adarsh Setty</span>
        <nav className={s.links}>
          <a href="#practice">Practice</a>
          <a href="#works">Works</a>
          <a href="#contact">Contact</a>
        </nav>
        <span className={s.navMeta}>Atlanta — Edition 2026</span>
      </header>

      {/* ---------- Hero (pinned stage) ---------- */}
      <section data-hero className={s.heroWrap}>
        <div className={s.hero}>
          <div data-hero-grid className={s.gridLines} aria-hidden />
          <div data-hero-num className={s.bigNum} aria-hidden>
            <span data-depth="0.3">26</span>
          </div>

          {/* floating plates at four depths (small on purpose) */}
          <div data-hero-plate data-speed="0.9" data-rot="-10" className={`${s.float} ${s.f1}`}>
            <div data-float data-depth="1.4" className={s.floatInner}>
              <Plate seed="h1" variant="candles" {...P} />
            </div>
          </div>
          <div data-hero-plate data-speed="1.5" data-rot="12" className={`${s.float} ${s.f2}`}>
            <div data-float data-depth="2" className={s.floatInner}>
              <Plate seed="h2" variant="rings" {...PL} />
            </div>
          </div>
          <div data-hero-plate data-speed="0.45" data-rot="6" className={`${s.float} ${s.f3}`}>
            <div data-float data-depth="0.8" className={s.floatInner}>
              <Plate seed="h3" variant="grid" {...P} />
            </div>
          </div>
          <div data-hero-plate data-speed="1.2" data-rot="-14" className={`${s.float} ${s.f4}`}>
            <div data-float data-depth="1.7" className={s.floatInner}>
              <Plate seed="h4" variant="contours" {...PL} />
            </div>
          </div>

          <div data-hero-meta className={s.heroTop}>
            <p data-fade className={s.kicker}>
              Index 00 / Portfolio
            </p>
            <p data-fade className={s.headline}>
              {profile.headline.default}
            </p>
          </div>

          <h1 className={s.name}>
            <span data-line="1" className={s.lineWrap}>
              <span className={s.line} data-depth="0.6">
                <span data-rise>Adarsh</span>
              </span>
            </span>
            <span data-line="2" className={s.lineWrap}>
              <span className={s.line} data-depth="0.9">
                <span data-rise>
                  <em>Setty</em>
                </span>
              </span>
            </span>
          </h1>

          <p data-hero-statement className={s.heroStatement}>
            <span className={s.kicker}>Depth over surface</span>
            <span className={s.statementText}>
              Systems that run <em>unattended</em>, and the products built around them.
            </span>
          </p>

          <div data-hero-meta className={s.heroFoot}>
            <span data-fade>Engineering</span>
            <span data-fade>Product</span>
            <span data-fade>AI Safety</span>
            <span data-fade className={s.scrollCue}>
              Scroll ↓
            </span>
          </div>
        </div>
      </section>

      {/* ---------- Practice ---------- */}
      <section id="practice" className={s.practice}>
        <div data-hspeed="1.2" className={s.ghostWord} aria-hidden>
          Practice — Practice — Practice
        </div>
        <div data-speed="1.3" data-rot="8" className={`${s.drift} ${s.d1}`} aria-hidden>
          <Plate seed="p1" variant="bars" {...P} />
        </div>
        <div data-speed="-0.8" data-rot="-6" className={`${s.drift} ${s.d2}`} aria-hidden>
          <Plate seed="p2" variant="rings" {...PL} />
        </div>

        <span className={s.sectionNo}>01 — Practice</span>
        {/* Draft copy */}
        <p data-statement data-skew className={s.statement}>
          I build systems that run unattended: trading engines, AI pipelines, and the products people use around them.
        </p>
        <dl className={s.facts}>
          <div data-speed="0.15">
            <dt>Roles</dt>
            <dd data-count={experience.length}>{pad2(experience.length)}</dd>
          </div>
          <div data-speed="0.35">
            <dt>Projects</dt>
            <dd data-count={projects.length}>{pad2(projects.length)}</dd>
          </div>
          <div data-speed="0.55">
            <dt>Awards</dt>
            <dd data-count={awards.length}>{pad2(awards.length)}</dd>
          </div>
          <div data-speed="0.75">
            <dt>Based in</dt>
            <dd className={s.ddSmall}>Atlanta</dd>
          </div>
        </dl>
      </section>

      {/* ---------- Gallery ---------- */}
      <section id="works" data-gallery className={s.gallery}>
        <div data-gallery-bg className={s.galleryBg} aria-hidden>
          Selected Works — Selected Works — Selected Works
        </div>
        <div className={s.galleryHead}>
          <span className={s.sectionNo}>02 — Selected Works</span>
          <span className={s.count}>({pad2(works.length)})</span>
        </div>
        <div data-track className={s.track}>
          {works.map((p, i) => (
            <article data-card className={s.card} key={p.id}>
              <div className={s.cardPlate}>
                <Plate seed={p.id} variant={VARIANT[p.id] ?? 'contours'} {...(i % 2 ? PL : P)} />
              </div>
              <div className={s.cardMeta}>
                <span>No. {pad2(i + 1)}</span>
                <span>{p.date ? formatMonth(p.date) : ''}</span>
              </div>
              <h3 className={s.cardTitle}>{p.title}</h3>
              <p className={s.cardSummary}>{p.summary}</p>
              <p className={s.stack}>{p.stack.slice(0, 4).join(' · ')}</p>
            </article>
          ))}
        </div>
        <div className={s.progress} aria-hidden>
          <i data-gallery-progress />
        </div>
      </section>

      {/* ---------- Case study ---------- */}
      <section data-flag className={s.flag}>
        <div className={s.flagMedia}>
          <div className={s.flagPlate} data-flag-plate>
            <Plate seed="flag" variant="candles" {...P} />
          </div>
          <div data-speed="1.4" data-rot="-8" className={`${s.satellite} ${s.s1}`} aria-hidden>
            <Plate seed="sat1" variant="grid" {...PL} />
          </div>
          <div data-speed="-0.9" data-rot="10" className={`${s.satellite} ${s.s2}`} aria-hidden>
            <Plate seed="sat2" variant="bars" {...P} />
          </div>
        </div>
        <div className={s.flagBody} data-flag-body>
          <span data-flag-item className={s.sectionNo}>
            03 — Case Study
          </span>
          <h2 data-skew className={s.flagTitle}>
            <span data-flag-word="1">AutoTrade</span>
            <em data-flag-word="2">V4</em>
          </h2>
          <p data-flag-item className={s.flagSummary}>
            {flagship.summary}
          </p>
          <ol className={s.bullets}>
            {bulletsFor(flagship.bullets, 'all', 4).map((b) => (
              <li data-flag-item key={b.label}>
                <span>{b.label}</span>
                <p>{b.text}</p>
              </li>
            ))}
          </ol>
          <p data-flag-item className={s.stack}>
            {flagship.stack.join(' · ')}
          </p>
          <Link data-flag-item href="/work/autotrade-v4" className={s.caseLink}>
            Read the full case study →
          </Link>
        </div>
      </section>

      {/* ---------- Contact ---------- */}
      <footer id="contact" className={s.foot}>
        <span className={s.sectionNo}>04 — Contact</span>
        <p data-foot-wrap data-skew className={s.footBig}>
          <span data-foot="1">Let’s build</span>
          <em data-foot="2">something.</em>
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
