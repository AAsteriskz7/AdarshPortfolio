'use client';

import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import { DEFAULT_SIMPLE_STYLE, type SimpleStyle } from '@/lib/simpleStyles';
import s from './Monograph.module.css';
import { HeroPhoto, INK, LiveLine, tricolour } from './SimpleHero';
import { Numbers } from './SimpleHeroFill';
import { SimpleSections } from './SimpleSections';

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

/* Simple mode: warm paper and calm type. The hero (name, live line, taped photo, numbers), the
   three principles, then the same sections as Advanced (see SimpleSections). */

export function Monograph({ look = DEFAULT_SIMPLE_STYLE }: { look?: SimpleStyle }) {
  const root = useRef<HTMLDivElement>(null);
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
          // the name lifts gently as you scroll (no sideways split)
          // the name floats up with the rest, so no gap opens beneath it
          gsap.to('[data-line="1"]', { y: () => -window.innerHeight * 0.32 * depth, ease: 'none', scrollTrigger: { ...hero, invalidateOnRefresh: true } });
          gsap.to('[data-line="2"]', { y: () => -window.innerHeight * 0.3 * depth, ease: 'none', scrollTrigger: { ...hero, invalidateOnRefresh: true } });
          // everything else drifts at its own speed, so the page feels layered
          // the photo doesn't drift: it fades away as you start scrolling
          gsap.to('.hero-photo', { opacity: 0, scale: 0.94, ease: 'none', scrollTrigger: { ...hero, end: 'top -25%' } });
          gsap.to('.hero-liveline', { y: () => -window.innerHeight * 0.3 * depth, ease: 'none', scrollTrigger: { ...hero, invalidateOnRefresh: true } });
          gsap.to('.hero-nums', { y: () => -window.innerHeight * 0.34 * depth, ease: 'none', scrollTrigger: { ...hero, invalidateOnRefresh: true } });
          // and they arrive on load: the photo is placed and taped, the line and numbers rise in
          gsap.from('.hero-photo', { y: -90, rotate: -10, opacity: 0, duration: 1.1, delay: 0.35, ease: 'back.out(1.6)' });
          gsap.from('.hero-liveline', { x: -30, opacity: 0, duration: 0.9, delay: 0.55, ease: 'power3.out' });
          gsap.from('.hero-nums > *', { y: 40, opacity: 0, duration: 0.8, delay: 0.75, stagger: 0.12, ease: 'power3.out' });
          gsap.to('[data-hero-meta]', { opacity: 0, y: -60, ease: 'none', scrollTrigger: { ...hero, end: 'top -30%' } });
          // Name clears out before the statement arrives so the two never overlap
          // (no fade-out: the hero scrolls away into the principles, so there's no empty stretch)
          // Statement fades in once the name has split apart (hero scrolls ~90vh while pinned)
          /* ---------- principles: each line comes in on its own as you scroll ---------- */
          const pr = { trigger: '[data-principles]', scrub: true };
          const pinLen = () => {
            const el = document.querySelector<HTMLElement>('[data-principles]');
            return el ? el.offsetHeight - window.innerHeight : 0;
          };
          gsap.utils.toArray<HTMLElement>('[data-principle]').forEach((el, i) => {
            const from = [-90, 0, 90][i] ?? 0;
            gsap.fromTo(
              el,
              { opacity: 0, x: from, y: i === 1 ? 70 : 30, filter: 'blur(8px)' },
              {
                opacity: 1,
                x: 0,
                y: 0,
                filter: 'blur(0px)',
                ease: 'power2.out',
                // all three land within the first ~60% of the pinned stretch, then it holds so you can read them
                // line 1 arrives as the section scrolls in; 2 and 3 follow inside the pin; then a short hold
                scrollTrigger:
                  i === 0
                    ? { ...pr, start: 'top 98%', end: 'top 35%' }
                    : { ...pr, start: () => `top+=${pinLen() * (i === 1 ? 0 : 0.42)} top`, end: () => `top+=${pinLen() * (i === 1 ? 0.4 : 0.85)} top`, invalidateOnRefresh: true },
              },
            );
          });
          gsap.utils.toArray<HTMLElement>('[data-hero-plate]').forEach((el) => {
            const sp = Number(el.dataset.speed);
            gsap.to(el, { y: () => -sp * window.innerHeight * depth, rotate: Number(el.dataset.rot), ease: 'none', scrollTrigger: hero });
          });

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

    },
    { scope: root },
  );

  return (
    <div ref={root} className={s.root} style={vars} data-upright={look.upright ? '' : undefined}>

      {/* ---------- Hero (pinned stage) ---------- */}
      <section data-hero className={s.heroWrap}>
        <div className={s.hero}>
          <div data-hero-grid className={s.gridLines} aria-hidden />

          <h1 className={s.name} style={{ fontSize: 'max(96px, min(24vw, 34vh))' }}>
            <span data-line="1" className={s.lineWrap}>
              <span className={s.line} data-depth="0.6">
                <span data-rise>Adarsh</span>
              </span>
            </span>
            <span data-line="2" className={s.lineWrap}>
              <span className={s.line} data-depth="0.9">
                <span data-rise>
                  <em style={tricolour}>Setty</em>
                </span>
              </span>
            </span>
          </h1>
          {/* the line, photo and numbers leave with the name, so the principles get the stage */}
          <div data-line="extras" className="pointer-events-none absolute inset-0 z-10 [&>*]:pointer-events-auto">
            <LiveLine className="hero-liveline absolute left-[clamp(20px,3.6vw,48px)] top-[22%] z-10 max-w-[80vw] font-mono text-[15px] text-[var(--ink)] sm:text-xl" />
            <HeroPhoto className={`hero-photo absolute right-[7%] top-[31%] z-10 w-[40vw] rotate-[2deg] text-[var(--ink)] md:top-[24%] md:w-[clamp(230px,27vw,400px)]`} />
            <Numbers className="hero-nums absolute left-[clamp(20px,3.6vw,48px)] top-[32%] z-10 !flex-col !gap-3 md:bottom-[12%] md:left-auto md:right-[7%] md:top-auto md:!flex-row md:!gap-[clamp(20px,3vw,48px)]" />
          </div>


          <div data-hero-meta className={s.heroFoot}>
            <span aria-hidden />
            <span data-fade className={s.scrollCue}>
              Scroll ↓
            </span>
          </div>
        </div>
      </section>

      {/* ---------- Principles: their own section, each line arriving as you scroll ---------- */}
      <section data-principles className="relative" style={{ height: '175vh' }}>
        <div className="sticky top-0 flex h-screen items-center justify-center overflow-hidden px-[var(--pad)] font-[family-name:var(--serif)] tracking-[-0.015em]">

            {/* the same three principles as the Advanced hero, one per pillar colour, staggered
                across the full width so they fill the stage */}
            <span className="block text-left" style={{ fontSize: 'clamp(52px, 8.6vw, 168px)', width: 'min(1500px, 84vw)' }}>
              {(
                [
                  ['Automate the tedious.', 'If a script can do it, a script should.', 'justify-start'],
                  ['Execute in parallel.', 'Many things moving at once, none of them waiting.', 'justify-center'],
                  ['Waste zero cycles.', 'Lean systems, nothing idling, nothing wasted.', 'justify-end'],
                ] as const
              ).map(([line, gloss, align], i) => (
                <span key={line} data-principle className={`flex ${align} py-[0.04em]`}>
                  <span className="relative">
                    <span className="absolute -left-[1.7em] top-[0.42em] font-mono font-semibold tracking-[0.12em] max-md:hidden" style={{ fontSize: 20, color: [INK.swe, INK.safety, INK.product][i] }}>
                      0{i + 1}
                    </span>
                    <span className="block leading-[0.95]" style={{ color: [INK.swe, INK.safety, INK.product][i] }}>
                      {i === 1 ? <em>{line}</em> : line}
                    </span>
                    <span className="mt-3 block font-sans text-[clamp(17px,1.55vw,24px)] font-medium not-italic leading-snug tracking-normal text-[var(--ink)] opacity-80">{gloss}</span>
                  </span>
                </span>
              ))}
            </span>
                  </div>
      </section>

      {/* ---------- Everything else: the same sections as Advanced, in Simple's style ---------- */}
      <SimpleSections onSend={() => {}} />
    </div>
  );
}
