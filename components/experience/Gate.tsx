'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import type { Mode } from '@/lib/experience';
import { awards, certifications, experience, projects, skills } from '@/data/profile';
import s from './Gate.module.css';

gsap.registerPlugin(useGSAP);

/* Setup screen: two halves, one click. Simple (paper, Monograph) or Advanced
   (dark, Overdrive, music on). Then a short per-mode loader. */

/* a trefoil knot, the shape of the Advanced hero's sculpture, as one closed SVG path */
const KNOT = (() => {
  const pts: string[] = [];
  for (let i = 0; i <= 360; i++) {
    const a = (i / 360) * Math.PI * 2;
    const x = (Math.sin(a) + 2 * Math.sin(2 * a)) * 34;
    const y = (Math.cos(a) - 2 * Math.cos(2 * a)) * 34;
    pts.push(`${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join('') + 'Z';
})();

const BOOT_LINES: [number, string][] = [
  [2, 'handshake · edge node'],
  [10, 'mounting rooms: work / writing / photography'],
  [18, `indexing ${projects.length} projects`],
  [26, `filing ${experience.length} roles and ${awards.length} awards`],
  [34, 'polishing the chrome knot'],
  [42, 'scattering particles'],
  [50, 'lighting the now tunnel'],
  [58, 'spinning up the projects sphere'],
  [66, `loading the receipt printer · ${certifications.length} certificates`],
  [74, `shelving ${skills.length} skills`],
  [82, 'tuning ambient audio'],
  [90, 'calibrating parallax'],
  [98, 'all systems nominal'],
]

interface GateProps {
  phase: 'config' | 'loading';
  mode: Mode;
  recommended: { mode: Mode; reason: string | null };
  onChoose: (m: Mode) => void;
  onReveal: () => void;
  onDone: () => void;
}

export function Gate({ phase, mode, recommended, onChoose, onReveal, onDone }: GateProps) {
  const root = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const fillRef = useRef<HTMLElement>(null);
  const chosen = useRef(false);

  const choose = (m: Mode) => {
    if (chosen.current) return;
    chosen.current = true;
    onChoose(m);
  };

  // Keyboard: ← / → (or 1 / 2) pick, Enter confirms the recommended or focused one.
  useEffect(() => {
    if (phase !== 'config') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1') choose('simple');
      if (e.key === '2') choose('advanced');
      if (e.key === 'ArrowLeft') root.current?.querySelector<HTMLButtonElement>('[data-choice="simple"]')?.focus();
      if (e.key === 'ArrowRight') root.current?.querySelector<HTMLButtonElement>('[data-choice="advanced"]')?.focus();
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) choose(recommended.mode);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Intro: halves slide in from their sides
  useGSAP(
    () => {
      if (phase !== 'config') return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-half="simple"]', { xPercent: -8, opacity: 0, duration: 1.1, ease: 'expo.out' });
        gsap.from('[data-half="advanced"]', { xPercent: 8, opacity: 0, duration: 1.1, ease: 'expo.out' });
        gsap.from('[data-in]', { y: 20, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.05, delay: 0.25 });
      });
    },
    { scope: root, dependencies: [phase] },
  );

  // Loader + exit
  useGSAP(
    () => {
      if (phase !== 'loading') return;
      const el = root.current!;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (reduced) {
        onReveal();
        gsap.to(el, { opacity: 0, duration: 0.2, onComplete: onDone });
        return;
      }

      if (mode === 'simple') {
        // Simple: big name + a quick 0→100, then the paper sheet lifts away.
        const state = { v: 0 };
        gsap.from('[data-name-part]', { yPercent: 110, duration: 1, ease: 'power4.out', stagger: 0.08 });
        gsap.from('[data-loader-in]', { opacity: 0, y: 10, duration: 0.5, stagger: 0.05, ease: 'power2.out' });
        gsap.to(state, {
          v: 100,
          duration: 1.4,
          delay: 0.1,
          ease: 'power2.inOut',
          onUpdate() {
            if (countRef.current) countRef.current.textContent = String(Math.round(state.v)).padStart(3, '0');
            if (fillRef.current) fillRef.current.style.transform = `scaleX(${state.v / 100})`;
          },
          onComplete() {
            onReveal();
            gsap
              .timeline({ onComplete: onDone })
              .to('[data-name-part], [data-loader-in]', { yPercent: -30, opacity: 0, duration: 0.45, stagger: 0.03, ease: 'power2.in' }, '+=0.1')
              .to(el, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.8, ease: 'power4.inOut' }, '-=0.2');
          },
        });
        return;
      }

      // Advanced: boot sequence, then CRT power-off
      const lines = gsap.utils.toArray<HTMLElement>('[data-line]', el);
      const state = { v: 0 };
      gsap.from('[data-loader-in]', { opacity: 0, y: 12, duration: 0.6, stagger: 0.06, ease: 'power2.out' });
      gsap.to(state, {
        v: 100,
        duration: 2,
        delay: 0.15,
        ease: 'power2.inOut',
        onUpdate() {
          const v = Math.round(state.v);
          if (countRef.current) countRef.current.textContent = String(v).padStart(3, '0');
          if (fillRef.current) fillRef.current.style.transform = `scaleX(${state.v / 100})`;
          for (const l of lines) if (v >= Number(l.dataset.at)) l.dataset.on = '';
        },
        onComplete() {
          (document.fonts?.ready ?? Promise.resolve()).then(() => {
            onReveal();
            gsap
              .timeline({ onComplete: onDone })
              .to(el, { scaleY: 0.004, duration: 0.28, ease: 'power3.in' }, '+=0.15')
              .to(el, { scaleX: 0, duration: 0.2, ease: 'power3.in' });
          });
        },
      });
    },
    { scope: root, dependencies: [phase] },
  );

  return (
    <div ref={root} className={s.gate} data-phase={phase} data-mode={mode} role="dialog" aria-modal="true" aria-label="Choose how to explore this portfolio">
      {phase === 'config' && (
        <>
          <div className={s.split}>
            <button type="button" data-half="simple" data-choice="simple" className={`${s.half} ${s.simple}`} onClick={() => choose('simple')} aria-describedby="gate-simple-desc">
              {/* a little collage of what's inside: the taped photo, a ticket, a paint strip, the colour bands */}
              <span aria-hidden className={s.collage}>
                <span className={s.cBands}>
                  <i style={{ background: '#3f5fe0' }} />
                  <i style={{ background: '#7a3fe0' }} />
                  <i style={{ background: '#1f9a63' }} />
                </span>
                <span className={s.cPhoto}>
                  <i className={s.cTape} />
                  <i className={`${s.cTape} ${s.cTapeR}`} />
                  {/* eslint-disable-next-line @next/next/no-img-element -- a small decorative thumbnail */}
                  <img src="/AdarshPhoto.jpeg" alt="" />
                </span>
                <span className={s.cTicket}>
                  <span>
                    <small>Now showing</small>
                    <b>What I’m building</b>
                  </span>
                  <i />
                </span>
                <span className={s.cStrip}>
                  <i style={{ background: '#e0663f' }} />
                  <i style={{ background: '#ea9472' }} />
                  <i style={{ background: '#f2bea6' }} />
                  <i style={{ background: '#f8e1d5' }} />
                </span>
              </span>
              {recommended.mode === 'simple' && (
                <span data-in className={s.tag}>
                  <b className={s.rec}>Recommended</b>
                </span>
              )}
              <span data-in className={s.titleSimple}>
                Simple
              </span>
              <span data-in id="gate-simple-desc" className={s.desc}>
                Paper, tape and colour. Pick a side of me, then flip through tickets, a sliding shelf of projects and a postcard to write to me. Fast anywhere, no sound.
              </span>
              <span data-in className={s.cta}>
                Enter <i aria-hidden>→</i>
              </span>
            </button>

            <button type="button" data-half="advanced" data-choice="advanced" className={`${s.half} ${s.advanced}`} onClick={() => choose('advanced')} aria-describedby="gate-advanced-desc">
              {/* the chrome sculpture and the particle field, as in the Advanced hero */}
              <span aria-hidden className={s.scene}>
                <i className={s.glow} />
                <svg className={s.knot} viewBox="-130 -130 260 260">
                  <defs>
                    <linearGradient id="gate-chrome" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#f3f4f8" />
                      <stop offset="0.22" stopColor="#7d8194" />
                      <stop offset="0.42" stopColor="#15151c" />
                      <stop offset="0.6" stopColor="#c9ccd8" />
                      <stop offset="0.8" stopColor="#30344a" />
                      <stop offset="1" stopColor="#6e8bff" />
                    </linearGradient>
                  </defs>
                  {/* a tube: dark body, chrome skin, a sharp highlight and a blue rim light */}
                  <path d={KNOT} fill="none" stroke="#000" strokeOpacity=".55" strokeWidth="30" strokeLinejoin="round" transform="translate(4 10)" />
                  <path d={KNOT} fill="none" stroke="url(#gate-chrome)" strokeWidth="24" strokeLinejoin="round" />
                  <path d={KNOT} fill="none" stroke="#6e8bff" strokeOpacity=".55" strokeWidth="2" transform="translate(4 5)" />
                  <path d={KNOT} fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2.5" transform="translate(-4 -5)" />
                </svg>
              </span>
              {recommended.mode === 'advanced' && (
                <span data-in className={s.tag}>
                  <b className={s.rec}>Recommended</b>
                </span>
              )}
              <span data-in className={s.titleAdvanced}>
                Advanced
              </span>
              <span data-in id="gate-advanced-desc" className={s.desc}>
                Dark, kinetic and 3D: a chrome sculpture, a tunnel through what I’m doing now, a sphere of projects and a printer of certificates. Best on a laptop, sound on.
              </span>
              <span data-in className={s.cta}>
                Enter <i aria-hidden>→</i>
              </span>
            </button>
          </div>

          <header className={s.top}>
            <span>
              <i className={s.dot} aria-hidden /> Adarsh Setty
            </span>
            <span className={s.topMid}>Choose how to explore</span>
            <span>Portfolio</span>
          </header>
          <footer className={s.foot}>
            <span>{recommended.reason ? `${recommended.reason}, so Simple is recommended` : 'Press 1 or 2 · ↵ for recommended'}</span>
            <span>Switch any time from the dock</span>
          </footer>
        </>
      )}

      {phase === 'loading' && mode === 'advanced' && (
        <div className={s.loader} aria-live="polite">
          <ul data-loader-in className={s.log}>
            {BOOT_LINES.map(([at, text]) => (
              <li key={text} data-line data-at={at}>
                <span>&gt;</span> {text} <b>ok</b>
              </li>
            ))}
          </ul>
          <div data-loader-in className={s.rule}>
            <i ref={fillRef} />
          </div>
          <div data-loader-in className={s.count}>
            <span ref={countRef}>000</span>
          </div>
          <div data-loader-in className={s.countMeta}>Advanced // music on</div>
        </div>
      )}

      {phase === 'loading' && mode === 'simple' && (
        <div className={s.paperLoader} aria-live="polite">
          <p data-loader-in className={s.paperKicker}>
            Simple · Portfolio
          </p>
          <p className={s.paperName}>
            <span className={s.mask}>
              <span data-name-part>Adarsh</span>
            </span>
            <span className={s.mask}>
              <em data-name-part>Setty</em>
            </span>
          </p>
          <div data-loader-in className={s.paperRule}>
            <i ref={fillRef} />
          </div>
          <div data-loader-in className={s.paperCount}>
            <span ref={countRef}>000</span>
          </div>
          <div data-loader-in className={s.paperMeta}>
            Opening the monograph
          </div>
        </div>
      )}
    </div>
  );
}
