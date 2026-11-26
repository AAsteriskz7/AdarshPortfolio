'use client';

import { useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { useGSAP } from '@gsap/react';
import { projects } from '@/data/profile';
import s from './Blueprint.module.css';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin, useGSAP);

/* Blueprint — the case-study imprint. Engineering-drawing blue, registration marks,
   a title block, and an architecture diagram that draws itself as you scroll.
   Every figure and node below comes from AutoTrade V4's resume bullets. */

const project = projects.find((p) => p.id === 'autotrade-v4')!;
const pick = (label: string) => project.bullets.find((b) => b.label === label)!;

const STAGES = [
  { title: 'Market data', text: 'Multi-asset execution across equities, leveraged ETFs and spot crypto, deployed on Railway across 4 isolated containers.' },
  { title: 'Agent layer', text: 'Paper-trading bots route to free open-weight models; paid models are reserved for live multi-agent consensus checks. Monthly LLM costs down 92%.' },
  { title: 'Risk core', text: 'A synchronous pre-trade engine enforcing 9 gates, including Quarter-Kelly CVaR sizing and wash-sale checks. Single-trade exposure capped at 1.5%.' },
  { title: 'Settlement & execution', text: 'Tracks SEC Reg-T T+1 settled cash, maps signals to whole-share leveraged ETFs, and syncs broker OTO bracket orders with automated stop validation.' },
  { title: 'Monitoring', text: 'A live dashboard over Server-Sent Events behind WebAuthn passkeys. Live anomalies became automated circuit breakers and market-open blackouts.' },
];

const NOTES = ['Settlement & Execution Logic', 'LLM Cost Optimization', 'Order Execution & Testing', 'Real-Time Frontend & Auth', 'Operational Risk & Incident Response', 'Automated Compliance'].map(pick);

const FIGURES = [
  { n: 9, suffix: '', label: 'Pre-trade risk gates' },
  { n: 1.5, suffix: '%', label: 'Max exposure per trade', decimals: 1 },
  { n: 92, suffix: '%', label: 'Lower monthly LLM cost' },
  { n: 1400, suffix: '+', label: 'pytest cases' },
  { n: 5, suffix: ' wk', label: 'Paper to live capital' },
  { n: 4, suffix: '', label: 'Isolated containers' },
];

export function Blueprint() {
  const root = useRef<HTMLDivElement>(null);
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
        for (let i = 1; i <= 5; i++) {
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

      <header className={s.nav}>
        <span>Case study 01 / AutoTrade V4</span>
        <span className={s.navMid}>Adarsh Setty · Drawing set</span>
        <a href="/" className={s.navRight}>
          ← Portfolio
        </a>
      </header>

      {/* ---------- Sheet 01: title ---------- */}
      <section className={s.hero}>
        {['tl', 'tr', 'bl', 'br'].map((p) => (
          <span key={p} data-reg className={`${s.reg} ${s[p]}`} aria-hidden />
        ))}
        <p data-hero-in className={s.kicker}>
          Sheet 01 · General arrangement
        </p>
        <h1 data-title className={s.title}>
          AutoTrade
          <br />V4
        </h1>
        <div className={s.dimWrap}>
          <div data-dim className={s.dim}>
            <span>Paper → live capital in 5 weeks</span>
          </div>
        </div>
        <p data-hero-in className={s.summary}>
          {project.summary}
        </p>

        <table data-hero-in className={s.titleBlock}>
          <tbody>
            <tr>
              <th>Project</th>
              <td>AutoTrade V4</td>
              <th>Status</th>
              <td className={s.live}>● Live</td>
            </tr>
            <tr>
              <th>Drawn by</th>
              <td>A. Setty</td>
              <th>Date</th>
              <td>2026-11</td>
            </tr>
            <tr>
              <th>Type</th>
              <td>Trading system</td>
              <th>Sheet</th>
              <td>01 / 04</td>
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
          {[
            ['Language', 'Python 3.11, vanilla JavaScript'],
            ['Concurrency', 'asyncio'],
            ['Models', 'Gemini API + open-weight models'],
            ['Deploy', 'Railway · 4 isolated containers'],
            ['Assets', 'Equities · leveraged ETFs · spot crypto'],
            ['Testing', 'pytest, 1,400+ cases'],
            ['Auth', 'WebAuthn passkeys'],
            ['Account', '$500 live cash account'],
          ].map(([k, v]) => (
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
          <svg data-diagram className={s.diagram} viewBox="0 0 1200 640" role="img" aria-label="AutoTrade V4 architecture diagram">
            <defs>
              <marker id="bp-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill="#d6e6ff" />
              </marker>
            </defs>

            {/* container frames: x4 */}
            <g data-frame>
              {[3, 2, 1, 0].map((k) => (
                <rect key={k} className="draw" x={20 + k * 8} y={40 + k * 8} width={1160 - k * 16} height={560 - k * 16} rx="6" style={{ strokeOpacity: k ? 0.18 : 0.45 }} />
              ))}
            </g>
            <text x="44" y="72" fill="rgba(214,230,255,0.62)" fontSize="12" letterSpacing="2" style={{ fontFamily: 'var(--font-geist-mono)' }}>
              ×4 ISOLATED CONTAINERS · RAILWAY
            </text>

            {/* 1 market data */}
            <g data-stage="1">
              <rect className="draw" x="50" y="270" width="170" height="96" rx="4" />
              <text className="lbl" x="66" y="304">
                MARKET DATA
              </text>
              <text className="lbl sub" x="66" y="328">
                equities · lev. ETFs
              </text>
              <text className="lbl sub" x="66" y="348">
                spot crypto
              </text>
              <path className="draw" d="M220,318 L270,318" markerEnd="url(#bp-arrow)" />
            </g>

            {/* 2 agent layer */}
            <g data-stage="2">
              <rect className="draw" x="272" y="270" width="200" height="96" rx="4" />
              <text className="lbl" x="288" y="304">
                AGENT LAYER
              </text>
              <text className="lbl sub" x="288" y="328">
                LLM signals +
              </text>
              <text className="lbl sub" x="288" y="348">
                multi-agent consensus
              </text>
              <rect className="draw" x="272" y="410" width="94" height="58" rx="4" />
              <rect className="draw" x="378" y="410" width="94" height="58" rx="4" />
              <text className="lbl sub" x="284" y="436">
                PAPER
              </text>
              <text className="lbl tiny" x="284" y="454">
                open-weight
              </text>
              <text className="lbl sub" x="390" y="436">
                LIVE
              </text>
              <text className="lbl tiny" x="390" y="454">
                paid models
              </text>
              <path className="draw" d="M319,366 L319,410 M425,366 L425,410" />
              <text className="lbl hand" x="270" y="520">
                92% cheaper LLM bill
              </text>
              <path className="draw" d="M472,318 L528,318" markerEnd="url(#bp-arrow)" />
            </g>

            {/* 3 risk core */}
            <g data-stage="3">
              <rect className="draw" x="530" y="226" width="230" height="186" rx="4" />
              <text className="lbl" x="546" y="258">
                RISK CORE
              </text>
              <text className="lbl sub" x="546" y="280">
                9 synchronous gates
              </text>
              {Array.from({ length: 9 }, (_, i) => (
                <rect key={i} className="draw" x={556 + (i % 3) * 64} y={296 + Math.floor(i / 3) * 34} width="50" height="24" rx="2" />
              ))}
              <path className="draw" d="M530,440 L760,440 M530,432 L530,448 M760,432 L760,448" />
              <text className="lbl tiny" x="580" y="462">
                ≤ 1.5% EXPOSURE / TRADE
              </text>
              <path className="draw" d="M760,318 L808,318" markerEnd="url(#bp-arrow)" />
            </g>

            {/* 4 settlement & execution */}
            <g data-stage="4">
              <rect className="draw" x="530" y="96" width="230" height="74" rx="4" />
              <text className="lbl" x="546" y="128">
                T+1 LEDGER
              </text>
              <text className="lbl sub" x="546" y="150">
                Reg-T settled cash
              </text>
              <path className="draw" d="M645,170 L645,224" markerEnd="url(#bp-arrow)" />
              <rect className="draw" x="810" y="270" width="170" height="96" rx="4" />
              <text className="lbl" x="826" y="304">
                EXECUTION
              </text>
              <text className="lbl sub" x="826" y="328">
                OTO bracket orders
              </text>
              <text className="lbl sub" x="826" y="348">
                stop validation
              </text>
              <path className="draw" d="M980,318 L1028,318" markerEnd="url(#bp-arrow)" />
              <rect className="draw" x="1030" y="270" width="128" height="96" rx="4" />
              <text className="lbl" x="1046" y="304">
                BROKER
              </text>
              <text className="lbl sub" x="1046" y="328">
                live / paper
              </text>
              <text className="lbl hand" x="540" y="204">
                no Good Faith Violations on $500
              </text>
            </g>

            {/* 5 monitoring */}
            <g data-stage="5">
              <rect className="draw" x="990" y="96" width="168" height="80" rx="4" />
              <text className="lbl" x="1006" y="128">
                DASHBOARD
              </text>
              <text className="lbl sub" x="1006" y="150">
                SSE · WebAuthn
              </text>
              <path className="draw dashed" d="M1074,176 L1074,268" />
              <rect className="draw" x="810" y="470" width="170" height="74" rx="4" />
              <text className="lbl" x="826" y="502">
                CIRCUIT BREAKERS
              </text>
              <text className="lbl sub" x="826" y="524">
                market-open blackouts
              </text>
              <path className="draw dashed" d="M895,470 L895,368" markerEnd="url(#bp-arrow)" />
              <text className="lbl hand" x="1000" y="520">
                1,400+ pytest
              </text>
            </g>
          </svg>

          <div className={s.stagePanel} aria-live="polite">
            <span className={s.stageNo}>Stage {String(stage + 1).padStart(2, '0')} / 05</span>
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
              <td colSpan={3}>AutoTrade V4 · Case study 01</td>
            </tr>
            <tr>
              <th>Next</th>
              <td colSpan={3}>
                <a href="/">Back to the portfolio →</a>
              </td>
            </tr>
          </tbody>
        </table>
      </footer>
    </div>
  );
}
