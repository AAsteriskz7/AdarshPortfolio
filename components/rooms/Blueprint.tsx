'use client';

import { Fragment, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { useGSAP } from '@gsap/react';
import Link from 'next/link';
import { nextIssued, type DrawingSet } from '@/data/work';
import { AutoDiagram, DIAGRAMS } from './diagrams';
import s from './Blueprint.module.css';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin, useGSAP);

/* Blueprint — the drawing-set template for the Work room. Engineering-drawing blue,
   registration marks, a title block, and an architecture diagram that draws itself as you scroll.
   Everything on the page comes from the set's `sheet` in data/work.ts; the diagram is the set's
   hand-drawn one (diagrams/index.tsx) or, if it has none, drawn from its stages. */

export function Blueprint({ set }: { set: DrawingSet }) {
  const sheet = set.sheet!;
  const STAGES = sheet.stages;
  const NOTES = sheet.notes;
  const FIGURES = sheet.figures;
  const Hand = DIAGRAMS[set.slug];
  const root = useRef<HTMLDivElement>(null);
  const next = nextIssued(set.slug);
  const [stage, setStage] = useState(0);
  const stageRef = useRef(0);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        /* hero: outline title inks in, dimension line extends, title block slides */
        gsap.fromTo('[data-title]', { color: 'rgba(214,230,255,0)' }, { color: 'rgba(214,230,255,1)', duration: 1.8, ease: 'power2.inOut', delay: 0.4 });
        gsap.from('[data-dim]', { scaleX: 0, duration: 1.4, ease: 'expo.inOut', delay: 0.2 });
        gsap.from('[data-hero-in]', { opacity: 0, y: 14, duration: 0.9, ease: 'power2.out', stagger: 0.07, delay: 0.8 });
        gsap.from('[data-reg]', { scale: 0, rotate: 90, duration: 1, ease: 'back.out(2)', stagger: 0.08 });

        /* grids at two depths */
        gsap.to('[data-grid-major]', { backgroundPositionY: '-160px', ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });
        gsap.to('[data-grid-minor]', { backgroundPositionY: '-480px', ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });

        /* spec rows */
        gsap.from('[data-spec]', { opacity: 0, x: -30, duration: 0.7, ease: 'power3.out', stagger: 0.06, scrollTrigger: { trigger: '[data-specs]', start: 'top 75%' } });

        /* architecture: pinned, drawn stage by stage */
        const draws = gsap.utils.toArray<SVGElement>('[data-diagram] .draw');
        gsap.set(draws, { drawSVG: '0%' });
        gsap.set('[data-diagram] .lbl', { opacity: 0 });
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: '[data-arch]',
            start: 'top top',
            end: '+=260%',
            pin: true,
            scrub: 0.6,
            onUpdate: (self) => {
              const i = Math.min(STAGES.length - 1, Math.floor(self.progress * STAGES.length * 0.999));
              if (i !== stageRef.current) {
                stageRef.current = i;
                setStage(i);
              }
            },
          },
        });
        tl.to('[data-diagram] [data-frame] .draw', { drawSVG: '100%', duration: 0.6, stagger: 0.1, ease: 'none' });
        for (let i = 1; i <= STAGES.length; i++) {
          tl.to(`[data-diagram] [data-stage="${i}"] .draw`, { drawSVG: '100%', duration: 1, stagger: 0.12, ease: 'none' });
          tl.to(`[data-diagram] [data-stage="${i}"] .lbl`, { opacity: 1, duration: 0.4, stagger: 0.05 }, '-=0.5');
        }

        /* decisions: leader lines draw across */
        gsap.utils.toArray<HTMLElement>('[data-note]').forEach((el) => {
          gsap.from(el.querySelector('[data-leader]'), { scaleX: 0, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 82%' } });
          gsap.from(el.querySelectorAll('[data-note-in]'), { opacity: 0, y: 16, duration: 0.8, ease: 'power3.out', stagger: 0.08, scrollTrigger: { trigger: el, start: 'top 82%' } });
        });

        /* figures count up */
        gsap.utils.toArray<HTMLElement>('[data-fig]').forEach((el) => {
          const to = Number(el.dataset.fig);
          const dec = Number(el.dataset.dec || 0);
          const o = { v: 0 };
          gsap.to(o, {
            v: to,
            duration: 1.6,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 85%' },
            onUpdate: () => (el.textContent = o.v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })),
          });
        });
        gsap.from('[data-fig-dim]', { scaleX: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '[data-figs]', start: 'top 75%' } });
      });

      /* crosshair cursor with coordinate readout */
      mm.add('(pointer: fine)', () => {
        const xLine = gsap.quickTo('[data-cross-x]', 'y', { duration: 0.25, ease: 'power3' });
        const yLine = gsap.quickTo('[data-cross-y]', 'x', { duration: 0.25, ease: 'power3' });
        const read = root.current!.querySelector<HTMLElement>('[data-coords]')!;
        const onMove = (e: PointerEvent) => {
          xLine(e.clientY);
          yLine(e.clientX);
          read.textContent = `X ${String(Math.round(e.clientX)).padStart(4, '0')}  Y ${String(Math.round(e.clientY + window.scrollY)).padStart(5, '0')}`;
        };
        window.addEventListener('pointermove', onMove);
        return () => window.removeEventListener('pointermove', onMove);
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className={s.root}>
      <div data-grid-minor className={s.gridMinor} aria-hidden />
      <div data-grid-major className={s.gridMajor} aria-hidden />
      <div className={s.cross} aria-hidden>
        <i data-cross-x className={s.crossX} />
        <i data-cross-y className={s.crossY} />
      </div>
      <span data-coords className={s.coords} aria-hidden>
        X 0000 Y 00000
      </span>

      {/* ---------- Sheet 01: title ---------- */}
      <section className={s.hero}>
        {['tl', 'tr', 'bl', 'br'].map((p) => (
          <span key={p} data-reg className={`${s.reg} ${s[p]}`} aria-hidden />
        ))}
        <Link href="/work" data-hero-in className={s.back}>
          ← All work
        </Link>
        <p data-hero-in className={s.kicker}>
          Sheet 01 · General arrangement
        </p>
        <h1 data-title className={s.title}>
          {sheet.titleLines.map((line, i) => (
            <Fragment key={line}>
              {i > 0 && <br />}
              {line}
            </Fragment>
          ))}
        </h1>
        <div className={s.dimWrap}>
          <div data-dim className={s.dim}>
            <span>{sheet.dimension}</span>
          </div>
        </div>
        <p data-hero-in className={s.summary}>
          {set.summary}
        </p>

        <table data-hero-in className={s.titleBlock}>
          <tbody>
            <tr>
              <th>Project</th>
              <td>{set.title}</td>
              <th>Status</th>
              <td className={sheet.live ? s.live : undefined}>{sheet.status}</td>
            </tr>
            <tr>
              <th>Drawn by</th>
              <td>A. Setty</td>
              <th>Date</th>
              <td>{set.date}</td>
            </tr>
            <tr>
              <th>Type</th>
              <td>{sheet.type}</td>
              <th>Sheet</th>
              <td>01 / 05</td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* ---------- Sheet 02: spec ---------- */}
      <section data-specs className={s.specs}>
        <h2 className={s.h2}>
          <span>02</span> Specification
        </h2>
        <dl className={s.specGrid}>
          {sheet.spec.map(([k, v]) => (
            <div key={k} data-spec className={s.spec}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ---------- Sheet 03: architecture (pinned, self-drawing) ---------- */}
      <section data-arch className={s.arch}>
        <div className={s.archHead}>
          <h2 className={s.h2}>
            <span>03</span> System architecture
          </h2>
          <ol className={s.stages}>
            {STAGES.map((st, i) => (
              <li key={st.title} data-on={i === stage ? '' : undefined}>
                <span className={s.stageNo}>{String(i + 1).padStart(2, '0')}</span>
                <span>{st.title}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className={s.archBody}>
          {Hand ? <Hand className={s.diagram} /> : <AutoDiagram className={s.diagram} title={set.title} stages={STAGES.map((x) => x.title)} note={sheet.diagramNote} />}

          <div className={s.stagePanel} aria-live="polite">
            <span className={s.stageNo}>Stage {String(stage + 1).padStart(2, '0')} / {String(STAGES.length).padStart(2, '0')}</span>
            <h3>{STAGES[stage].title}</h3>
            <p>{STAGES[stage].text}</p>
          </div>
        </div>
      </section>

      {/* ---------- Sheet 04: decisions ---------- */}
      <section className={s.notes}>
        <h2 className={s.h2}>
          <span>04</span> Design notes
        </h2>
        <ol className={s.noteList}>
          {NOTES.map((b, i) => (
            <li key={b.label} data-note className={s.note}>
              <span data-note-in className={s.noteNo}>
                Note {String(i + 1).padStart(2, '0')}
              </span>
              <i data-leader className={s.leader} aria-hidden />
              <div>
                <h3 data-note-in>{b.label}</h3>
                <p data-note-in>{b.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- figures ---------- */}
      <section data-figs className={s.figs}>
        <h2 className={s.h2}>
          <span>05</span> Figures
        </h2>
        <div className={s.figGrid}>
          {FIGURES.map((f) => (
            <div key={f.label} className={s.fig}>
              <p className={s.figNum}>
                <span data-fig={f.n} data-dec={f.decimals ?? 0}>
                  {f.n.toLocaleString('en-US', { minimumFractionDigits: f.decimals ?? 0 })}
                </span>
                {f.suffix}
              </p>
              <i data-fig-dim className={s.figDim} aria-hidden />
              <p className={s.figLabel}>{f.label}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className={s.foot}>
        <table className={s.titleBlock}>
          <tbody>
            <tr>
              <th>End of drawing set</th>
              <td colSpan={3}>
                {set.title} · {set.kind} {set.no}
              </td>
            </tr>
            <tr>
              <th>Next drawing set</th>
              <td colSpan={3}>
                {next ? (
                  <Link href={`/work/${next.slug}`}>
                    {next.no} · {next.title} →
                  </Link>
                ) : (
                  <Link href="/work">More sets are on the drawing board · back to the register →</Link>
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </footer>
    </div>
  );
}
